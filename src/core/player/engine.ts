import { musicService } from '../../providers';
import { RootState } from '../../store';
import { coverAt } from '../../utils/covers';
import { isFull } from '../../utils/track';
import { NeoTrack, normalizeTrack } from '../../utils/trackNormalizer';
import { nextIndex } from '../queue/queueSlice';
import { queueActions } from '../queue/useQueue';
import { LIGHTS_UP_MS, runCrossfade } from './crossfade';
import { needleDown, runoutTurn, wakeSounds } from './sounds';
import { playbackActions } from './usePlaybackController';
import { setDuration, setError, setOnAir, setPosition, setStatus, setWantsPlay } from './playbackSlice';

interface AppStore { dispatch: (action: any) => any; getState: () => RootState; subscribe: (listener: () => void) => () => void }

const PREPARE_SECONDS = 20;
const SKIP_AFTER_MS = 2000;
const MOST_FAILURES_IN_A_ROW = 5;
const SPIN_UP_MS = 320;
const BRAKE_MS = 420;
const SLOWEST = 0.3;
export const TURN_MS = 1800; // 33⅓ turns a minute
export const RUNOUT_TURNS = 4;
const SILENCE = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/** iPhones ignore volume set from a page, so two records there would shout over each other. */
const canFade = (() => {
  if (typeof Audio === 'undefined') return false;
  const probe = new Audio();
  probe.volume = 0.5;
  return probe.volume === 0.5;
})();

/**
 * Two decks. One plays, the other gets the next record ready, and they swap at every change.
 * Plain media elements and no Web Audio graph: a graph goes silent for any host that does not
 * send CORS headers, and we do not control the hosts.
 */
export class Engine {
  private live = 0;
  private loadId = -1;
  private seekN = 0;
  private wants = false;
  private volume = -1;
  private muted = false;
  /** A record has been asked for and has not made a sound yet. The old one keeps playing until it does. */
  private arriving = false;
  private startAt = 0;
  private overlap = 1;
  private overlapping = false;
  private finishFade: () => void = () => {};
  /** Goes up whenever the decks change hands, so a fade that was overtaken leaves them alone. */
  private turn = 0;
  private cueId: string | null = null;
  private stopMotor: () => void = () => {};
  private runoutTimer = 0;
  private prepared: { id: string; url: string } | null = null;
  private failures = 0;
  private skipTimer = 0;
  private readonly unsubscribe: () => void;
  private readonly listeners: [EventTarget, string, EventListener][] = [];
  private readonly queue: ReturnType<typeof queueActions>;

  constructor(private readonly decks: HTMLAudioElement[], private readonly store: AppStore) {
    this.queue = queueActions(store);
    decks.forEach((deck, i) => {
      // A slowing record drops in pitch. Browsers correct that unless told not to.
      (deck as any).preservesPitch = false;
      (deck as any).webkitPreservesPitch = false;
      const on = (name: string, handler: () => void) => this.listen(deck, name, () => {
        if (i === this.live && deck.getAttribute('src') !== SILENCE) handler();
      });
      on('playing', this.onPlaying);
      on('timeupdate', this.onTime);
      on('durationchange', this.onTime);
      on('waiting', () => { if (this.wants && !this.arriving) this.send(setStatus('buffering')); });
      on('ended', this.onEnded);
      on('error', () => { if (deck.getAttribute('src')) this.fail('This one would not play'); });
      on('loadedmetadata', () => { if (this.startAt) { deck.currentTime = this.startAt; this.startAt = 0; } });
    });
    ['pointerdown', 'keydown'].forEach(name => this.listen(window, name, this.unlock));
    this.mediaKeys();
    this.unsubscribe = store.subscribe(this.sync);
    this.sync();
  }

  dispose() {
    this.unsubscribe();
    window.clearTimeout(this.skipTimer);
    window.clearInterval(this.runoutTimer);
    this.stopMotor();
    this.finishFade();
    this.listeners.forEach(([target, name, handler]) => target.removeEventListener(name, handler));
    this.decks.forEach(deck => this.eject(deck));
  }

  private get deck() { return this.decks[this.live]; }
  private get other() { return this.decks[1 - this.live]; }
  private get playback() { return this.store.getState().playback; }
  private send(action: any) { this.store.dispatch(action); }

  private listen(target: EventTarget, name: string, handler: EventListener) {
    target.addEventListener(name, handler);
    this.listeners.push([target, name, handler]);
  }

  private eject(deck: HTMLAudioElement) {
    deck.pause();
    if (deck.getAttribute('src')) { deck.removeAttribute('src'); deck.load(); }
  }

  /** The store says what is wanted. This makes it so. */
  private sync = () => {
    const p = this.playback;
    if (p.volume !== this.volume || p.muted !== this.muted) {
      this.volume = p.volume;
      this.muted = p.muted;
      this.setLevels();
    }
    if (p.loadId !== this.loadId) {
      this.loadId = p.loadId;
      this.wants = p.wantsPlay;
      this.seekN = p.seekRequest.n;
      this.load(p.currentTrack);
      return;
    }
    if (!p.currentTrack) this.showCue();
    if (p.seekRequest.n !== this.seekN) {
      this.seekN = p.seekRequest.n;
      if (this.deck.readyState >= 1) this.deck.currentTime = p.seekRequest.ms / 1000;
      else this.startAt = p.seekRequest.ms / 1000;
    }
    if (p.wantsPlay !== this.wants) {
      this.wants = p.wantsPlay;
      if (this.wants) this.start(); else this.stop();
    }
  };

  /** Nothing has played yet. Whatever is standing on the stage still gets the lights. */
  private showCue() {
    const { cue } = this.store.getState().ui;
    const track = cue ? cue.tracks[cue.index] : null;
    const id = track ? track.id : null;
    if (id === this.cueId) return;
    this.cueId = id;
    if (track) this.stage(normalizeTrack(track)!);
  }

  private setLevels() {
    const master = this.volume < 0 ? 0 : this.volume;
    const angle = (this.overlap * Math.PI) / 2; // equal power, so the middle of a fade is not a dip
    // Until its first sound is confirmed, a record coming in over another one is kept silent.
    const waiting = this.arriving && !this.other.paused;
    this.deck.volume = master * (this.overlapping ? Math.sin(angle) : waiting ? 0 : 1);
    this.other.volume = master * (this.overlapping ? Math.cos(angle) : 1);
    this.decks.forEach(deck => { deck.muted = this.muted; });
  }

  private async load(track: NeoTrack | null) {
    const id = this.loadId;
    window.clearTimeout(this.skipTimer);
    window.clearInterval(this.runoutTimer);
    this.stopMotor();
    this.cueId = null;
    this.turn += 1;
    if (this.overlapping) {
      // Overtaken mid-fade: the oldest record goes, the colours carry on from where they are.
      this.overlapping = false;
      this.eject(this.other);
      this.setLevels();
    }
    if (!track) {
      this.arriving = false;
      this.decks.forEach(deck => this.eject(deck));
      this.send(setOnAir(null));
      return;
    }

    this.arriving = true;
    this.startAt = this.playback.positionMs / 1000;
    let url = this.prepared?.id === track.id ? this.prepared.url : null;
    if (!url) {
      try { url = await musicService.getStreamUrl(track as any); } catch { url = null; }
      if (id !== this.loadId) return;
    }
    if (!url) {
      this.stage(track);
      this.fail('This one is not available any more', 'unavailable');
      return;
    }

    const next = this.other;
    if (this.prepared?.id !== track.id || next.getAttribute('src') !== url) {
      next.src = url;
      next.load();
    }
    this.prepared = null;
    this.live = 1 - this.live;
    this.setLevels();

    if (this.wants) {
      this.start();
    } else {
      // Restored from last time: on the platter with the lights up, waiting for a press.
      this.arriving = false;
      this.stage(track);
    }
  }

  /** Give a record the room with no sound to match. */
  private stage(track: NeoTrack) {
    this.turn += 1;
    this.eject(this.other);
    this.overlapping = false;
    this.send(setOnAir(track));
    this.finishFade = runCrossfade(LIGHTS_UP_MS);
    this.describe(track);
  }

  private get turntable() { return this.store.getState().preferences.turntable; }
  private get loudness() { return this.muted ? 0 : Math.max(0, this.volume); }

  /** The motor has weight. Bring the platter to speed, or let it run down, and take the pitch with it. */
  private motor(from: number, to: number, ms: number, done?: () => void) {
    this.stopMotor();
    const { deck } = this;
    const started = performance.now();
    const rate = (value: number) => { try { deck.playbackRate = value; } catch { /* this browser will not go so slow */ } };
    const tick = () => {
      const t = Math.min(1, (performance.now() - started) / ms);
      rate(from + (to - from) * (1 - (1 - t) ** 2));
      if (t >= 1) { done?.(); this.stopMotor(); }
    };
    rate(from);
    const timer = window.setInterval(tick, 24);
    this.stopMotor = () => { window.clearInterval(timer); rate(1); this.stopMotor = () => {}; };
  }

  private start() {
    window.clearInterval(this.runoutTimer);
    const id = this.loadId;
    if (!this.deck.getAttribute('src')) {
      if (!this.arriving && this.playback.currentTrack) this.load(this.playback.currentTrack);
      return;
    }
    if (this.arriving) this.send(setStatus('loading'));
    else if (this.turntable && !this.deck.ended) this.motor(this.deck.paused ? SLOWEST : this.deck.playbackRate, 1, SPIN_UP_MS);
    const promise = this.deck.play();
    if (promise) {
      promise.catch((error: DOMException) => {
        if (id !== this.loadId || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') {
          this.wants = false;
          this.send(setWantsPlay(false));
          this.send(setStatus('blocked'));
          if (this.arriving && this.playback.currentTrack) { this.arriving = false; this.stage(this.playback.currentTrack); }
        } else {
          this.fail('This one would not play');
        }
      });
    }
  }

  private stop() {
    this.finishFade();
    this.other.pause();
    if (this.turntable && !this.arriving && !this.deck.paused && !this.deck.ended) {
      const { deck } = this;
      this.motor(deck.playbackRate, SLOWEST, BRAKE_MS, () => { deck.pause(); this.send(setPosition(deck.currentTime * 1000)); });
    } else {
      this.deck.pause();
    }
    this.send(setStatus('paused'));
    this.setMediaState('paused');
  }

  private onPlaying = () => {
    if (!this.wants) return;
    this.failures = 0;
    this.send(setStatus('playing'));
    this.setMediaState('playing');
    const track = this.playback.currentTrack;
    if (!this.arriving || !track) return;

    this.arriving = false;
    const seconds = this.store.getState().preferences.crossfade;
    const leaving = this.other;
    const wasAudible = !leaving.paused && !leaving.ended;
    const fade = wasAudible && canFade && seconds > 0;
    if (wasAudible && !fade) this.eject(leaving);
    if (!wasAudible && this.turntable) needleDown(this.loudness);

    this.overlapping = fade;
    this.overlap = 0;
    this.setLevels();
    this.turn += 1;
    const { turn } = this;
    this.send(setOnAir(track));
    this.describe(track);
    // Colours take exactly as long as the sound does. A clean cut still gets one blink of the eye.
    const ms = fade ? seconds * 1000 : wasAudible ? 150 : LIGHTS_UP_MS;
    this.finishFade = runCrossfade(ms, p => {
      if (turn !== this.turn) return;
      this.overlap = p;
      if (fade) this.setLevels();
    }, () => {
      if (turn !== this.turn) return;
      this.overlapping = false;
      this.overlap = 1;
      if (fade) this.eject(leaving); // otherwise it may already be holding the next record
      this.setLevels();
      this.finishFade = () => {};
    });
  };

  private onTime = () => {
    if (this.arriving) return;
    const { currentTime, duration } = this.deck;
    if (this.wants && !this.deck.seeking) this.send(setPosition(currentTime * 1000));
    if (!Number.isFinite(duration) || !duration) return;
    if (Math.abs(duration * 1000 - this.playback.durationMs) > 1) this.send(setDuration(duration * 1000));
    if (!this.wants) return;

    const { queue, preferences } = this.store.getState();
    const upcoming = queue.repeatMode === 'one' ? null : queue.items[nextIndex(queue)]?.track;
    if (!upcoming) return;
    const left = duration - currentTime;
    if (left < PREPARE_SECONDS && !this.overlapping) this.prepare(upcoming);
    const lead = canFade ? preferences.crossfade : 0;
    if (lead && left <= lead && duration > lead * 2) this.queue.next();
  };

  /** Have the next record on the other deck before it is needed. */
  private async prepare(track: NeoTrack) {
    if (this.prepared?.id === track.id) return;
    const id = this.loadId;
    this.prepared = { id: track.id, url: '' };
    let url: string | null = null;
    try { url = await musicService.getStreamUrl(track as any); } catch { /* load() will ask again and report it */ }
    if (id !== this.loadId || this.prepared?.id !== track.id) return;
    if (!url) { this.prepared = null; return; }
    this.prepared = { id: track.id, url };
    this.other.src = url;
    this.other.load();
  }

  private onEnded = () => {
    if (this.arriving) return;
    if (this.store.getState().queue.repeatMode === 'one') {
      this.deck.currentTime = 0;
      this.deck.play();
    } else if (!this.queue.next()) {
      this.wants = false;
      this.send(setWantsPlay(false));
      this.send(setStatus('ended'));
      this.setMediaState('paused');
      this.runout();
    }
  };

  /** Heard to the end, and nothing after it. The needle rides the last groove for a few turns, then lifts. */
  private runout() {
    const track = this.playback.currentTrack;
    window.clearInterval(this.runoutTimer);
    if (!track || !isFull(track) || !this.turntable) return;
    let turns = 0;
    const turn = () => {
      turns += 1;
      runoutTurn(this.loudness);
      if (turns >= RUNOUT_TURNS) window.clearInterval(this.runoutTimer);
    };
    this.runoutTimer = window.setInterval(turn, TURN_MS);
    turn();
  }

  private fail(message: string, status: 'error' | 'unavailable' = 'error') {
    const id = this.loadId;
    const track = this.playback.currentTrack;
    if (this.arriving && track && this.playback.onAir?.id !== track.id) this.stage(track);
    this.arriving = false;
    this.failures += 1;
    window.clearTimeout(this.skipTimer);
    const moveOn = this.wants && this.failures < MOST_FAILURES_IN_A_ROW && nextIndex(this.store.getState().queue) !== -1;
    this.send(setError(`${message}. ${moveOn ? 'Trying the next one' : 'Press play to try again'}`));
    this.send(setStatus(status));
    if (!moveOn) {
      this.wants = false;
      this.send(setWantsPlay(false));
      return;
    }
    this.skipTimer = window.setTimeout(() => { if (id === this.loadId) this.queue.next(); }, SKIP_AFTER_MS);
  }

  /** Safari only lets a player start by itself once a finger has started it. Do both on the first touch. */
  private unlock = () => {
    wakeSounds();
    this.listeners.filter(([, , handler]) => handler === this.unlock)
      .forEach(([target, name]) => target.removeEventListener(name, this.unlock));
    this.decks.filter(deck => !deck.getAttribute('src')).forEach(deck => {
      deck.src = SILENCE;
      const promise = deck.play();
      if (promise) promise.then(() => { if (deck.getAttribute('src') === SILENCE) this.eject(deck); }).catch(() => {});
    });
  };

  private mediaKeys() {
    const session = (navigator as any).mediaSession;
    if (!session) return;
    const player = playbackActions(this.store);
    const keys: Record<string, (details: any) => void> = {
      play: () => player.play(),
      pause: () => player.pause(),
      previoustrack: () => this.queue.previous(),
      nexttrack: () => this.queue.next(),
      seekto: details => player.seek(details.seekTime * 1000),
    };
    Object.keys(keys).forEach(name => { try { session.setActionHandler(name, keys[name]); } catch { /* not on this browser */ } });
  }

  private setMediaState(state: 'playing' | 'paused') {
    const session = (navigator as any).mediaSession;
    if (session) session.playbackState = state;
  }

  private describe(track: NeoTrack) {
    const session = (navigator as any).mediaSession;
    const Metadata = (window as any).MediaMetadata;
    if (!session || !Metadata) return;
    const src = coverAt(track.image || track.artwork, 512, 1);
    session.metadata = new Metadata({
      title: track.name, artist: track.artist, album: track.album || '', artwork: src ? [{ src }] : [],
    });
  }
}
