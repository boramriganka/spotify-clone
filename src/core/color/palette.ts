/**
 * Five colours from a cover, then four tokens the whole interface is painted with.
 * Pure functions: they run in a worker, on the main thread as a fallback, and in tests.
 */
export type RGB = [number, number, number];
export interface Swatch { rgb: RGB; weight: number }
export interface Tokens { ground: RGB; ink: RGB; accent: RGB; quiet: RGB }

/** The room before the first cover arrives. */
export const DARK_ROOM: Tokens = {
  ground: [20, 18, 15],
  ink: [243, 237, 223],
  accent: [224, 103, 58],
  quiet: [166, 157, 143],
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const toLinear = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const toGamma = (v: number) => Math.round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

export type Lab = [number, number, number];

export const toOklab = ([r, g, b]: RGB): Lab => {
  const R = toLinear(r), G = toLinear(g), B = toLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

export const fromOklab = ([L, a, b]: Lab): RGB => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
};

const inGamut = ([L, a, b]: Lab) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].every(v => v > -0.002 && v < 1.002);
};

/** The same hue at another lightness, as strong as a screen can show it there. */
const atLightness = ([, a, b]: Lab, L: number): RGB => {
  let lo = 0, hi = 1;
  if (!inGamut([L, a, b])) for (let i = 0; i < 6; i++) { const k = (lo + hi) / 2; if (inGamut([L, a * k, b * k])) lo = k; else hi = k; }
  else lo = 1;
  return fromOklab([L, a * lo, b * lo]);
};

export const mix = (a: RGB, b: RGB, t: number): RGB => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const A = toOklab(a), B = toOklab(b);
  return fromOklab([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
};

export const luminance = ([r, g, b]: RGB) => 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

export const contrast = (a: RGB, b: RGB) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const chroma = (c: RGB) => { const [, a, b] = toOklab(c); return Math.hypot(a, b); };

/**
 * Make a colour lighter or darker until it reads on `ground`, and keep its hue while doing it:
 * mixed with white, a red would turn pink. It keeps its side when it can,
 * and crosses over only when its own side cannot get there. One of the two always reaches 4.5.
 */
export const readable = (color: RGB, ground: RGB, min = 4.5): RGB => {
  if (contrast(color, ground) >= min) return color;
  const lighter = luminance(color) >= luminance(ground);
  const poles: RGB[] = lighter ? [[255, 255, 255], [0, 0, 0]] : [[0, 0, 0], [255, 255, 255]];
  const pole = poles.find(p => contrast(p, ground) >= min)
    || (contrast(poles[0], ground) >= contrast(poles[1], ground) ? poles[0] : poles[1]);
  if (contrast(pole, ground) < min) return pole;
  const lab = toOklab(color);
  const end = pole[0] ? 1 : 0;
  const at = (t: number) => (t >= 1 ? pole : atLightness(lab, lab[0] + (end - lab[0]) * t));
  let lo = 0, hi = 1;
  for (let i = 0; i < 9; i++) {
    const t = (lo + hi) / 2;
    if (contrast(at(t), ground) >= min) hi = t; else lo = t;
  }
  return at(hi);
};

/** k-means in OKLab. Seeds are the most common colour, then whatever is furthest from the seeds so far. */
export const swatches = (pixels: ArrayLike<number>, count = 5): Swatch[] => {
  const pts: Lab[] = [];
  const seen = new Map<number, { lab: Lab; n: number }>();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const lab = toOklab([pixels[i], pixels[i + 1], pixels[i + 2]]);
    pts.push(lab);
    const key = ((pixels[i] >> 4) << 8) | ((pixels[i + 1] >> 4) << 4) | (pixels[i + 2] >> 4);
    const hit = seen.get(key);
    if (hit) hit.n++; else seen.set(key, { lab, n: 1 });
  }
  if (!pts.length) return [];

  const bins = Array.from(seen.values()).sort((a, b) => b.n - a.n);
  const dist = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const centres: Lab[] = [bins[0].lab];
  while (centres.length < Math.min(count, bins.length)) {
    let pick = bins[0], far = -1;
    bins.forEach(b => {
      const d = Math.min(...centres.map(c => dist(c, b.lab))) * Math.sqrt(b.n);
      if (d > far) { far = d; pick = b; }
    });
    if (far <= 1e-5) break;
    centres.push(pick.lab);
  }

  let sizes: number[] = [];
  for (let pass = 0; pass < 10; pass++) {
    const sum = centres.map(() => [0, 0, 0, 0]);
    pts.forEach(p => {
      let at = 0, near = Infinity;
      centres.forEach((c, i) => { const d = dist(c, p); if (d < near) { near = d; at = i; } });
      const s = sum[at];
      s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
    });
    sizes = sum.map(s => s[3]);
    sum.forEach((s, i) => { if (s[3]) centres[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  // An average of a photograph is mud. Each group is spoken for by its stronger half instead.
  const groups: Lab[][] = centres.map(() => []);
  pts.forEach(p => {
    let at = 0, near = Infinity;
    centres.forEach((c, i) => { const d = dist(c, p); if (d < near) { near = d; at = i; } });
    groups[at].push(p);
  });
  const spokesman = (group: Lab[], centre: Lab): Lab => {
    if (group.length < 4) return centre;
    const strong = group.map(p => ({ p, c: Math.hypot(p[1], p[2]) })).sort((a, b) => b.c - a.c)
      .slice(Math.floor(group.length * 0.05), Math.ceil(group.length * 0.4));
    const sum = strong.reduce((t, { p }) => [t[0] + p[0], t[1] + p[1], t[2] + p[2]], [0, 0, 0]);
    return [sum[0] / strong.length, sum[1] / strong.length, sum[2] / strong.length];
  };
  return centres
    .map((c, i) => ({ rgb: fromOklab(spokesman(groups[i], c)), weight: sizes[i] / pts.length }))
    .filter(s => s.weight > 0)
    .sort((a, b) => b.weight - a.weight);
};

/**
 * Which colour becomes the walls. A big area counts, a real hue counts more than grey, and a pair
 * that already reads on the cover beats one that has to be corrected.
 */
export const tokensFrom = (colours: Swatch[]): Tokens => {
  if (!colours.length) return DARK_ROOM;
  let ground = colours[0].rgb;
  let ink: RGB = luminance(ground) > 0.35 ? [20, 18, 15] : [246, 241, 230];
  let best = -1;
  colours.forEach(g => {
    const own = g.weight ** 0.5 * (0.34 + clamp(chroma(g.rgb) / 0.15));
    colours.forEach(i => {
      if (i === g) return;
      const score = own * clamp(contrast(g.rgb, i.rgb) / 7, 0.3, 1);
      if (score > best) { best = score; ground = g.rgb; ink = i.rgb; }
    });
  });

  // Pure white and pure black walls are glare and a hole. Hold them just inside the range.
  const lab = toOklab(ground);
  ground = fromOklab([clamp(lab[0], 0.16, 0.93), lab[1], lab[2]]);
  ink = readable(ink, ground, 7);

  const accentPick = colours
    .filter(c => contrast(c.rgb, ground) > 1.25 && c.rgb !== ink)
    .sort((a, b) => chroma(b.rgb) * (0.5 + b.weight) - chroma(a.rgb) * (0.5 + a.weight))[0];
  const accent = accentPick && chroma(accentPick.rgb) > 0.03 ? readable(accentPick.rgb, ground, 3) : ink;

  return { ground, ink, accent, quiet: readable(mix(ink, ground, 0.34), ground, 4.5) };
};

/** Halfway between two rooms the text would meet the wall. So text is re-checked at every step. */
export const mixTokens = (from: Tokens, to: Tokens, t: number): Tokens => {
  if (t >= 1) return to;
  const ground = mix(from.ground, to.ground, t);
  return {
    ground,
    ink: readable(mix(from.ink, to.ink, t), ground, 4.5),
    accent: readable(mix(from.accent, to.accent, t), ground, 3),
    quiet: readable(mix(from.quiet, to.quiet, t), ground, 4.5),
  };
};

const css = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const cssA = (c: RGB, a: number) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

export const isLight = (t: Tokens) => luminance(t.ground) > 0.3;

/** The tokens as custom properties, for the root or for any element that wears its own cover. */
export const toVars = (t: Tokens): Record<string, string> => ({
  '--ground': css(t.ground),
  '--ink': css(t.ink),
  '--accent': css(t.accent),
  '--quiet': css(t.quiet),
  '--rule': cssA(t.ink, 0.24),
  '--wash': cssA(t.ink, 0.1),
  '--on-accent': css(readable(t.ground, t.accent, 4.5)),
});

/** A believable room for a record with no cover, or one whose cover cannot be read. */
export const inventedTokens = (seed: number): Tokens => {
  const hue = ((seed % 360) * Math.PI) / 180;
  const light = seed % 5 === 0;
  const ground = fromOklab([light ? 0.86 : 0.3 + ((seed >>> 9) % 10) / 100, 0.07 * Math.cos(hue), 0.07 * Math.sin(hue)]);
  const other = hue + 2.4;
  const ink = readable(fromOklab([light ? 0.24 : 0.94, 0.02 * Math.cos(hue), 0.02 * Math.sin(hue)]), ground, 7);
  return {
    ground,
    ink,
    accent: readable(fromOklab([0.7, 0.16 * Math.cos(other), 0.16 * Math.sin(other)]), ground, 3),
    quiet: readable(mix(ink, ground, 0.34), ground, 4.5),
  };
};
