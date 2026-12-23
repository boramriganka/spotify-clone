import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useDragControls, useMotionValue, useMotionValueEvent, useTransform } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { useDeck } from '../../hooks/useDeck';
import { prefersReducedMotion } from '../../hooks/useMedia';
import { usePosition } from '../../core/player/usePlaybackController';
import Cover from '../Cover/Cover';
import Deck from '../PlayerBar/Deck';
import { Caption } from '../PlayerBar/PlayerBar';
import Stage from '../Stage/Stage';
import './PlayerSheet.scss';

const MINI = 68;
const THUMB = { x: 16, y: 10, side: 48 };
const SPRING = { type: 'spring' as const, stiffness: 320, damping: 34 };

const MiniLine: React.FC = () => {
  const { position, duration } = usePosition();
  return <i className="sheet__line" style={{ transform: `scaleX(${duration ? position / duration : 0})` }} />;
};

/**
 * One sheet, dragged by one number. Mini player at one end, full player at the other, and it can be
 * caught anywhere between. The cover is a single object that grows with the hand.
 */
const PlayerSheet: React.FC = () => {
  const { track, isCued, staged, status, wantsPlay, toggle } = useDeck();
  const { pathname } = useLocation();
  const sheet = useRef<HTMLElement>(null);
  const [height, setHeight] = useState(window.innerHeight);
  const [state, setState] = useState<'mini' | 'moving' | 'full'>('mini');
  const present = !!track && !isCued;
  const range = height - MINI;
  const y = useMotionValue(range);
  const controls = useDragControls();
  const body = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [target, setTarget] = useState<{ x: number; y: number; side: number } | null>(null);
  const wantsFull = useRef(false);
  // Held here because the motion value forgets its animation when one replaces another, and then cannot stop it.
  const flight = useRef<{ stop: () => void } | null>(null);
  const dragged = useRef(false);

  const open = useTransform(y, [range, 0], [0, 1]);
  const miniOpacity = useTransform(open, [0, 0.25], [1, 0]);
  const fullOpacity = useTransform(open, [0.2, 0.7], [0, 1]);
  const to = target || { x: THUMB.x, y: THUMB.y, side: THUMB.side };
  const coverX = useTransform(open, [0, 1], [THUMB.x, to.x]);
  const coverY = useTransform(open, [0, 1], [THUMB.y, to.y]);
  const coverScale = useTransform(open, [0, 1], [THUMB.side / to.side, 1]);

  const go = useCallback((full: boolean, velocity = 0) => {
    wantsFull.current = full;
    const end = full ? 0 : range;
    flight.current?.stop();
    if (prefersReducedMotion()) y.set(end);
    else flight.current = animate(y, end, { ...SPRING, velocity });
  }, [range, y]);

  useMotionValueEvent(y, 'change', value => {
    const next = value <= 0.5 ? 'full' : value >= range - 0.5 ? 'mini' : 'moving';
    setState(was => (was === next ? was : next));
  });

  useEffect(() => {
    if (!sheet.current) return undefined;
    const el = sheet.current;
    const watch = new ResizeObserver(() => setHeight(el.offsetHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, [present]);
  useEffect(() => { flight.current?.stop(); y.set(wantsFull.current ? 0 : range); }, [range, y]);
  useEffect(() => { go(false); }, [pathname]); // only a new page folds it away

  // Where the sleeve will stand once the sheet is open.
  const shown = state !== 'mini';
  useLayoutEffect(() => {
    if (!shown || !body.current) return undefined;
    const measure = () => {
      const record = body.current?.querySelector<HTMLElement>('.stage__record');
      const stage = record?.parentElement;
      if (!record || !stage || !record.offsetWidth) return;
      const wrap = stage.parentElement as HTMLElement;
      setTarget({ x: record.offsetLeft + wrap.offsetLeft, y: record.offsetTop + wrap.offsetTop, side: record.offsetWidth });
    };
    measure();
    const frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [shown, height]);

  useEffect(() => {
    if (state !== 'full') return undefined;
    document.documentElement.style.overflow = 'hidden';
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') go(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.documentElement.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [state, go]);

  if (!present || !track) return null;

  const grab = (event: React.PointerEvent) => {
    if ((event.target as HTMLElement).closest('button, a')) return;
    flight.current?.stop();
    dragged.current = false;
    controls.start(event);
  };

  return (
    <motion.section
      className="sheet"
      aria-label="Player"
      ref={sheet}
      style={{ y }}
      drag="y"
      dragControls={controls}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: range }}
      dragElastic={0.04}
      dragMomentum={false}
      onDragStart={() => { dragged.current = true; }}
      onDragEnd={(_, info) => go(y.get() + info.velocity.y * 0.18 < range / 2, info.velocity.y)}
    >
      {shown && (
        <motion.div className="sheet__full" style={{ opacity: fullOpacity }} data-flying={state === 'moving' || undefined} ref={body}>
          <div className="sheet__head" onPointerDown={grab}>
            <button type="button" className="link" ref={closeButton} onClick={() => go(false)}>Close</button>
          </div>
          <div className="sheet__stage">
            <Stage track={staged || track} waiting="" playing={status === 'playing'} loading={status === 'loading' && staged?.id === track.id} onToggle={toggle} />
          </div>
          <Deck />
        </motion.div>
      )}
      <motion.div
        className="sheet__mini"
        style={{ opacity: miniOpacity, pointerEvents: state === 'full' ? 'none' : 'auto' }}
        onPointerDown={grab}
        onClick={e => { if (!dragged.current && !(e.target as HTMLElement).closest('button, a')) go(true); }}
        {...(state === 'full' ? { inert: '' } as any : {})}
      >
        <MiniLine />
        <Caption plain />
        <button type="button" className="b" onClick={toggle}>{wantsPlay ? 'Pause' : 'Play'}</button>
        <button type="button" className="sr" onClick={() => go(true)}>Open the player</button>
      </motion.div>
      {state !== 'full' && (
        <motion.div className="sheet__cover" style={{ x: coverX, y: coverY, scale: coverScale, width: to.side, height: to.side }}>
          <Cover record={staged || track} size={to.side} eager />
        </motion.div>
      )}
    </motion.section>
  );
};

export default PlayerSheet;
