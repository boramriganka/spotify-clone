import { Track } from '../providers/types';
import { NeoTrack } from './trackNormalizer';

export type AnyTrack = NeoTrack | Track;

const NAMES: Record<string, string> = { audius: 'Audius', jamendo: 'Jamendo', itunes: 'iTunes', local: 'This device' };

/** Shops hand out about half a minute. Used for drawing only: the player shows the real length once it loads. */
export const PREVIEW_SECONDS = 30;

const sourceOf = (track: AnyTrack): string => (track as Track).provider || (track as NeoTrack).source || 'unknown';

export const isFull = (track: AnyTrack): boolean => {
  const { playability } = track as Track;
  return playability ? playability === 'full' : sourceOf(track) !== 'itunes';
};

export const sourceName = (track: AnyTrack): string => NAMES[sourceOf(track)] || 'an unknown source';

export const songSeconds = (track: AnyTrack): number =>
  Number(track.duration) || Number((track as NeoTrack).durationMs) / 1000 || 0;

/** How much of it you will actually hear. */
export const heardSeconds = (track: AnyTrack): number => (isFull(track) ? songSeconds(track) : PREVIEW_SECONDS);

export const uniqueById = <T extends { id: string }>(items: T[]): T[] => {
  const seen = new Set<string>();
  return items.filter(item => !seen.has(item.id) && !!seen.add(item.id));
};

/** The two listening preferences, applied the same way wherever a list is shown. */
export const arrange = <T extends AnyTrack>(tracks: T[], prefs: { preferFull: boolean; hidePreviews: boolean }): T[] => {
  const unique = uniqueById(tracks);
  const full = unique.filter(isFull);
  if (prefs.hidePreviews) return full;
  return prefs.preferFull ? [...full, ...unique.filter(t => !isFull(t))] : unique;
};
