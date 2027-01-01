/* eslint-disable no-restricted-globals */
import { swatches, tokensFrom } from './palette';

const SIDE = 48;

(self as any).onmessage = async (event: MessageEvent<{ id: number; url: string }>) => {
  const { id, url } = event.data;
  try {
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(), 4000);
    const response = await fetch(url, { mode: 'cors', credentials: 'omit', signal: patience.signal });
    clearTimeout(timer);
    if (!response.ok) throw new Error(`cover answered ${response.status}`);
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = new (self as any).OffscreenCanvas(SIDE, SIDE);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0, SIDE, SIDE);
    bitmap.close();
    const { data } = context.getImageData(0, 0, SIDE, SIDE);
    (self as any).postMessage({ id, tokens: tokensFrom(swatches(data)) });
  } catch (error) {
    (self as any).postMessage({ id, tokens: null });
  }
};

export {};
