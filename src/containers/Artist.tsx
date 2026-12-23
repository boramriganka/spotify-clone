import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useParams } from 'react-router-dom';
import { RootState } from '../store';
import { setTracks } from '../store/slices/playerSlice';
import { pageTitle } from '../brand';
import { musicService } from '../providers';
import { Track } from '../providers/types';
import { useQueueActions } from '../core/queue/useQueue';
import { AnyTrack, arrange } from '../utils/track';
import SideBySide from '../components/SideBySide/SideBySide';

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const Artist: React.FC = () => {
  const { name = '' } = useParams<{ name: string }>();
  const dispatch = useDispatch();
  const { startPlaybackFromContext } = useQueueActions();
  const preferences = useSelector((state: RootState) => state.preferences);
  const [found, setFound] = useState<{ name: string; tracks: Track[] } | null>(null);

  useEffect(() => {
    if (!name) return undefined;
    let live = true;
    musicService.searchTracks(name).catch(() => [] as Track[]).then(all => {
      if (!live) return;
      // A search for a name also returns covers and namesakes. Keep the ones that say so themselves.
      const tracks = all.filter(t => plain(t.artist).includes(plain(name)));
      setFound({ name, tracks });
      dispatch(setTracks(tracks));
    });
    return () => { live = false; };
  }, [name, dispatch]);

  if (!name) return <Navigate to="/search" replace />;
  const waiting = found?.name !== name;
  const tracks = waiting ? [] : arrange(found!.tracks, preferences);
  const play = (track: AnyTrack) => startPlaybackFromContext({ sourceType: 'artist', sourceId: name, tracks, startTrackId: track.id });

  return (
    <div className="page">
      <Helmet><title>{pageTitle(name)}</title></Helmet>
      <header className="page__head">
        <h1 className="page__title">{name}</h1>
        {waiting && <p className="lead" role="status">Asking three sources.</p>}
        {tracks.length > 0 && <div className="page__acts"><button type="button" className="b b--on" onClick={() => play(tracks[0])}>Play</button></div>}
        {!waiting && !tracks.length && (
          <div className="page__none">
            <p className="lead">None of the sources has anything under this name right now.</p>
            <Link className="b" to={`/search?q=${encodeURIComponent(name)}`}>Search for it anyway</Link>
          </div>
        )}
      </header>
      {tracks.length > 0 && <SideBySide tracks={tracks} onPlay={play} />}
    </div>
  );
};

export default Artist;
