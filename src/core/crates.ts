import { useEffect, useState } from 'react';
import { musicService } from '../providers';
import { Track } from '../providers/types';
import { hasCover } from '../utils/covers';
import { splitTitle } from '../utils/tidyTitle';
import { uniqueById } from '../utils/track';

/** The shelves on the record page. Charts where a source has them, a question to every source where not. */
export const CRATES: { id: string; name: string; load: () => Promise<Track[]>; perArtist?: number }[] = [
  { id: 'month', name: 'This month', load: () => musicService.trending('/tracks/trending') },
  { id: 'underground', name: 'Underground', load: () => musicService.trending('/tracks/trending/underground') },
  { id: 'jazz', name: 'Jazz', load: () => musicService.trending('/tracks/trending', 'Jazz') },
  { id: 'ambient', name: 'Ambient', load: () => musicService.trending('/tracks/trending', 'Ambient') },
  { id: 'assamese', name: 'Assamese', load: () => musicService.searchTracks('Assamese'), perArtist: 6 },
];

const SHORTEST = 45, LONGEST = 720, MOST = 24, MOST_PER_ARTIST = 2;
/** Fewer than this is not a crate, it is a source having a bad day. */
export const FEWEST = 4;

const looksTyped = (name: string) => {
  const { main } = splitTitle(name);
  return main.length > 1 && main.length <= 34 && !/\b(playlist|top \d+|mix\s*#?\d+|vol(ume)?\.?\s*\d+|showcase|ringtone|best of)\b/i.test(name);
};

/** Records, not uploads: something with a cover, a name and a length you would sit through. */
export const curate = (tracks: Track[], perArtist = MOST_PER_ARTIST): Track[] => {
  const by = new Map<string, number>();
  const picked = uniqueById(tracks).filter(t => {
    const seen = by.get(t.artist) || 0;
    const good = hasCover(t.image) && t.duration >= SHORTEST && t.duration <= LONGEST && looksTyped(t.name) && seen < perArtist;
    if (good) by.set(t.artist, seen + 1);
    return good;
  }).slice(0, MOST);
  // The first record is the first thing anyone sees, so it is one whose name fills a wall.
  const poster = (t: Track) => { const { main } = splitTitle(t.name); return main.length >= 3 && main.length <= 12 && main.split(' ').length <= 2; };
  const lead = picked.slice(0, 12).findIndex(poster);
  return lead > 0 ? [picked[lead], ...picked.filter((_, i) => i !== lead)] : picked;
};

const KEEP_MS = 10 * 60 * 1000;
const kept = new Map<string, { at: number; tracks: Track[] }>();

const load = async ({ id, load: ask, perArtist }: typeof CRATES[number]): Promise<Track[]> => {
  const hit = kept.get(id);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.tracks;
  const tracks = curate(await ask().catch(() => [] as Track[]), perArtist);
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
    CRATES.forEach(crate => {
      load(crate).then(tracks => { if (live) setFound(all => ({ ...all, [crate.id]: tracks })); });
    });
    return () => { live = false; };
  }, [attempt]);

  const retry = () => { setFound(CRATES.reduce((all, c) => ({ ...all, [c.id]: null }), {})); setAttempt(n => n + 1); };
  const answered = CRATES.filter(c => found[c.id] !== null).length;
  return { found, answered, total: CRATES.length, retry };
};
