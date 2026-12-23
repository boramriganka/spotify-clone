import { AnyTrack } from './track';

/** Resolves to what to tell the person, or null when their own share sheet already said it. */
export const shareTrack = async (track: AnyTrack): Promise<string | null> => {
  const text = `${track.name} by ${track.artist}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: track.name, text });
      return null;
    }
    await navigator.clipboard.writeText(text);
    return 'Name copied';
  } catch (error) {
    return (error as Error).name === 'AbortError' ? null : 'Could not share that';
  }
};
