import { RefObject, useLayoutEffect, useState } from 'react';
import { MAX_STRETCH, MIN_STRETCH, stretchFor } from '../../utils/poster';

export interface Fit { size: number; stretch: number }

export const LINE_HEIGHT = 0.8;

/** What hangs under the last line when it has a tail, in ems. It must not hang into the room below. */
export const tailOf = (lines: string[]) => (/[gjpqy,;()|]/.test(lines[lines.length - 1] || '') ? 0.15 : 0);

/**
 * Set each line as large as the box allows: as wide as the wall if it can be, otherwise as tall as
 * its share. When height is what stops it, it takes a wider cut of the typeface to use the room.
 */
export const usePosterFit = (ruler: RefObject<HTMLElement>, lines: string[], width: number, height: number): Fit[] => {
  const [fits, setFits] = useState<Fit[]>([]);
  const key = lines.join('\n');

  useLayoutEffect(() => {
    const el = ruler.current;
    if (!el || !width || !height) return undefined;
    let live = true;
    const measure = () => {
      if (!live) return;
      const at100 = (text: string, stretch: number) => {
        el.style.fontStretch = `${stretch}%`;
        el.textContent = text;
        return el.getBoundingClientRect().width || 1;
      };
      const tallest = height / (lines.length * LINE_HEIGHT + tailOf(lines));
      setFits(lines.map(line => {
        let stretch = stretchFor(line);
        let natural = at100(line, stretch);
        if ((width / natural) * 100 > tallest) {
          stretch = Math.min(MAX_STRETCH, Math.max(MIN_STRETCH, Math.round(stretch * ((width / tallest) * 100) / natural)));
          natural = at100(line, stretch);
        }
        return { size: Math.floor(Math.min(tallest, (width / natural) * 100)), stretch };
      }));
      el.textContent = '';
    };
    measure();
    document.fonts?.ready.then(measure);
    return () => { live = false; };
  }, [key, width, height]); // the key stands for the lines

  return fits;
};
