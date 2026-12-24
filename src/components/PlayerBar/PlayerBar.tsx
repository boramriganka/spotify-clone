import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { usePlaybackController } from '../../core/player/usePlaybackController';
import { statusLine, useDeck } from '../../hooks/useDeck';
import { isFull } from '../../utils/track';
import Cover from '../Cover/Cover';
import SeekBar, { Clock } from '../SeekBar/SeekBar';
import { LikeButton, OrderControls, Transport } from './Controls';
import './PlayerBar.scss';

/** What is on, who it is by, and either what is going wrong or how much of it there is. */
export const Caption: React.FC<{ plain?: boolean }> = ({ plain }) => {
  const { track, isCued, status, error } = useDeck();
  if (!track) return null;
  const trouble = isCued ? null : statusLine(status, error, isFull(track));
  return (
    <div className="caption">
      <p className="caption__name" title={track.name}>{track.name}</p>
      <p className="caption__by">
        {!trouble && (plain ? <b>{track.artist}</b> : <Link to={`/artist/${encodeURIComponent(track.artist)}`}>{track.artist}</Link>)}
        <span role="status">{trouble || (isFull(track) ? 'Full song' : 'Preview')}</span>
      </p>
    </div>
  );
};

/** On the record page the cover is on the stage, so the bar has none. Everywhere else it comes down here. */
const PlayerBar: React.FC<{ onStage: boolean }> = ({ onStage }) => {
  const { track, isCued } = useDeck();
  const { volume, muted, setVolume, toggleMuted } = usePlaybackController();
  if (!track || (isCued && !onStage)) return null;

  return (
    <motion.footer className="bar" layoutRoot aria-label="Player">
      <div className="bar__line"><SeekBar disabled={isCued} /></div>
      <div className="bar__what">
        {!onStage && (
          <Link to="/" className="bar__cover" aria-label="Back to the record">
            <motion.span layoutId="cover" transition={{ layout: { duration: 0.42, ease: [0.2, 0.8, 0.2, 1] } }}>
              <Cover record={track} size={56} eager />
            </motion.span>
          </Link>
        )}
        <Caption />
      </div>
      <div className="bar__do"><Transport /><Clock /></div>
      <div className="bar__more words">
        <LikeButton track={track} />
        <OrderControls />
        <button type="button" aria-pressed={muted} onClick={toggleMuted}>{muted ? 'Muted' : 'Mute'}</button>
        <input
          type="range" min={0} max={1} step={0.02} aria-label="Volume" value={muted ? 0 : volume}
          style={{ ['--p' as any]: muted ? 0 : volume }} onChange={e => setVolume(Number(e.target.value))}
        />
      </div>
    </motion.footer>
  );
};

export default PlayerBar;
