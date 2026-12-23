import React, { useEffect, useRef } from 'react';
import { usePalette } from '../../core/color/usePalette';
import { toVars } from '../../core/color/palette';
import { AnyTrack, heardSeconds, isFull } from '../../utils/track';
import { splitTitle } from '../../utils/tidyTitle';
import { clock } from '../../utils/time';
import './Crate.scss';

interface SpineProps { track: AnyTrack; active: boolean; onPick: () => void }

// Width is time. A four-minute song is about four times as wide as one minute of it, inside the
// limits of what can be read and what can be touched.
const PX_PER_SECOND = 0.95;
const widthOf = (track: AnyTrack) => (isFull(track) ? Math.min(360, Math.max(150, (heardSeconds(track) || 200) * PX_PER_SECOND)) : 46);

const Spine: React.FC<SpineProps> = ({ track, active, onPick }) => {
  const tokens = usePalette(track)!;
  const full = isFull(track);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = button.current;
    const strip = el?.closest<HTMLElement>('.crate');
    if (!active || !el || !strip) return;
    const from = el.offsetLeft, to = from + el.offsetWidth;
    if (from < strip.scrollLeft || to > strip.scrollLeft + strip.clientWidth) {
      strip.scrollTo({ left: Math.max(0, from - strip.clientWidth / 3), behavior: 'smooth' });
    }
  }, [active]);

  return (
    <li>
      <button
        ref={button}
        type="button"
        className={`spine ${full ? '' : 'spine--thin'}`}
        style={{ ...toVars(tokens), width: widthOf(track) } as React.CSSProperties}
        aria-pressed={active}
        aria-label={`${track.name} by ${track.artist}. ${full ? `Full song, ${clock(heardSeconds(track))}` : 'Preview'}`}
        title={full ? undefined : `${track.name} by ${track.artist}. Preview`}
        onClick={onPick}
      >
        <b>{splitTitle(track.name).main}</b>
        {full && <span>{track.artist}</span>}
      </button>
    </li>
  );
};

interface CrateProps { tracks: AnyTrack[]; activeId?: string; label: string; onPick: (track: AnyTrack) => void }

/** Records on edge. Full songs are wide, previews are slivers, so the difference is seen before it is read. */
const Crate: React.FC<CrateProps> = ({ tracks, activeId, label, onPick }) => (
  <div className="crate">
    <ul aria-label={label}>
      {tracks.map(track => <Spine key={track.id} track={track} active={track.id === activeId} onPick={() => onPick(track)} />)}
    </ul>
  </div>
);

export default Crate;
