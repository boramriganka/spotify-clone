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

interface Covered { image?: string | null; artwork?: string | null; mirrors?: string[] }

/**
 * Every address worth trying for a cover, best first. Audius keeps artwork on dozens of volunteer
 * hosts and any one of them can be down, so the same picture is asked for elsewhere before giving up.
 */
export const coverSources = (record: Covered, cssPx: number, dpr = density()): string[] => {
  const original = record.image || record.artwork;
  const sized = coverAt(original, cssPx, dpr);
  if (!sized || !original) return [];
  const elsewhere = (record.mirrors || []).slice(0, 3).map(host => {
    try { return new URL(sized).pathname && host.replace(/\/$/, '') + new URL(sized).pathname; } catch { return ''; }
  });
  return Array.from(new Set([sized, ...elsewhere, original].filter(Boolean)));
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
