import React from 'react';
import { useDeck } from '../../hooks/useDeck';
import SeekBar, { Clock } from '../SeekBar/SeekBar';
import { LikeButton, OrderControls, Transport } from './Controls';
import { Caption } from './PlayerBar';

/** The player's parts stacked under the stage, for narrow screens. */
const Deck: React.FC = () => {
  const { track, isCued } = useDeck();
  if (!track) return null;
  return (
    <section className="deck" aria-label="Player">
      <Caption />
      <div><SeekBar disabled={isCued} /><div className="deck__time"><Clock /></div></div>
      <Transport />
      <div className="words"><LikeButton track={track} /><OrderControls /></div>
    </section>
  );
};

export default Deck;
