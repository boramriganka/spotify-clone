import { useMemo } from 'react';
import { useSelector, useStore } from 'react-redux';
import { RootState } from '../store';
import { moveCue } from '../store/slices/uiSlice';
import { playbackActions, usePlaybackController } from '../core/player/usePlaybackController';
import { queueActions } from '../core/queue/useQueue';

type AppStore = { dispatch: (action: any) => any; getState: () => RootState };

/** One set of buttons, whether a record is playing or only standing there waiting. */
export const deckActions = (store: AppStore) => {
  const player = playbackActions(store);
  const queue = queueActions(store);
  const idle = () => !store.getState().playback.currentTrack;
  return {
    toggle: () => {
      const { cue } = store.getState().ui;
      if (!idle()) player.togglePlay();
      else if (cue) {
        queue.startPlaybackFromContext({
          sourceType: 'manual', sourceId: cue.sourceId, tracks: cue.tracks, startTrackId: cue.tracks[cue.index].id,
        });
      }
    },
    next: () => { if (idle()) store.dispatch(moveCue(1)); else queue.next(); },
    previous: () => { if (idle()) store.dispatch(moveCue(-1)); else queue.previous(); },
  };
};

export const useDeck = () => {
  const store = useStore<RootState>();
  const actions = useMemo(() => deckActions(store), [store]);
  const { currentTrack, onAir, status, wantsPlay, error } = usePlaybackController();
  const cue = useSelector((state: RootState) => state.ui.cue);
  const cued = cue ? cue.tracks[cue.index] : null;
  return {
    ...actions,
    /** What the bar talks about: answers a press at once. */
    track: currentTrack || cued,
    /** What stands on the stage: changes when the sound does. */
    staged: onAir,
    isCued: !currentTrack && !!cued,
    status, wantsPlay, error,
  };
};

export const statusLine = (status: string, error: string | null, full = true): string | null => {
  switch (status) {
    case 'loading': return 'Finding the song';
    case 'buffering': return 'Waiting for more of the song';
    case 'blocked': return 'Your browser wants you to press play';
    case 'ended': return full ? 'You heard it to the end' : 'That was the preview';
    case 'unavailable':
    case 'error': return error || 'This one would not play.';
    default: return null;
  }
};
