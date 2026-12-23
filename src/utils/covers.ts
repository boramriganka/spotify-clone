/**
 * Every provider puts the size of a cover in its address. Ask for the size being shown
 * instead of 640px everywhere (or, for Audius, 150px stretched to fill half the screen).
 */
const AUDIUS = [150, 480, 1000];
const JAMENDO = [100, 150, 200, 300, 400, 500, 600];

const bucket = (sizes: number[], px: number) => sizes.find(s => s >= px) || sizes[sizes.length - 1];

const density = () => Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);

// Hosts the adapters use as a stand-in when a record has no cover. We draw our own instead.
const STAND_IN = /via\.placeholder\.com|picsum\.photos/;

export const hasCover = (url?: string | null): url is string => !!url && !STAND_IN.test(url);

export const coverAt = (url: string | null | undefined, cssPx: number, dpr = density()): string | null => {
  if (!hasCover(url)) return null;
  const px = Math.ceil(cssPx * dpr);
  if (/\/\d+x\d+bb\./.test(url)) {
    const side = Math.min(1200, Math.max(60, Math.ceil(px / 50) * 50));
    return url.replace(/\/\d+x\d+bb\./, `/${side}x${side}bb.`);
  }
  if (/\/(150x150|480x480|1000x1000)\.\w+$/.test(url)) {
    const side = bucket(AUDIUS, px);
    return url.replace(/\/(150x150|480x480|1000x1000)(\.\w+)$/, `/${side}x${side}$2`);
  }
  if (/jamendo\.com/.test(url) && /[?&]width=\d+/.test(url)) {
    return url.replace(/([?&]width=)\d+/, `$1${bucket(JAMENDO, px)}`);
  }
  return url;
};

/** Stable small number from a string, for drawn sleeves and fallback colours. */
export const seedOf = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
