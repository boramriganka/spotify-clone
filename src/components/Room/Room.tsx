import React, { useEffect, useRef } from 'react';
import { animate } from 'framer-motion';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { LIGHTS_UP_MS, crossfade } from '../../core/player/crossfade';
import { DARK_ROOM, Tokens, isLight, mixTokens, toVars } from '../../core/color/palette';
import { loadTokens } from '../../core/color/usePalette';
import { prefersReducedMotion } from '../../hooks/useMedia';

const paint = (tokens: Tokens) => {
  const root = document.documentElement;
  const vars = toVars(tokens);
  Object.keys(vars).forEach(name => root.style.setProperty(name, vars[name]));
  root.style.colorScheme = isLight(tokens) ? 'light' : 'dark';
};

/**
 * Paints the whole interface in the colours of the record on the stage. It draws nothing itself:
 * it reads the crossfade number and sets the tokens on the root.
 */
const Room: React.FC = () => {
  const onAir = useSelector((state: RootState) => state.playback.onAir);
  const shown = useRef<Tokens>(DARK_ROOM);
  const from = useRef<Tokens>(DARK_ROOM);
  const to = useRef<Tokens>(DARK_ROOM);
  const base = useRef(0);
  const last = useRef(1);

  useEffect(() => crossfade.on('change', p => {
    if (p < last.current) { from.current = shown.current; base.current = p; }
    last.current = p;
    if (prefersReducedMotion() || shown.current === to.current) return;
    const span = 1 - base.current;
    shown.current = mixTokens(from.current, to.current, span > 0 ? (p - base.current) / span : 1);
    paint(shown.current);
  }), []);

  useEffect(() => {
    let live = true;
    let own: { stop: () => void } | null = null;
    const enter = (target: Tokens) => {
      if (!live) return;
      from.current = shown.current;
      to.current = target;
      base.current = last.current;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', toVars(target)['--ground']);
      if (prefersReducedMotion()) {
        shown.current = target;
        paint(target);
      } else if (last.current >= 1) {
        // The cover answered after the crossfade was over, so there is no number left to follow.
        own = animate(0, 1, {
          duration: LIGHTS_UP_MS / 1000,
          ease: 'linear',
          onUpdate: t => { shown.current = mixTokens(from.current, target, t); paint(shown.current); },
        });
      }
    };
    if (onAir) loadTokens(onAir).then(enter); else enter(DARK_ROOM);
    return () => { live = false; own?.stop(); };
  }, [onAir]);

  return null;
};

export default Room;
