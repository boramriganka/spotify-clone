import React, { useEffect, useRef } from 'react';
import { usePosition } from '../../core/player/usePlaybackController';
import { usePalette } from '../../core/color/usePalette';
import { toVars } from '../../core/color/palette';
import { AnyTrack, heardSeconds, isFull } from '../../utils/track';
import { splitTitle } from '../../utils/tidyTitle';
import { clock } from '../../utils/time';
import './Crate.scss';

interface SpineProps { track: AnyTrack; index: number; active: boolean; out: boolean; onPick: () => void }

/** On the spine that is playing, time runs along the top at the same scale as its width. */
const Elapsed: React.FC = () => {
  const { position, duration } = usePosition();
  return <i className="spine__time" style={{ transform: `scaleX(${duration ? Math.min(1, position / duration) : 0})` }} />;
};

// Width is time. A four-minute song is about four times as wide as one minute of it, inside the
// limits of what can be read and what can be touched.
const PX_PER_SECOND = 0.95;
const widthOf = (track: AnyTrack) => (isFull(track) ? Math.min(360, Math.max(150, (heardSeconds(track) || 200) * PX_PER_SECOND)) : 46);

const Spine: React.FC<SpineProps> = ({ track, index, active, out, onPick }) => {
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
        // Out on the deck, its place in the crate is a gap in the colour of the room.
        style={{ ...(out ? {} : toVars(tokens)), width: widthOf(track), '--i': Math.min(index, 14) } as React.CSSProperties}
        data-spine={track.id}
        data-out={out || undefined}
        aria-pressed={active}
        title={full ? undefined : `${track.name} by ${track.artist}. Preview`}
        onClick={onPick}
      >
        <b>{splitTitle(track.name).main}</b>
        <span className="sr"> by </span>
        <span className={full ? undefined : 'sr'}>{track.artist}</span>
        <span className="sr">. {full ? `Full song, ${clock(heardSeconds(track))}` : 'Preview'}</span>
        {active && out && <Elapsed />}
      </button>
    </li>
  );
};

interface CrateProps { tracks: AnyTrack[]; activeId?: string; /** The one standing on the stage. */ outId?: string; label: string; onPick: (track: AnyTrack) => void }

/** Records on edge. Full songs are wide, previews are slivers, so the difference is seen before it is read. */
const Crate: React.FC<CrateProps> = ({ tracks, activeId, outId, label, onPick }) => (
  <div className="crate">
    <ul aria-label={label}>
      {tracks.map((track, i) => <Spine key={track.id} index={i} track={track} active={track.id === activeId} out={track.id === outId} onPick={() => onPick(track)} />)}
    </ul>
  </div>
);

export default Crate;
