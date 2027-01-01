import { DARK_ROOM, RGB, contrast, inventedTokens, mixTokens, readable, swatches, tokensFrom, Tokens } from '../palette';

const cover = (...areas: [RGB, number][]) => {
  const data: number[] = [];
  areas.forEach(([c, n]) => { for (let i = 0; i < n; i++) data.push(c[0], c[1], c[2], 255); });
  return data;
};
const reads = (t: Tokens) => {
  expect(contrast(t.ink, t.ground)).toBeGreaterThanOrEqual(4.49);
  expect(contrast(t.quiet, t.ground)).toBeGreaterThanOrEqual(4.49);
  expect(contrast(t.accent, t.ground)).toBeGreaterThanOrEqual(2.99);
};
// Deterministic noise, so a failure can be repeated.
const random = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

describe('palette', () => {
  it('finds the walls, the text and the accent of a poster-like cover', () => {
    const t = tokensFrom(swatches(cover([[247, 232, 208], 900], [[91, 35, 51], 800], [[224, 103, 58], 600])));
    expect(t.ground[0]).toBeLessThan(110);          // the maroon, not the paper
    expect(t.ink[0]).toBeGreaterThan(230);          // the paper
    expect(t.accent[0]).toBeGreaterThan(200);       // the orange
    reads(t);
  });

  it('gives readable text for any cover', () => {
    const r = random(7);
    for (let n = 0; n < 400; n++) {
      const areas = Array.from({ length: 1 + Math.floor(r() * 5) }, () =>
        [[Math.floor(r() * 256), Math.floor(r() * 256), Math.floor(r() * 256)] as RGB, 1 + Math.floor(r() * 60)] as [RGB, number]);
      reads(tokensFrom(swatches(cover(...areas))));
    }
  });

  it('keeps a red red when it has to be lighter', () => {
    const [r, g, b] = readable([200, 20, 40], [40, 8, 12], 4.5);
    expect(contrast([r, g, b], [40, 8, 12])).toBeGreaterThanOrEqual(4.49);
    expect(r - Math.max(g, b)).toBeGreaterThan(90); // pink would be close to grey
  });

  it('does not turn a black and red photograph brown', () => {
    const rand = random(3);
    const noisy = (c: RGB, n: number): [RGB, number][] => Array.from({ length: n }, () => [c.map(v => Math.max(0, Math.min(255, Math.round(v + (rand() - 0.5) * 70)))) as RGB, 1]);
    const t = tokensFrom(swatches(cover(...noisy([18, 14, 14], 1100), ...noisy([214, 40, 58], 800), ...noisy([235, 230, 225], 300))));
    const strong = [t.ground, t.accent].some(c => c[0] - Math.max(c[1], c[2]) > 110);
    expect(strong).toBe(true);
    reads(t);
  });

  it('handles one flat colour, pure white and pure black', () => {
    ([[255, 255, 255], [0, 0, 0], [128, 128, 128], [255, 0, 0]] as RGB[]).forEach(c => reads(tokensFrom(swatches(cover([c, 50])))));
    expect(tokensFrom([])).toBe(DARK_ROOM);
  });

  it('stays readable at every step between a dark room and a light one', () => {
    const light = tokensFrom(swatches(cover([[242, 194, 48], 500], [[42, 22, 7], 200])));
    for (let i = 0; i <= 40; i++) reads(mixTokens(DARK_ROOM, light, i / 40));
  });

  it('invents a readable room when there is no cover', () => { for (let i = 0; i < 500; i++) reads(inventedTokens(i * 7919)); });

  it('leaves a colour alone when it already reads', () => expect(readable([255, 255, 255], [0, 0, 0])).toEqual([255, 255, 255]));
});
