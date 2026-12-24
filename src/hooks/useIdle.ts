import { useEffect, useState } from 'react';

const SIGNS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'focusin', 'scroll'];

/** True once nobody has touched anything for a while. Any sign of life ends it at once. */
export const useIdle = (after: number, watching: boolean) => {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!watching) { setIdle(false); return undefined; }
    let timer = 0;
    let at = { x: -1, y: -1 };
    const arm = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setIdle(true), after); };
    const sign = (event: Event) => {
      if (event.type === 'pointermove') {
        // Browsers send a move when the page changes under a still pointer. That is not a person.
        const { clientX: x, clientY: y } = event as PointerEvent;
        if (Math.abs(x - at.x) + Math.abs(y - at.y) < 3) return;
        at = { x, y };
      }
      setIdle(false);
      arm();
    };
    SIGNS.forEach(name => window.addEventListener(name, sign, { passive: true, capture: true }));
    arm();
    return () => { window.clearTimeout(timer); SIGNS.forEach(name => window.removeEventListener(name, sign, { capture: true })); };
  }, [after, watching]);
  return idle;
};
