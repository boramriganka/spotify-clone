import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from 'react-redux';
import { RootState } from '../../store';
import { crossfade } from '../../core/player/crossfade';
import { RUNOUT_TURNS, TURN_MS } from '../../core/player/engine';
import { usePlaybackActions } from '../../core/player/usePlaybackController';
import { usePalette } from '../../core/color/usePalette';
import { DARK_ROOM } from '../../core/color/palette';
import { AnyTrack, isFull } from '../../utils/track';
import { posterLines } from '../../utils/poster';
import { splitTitle } from '../../utils/tidyTitle';
import { prefersReducedMotion } from '../../hooks/useMedia';
import { learnt } from '../../hooks/useHint';
import Cover from '../Cover/Cover';
import Flight, { Rect, spineOf } from '../Flight/Flight';
import { LABEL, drawDisc, needleRadius } from './discArt';
import { LINE_HEIGHT, tailOf, usePosterFit } from './usePosterFit';
import { Vinyl, createVinyl } from './vinyl';
import SleeveNotes from './SleeveNotes';
import './Stage.scss';

interface StageProps {
  track: AnyTrack | null;
  /** Words on the wall while there is no record. */
  waiting: string;
  /** 0 to 1: how much of those words has been earned. The outline is the promise, the fill is the delivery. */
  earned?: number;
  playing: boolean;
  loading: boolean;
  /** Heard to the end with nothing after it. The needle rides the last groove. */
  ended?: boolean;
  onToggle: () => void;
  /** The cover is the same object here and in the player bar, so it can travel between them. */
  shared?: boolean;
}

const PIVOT = { x: 1.22, y: -1 }; // foot of the arm, in disc radii from the middle of the disc
const PEEK = 0.36;                // how far the disc shows while it rests
const LAST_GROOVE = LABEL + 0.045;
const TURN = (2 * Math.PI) / (TURN_MS / 1000);
const LAMP = -0.75;               // where the light hangs until somebody moves it
const DRIFT = { x: 12, y: 8 };    // how far the record leans after the pointer, in pixels
const OUT_SPRING = { k: 120, c: 20 };
const ARM_SPRING = { k: 90, c: 17 };

interface Spring { x: number; v: number }
const settle = (s: Spring, target: number, { k, c }: { k: number; c: number }, dt: number) => {
  const steps = Math.max(1, Math.ceil(dt / 0.004));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) { s.v += (-k * (s.x - target) - c * s.v) * h; s.x += s.v * h; }
  if (Math.abs(s.x - target) < 0.0008 && Math.abs(s.v) < 0.002) { s.x = target; s.v = 0; }
};
const ease = (from: number, to: number, speed: number, dt: number) => {
  const next = from + (to - from) * (1 - Math.exp(-speed * dt));
  return Math.abs(to - next) < 0.002 ? to : next;
};
/** The short way round. */
const arc = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** still: standing there. returning: the disc goes back in its sleeve. flying: sleeves are changing places with the crate. */
type Act = 'still' | 'returning' | 'flying';
interface Trip { leaving: AnyTrack | null; arriving: AnyTrack; sleeve: Rect; from: Rect | null; to: Rect | null }

const Stage: React.FC<StageProps> = ({ track, waiting, earned, playing, loading, ended, onToggle, shared }) => {
  const store = useStore<RootState>();
  const { seek } = usePlaybackActions();
  const tokens = usePalette(track) || DARK_ROOM;

  const box = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLSpanElement>(null);
  const record = useRef<HTMLDivElement>(null);
  const discBox = useRef<HTMLDivElement>(null);
  const discCanvas = useRef<HTMLCanvasElement>(null);
  const vinyl = useRef<Vinyl | null>(null);
  const ring = useRef<SVGCircleElement>(null);
  const arm = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [turned, setTurned] = useState(false);
  const [previous, setPrevious] = useState<AnyTrack | null>(null);
  const [act, setAct] = useState<Act>('still');
  const [trip, setTrip] = useState<Trip | null>(null);
  const lastTrack = useRef<AnyTrack | null>(null);
  const opened = useRef(false);

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // The record is the fixed point. Everything else is measured from it.
  const S = Math.round(Math.min(size.h * 0.8, size.w * 0.6));
  const side = S * 0.95;
  const R = side / 2;
  // Sleeve, half a disc, and the foot of the arm share the middle of the wall.
  const left = Math.round((size.w - (S + R * PIVOT.x + 14)) / 2);
  const top = Math.round((size.h - S) / 2);
  const cx = left + S / 2;
  const cy = top + S / 2;

  // Remixes, features and remaster years stay in the caption. The wall gets the name.
  const main = track ? splitTitle(track.name).main : waiting;
  const lines = useMemo(() => posterLines(main, 3), [main]);
  const fits = usePosterFit(ruler, lines, size.w, size.h);
  const tail = { paddingBottom: tailOf(lines) * (fits[lines.length - 1]?.size || 0) };

  // ——— One loop for everything that moves. It sleeps when nothing does.
  const live = useRef({
    angle: 0, speed: 0, out: { x: 0, v: 0 } as Spring, arm: { x: 0, v: 0 } as Spring,
    act: 'still' as Act, leaving: null as AnyTrack | null,
    lamp: LAMP, lampTo: LAMP, lean: { x: 0, y: 0 }, leanTo: { x: 0, y: 0 }, pointed: false,
    runoutUntil: 0,
    drag: null as null | { at: number; moved: number; seconds: number; sent: number },
    frame: 0, last: 0,
  }).current;
  const facts = useRef({ playing, track, R, cx, cy, S, left, top });
  facts.current = { playing, track, R, cx, cy, S, left, top };

  const go = useCallback((next: Act) => { live.act = next; setAct(next); }, [live]);

  const seconds = useCallback(() => {
    const { positionMs, durationMs, currentTrack } = store.getState().playback;
    const mine = currentTrack && facts.current.track && currentTrack.id === facts.current.track.id;
    return { position: live.drag ? live.drag.seconds : mine ? positionMs / 1000 : 0, duration: mine ? durationMs / 1000 : 0 };
  }, [store, live]);

  const radiusNow = useCallback(() => {
    const { track: on } = facts.current;
    if (!on) return 0.95;
    if (performance.now() < live.runoutUntil) return LAST_GROOVE;
    const { position, duration } = seconds();
    return needleRadius(on, duration ? position / duration : 0);
  }, [live, seconds]);

  const place = useCallback(() => {
    const f = facts.current;
    if (!f.S || !discBox.current) return;
    const { x: dx, y: dy } = live.lean;
    const shift = (f.S / 2) * live.out.x;
    if (record.current) record.current.style.transform = `translate3d(${dx}px,${dy}px,0)`;
    discBox.current.style.transform = `translate3d(${shift}px,0,0)`;
    if (vinyl.current) vinyl.current.draw(live.angle, live.lamp);
    else if (discCanvas.current) discCanvas.current.style.transform = `rotate(${live.angle}rad)`;
    ring.current?.setAttribute('r', String(radiusNow() * 50));
    if (arm.current) arm.current.style.transform = `translate3d(${dx}px,${dy}px,0) rotate(${live.arm.x}rad)`;
    if (front.current) {
      // The letters in front exist only where the record is. Outside it they would double the ones behind.
      const x = f.cx + shift + dx, y = f.cy + dy, r = f.R - 0.5;
      front.current.style.clipPath =
        `path("M${f.left + dx} ${f.top + dy}h${f.S}v${f.S}h${-f.S}z M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z")`;
    }
  }, [live, radiusNow]);

  /** A real arm: fixed length, fixed pivot, and an angle that puts the needle on the groove. */
  const armGeometry = useMemo(() => {
    // Measured from the middle of the disc when it is all the way out, which is the edge of the sleeve.
    const px = R * PIVOT.x, py = R * PIVOT.y;
    const D = Math.hypot(px, py), L = R * 1.25;
    const toCentre = Math.atan2(-py, -px);
    const angleAt = (radius: number) => {
      const r = radius * R;
      return toCentre - Math.acos(Math.min(1, Math.max(-1, (L * L + D * D - r * r) / (2 * L * D))));
    };
    return { x: cx + S / 2 + px, y: cy + py, L, angleAt, parked: angleAt(1) - 0.2 };
  }, [S, R, cx, cy]);
  const armRef = useRef(armGeometry);
  armRef.current = armGeometry;

  /** The disc is home. Send the old sleeve back to the crate and fetch the new one. */
  const takeOff = useCallback(() => {
    const { track: arriving, S: s, left: x, top: y } = facts.current;
    const stage = box.current?.getBoundingClientRect();
    if (!arriving || !stage || !s) { go('still'); return; }
    drawRef.current();
    const from = spineOf(arriving.id);
    const to = live.leaving && spineOf(live.leaving.id);
    if (!from && !to) { go('still'); return; } // nowhere to come from: the covers cross over in place
    setTrip({ leaving: live.leaving, arriving, sleeve: { x: stage.left + x + live.lean.x, y: stage.top + y + live.lean.y, w: s, h: s }, from, to });
    setPrevious(null);
    go('flying');
  }, [go, live]);

  const step = useCallback((now: number) => {
    const f = facts.current;
    const dt = Math.min(0.05, (now - live.last) / 1000 || 0.016);
    live.last = now;
    const riding = now < live.runoutUntil;
    const spinning = f.playing || riding;
    const active = spinning || !!live.drag;

    const outTarget = live.act !== 'still' || !f.track ? 0 : active ? 1 : PEEK;
    settle(live.out, outTarget, OUT_SPRING, dt);
    if (live.act === 'returning' && live.out.x < 0.08) takeOff();

    const down = active && live.act === 'still' && live.out.x > 0.85;
    const armTarget = down && f.track ? armRef.current.angleAt(radiusNow()) : armRef.current.parked;
    settle(live.arm, armTarget, ARM_SPRING, dt);

    // The motor has weight: it takes a moment to reach speed and a moment to stop.
    live.speed += ((spinning && !live.drag ? TURN : 0) - live.speed) * (1 - Math.exp(-5 * dt));
    if (Math.abs(live.speed) < 0.01 && !spinning) live.speed = 0;
    if (!live.drag) live.angle += live.speed * dt;

    // With no hand to follow, the lamp swings a little by itself while the music plays.
    const lampTo = live.pointed ? live.lampTo : spinning ? LAMP + 0.4 * Math.sin(now / 2600) : LAMP;
    live.lamp = ease(live.lamp, arc(live.lamp, lampTo), 5, dt);
    live.lean.x = ease(live.lean.x, live.leanTo.x, 4, dt);
    live.lean.y = ease(live.lean.y, live.leanTo.y, 4, dt);

    place();
    const settled = live.act !== 'returning' && live.out.x === outTarget && live.arm.x === armTarget
      && live.lamp === arc(live.lamp, lampTo) && live.lean.x === live.leanTo.x && live.lean.y === live.leanTo.y;
    live.frame = active || live.speed || !settled ? requestAnimationFrame(step) : 0;
  }, [live, place, radiusNow, takeOff]);

  const wake = useCallback(() => {
    if (prefersReducedMotion()) {
      const f = facts.current;
      live.out.x = f.track ? (f.playing || live.drag ? 1 : PEEK) : 0;
      live.arm.x = f.playing && f.track ? armRef.current.angleAt(radiusNow()) : armRef.current.parked;
      place();
      return;
    }
    if (!live.frame) { live.last = performance.now(); live.frame = requestAnimationFrame(step); }
  }, [live, place, radiusNow, step]);

  const draw = () => {
    if (!track || !discCanvas.current || side <= 0) return;
    if (vinyl.current) vinyl.current.press(track, tokens, side);
    else drawDisc(discCanvas.current, track, tokens, side);
  };
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useLayoutEffect(() => {
    vinyl.current = discCanvas.current && createVinyl(discCanvas.current);
    drawRef.current();
    return () => { vinyl.current?.dispose(); vinyl.current = null; };
  }, []);

  // A new record. The old disc goes home first, so its label is never swapped in plain sight.
  useLayoutEffect(() => {
    const before = lastTrack.current;
    const fresh = !opened.current;
    opened.current = true;
    lastTrack.current = track;
    if (before?.id === track?.id) return;
    setTurned(false);
    live.runoutUntil = 0;
    // Coming back to this page with a record on, it is already standing here.
    if (!track || fresh || prefersReducedMotion()) {
      setPrevious(null);
      go('still');
      drawRef.current();
    } else {
      // Overtaken in the air: the one that never landed is simply gone.
      live.leaving = live.act === 'flying' ? null : before;
      setPrevious(before);
      setTrip(null);
      go('returning');
    }
    wake();
  }, [track, live, wake, go]);

  useEffect(() => { if (live.act === 'still') drawRef.current(); }, [tokens, side, live]);
  useEffect(() => { document.fonts?.ready.then(() => { if (live.act === 'still') drawRef.current(); }); }, [live]);
  useLayoutEffect(() => { live.arm.x = armGeometry.parked; place(); wake(); }, [armGeometry, live, place, wake]);
  useEffect(() => { wake(); }, [playing, act, wake]);
  useEffect(() => {
    live.runoutUntil = ended && track && isFull(track) ? performance.now() + RUNOUT_TURNS * TURN_MS : 0;
    wake();
  }, [ended, live, wake]); // the moment it ends, not when the record changes
  // While it rests, a seek from the bar still has to move the ring.
  useEffect(() => store.subscribe(() => { if (!live.frame) place(); }), [store, live, place]);
  useEffect(() => () => { cancelAnimationFrame(live.frame); live.frame = 0; }, [live]);

  // The cover crosses over on the same number as the sound, when it is not flying in.
  useEffect(() => crossfade.on('change', p => { if (p >= 1 && live.act === 'still') setPrevious(null); }), [live]);

  // ——— The lamp follows the pointer, and the record leans a little after it.
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || prefersReducedMotion()) return undefined;
    const follow = (event: PointerEvent) => {
      const f = facts.current;
      const stage = box.current?.getBoundingClientRect();
      if (!stage || !f.S) return;
      const x = event.clientX - stage.left - f.cx - (f.S / 2) * live.out.x;
      const y = event.clientY - stage.top - f.cy;
      live.pointed = true;
      live.lampTo = Math.atan2(y, x);
      live.leanTo = {
        x: Math.max(-1, Math.min(1, (event.clientX / window.innerWidth) * 2 - 1)) * DRIFT.x,
        y: Math.max(-1, Math.min(1, (event.clientY / window.innerHeight) * 2 - 1)) * DRIFT.y,
      };
      wake();
    };
    const leave = () => { live.pointed = false; live.leanTo = { x: 0, y: 0 }; wake(); };
    window.addEventListener('pointermove', follow, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => { window.removeEventListener('pointermove', follow); document.documentElement.removeEventListener('pointerleave', leave); };
  }, [live, wake]);

  // ——— Turning the record by hand moves through the song.
  const angleOf = (event: React.PointerEvent) => {
    const r = discBox.current!.getBoundingClientRect();
    return Math.atan2(event.clientY - r.top - r.height / 2, event.clientX - r.left - r.width / 2);
  };
  const onDown = (event: React.PointerEvent) => {
    if (event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    live.drag = { at: angleOf(event), moved: 0, seconds: seconds().position, sent: 0 };
    wake();
  };
  const onMove = (event: React.PointerEvent) => {
    const { drag } = live;
    if (!drag) return;
    const at = angleOf(event);
    let d = at - drag.at;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    drag.at = at;
    drag.moved += Math.abs(d);
    const { duration } = seconds();
    if (!duration) return;
    live.angle += d;
    const perTurn = Math.min(20, Math.max(2, duration / 14));
    drag.seconds = Math.min(duration - 0.5, Math.max(0, drag.seconds + (d / (2 * Math.PI)) * perTurn));
    if (drag.moved > 0.05 && performance.now() - drag.sent > 140) { drag.sent = performance.now(); seek(drag.seconds * 1000); }
    place();
  };
  const onUp = (event: React.PointerEvent) => {
    const { drag } = live;
    if (!drag) return;
    live.drag = null;
    if (event.type === 'pointerup' && drag.moved <= 0.05) onToggle();
    else if (drag.moved > 0.05) { seek(drag.seconds * 1000); learnt(); }
    wake();
  };

  const poster = (layer: 'back' | 'front') => lines.map((line, i) => (
    <span
      key={`${i}-${line}`}
      className={`stage__line stage__line--${lines.length === 1 ? 'only' : i === 0 ? 'first' : i === lines.length - 1 ? 'last' : 'middle'}`}
      style={fits[i] ? { fontSize: fits[i].size, fontStretch: `${fits[i].stretch}%`, lineHeight: LINE_HEIGHT, animationDelay: `${i * 70}ms` } : { visibility: 'hidden' }}
    >
      <span className={layer === 'back' ? 'stage__ink' : undefined} style={{ animationDelay: `${i * 70}ms` }}>{line}</span>
    </span>
  ));

  const name = track ? `${track.name} by ${track.artist}` : waiting;
  const under = act === 'returning' ? previous : null;
  return (
    <div
      className="stage" ref={box} style={{ ['--s' as any]: `${S}px` }}
      data-loading={loading || !track || ended || undefined} data-turned={turned || undefined} data-empty={!track || undefined} data-act={act} data-bare={(act === 'returning' && !previous) || undefined}
    >
      <h1 className="sr">{name}</h1>
      <span className="stage__ruler" ref={ruler} aria-hidden="true" />
      <div className="stage__poster" aria-hidden="true" key={`back-${main}`} style={tail}>{poster('back')}</div>
      {!track && earned !== undefined && (
        <div className="stage__poster stage__poster--earned" aria-hidden="true" style={{ ...tail, clipPath: `inset(-20% ${(1 - earned) * 100}% -20% 0)` }}>{poster('front')}</div>
      )}

      <div className="stage__record" ref={record} style={{ left, top, width: S, height: S, visibility: S > 0 ? 'visible' : 'hidden' }}>
        <div
          className="stage__disc"
          ref={discBox}
          style={{ width: side, height: side, left: (S - side) / 2, top: (S - side) / 2 }}
          onPointerDown={track ? onDown : undefined}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-hidden="true"
        >
          <canvas ref={discCanvas} />
          <svg viewBox="0 0 100 100"><circle ref={ring} cx="50" cy="50" r="47.5" /></svg>
        </div>

        <div className="stage__sleeve">
          <button
            type="button"
            className="stage__face stage__face--front"
            onClick={() => { if (track) { setTurned(true); learnt(); } }}
            aria-expanded={turned}
            aria-label={track ? `Turn the sleeve over. ${isFull(track) ? 'Full song, grooved to the middle.' : 'Preview, grooved only at the edge.'}` : 'Empty sleeve'}
            disabled={!track}
            tabIndex={turned ? -1 : 0}
          >
            <motion.span
              className="stage__cover"
              layoutId={shared ? 'cover' : undefined}
              transition={{ layout: { duration: 0.42, ease: [0.2, 0.8, 0.2, 1] } }}
            >
              {under ? <Cover record={under} size={S} eager /> : (
                <>
                  {previous && <Cover record={previous} size={S} eager />}
                  {track && (
                    <motion.span key={track.id} className="stage__cover-in" style={{ opacity: previous ? crossfade : 1 }}>
                      <Cover record={track} size={S} eager />
                    </motion.span>
                  )}
                </>
              )}
            </motion.span>
          </button>
          <div className="stage__face stage__face--back" aria-hidden={!turned}>
            {track && turned && <SleeveNotes track={track} side={S} onClose={() => setTurned(false)} />}
          </div>
        </div>
      </div>

      <div className="stage__front" ref={front} aria-hidden="true">
        <div className="stage__poster stage__poster--casing" style={tail}>{poster('front')}</div>
        <div className="stage__poster stage__poster--line" style={tail}>{poster('front')}</div>
      </div>
      <div className="stage__arm" ref={arm} style={{ left: armGeometry.x, top: armGeometry.y, width: Math.max(0, armGeometry.L) }} aria-hidden="true"><i /></div>

      {act === 'flying' && trip && (
        <>
          {trip.leaving && <Flight key={`out-${trip.leaving.id}`} way="out" record={trip.leaving} sleeve={trip.sleeve} spine={trip.to} />}
          <Flight key={`in-${trip.arriving.id}`} way="in" record={trip.arriving} sleeve={trip.sleeve} spine={trip.from} onLanded={() => { setTrip(null); go('still'); }} />
        </>
      )}
    </div>
  );
};

export default Stage;
