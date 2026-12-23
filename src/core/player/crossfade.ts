import { motionValue } from 'framer-motion';

/**
 * The one number. 0 when a record starts to take over, 1 when it has the room to itself.
 * AudioEngine writes it. Sound, colour and cover all read it, so they always arrive together.
 */
export const crossfade = motionValue(1);

/** With nothing playing there is no overlap to match, so the lights come up in this long. */
export const LIGHTS_UP_MS = 900;

let settle: () => void = () => {};

export const runCrossfade = (ms: number, step?: (p: number) => void, done?: () => void) => {
  settle(); // Interruptible: whoever was fading out is let go, and the new one starts from what is on screen.
  let live = true;
  let frame = 0;
  const start = performance.now();

  const end = () => {
    if (!live) return;
    live = false;
    window.clearInterval(timer);
    cancelAnimationFrame(frame);
    done?.();
  };
  const tick = () => {
    if (!live) return;
    const p = ms > 0 ? Math.min(1, (performance.now() - start) / ms) : 1;
    crossfade.set(p);
    step?.(p);
    if (p >= 1) end();
  };
  const draw = () => { tick(); if (live) frame = requestAnimationFrame(draw); };

  settle = end;
  crossfade.set(0);
  step?.(0);
  // Frames stop in a hidden tab. The sound must not.
  const timer = window.setInterval(tick, 100);
  frame = requestAnimationFrame(draw);

  /** Jump to the end now, for example because somebody pressed pause. */
  return () => { if (!live) return; crossfade.set(1); step?.(1); end(); };
};
