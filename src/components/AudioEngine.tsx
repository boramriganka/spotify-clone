import React, { useEffect, useRef } from 'react';
import { useStore } from 'react-redux';
import { RootState } from '../store';
import { Engine } from '../core/player/engine';

/** Sits outside the routes, so changing page never touches the music. */
const AudioEngine: React.FC = () => {
  const one = useRef<HTMLAudioElement>(null);
  const two = useRef<HTMLAudioElement>(null);
  const store = useStore<RootState>();

  useEffect(() => {
    const engine = new Engine([one.current!, two.current!], store);
    return () => engine.dispose();
  }, [store]);

  return (
    <>
      <audio ref={one} preload="auto" />
      <audio ref={two} preload="auto" />
    </>
  );
};

export default AudioEngine;
