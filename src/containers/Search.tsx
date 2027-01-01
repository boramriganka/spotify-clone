import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RootState } from '../store';
import { setTracks } from '../store/slices/playerSlice';
import { say } from '../store/slices/uiSlice';
import { pageTitle } from '../brand';
import { musicService } from '../providers';
import { saveUserPlaylist } from '../providers/localProvider';
import { Track } from '../providers/types';
import { moodService } from '../services/aiService';
import { useQueueActions } from '../core/queue/useQueue';
import { AnyTrack, arrange, isFull } from '../utils/track';
import SideBySide from '../components/SideBySide/SideBySide';
import Ways from '../components/Ways';

type Show = 'all' | 'full' | 'preview';
const SHOW: [Show, string][] = [['all', 'Both'], ['full', 'Full songs'], ['preview', 'Previews']];
const MOODS = ['Rainy night', 'Coding', 'Romantic Indian indie', 'Assamese EDM', 'Surprise me'];
const KINDS = ['Pop', 'Hip-Hop', 'Rock', 'Latin', 'Ambient', 'New releases'];

const Search: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { startPlaybackFromContext } = useQueueActions();
  const preferences = useSelector((state: RootState) => state.preferences);
  const input = useRef<HTMLInputElement>(null);

  // The address is the state, so a search can be shared, reloaded and gone back to.
  const query = params.get('q') || '';
  const mood = params.get('mood') || '';
  const show: Show = params.get('full') === 'true' ? 'full' : ((params.get('show') as Show) || 'all');

  const [text, setText] = useState(query);
  const [found, setFound] = useState<{ key: string; tracks: Track[]; line: string } | null>(null);
  const key = mood ? `mood:${mood}` : query;

  useEffect(() => { setText(was => (was.trim() === query ? was : query)); }, [query]);
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    if (!key) { setFound(null); return undefined; }
    let live = true; // An older, slower answer must not replace a newer one.
    const ask = mood
      ? moodService.parsePrompt(mood).then(r => ({ tracks: r.tracks, line: r.vibe }))
      : musicService.searchTracks(query).then(tracks => ({ tracks, line: '' }));
    ask.catch(() => ({ tracks: [] as Track[], line: '' })).then(result => {
      if (!live) return;
      setFound({ key, ...result });
      dispatch(setTracks(result.tracks));
    });
    return () => { live = false; };
  }, [key, mood, query, dispatch]);

  // Typing is asking. The address is replaced, not added to, so Back leaves the page and not a letter.
  useEffect(() => {
    const wanted = text.trim();
    if (wanted.length < 3 || wanted === query || mood) return undefined;
    const timer = window.setTimeout(() => setParams({ q: wanted, ...(show === 'all' ? {} : { show }) }, { replace: true }), 600);
    return () => window.clearTimeout(timer);
  }, [text, query, mood, show, setParams]);

  const go = (next: Record<string, string>) => setParams(next);
  const submit = (event: React.FormEvent) => { event.preventDefault(); if (text.trim()) go({ q: text.trim(), ...(show === 'all' ? {} : { show }) }); };
  const setShow = (next: Show) => go({ ...(mood ? { mood } : { q: query }), ...(next === 'all' ? {} : { show: next }) });

  const waiting = !!key && found?.key !== key;
  const tracks = !waiting && found ? arrange(found.tracks, preferences) : [];
  const visible = show === 'all' ? tracks : tracks.filter(t => isFull(t) === (show === 'full'));
  const artists = Array.from(new Set(tracks.map(t => t.artist))).slice(0, 6);

  const play = (track: AnyTrack) => startPlaybackFromContext({ sourceType: mood ? 'mood' : 'search', sourceId: mood || query, tracks: visible, startTrackId: track.id });
  const save = () => {
    const playlist = saveUserPlaylist(mood || query, visible, found?.line);
    dispatch(say(`Saved as ${playlist.name}`));
    navigate(`/playlist/${playlist.id}`);
  };

  return (
    <div className="page search">
      <Helmet><title>{pageTitle(key ? `${mood || query}` : 'Search')}</title></Helmet>
      <h1 className="sr">Search</h1>
      <form className="search__form" role="search" onSubmit={submit}>
        <input
          ref={input} type="search" aria-label="Song, artist or mood" placeholder="What do you want to hear?" autoComplete="off" enterKeyHint="search"
          value={mood && !text ? mood : text} onChange={e => { if (mood) go({}); setText(e.target.value); }}
        />
        {key && <button type="button" className="link" onClick={() => { setText(''); go({}); input.current?.focus(); }}>Clear</button>}
      </form>

      {key ? (
        <>
          <div className="search__bar">
            <div className="words" role="group" aria-label="Show">
              {SHOW.map(([id, name]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)}>{name}</button>)}
            </div>
            {visible.length > 0 && <div className="words"><button type="button" onClick={save}>Save as a playlist</button></div>}
          </div>
          {waiting && <p className="lead" role="status">Asking three sources.</p>}
          {!waiting && found?.line && (
            <div className="search__say">
              <p className="lead">{found.line}</p>
              <button type="button" className="link" onClick={() => go({ mood: `${mood} more energetic` })}>More energetic</button>
            </div>
          )}
          {!waiting && (tracks.length
            ? <SideBySide tracks={tracks} onPlay={play} show={show} />
            : <div className="page__none"><p className="lead">Nothing came back for “{mood || query}”. Try fewer words, or only the artist.</p></div>)}
          {!waiting && artists.length > 1 && (
            <section className="search__artists">
              <h2>Who is in here</h2>
              <Ways small ways={artists.map(name => ({ name, to: `/artist/${encodeURIComponent(name)}` }))} />
            </section>
          )}
        </>
      ) : (
        <div className="search__ideas" style={{ marginTop: 44 }}>
          <section><h2>By mood</h2><Ways ways={MOODS.map(name => ({ name, act: () => go({ mood: name }) }))} /></section>
          <section><h2>By kind</h2><Ways small ways={KINDS.map(name => ({ name, act: () => go({ q: name }) }))} /></section>
        </div>
      )}
    </div>
  );
};

export default Search;
