import { useEffect, useState } from 'react';
import { storage } from '../persistence/storage';
import { coverSources, hasCover, seedOf } from '../../utils/covers';
import { Tokens, inventedTokens, swatches, tokensFrom } from './palette';

interface Coloured { id: string; name: string; image?: string | null; artwork?: string | null; mirrors?: string[] }

const KEY = 'palettes_v2';
const LIMIT = 200;

// Colours stay with the cover: in memory for this visit, in storage for the next one.
const known = new Map<string, Tokens>(Object.entries(storage.load<Record<string, Tokens>>(KEY, {})));
const pending = new Map<string, Promise<Tokens | null>>();
let saving = 0;

const remember = (key: string, tokens: Tokens) => {
  known.set(key, tokens);
  window.clearTimeout(saving);
  saving = window.setTimeout(() => {
    const recent = Array.from(known.entries()).slice(-LIMIT);
    storage.save(KEY, recent.reduce((all, [k, v]) => ({ ...all, [k]: v }), {}));
  }, 800);
};

let worker: Worker | null | undefined;
let nextId = 0;
const waiting = new Map<number, (tokens: Tokens | null) => void>();

const getWorker = (): Worker | null => {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker !== 'undefined' && typeof (window as any).OffscreenCanvas !== 'undefined') {
    try {
      worker = new Worker(new URL('./palette.worker.ts', import.meta.url));
      worker.onmessage = ({ data }) => { waiting.get(data.id)?.(data.tokens); waiting.delete(data.id); };
      worker.onerror = () => { waiting.forEach(done => done(null)); waiting.clear(); worker = null; };
    } catch { worker = null; }
  }
  return worker;
};

const readHere = (url: string): Promise<Tokens | null> => new Promise(resolve => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0, 48, 48);
      resolve(tokensFrom(swatches(context.getImageData(0, 0, 48, 48).data)));
    } catch { resolve(null); }
  };
  image.onerror = () => resolve(null);
  image.src = url;
});

const read = (url: string): Promise<Tokens | null> => {
  const w = getWorker();
  if (!w) return readHere(url);
  return new Promise(resolve => {
    const id = ++nextId;
    waiting.set(id, resolve);
    w.postMessage({ id, url });
  });
};

/** One address after another until one of them can be read. */
const readAny = async (urls: string[]): Promise<Tokens | null> => {
  for (let i = 0; i < urls.length; i++) {
    const tokens = await read(urls[i]);
    if (tokens) return tokens;
  }
  return null;
};

const keyOf = (track: Coloured) => track.image || track.artwork || '';

export const fallbackTokens = (track: Coloured) => inventedTokens(seedOf(track.id + track.name));

export const peekTokens = (track: Coloured): Tokens | null => known.get(keyOf(track)) || null;

export const loadTokens = (track: Coloured): Promise<Tokens> => {
  const key = keyOf(track);
  const hit = known.get(key);
  if (hit) return Promise.resolve(hit);
  if (!hasCover(key)) return Promise.resolve(fallbackTokens(track));
  if (!pending.has(key)) {
    pending.set(key, readAny(coverSources(track, 100, 1)).then(tokens => {
      pending.delete(key);
      if (tokens) remember(key, tokens);
      return tokens;
    }));
  }
  return pending.get(key)!.then(tokens => tokens || fallbackTokens(track));
};

/** The colours of one record. Starts with invented ones so nothing is ever unpainted. */
export const usePalette = (track: Coloured | null | undefined): Tokens | null => {
  const [found, setFound] = useState<{ id: string; tokens: Tokens } | null>(null);
  const id = track?.id;
  useEffect(() => {
    if (!track) return undefined;
    let live = true;
    loadTokens(track).then(tokens => { if (live) setFound({ id: track.id, tokens }); });
    return () => { live = false; };
  }, [id]); // the id says when it is another record
  if (!track) return null;
  return (found && found.id === id && found.tokens) || peekTokens(track) || fallbackTokens(track);
};
