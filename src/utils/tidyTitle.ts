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

// What may follow a dash without being the song: "2017 Remaster", "Radio Edit", "Live at Leeds".
const VERSION = /^(?:\d{4}\s+)?(?:(?:[\p{L}\d'’.&]+\s+){0,4}(?:remaster(?:ed)?|remix|mix|version|edit|flip|bootleg|rework|vip|dub|cut|mono|stereo|demo|instrumental|acoustic|reprise)|(?:remaster(?:ed)?|live|acoustic|demo|instrumental|bonus|deluxe|from|feat\.?|ft\.?)(?:\s.*)?)(?:\s+\d{4})?$|^\d{4}$/iu;
const PICTURES = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu;

/**
 * The part you would shout, and the part you would mumble.
 * "Heroes - 2017 Remaster" shouts Heroes. "Fontaines D.C. - Starburster (Remix)" shouts Starburster.
 */
export const splitTitle = (name: string): { main: string; rest: string } => {
  const whole = name.replace(PICTURES, '').replace(/\s{2,}/g, ' ').trim() || name.trim();
  const mumbled: string[] = [];
  // Brackets, bars and guests go first. A title that opens with a bracket keeps it: "(I Can't Get No) Satisfaction".
  let main = whole.replace(/^(.+?)\s*(\s[([].*|\s\|\s.*|\s(?:feat|ft)\.?\s.*)$/i, (_, kept, rest) => {
    mumbled.push(rest.trim().replace(/^\|\s*/, '').replace(/^[([]\s*([^()[\]]*)[)\]]$/, '$1'));
    return kept;
  });
  const dash = /^(.+?)\s+[-–—]{1,2}\s+(.+)$/.exec(main);
  if (dash) {
    const [, before, after] = dash;
    main = VERSION.test(after.trim()) ? before : after;
    mumbled.unshift(main === before ? after : before);
  }
  return { main: main.trim(), rest: mumbled.join(', ') };
};

/** Applied to every provider result. Returns the same object when there is nothing to clean. */
export const tidyTrack = <T extends { name: string; artist?: string; originalName?: string }>(track: T): T => {
  if (!track || !track.name) return track;
  const name = tidyTitle(track.name, track.artist);
  if (name === track.name) return track;
  return { ...track, name, originalName: track.originalName || track.name };
};
