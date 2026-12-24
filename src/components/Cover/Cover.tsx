import React, { useEffect, useMemo, useRef, useState } from 'react';
import { coverSources, seedOf } from '../../utils/covers';
import { fallbackTokens, peekTokens } from '../../core/color/usePalette';
import { toVars } from '../../core/color/palette';
import './Cover.scss';

interface CoverProps {
  record: { id: string; name: string; image?: string | null; artwork?: string | null; mirrors?: string[] };
  /** CSS pixels it is shown at. The address asks for that size and no more. */
  size: number;
  alt?: string;
  eager?: boolean;
}

const PATIENCE_MS = 6000;

/** A plain drawn sleeve for records that came without one. Same record, same drawing. */
const DrawnSleeve: React.FC<{ record: CoverProps['record'] }> = ({ record }) => {
  const seed = seedOf(record.id + record.name);
  const vars = useMemo(() => toVars(peekTokens(record) || fallbackTokens(record)), [record]);
  const r = 18 + (seed % 14);
  const x = 30 + ((seed >>> 4) % 40);
  const y = 28 + ((seed >>> 8) % 26);
  const bars = 3 + ((seed >>> 12) % 4);
  return (
    <svg className="cover__drawn" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="100" fill={vars['--ground']} />
      {(seed >>> 16) % 2 ? (
        <circle cx={x} cy={y} r={r} fill={vars['--accent']} />
      ) : (
        <path d={`M0 ${y + r} A ${r * 2} ${r * 2} 0 0 1 ${r * 2} ${y + r * 3} L 0 ${y + r * 3} Z`} fill={vars['--accent']} />
      )}
      {Array.from({ length: bars }, (_, i) => (
        <rect key={i} x="0" width="100" y={66 + i * 6} height={1 + i * 0.7} fill={vars['--ink']} />
      ))}
    </svg>
  );
};

const Cover: React.FC<CoverProps> = ({ record, size, alt = '', eager }) => {
  const key = record.image || record.artwork || '';
  // A few pixels of resizing should not fetch a second copy.
  const bucket = Math.ceil(size / 80) * 80;
  const sources = useMemo(() => coverSources(record, size > 80 ? bucket : size), [key, bucket]);
  const [failed, setFailed] = useState(0);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => setFailed(0), [key]);

  // The right size, then the same picture on another host, then our own drawing.
  const src = sources[failed] || null;
  useEffect(() => {
    // A host that is down often says nothing at all, so try the next one. The last one gets all the time
    // it needs: a slow connection is not a missing cover.
    if (!src || !eager || failed >= sources.length - 1) return undefined;
    const timer = window.setTimeout(() => { if (image.current && !image.current.complete) setFailed(n => n + 1); }, PATIENCE_MS);
    return () => window.clearTimeout(timer);
  }, [src, eager, failed, sources]);
  return (
    <span className="cover">
      {src
        ? <img ref={image} src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} {...(eager ? { fetchpriority: 'high' } as any : {})} onError={() => setFailed(n => n + 1)} />
        : <><DrawnSleeve record={record} />{alt && <span className="sr">{alt}</span>}</>}
    </span>
  );
};

export default Cover;
