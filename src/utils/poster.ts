/** Archivo runs from 62% to 125% wide. Short words get the wide end, long ones the narrow. */
export const MIN_STRETCH = 62;
export const MAX_STRETCH = 125;

export const stretchFor = (text: string): number => {
  const n = Array.from(text).length;
  return Math.round(Math.min(MAX_STRETCH, Math.max(MIN_STRETCH, 157 - 8 * n)));
};

/** Break a title into at most `max` lines, keeping the longest line as short as possible. */
export const posterLines = (title: string, max = 3): string[] => {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words;
  const len = (a: number, b: number) => words.slice(a, b).join(' ').length;
  const wanted = Math.min(max, words.length);
  let best: string[] = [title.trim()];
  let bestScore = Infinity;

  const search = (start: number, left: number, cuts: number[]) => {
    if (left === 1) {
      const ends = [...cuts, words.length];
      let from = 0;
      let longest = 0;
      let shortest = Infinity;
      ends.forEach(e => {
        const l = len(from, e);
        longest = Math.max(longest, l);
        shortest = Math.min(shortest, l);
        from = e;
      });
      // An even block reads as one object. A lone "of" on its own line does not.
      const score = longest * 2 - Math.min(shortest, longest);
      if (score < bestScore) {
        bestScore = score;
        from = 0;
        best = ends.map(e => { const line = words.slice(from, e).join(' '); from = e; return line; });
      }
      return;
    }
    for (let cut = start + 1; cut <= words.length - left + 1; cut++) search(cut, left - 1, [...cuts, cut]);
  };

  // Very long names would explode the search and never fit as a poster anyway.
  if (words.length > 14) {
    const third = Math.ceil(words.length / wanted);
    return Array.from({ length: wanted }, (_, i) => words.slice(i * third, (i + 1) * third).join(' ')).filter(Boolean);
  }
  for (let n = 2; n <= wanted; n++) search(0, n, []);
  return best;
};
