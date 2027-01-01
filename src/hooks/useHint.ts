import { useEffect, useState } from 'react';
import { storage } from '../core/persistence/storage';

const KEY = 'hint_seen';
const EVENT = 'hint_learnt';

/** Said once, and never again after the record has been turned or the sleeve has been read. */
export const learnt = () => {
  if (storage.load(KEY, false)) return;
  storage.save(KEY, true);
  window.dispatchEvent(new Event(EVENT));
};

export const useHint = () => {
  const [show, setShow] = useState(() => !storage.load(KEY, false));
  useEffect(() => {
    const stop = () => setShow(false);
    window.addEventListener(EVENT, stop);
    return () => window.removeEventListener(EVENT, stop);
  }, []);
  return show;
};
