import { useMemo } from 'react';
import { shallowEqual, useSelector, useStore } from 'react-redux';
import { RootState } from '../../store';
import { requestSeek, setError, setTrack, setVolume, setWantsPlay, toggleMuted } from './playbackSlice';
import { normalizeTrack } from '../../utils/trackNormalizer';

type AppStore = { dispatch: (action: any) => any; getState: () => RootState };

/** Actions only. Components that press buttons do not need to re-render four times a second. */
export const playbackActions = ({ dispatch, getState }: AppStore) => {
  const playTrack = (track: any) => {
    const normalized = normalizeTrack(track);
    if (!normalized) {
      dispatch(setError('This record has no usable details.'));
      return;
    }
    dispatch(setTrack(normalized)); // AudioEngine takes it from here
  };

  const togglePlay = () => {
    const { currentTrack, status, wantsPlay } = getState().playback;
    if (!currentTrack) return;
    if (status === 'error' || status === 'unavailable') playTrack(currentTrack);
    else dispatch(setWantsPlay(!wantsPlay));
  };

  return {
    playTrack,
    togglePlay,
    play: () => { if (!getState().playback.wantsPlay) togglePlay(); },
    pause: () => dispatch(setWantsPlay(false)),
    seek: (ms: number) => dispatch(requestSeek(ms)),
    setVolume: (value: number) => dispatch(setVolume(value)),
    toggleMuted: () => dispatch(toggleMuted()),
  };
};

export const usePlaybackActions = () => {
  const store = useStore<RootState>();
  return useMemo(() => playbackActions(store), [store]);
};

export const usePlaybackController = () => {
  const actions = usePlaybackActions();
  const state = useSelector(({ playback: p }: RootState) => ({
    currentTrack: p.currentTrack,
    onAir: p.onAir,
    status: p.status,
    wantsPlay: p.wantsPlay,
    volume: p.volume,
    muted: p.muted,
    error: p.error,
  }), shallowEqual);
  return { ...state, ...actions };
};

/** Seconds. Kept apart because it changes four times a second. */
export const usePosition = () => useSelector(({ playback: p }: RootState) => ({
  position: p.positionMs / 1000,
  duration: p.durationMs / 1000,
}), shallowEqual);
