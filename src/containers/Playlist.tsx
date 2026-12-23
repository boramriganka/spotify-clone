import React, { useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RootState } from '../store';
import { pageTitle } from '../brand';
import { useQueue } from '../core/queue/useQueue';
import { useUserPlaylists } from '../hooks/useUserPlaylists';
import { deleteUserPlaylist, removeTrackFromPlaylist } from '../providers/localProvider';
import { AnyTrack, heardSeconds, isFull } from '../utils/track';
import { plural } from '../utils/time';
import TrackList from '../components/TrackList/TrackList';

const Playlist: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const playlists = useUserPlaylists();
  const { startPlaybackFromContext, toggleShuffle, shuffleEnabled } = useQueue();
  const { likedTrackIds, tracksById } = useSelector((state: RootState) => state.player);
  const mine = id ? playlists.find(p => p.id === id) : null;

  const { name, tracks, note } = useMemo(() => {
    if (mine) return { name: mine.name, tracks: mine.tracks as AnyTrack[], note: mine.description };
    return { name: 'Liked songs', tracks: likedTrackIds.map(t => tracksById[t]).filter(Boolean) as AnyTrack[], note: '' };
  }, [mine, likedTrackIds, tracksById]);

  if (id && !mine) {
    return (
      <div className="page page__none">
        <Helmet><title>{pageTitle('Not found')}</title></Helmet>
        <h1 className="page__title">Gone</h1>
        <p className="lead">There is no playlist here. It may have been made in another browser.</p>
        <Link to="/library" className="b">Back to the library</Link>
      </div>
    );
  }

  const play = (track: AnyTrack) => startPlaybackFromContext({ sourceType: 'playlist', sourceId: id || 'liked', tracks, startTrackId: track.id });
  const shuffle = () => {
    if (!shuffleEnabled) toggleShuffle();
    play(tracks[Math.floor(Math.random() * tracks.length)]);
  };
  const previews = tracks.filter(t => !isFull(t)).length;
  const minutes = Math.round(tracks.reduce((sum, t) => sum + heardSeconds(t), 0) / 60);

  return (
    <div className="page">
      <Helmet><title>{pageTitle(name)}</title></Helmet>
      <header className="page__head">
        <h1 className="page__title">{name}</h1>
        {note && <p className="lead">{note}</p>}
        {tracks.length > 0 ? (
          <>
            <p className="lead">{plural(tracks.length, 'song')}, about {plural(Math.max(1, minutes), 'minute')}{previews > 0 && `. ${previews === 1 ? 'One is a preview' : `${previews} are previews`}`}.</p>
            <div className="page__acts">
              <button type="button" className="b b--on" onClick={() => play(tracks[0])}>Play</button>
              <button type="button" className="b" onClick={shuffle}>Shuffle</button>
              {mine && <button type="button" className="link" onClick={() => { if (window.confirm(`Delete ${name}? The songs stay in your history.`)) { deleteUserPlaylist(mine.id); navigate('/library'); } }}>Delete playlist</button>}
            </div>
          </>
        ) : (
          <div className="page__none">
            <p className="lead">{mine ? 'Empty for now. Open the menu on any song to add it here.' : 'Nothing liked yet. Press the heart on any song and it lands here.'}</p>
            <div className="page__acts">
              <Link to="/search" className="b">Find songs</Link>
              {mine && <button type="button" className="link" onClick={() => { deleteUserPlaylist(mine.id); navigate('/library'); }}>Delete playlist</button>}
            </div>
          </div>
        )}
      </header>
      {tracks.length > 0 && <TrackList tracks={tracks} label={name} onPlay={play} onRemove={mine ? t => removeTrackFromPlaylist(mine.id, t.id) : undefined} />}
    </div>
  );
};

export default Playlist;
