import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store';
import { pageTitle } from '../brand';
import { useQueueActions } from '../core/queue/useQueue';
import { useUserPlaylists } from '../hooks/useUserPlaylists';
import { saveUserPlaylist } from '../providers/localProvider';
import { plural } from '../utils/time';
import Crate from '../components/Crate/Crate';
import Ways from '../components/Ways';

const Library: React.FC = () => {
  const navigate = useNavigate();
  const playlists = useUserPlaylists();
  const { startPlaybackFromContext } = useQueueActions();
  const { likedTrackIds, recentlyPlayedIds, tracksById } = useSelector((state: RootState) => state.player);
  const currentId = useSelector((state: RootState) => state.playback.currentTrack?.id);
  const [name, setName] = useState('');
  const lately = recentlyPlayedIds.map(id => tracksById[id]).filter(Boolean).slice(0, 20);

  const create = (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim()) navigate(`/playlist/${saveUserPlaylist(name.trim()).id}`);
  };

  return (
    <div className="page library">
      <Helmet><title>{pageTitle('Library')}</title></Helmet>
      <header className="page__head"><h1 className="page__title">Library</h1></header>
      <Ways ways={[
        { name: 'Liked songs', note: plural(likedTrackIds.length, 'song'), to: '/liked' },
        ...playlists.map(p => ({ name: p.name, note: plural(p.tracks.length, 'song'), to: `/playlist/${p.id}` })),
      ]} />
      <form className="library__new" onSubmit={create}>
        <input className="field" aria-label="Name for a new playlist" placeholder="Name a new playlist" value={name} onChange={e => setName(e.target.value)} />
        <button type="submit" className="b" disabled={!name.trim()}>Make it</button>
      </form>
      {lately.length > 0 && (
        <section className="library__lately">
          <h2>Played lately</h2>
          <Crate
            tracks={lately} activeId={currentId} label="Played lately"
            onPick={t => startPlaybackFromContext({ sourceType: 'manual', sourceId: 'crate-lately', tracks: lately, startTrackId: t.id })}
          />
        </section>
      )}
    </div>
  );
};

export default Library;
