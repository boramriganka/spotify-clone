import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { toggleLike } from '../../store/slices/playerSlice';
import { setQueueOpen } from '../../store/slices/uiSlice';
import { useQueue } from '../../core/queue/useQueue';
import { useDeck } from '../../hooks/useDeck';
import { AnyTrack } from '../../utils/track';

export const Transport: React.FC = () => {
  const { toggle, next, previous, wantsPlay } = useDeck();
  return (
    <div className="transport">
      <button type="button" className="b" onClick={previous}>Previous</button>
      <button type="button" className="b b--on" onClick={toggle}>{wantsPlay ? 'Pause' : 'Play'}</button>
      <button type="button" className="b" onClick={next}>Next</button>
    </div>
  );
};

const REPEAT = { off: ['all', 'Repeat'], all: ['one', 'Repeat all'], one: ['off', 'Repeat one'] } as const;

export const OrderControls: React.FC = () => {
  const { shuffleEnabled, toggleShuffle, repeatMode, setRepeatMode, items, currentIndex } = useQueue();
  const isOpen = useSelector((state: RootState) => state.ui.isQueueOpen);
  const dispatch = useDispatch();
  const [nextMode, label] = REPEAT[repeatMode];
  const left = Math.max(0, items.length - currentIndex - 1);
  return (
    <>
      <button type="button" aria-pressed={shuffleEnabled} onClick={toggleShuffle}>Shuffle</button>
      <button type="button" aria-pressed={repeatMode !== 'off'} onClick={() => setRepeatMode(nextMode)}>{label}</button>
      <button type="button" aria-pressed={isOpen} aria-label={`Up next, ${left}`} onClick={() => dispatch(setQueueOpen(!isOpen))}>Up next{left > 0 && ` ${left}`}</button>
    </>
  );
};

export const LikeButton: React.FC<{ track: AnyTrack }> = ({ track }) => {
  const liked = useSelector((state: RootState) => state.player.likedTrackIds.includes(track.id));
  const dispatch = useDispatch();
  return <button type="button" aria-pressed={liked} onClick={() => dispatch(toggleLike(track as any))}>{liked ? 'Liked' : 'Like'}</button>;
};
