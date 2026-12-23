import React from 'react';
import { AnyTrack, isFull } from '../../utils/track';
import { plural } from '../../utils/time';
import TrackList, { scaleFor } from '../TrackList/TrackList';
import './SideBySide.scss';

interface Props { tracks: AnyTrack[]; onPlay: (track: AnyTrack) => void; show?: 'all' | 'full' | 'preview' }

/** Everything is held still except the thing being compared: same rows, same scale, full on the left. */
const SideBySide: React.FC<Props> = ({ tracks, onPlay, show = 'all' }) => {
  const full = tracks.filter(isFull);
  const previews = tracks.filter(t => !isFull(t));
  const scale = scaleFor(tracks);
  const column = (name: string, list: AnyTrack[], none: string) => (
    <section>
      <header><h2>{name}</h2><p>{plural(list.length, 'song')}</p></header>
      {list.length ? <TrackList tracks={list} label={name} scale={scale} onPlay={onPlay} /> : <p className="sides__none">{none}</p>}
    </section>
  );
  return (
    <div className={`sides ${show === 'all' ? '' : 'sides--one'}`}>
      {show !== 'preview' && column('Full songs', full, 'Nobody here has the whole song. Try the previews.')}
      {show !== 'full' && column('Previews', previews, 'No previews for this one.')}
    </div>
  );
};

export default SideBySide;
