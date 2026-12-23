import { useEffect, useState } from 'react';
import { musicService } from '../providers';
import { Track } from '../providers/types';
import { isFull } from '../utils/track';

/** The shelves on the record page. Each is one question to every source. */
export const CRATES = [
  { id: 'full', name: 'Full songs', query: 'Top full songs' },
  { id: 'new', name: 'New music', query: 'New Music Friday' },
  { id: 'assamese', name: 'Assamese', query: 'Assamese' },
  { id: 'cora', name: 'Cora Zea', query: 'Cora Zea' },
] as const;

const KEEP_MS = 10 * 60 * 1000;
const kept = new Map<string, { at: number; tracks: Track[] }>();

const load = async (id: string, query: string): Promise<Track[]> => {
  const hit = kept.get(id);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.tracks;
  const all = await musicService.searchTracks(query).catch(() => [] as Track[]);
  // The sources take the words "full songs" as a hint at best. A crate with that name takes them as a promise.
  const tracks = id === 'full' ? all.filter(isFull) : all;
  if (tracks.length) kept.set(id, { at: Date.now(), tracks });
  return tracks;
};

/** `null` means still waiting, an empty list means nobody answered. */
export const useCrates = () => {
  const [found, setFound] = useState<Record<string, Track[] | null>>(() =>
    CRATES.reduce((all, c) => ({ ...all, [c.id]: kept.get(c.id)?.tracks || null }), {}));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    CRATES.forEach(({ id, query }) => {
      load(id, query).then(tracks => { if (live) setFound(all => ({ ...all, [id]: tracks })); });
    });
    return () => { live = false; };
  }, [attempt]);

  const retry = () => { setFound(CRATES.reduce((all, c) => ({ ...all, [c.id]: null }), {})); setAttempt(n => n + 1); };
  const answered = CRATES.filter(c => found[c.id] !== null).length;
  return { found, answered, total: CRATES.length, retry };
};
