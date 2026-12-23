/**
 * Names arrive the way somebody saved the file: underscores, bitrates, track numbers and
 * "FULL VIDEO Song". Clean them once, on import, and keep the original beside the result.
 */

// Words that describe the upload, never the song. Only removed as a whole bracket or a trailing run.
const NOISE = [
  'official', 'music', 'video', 'audio', 'lyrics?', 'lyrical', 'visuali[sz]er', 'full', 'song', 'songs', 'album',
  'hd', 'hq', '4k', 'uhd', '1080p', '720p', 'mp3', 'mp4', 'm4a', 'flac', 'wav', 'preview', 'free', 'download', 'jukebox',
  '\\d{2,3}\\s?k(?:bps)?',
].join('|');

const NOISE_BRACKET = new RegExp(`\\s*[([{]\\s*(?:(?:${NOISE}|\\b\\d{1,2}\\b)[\\s,|/-]*)+[)\\]}]`, 'gi');
const NOISE_ONLY = new RegExp(`^(?:(?:${NOISE})[\\s,/-]*)+$`, 'i');
const NOISE_PHRASE = [
  /\bfull\s+(?:video|audio|hd)?\s*(?:song|album)\b/gi,
  /\bofficial\s+(?:music\s+|lyrics?\s+)?(?:video|audio|visuali[sz]er)\b/gi,
  /\bgreatest hits\s+top \d+\b/gi,
  /\b\d{2,3}\s?kbps\b/gi,
  /\b(?:64|96|128|160|192|256|320)k\b/gi,
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const tidyTitle = (raw: string, artist?: string): string => {
  if (!raw) return raw;
  let s = raw
    .replace(/\.(mp3|m4a|wav|flac|ogg|mp4)$/i, '')
    .replace(/^ES_/, '')                           // Epidemic Sound marks its files
    // Downloaders cannot save "|", so "Song | Film | Singer" arrives as "Song___Film___Singer".
    .replace(/_{3,}|\s_\s/g, ' | ')
    .replace(/_+/g, ' ')
    .replace(NOISE_BRACKET, '');

  let stripped = false;
  NOISE_PHRASE.forEach(re => {
    const next = s.replace(re, ' ');
    if (next !== s) stripped = true;
    s = next;
  });
  // "Official" on its own is only noise once something around it was noise too.
  if (stripped) s = s.replace(/\bofficial\b\s*$/i, '');

  s = s
    .replace(/^\s*\d{1,2}\s*[-.)]\s+/, '')        // "08 - Name"
    .replace(/\s+[-–]\s*\d{1,2}\s*$/, '')          // "Name - 08"
    .replace(/[([{]\s*[)\]}]/g, '');

  if (artist && artist.trim()) {
    const name = escape(artist.trim());
    const withoutArtist = s
      .replace(new RegExp(`^\\s*${name}\\s*[-–:|]\\s*`, 'i'), '')
      .replace(new RegExp(`\\s+[-–|]\\s*${name}\\s*$`, 'i'), '');
    if (withoutArtist.trim()) s = withoutArtist;
  }

  s = s
    .split(/\s*\|\s*/)
    .map(part => part.replace(/\s{2,}/g, ' ').replace(/^[\s\-–,:]+|[\s\-–,:]+$/g, ''))
    .filter(part => part && !NOISE_ONLY.test(part))
    .join(' | ')
    .replace(/\s\|\s(?=[([])/g, ' ');            // a bracket belongs to what it follows
  return s || raw.trim();
};

const VERSION = 'remaster|remix|mix|version|edit|live|acoustic|demo|mono|stereo|instrumental|bonus|deluxe|feat|ft|from|\\d{4}$';
const SPLIT = new RegExp(`^(.+?)\\s*(?:(\\s[([].*|\\s\\|\\s.*)|(\\s[-–]\\s(?=.*\\b(?:${VERSION})).*)|(\\s(?:feat|ft)\\.?\\s.*))$`, 'i');

/**
 * "Song (feat. X) - Remastered 2011" → the part you would shout, and the part you would mumble.
 * A dash only splits when a version follows it: in "Pink Floyd - Time" both halves are the name.
 */
export const splitTitle = (name: string): { main: string; rest: string } => {
  const m = SPLIT.exec(name.trim());
  if (!m) return { main: name.trim(), rest: '' };
  const rest = (m[2] || m[3] || m[4] || '').trim();
  return { main: m[1].trim(), rest: rest.replace(/^[-–|]\s*/, '').replace(/^[([]\s*([^()[\]]*)[)\]]$/, '$1') };
};

/** Applied to every provider result. Returns the same object when there is nothing to clean. */
export const tidyTrack = <T extends { name: string; artist?: string; originalName?: string }>(track: T): T => {
  if (!track || !track.name) return track;
  const name = tidyTitle(track.name, track.artist);
  if (name === track.name) return track;
  return { ...track, name, originalName: track.originalName || track.name };
};
