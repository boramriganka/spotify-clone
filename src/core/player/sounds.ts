/**
 * The machine, not the music: a needle coming down, and the last groove going round.
 * Made here from noise and a low sine, so there is nothing to download. Never laid over a song.
 */
let context: AudioContext | null = null;
let hiss: AudioBuffer | null = null;

/** Browsers only allow sound after a touch. Called from the first one. */
export const wakeSounds = () => {
  const Context = window.AudioContext || (window as any).webkitAudioContext;
  if (!Context) return;
  if (!context) {
    context = new Context();
    hiss = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = hiss.getChannelData(0);
    // Dust: mostly nothing, now and then a click.
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (Math.random() < 0.0016 ? 1 : 0.018);
  }
  if (context.state === 'suspended') context.resume().catch(() => {});
};

const thump = (at: number, frequency: number, length: number, level: number) => {
  const oscillator = context!.createOscillator();
  const gain = context!.createGain();
  oscillator.frequency.setValueAtTime(frequency, at);
  oscillator.frequency.exponentialRampToValueAtTime(frequency / 2, at + length);
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(gain).connect(context!.destination);
  oscillator.start(at);
  oscillator.stop(at + length);
};

const dust = (at: number, length: number, level: number) => {
  const source = context!.createBufferSource();
  const filter = context!.createBiquadFilter();
  const gain = context!.createGain();
  source.buffer = hiss;
  filter.type = 'highpass';
  filter.frequency.value = 900;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.03);
  gain.gain.linearRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(context!.destination);
  source.start(at, Math.random() * 0.4, length);
};

const ready = (volume: number) => !!context && context.state === 'running' && volume > 0;

export const needleDown = (volume: number) => {
  if (!ready(volume)) return;
  const now = context!.currentTime;
  thump(now, 90, 0.14, 0.22 * volume);
  dust(now + 0.02, 0.5, 0.5 * volume);
};

/** One turn of the runout: the needle meets the end of the groove and is sent round again. */
export const runoutTurn = (volume: number) => {
  if (!ready(volume)) return;
  const now = context!.currentTime;
  dust(now, 0.9, 0.35 * volume);
  thump(now + 0.05, 62, 0.1, 0.16 * volume);
  thump(now + 0.21, 54, 0.09, 0.09 * volume);
};
