import React, { useEffect, useMemo, useState } from 'react';
import { coverAt, seedOf } from '../../utils/covers';
import { fallbackTokens } from '../../core/color/usePalette';
import { toVars } from '../../core/color/palette';
import './Cover.scss';

interface CoverProps {
  record: { id: string; name: string; image?: string | null; artwork?: string | null };
  /** CSS pixels it is shown at. The address asks for that size and no more. */
  size: number;
  alt?: string;
  eager?: boolean;
}

/** A plain drawn sleeve for records that came without one. Same record, same drawing. */
const DrawnSleeve: React.FC<{ record: CoverProps['record'] }> = ({ record }) => {
  const seed = seedOf(record.id + record.name);
  const vars = useMemo(() => toVars(fallbackTokens(record)), [record]);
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
  const original = record.image || record.artwork || null;
  const sized = coverAt(original, size);
  const [failed, setFailed] = useState(0);
  useEffect(() => setFailed(0), [original]);

  // First the right size, then whatever the provider gave us, then our own drawing.
  const src = failed === 0 ? sized : failed === 1 && sized !== original ? original : null;
  return (
    <span className="cover">
      {src
        ? <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} {...(eager ? { fetchpriority: 'high' } as any : {})} onError={() => setFailed(n => n + 1)} />
        : <><DrawnSleeve record={record} />{alt && <span className="sr">{alt}</span>}</>}
    </span>
  );
};

export default Cover;
