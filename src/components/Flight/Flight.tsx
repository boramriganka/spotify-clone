import React, { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnyTrack } from '../../utils/track';
import Cover from '../Cover/Cover';
import './Flight.scss';

export interface Rect { x: number; y: number; w: number; h: number }

interface FlightProps {
  record: AnyTrack;
  /** Where it stands on the stage. */
  sleeve: Rect;
  /** Its place in the crate, or null when that is not on screen. */
  spine: Rect | null;
  way: 'in' | 'out';
  onLanded?: () => void;
}

export const OUT_MS = 380;
export const IN_MS = 620;

/** Uniform scale and a crop, so the art is never squashed on its way to being a spine. */
const asSpine = (sleeve: Rect, spine: Rect) => {
  const S = sleeve.w;
  const scale = Math.max(spine.w, spine.h) / S;
  const x = spine.x + spine.w / 2 - (sleeve.x + S / 2);
  const y = spine.y + spine.h / 2 - (sleeve.y + S / 2);
  const cropX = Math.max(0, (S - spine.w / scale) / 2);
  const cropY = Math.max(0, (S - spine.h / scale) / 2);
  return { transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`, clipPath: `inset(${cropY}px ${cropX}px)`, x, y, scale };
};

/** One sleeve on its way between the crate and the stage. */
const Flight: React.FC<FlightProps> = ({ record, sleeve, spine, way, onLanded }) => {
  const box = useRef<HTMLDivElement>(null);
  const landed = useRef(onLanded);
  landed.current = onLanded;

  useLayoutEffect(() => {
    const el = box.current!;
    const here = { transform: 'translate3d(0, 0, 0) scale(1)', clipPath: 'inset(0px 0px)' };
    let frames: Keyframe[];
    if (spine) {
      const there = asSpine(sleeve, spine);
      // Pulled straight up out of the crate first, then over to the stage. You cannot take a record out sideways.
      const lifted = { transform: `translate3d(${there.x}px, ${there.y - spine.h * 0.9}px, 0) scale(${there.scale})`, clipPath: there.clipPath, offset: 0.24 };
      const down = { transform: there.transform, clipPath: there.clipPath };
      frames = way === 'in' ? [down, lifted, here] : [{ ...here, opacity: 1 }, { ...lifted, offset: 0.72, opacity: 1 }, { ...down, opacity: 1, offset: 0.94 }, { ...down, opacity: 0 }];
    } else {
      const away = { transform: 'translate3d(0, 60%, 0) scale(0.9)', clipPath: 'inset(0px 0px)', opacity: 0 };
      frames = way === 'in' ? [away, { ...here, opacity: 1 }] : [{ ...here, opacity: 1 }, away];
    }
    const flight = el.animate(frames, { duration: way === 'in' ? IN_MS : OUT_MS, easing: way === 'in' ? 'cubic-bezier(.3,.7,.1,1)' : 'cubic-bezier(.6,0,.6,1)', fill: 'both' });
    flight.onfinish = () => landed.current?.();
    return () => { flight.onfinish = null; flight.cancel(); };
  }, []); // one flight, planned at take-off

  return createPortal(
    <div className={`flight flight--${way}`} ref={box} style={{ left: sleeve.x, top: sleeve.y, width: sleeve.w, height: sleeve.h }} aria-hidden="true">
      <Cover record={record} size={sleeve.w} eager />
    </div>,
    document.body,
  );
};

export const spineOf = (id: string): Rect | null => {
  const el = document.querySelector<HTMLElement>(`[data-spine="${CSS.escape(id)}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const seen = r.right > 20 && r.left < window.innerWidth - 20 && r.top < window.innerHeight && r.bottom > 0;
  return seen ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
};

export default Flight;
