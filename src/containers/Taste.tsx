import React, { useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { RootState } from '../store';
import { pageTitle } from '../brand';
import { tasteGraphService } from '../services/aiService';
import { useQueueActions } from '../core/queue/useQueue';
import { isFull } from '../utils/track';
import { Track } from '../providers/types';
import { plural } from '../utils/time';
import Cover from '../components/Cover/Cover';

/** Show the evidence, then count it. Every number here is a row of covers you can point at. */
const Taste: React.FC = () => {
  const { recentlyPlayedIds, tracksById } = useSelector((state: RootState) => state.player);
  const { startPlaybackFromContext } = useQueueActions();
  const played = useMemo(() => recentlyPlayedIds.map(id => tracksById[id]).filter(Boolean), [recentlyPlayedIds, tracksById]);

  const artists = useMemo(() => {
    const by = new Map<string, Track[]>();
    played.forEach(t => by.set(t.artist, [...(by.get(t.artist) || []), t]));
    return Array.from(by.entries()).sort((a, b) => b[1].length - a[1].length).slice(0, 10);
  }, [played]);

  if (!played.length) {
    return (
      <div className="page">
        <Helmet><title>{pageTitle('Taste')}</title></Helmet>
        <header className="page__head">
          <h1 className="page__title">Taste</h1>
          <p className="lead">Nothing to go on yet. Play a few records and this page will show which ones, and who made most of them.</p>
          <div className="page__acts"><Link to="/" className="b">Put a record on</Link></div>
        </header>
      </div>
    );
  }

  const full = played.filter(isFull).length;
  const [top, theirs] = artists[0];
  const { vibe } = tasteGraphService.getMusicDNA();

  return (
    <div className="page taste">
      <Helmet><title>{pageTitle('Taste')}</title></Helmet>
      <header className="page__head">
        <h1 className="page__title">{theirs.length > 1 ? `Mostly ${top}` : 'A bit of everything'}</h1>
        <p className="lead">From the last {plural(played.length, 'record')} you put on. If it needs a name: {vibe}.</p>
      </header>

      <div className="taste__share" aria-hidden="true"><i style={{ flex: full }} /><i style={{ flex: played.length - full }} /></div>
      <p className="taste__key"><span>{plural(full, 'full song')}</span><span>{plural(played.length - full, 'preview')}</span></p>

      <h2>Who made them</h2>
      <ol className="taste__who">
        {artists.map(([name, tracks]) => (
          <li key={name}>
            <Link to={`/artist/${encodeURIComponent(name)}`}>{name}</Link>
            <div>
              {tracks.map(t => (
                <button key={t.id} type="button" aria-label={`Play ${t.name}`} title={t.name} onClick={() => startPlaybackFromContext({ sourceType: 'manual', sourceId: 'taste', tracks: played, startTrackId: t.id })}>
                  <Cover record={t} size={52} />
                </button>
              ))}
              <small>{tracks.length}</small>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default Taste;
