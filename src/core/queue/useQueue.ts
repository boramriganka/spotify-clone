import { useMemo } from 'react';
import { useSelector, useStore } from 'react-redux';
import { RootState } from '../../store';
import {
  setQueue,
  setCurrentIndex,
  addNext as addNextAction,
  appendToQueue as appendAction,
  removeItem,
  toggleShuffle,
  setRepeatMode,
  clearQueue,
  nextIndex,
  previousIndex,
} from './queueSlice';
import { QueueItem, QueueSnapshot } from './queueTypes';
import { NeoTrack, normalizeTrack } from '../../utils/trackNormalizer';
import { playbackActions } from '../player/usePlaybackController';

type AppStore = { dispatch: (action: any) => any; getState: () => RootState };

let added = 0;
const manualItem = (track: NeoTrack): QueueItem => ({
  id: `manual-${track.id}-${Date.now()}-${++added}`,
  trackId: track.id,
  track,
  sourcePosition: 0,
  availability: 'playable'
});

export const queueActions = (store: AppStore) => {
  const { dispatch, getState } = store;
  const { playTrack } = playbackActions(store);

  const goTo = (index: number) => {
    const item = getState().queue.items[index];
    if (!item) return false;
    dispatch(setCurrentIndex(index));
    playTrack(item.track);
    return true;
  };

  return {
    startPlaybackFromContext: (params: {
      sourceType: QueueSnapshot['sourceType'];
      sourceId: string;
      tracks: any[];
      startTrackId?: string;
    }) => {
      const normalizedTracks = params.tracks.map(normalizeTrack).filter((t): t is NeoTrack => !!t);
      if (!normalizedTracks.length) return;
      const queueItems: QueueItem[] = normalizedTracks.map((track, index) => ({
        id: `${params.sourceType}-${params.sourceId}-${track.id}-${index}`,
        trackId: track.id,
        track,
        sourcePosition: index,
        availability: 'playable'
      }));

      const snapshot: QueueSnapshot = {
        id: `${params.sourceType}-${params.sourceId}-${Date.now()}`,
        sourceType: params.sourceType,
        sourceId: params.sourceId,
        queueItemIds: queueItems.map(item => item.id),
        createdAt: Date.now()
      };

      const startIndex = Math.max(0, normalizedTracks.findIndex(t => t.id === params.startTrackId));
      dispatch(setQueue({ snapshot, items: queueItems, currentIndex: startIndex }));
      playTrack(normalizedTracks[startIndex]);
    },

    playNow: (track: any) => {
      const normalized = normalizeTrack(track);
      if (!normalized) return;
      dispatch(addNextAction(manualItem(normalized)));
      goTo(getState().queue.currentIndex + 1);
    },

    goTo,
    /** False when there is nothing after this one. */
    next: () => goTo(nextIndex(getState().queue)),
    previous: () => {
      const { queue, playback } = getState();
      const index = previousIndex(queue);
      if (playback.positionMs > 3000 || index === -1) playbackActions(store).seek(0);
      else goTo(index);
    },

    addNext: (track: any) => {
      const normalized = normalizeTrack(track);
      if (normalized) dispatch(addNextAction(manualItem(normalized)));
    },
    append: (track: any) => {
      const normalized = normalizeTrack(track);
      if (normalized) dispatch(appendAction(manualItem(normalized)));
    },
    remove: (id: string) => dispatch(removeItem(id)),
    toggleShuffle: () => dispatch(toggleShuffle()),
    setRepeatMode: (mode: 'off' | 'one' | 'all') => dispatch(setRepeatMode(mode)),
    clearQueue: () => dispatch(clearQueue())
  };
};

export const useQueueActions = () => {
  const store = useStore<RootState>();
  return useMemo(() => queueActions(store), [store]);
};

export const useQueue = () => {
  const { items, currentIndex, repeatMode, shuffleEnabled, snapshot } = useSelector((state: RootState) => state.queue);
  return { items, currentIndex, repeatMode, shuffleEnabled, snapshot, ...useQueueActions() };
};
