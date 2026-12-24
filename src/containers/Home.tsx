import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../store';
import { setTracks } from '../store/slices/playerSlice';
import { setCue } from '../store/slices/uiSlice';
import { BRAND, pageTitle } from '../brand';
import { CRATES, FEWEST, useCrates } from '../core/crates';
import { useQueueActions } from '../core/queue/useQueue';
import { useDeck } from '../hooks/useDeck';
import { useHint } from '../hooks/useHint';
import { prefersReducedMotion, useNarrow } from '../hooks/useMedia';
import { AnyTrack, arrange } from '../utils/track';
import { Track } from '../providers/types';
import Crate from '../components/Crate/Crate';
import Deck from '../components/PlayerBar/Deck';
import Stage from '../components/Stage/Stage';
import './Home.scss';

/** Long enough to read the name once. Only on the first visit of a session, and never over a record that was left on. */
const OPENING_MS = 750;
let opened = false;

const Home: React.FC = () => {
  const dispatch = useDispatch();
  const narrow = useNarrow();
  const { startPlaybackFromContext } = useQueueActions();
  const { track, staged, isCued, status, toggle } = useDeck();
  const { found, answered, total, retry } = useCrates();
  const hint = useHint();
  const [curtain, setCurtain] = useState(() => !opened && !prefersReducedMotion());
  useEffect(() => {
    opened = true;
    const timer = window.setTimeout(() => setCurtain(false), OPENING_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const preferences = useSelector((state: RootState) => state.preferences);
  const { likedTrackIds, recentlyPlayedIds, tracksById } = useSelector((state: RootState) => state.player);
  const sourceId = useSelector((state: RootState) => state.queue.snapshot?.sourceId);

  const crates = useMemo(() => {
    const pick = (ids: string[]) => ids.map(id => tracksById[id]).filter(Boolean);
    // A record is in one crate. The charts overlap, and the first to claim it keeps it.
    const claimed = new Set<string>();
    return [
      ...CRATES.map(c => {
        const tracks = arrange(found[c.id] || [], preferences).filter(t => !claimed.has(t.id));
        tracks.forEach(t => claimed.add(t.id));
        return { id: c.id, name: c.name, tracks };
      }).filter(c => c.tracks.length >= FEWEST),
      { id: 'lately', name: 'Played lately', tracks: pick(recentlyPlayedIds) },
      { id: 'liked', name: 'Liked', tracks: pick(likedTrackIds) },
    ].filter(c => c.tracks.length);
  }, [found, preferences, likedTrackIds, recentlyPlayedIds, tracksById]);

  const nobody = answered === total && !crates.length;

  // Come back to the crate the music is coming from.
  const [chosen, setChosen] = useState<string | null>(() => (sourceId?.startsWith('crate-') ? sourceId.slice(6) : null));
  const crate = crates.find(c => c.id === chosen) || crates[0];

  useEffect(() => {
    const all = CRATES.reduce<Track[]>((list, c) => list.concat(found[c.id] || []), []);
    if (all.length) dispatch(setTracks(all));
  }, [found, dispatch]);

  // Nothing on yet: stand the first record of the crate on the stage, ready to be played.
  const hasCurrent = !!track && !isCued;
  const cueKey = crate && `${crate.id}:${crate.tracks[0].id}`;
  useEffect(() => {
    if (!hasCurrent && crate && !curtain) dispatch(setCue({ tracks: crate.tracks as Track[], index: 0, sourceId: `crate-${crate.id}` }));
  }, [hasCurrent, cueKey, curtain]); // the key stands for the crate

  const play = (picked: AnyTrack) => startPlaybackFromContext({
    sourceType: 'manual', sourceId: `crate-${crate!.id}`, tracks: crate!.tracks, startTrackId: picked.id,
  });

  return (
    <div className="home">
      <Helmet><title>{hasCurrent ? pageTitle(`${track!.name} by ${track!.artist}`) : pageTitle()}</title></Helmet>

      <div className="home__stage">
        <Stage
          track={staged}
          waiting={nobody ? 'No answer' : BRAND}
          earned={nobody ? undefined : answered / total}
          ended={status === 'ended' && staged?.id === track?.id}
          playing={status === 'playing'}
          loading={status === 'loading' && staged?.id === track?.id}
          onToggle={toggle}
          shared={!narrow && !isCued}
        />
      </div>

      {narrow && !nobody && <div className="home__deck"><Deck /></div>}

      {nobody ? (
        <div className="home__none">
          <p className="lead">None of the music sources answered. Check your connection, then ask again.</p>
          <button type="button" className="b" onClick={retry}>Ask again</button>
        </div>
      ) : crate ? (
        <section className="home__crates" aria-label="Crates">
          <div className="home__names">
            <div className="words" role="group" aria-label="Choose a crate">
              {crates.map(c => <button key={c.id} type="button" aria-pressed={c === crate} onClick={() => setChosen(c.id)}>{c.name}</button>)}
            </div>
            {hint && !narrow && <p className="home__hint">Turn the record to move through the song. Press the sleeve to read it.</p>}
          </div>
          <Crate key={crate.id} tracks={crate.tracks} activeId={track?.id} outId={staged?.id} label={crate.name} onPick={play} />
        </section>
      ) : (
        <p className="home__crates home__wait" role="status">Sorting the crates, {answered} of {total}</p>
      )}
    </div>
  );
};

export default Home;
