import React, { useEffect, useRef, useState } from 'react';
import { usePlaybackActions, usePosition } from '../../core/player/usePlaybackController';
import { clock } from '../../utils/time';

const SETTLE_MS = 120;

const SeekBar: React.FC<{ disabled?: boolean }> = ({ disabled }) => {
  const { position, duration } = usePosition();
  const { seek } = usePlaybackActions();
  const [held, setHeld] = useState<number | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const at = held ?? Math.min(position, duration || position);
  // Show the new place at once, and ask the audio only when the hand has slowed down.
  const move = (value: number) => {
    setHeld(value);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { seek(value * 1000); setHeld(null); }, SETTLE_MS);
  };

  return (
    <input
      type="range"
      className="seek"
      aria-label="Place in the song"
      aria-valuetext={`${clock(at)} of ${clock(duration)}`}
      min={0}
      max={duration || 1}
      step={1}
      value={duration ? at : 0}
      disabled={disabled || !duration}
      style={{ ['--p' as any]: duration ? at / duration : 0 }}
      onChange={e => move(Number(e.target.value))}
    />
  );
};

export const Clock: React.FC = () => {
  const { position, duration } = usePosition();
  return <span className="clock">{clock(position)}{duration > 0 && <> of {clock(duration)}</>}</span>;
};

export default SeekBar;
