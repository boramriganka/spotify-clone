import { AnyTrack, isFull } from '../../utils/track';
import { RGB, readable, Tokens } from '../../core/color/palette';
import { seedOf } from '../../utils/covers';

/** Radii as a share of the disc. A full song is cut to the middle, a preview only at the edge. */
export const EDGE = 0.955;
export const LABEL = 0.33;
export const innerGroove = (track: AnyTrack) => (isFull(track) ? 0.39 : 0.85);

/** Where the needle stands at `done` (0 to 1) of the song. */
export const needleRadius = (track: AnyTrack, done: number) => EDGE - (EDGE - innerGroove(track)) * Math.min(1, Math.max(0, done));

const VINYL = '#0e0d0c';
const css = (c: RGB) => `rgb(${c.join(',')})`;

const fitText = (ctx: CanvasRenderingContext2D, text: string, width: number) => {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.trim()}…`;
};

/** The paper in the middle, drawn into a square whose edge is the edge of the label. */
export const drawLabel = (track: AnyTrack, tokens: Tokens, px = 512): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d')!;
  const R = px / 2;
  ctx.fillStyle = css(tokens.accent);
  ctx.fillRect(0, 0, px, px);
  ctx.fillStyle = css(readable(tokens.ground, tokens.accent, 4.5));
  ctx.textAlign = 'center';
  ctx.font = `700 ${R * 0.22}px Archivo, sans-serif`;
  ctx.fillText(fitText(ctx, track.name, R * 1.45), R, R * 0.62);
  ctx.font = `450 ${R * 0.155}px Archivo, sans-serif`;
  ctx.fillText(fitText(ctx, track.artist, R * 1.45), R, R * 1.5);
  return canvas;
};

export const drawDisc = (canvas: HTMLCanvasElement, track: AnyTrack, tokens: Tokens, side: number) => {
  const px = Math.max(1, Math.round(side * Math.min(2, window.devicePixelRatio || 1)));
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const R = px / 2;
  const circle = (r: number) => { ctx.beginPath(); ctx.arc(R, R, R * r, 0, Math.PI * 2); };

  ctx.fillStyle = VINYL;
  circle(1);
  ctx.fill();

  // Grooves, with a wider gap now and then, the way a pressing has them.
  let seed = seedOf(track.id) || 1;
  const random = () => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647; return seed / 2147483647; };
  const step = Math.max(0.0055, 2.4 / R);
  ctx.lineWidth = Math.max(0.8, px / 900);
  for (let r = EDGE; r > innerGroove(track); r -= step) {
    if (random() < 0.05) { r -= step * 1.4; continue; }
    ctx.strokeStyle = `rgba(255,255,255,${(0.06 + random() * 0.15).toFixed(3)})`;
    circle(r);
    ctx.stroke();
  }

  ctx.fillStyle = css(tokens.accent);
  circle(LABEL);
  ctx.fill();
  ctx.fillStyle = css(readable(tokens.ground, tokens.accent, 4.5));
  ctx.textAlign = 'center';
  ctx.font = `700 ${R * 0.072}px Archivo, sans-serif`;
  ctx.fillText(fitText(ctx, track.name, R * 0.5), R, R * 0.88);
  ctx.font = `450 ${R * 0.052}px Archivo, sans-serif`;
  ctx.fillText(fitText(ctx, track.artist, R * 0.5), R, R * 1.15);

  ctx.fillStyle = VINYL;
  circle(0.022);
  ctx.fill();
};
