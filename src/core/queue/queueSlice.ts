import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { QueueItem, QueueSnapshot } from './queueTypes';

export interface QueueState {
  snapshot: QueueSnapshot | null;
  /** In the order they will be heard. Shuffle reorders this list, so what you see is what you get. */
  items: QueueItem[];
  currentIndex: number;
  repeatMode: 'off' | 'one' | 'all';
  shuffleEnabled: boolean;
  shuffleSeed: number;
}

const initialState: QueueState = {
  snapshot: null,
  items: [],
  currentIndex: -1,
  repeatMode: 'off',
  shuffleEnabled: false,
  shuffleSeed: 0,
};

const shuffled = <T>(list: T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const currentFirst = (state: QueueState) => {
  const current = state.items[state.currentIndex];
  if (!current) return;
  state.items = [current, ...shuffled(state.items.filter(item => item.id !== current.id))];
  state.currentIndex = 0;
};

/** -1 when the music stops here. */
export const nextIndex = ({ items, currentIndex, repeatMode }: QueueState): number => {
  if (currentIndex < items.length - 1) return currentIndex + 1;
  return repeatMode === 'all' && items.length ? 0 : -1;
};

export const previousIndex = ({ items, currentIndex, repeatMode }: QueueState): number => {
  if (currentIndex > 0) return currentIndex - 1;
  return repeatMode === 'all' && items.length ? items.length - 1 : -1;
};

const queueSlice = createSlice({
  name: 'queue',
  initialState,
  reducers: {
    setQueue: (state, action: PayloadAction<{ snapshot: QueueSnapshot; items: QueueItem[]; currentIndex: number }>) => {
      state.snapshot = action.payload.snapshot;
      state.items = action.payload.items;
      state.currentIndex = action.payload.currentIndex;
      if (state.shuffleEnabled) currentFirst(state);
    },
    setCurrentIndex: (state, action: PayloadAction<number>) => {
      state.currentIndex = action.payload;
    },
    addNext: (state, action: PayloadAction<QueueItem>) => {
      const current = state.items[state.currentIndex];
      // Halfway to the next one, so it stays put when shuffle is switched off again.
      state.items.splice(state.currentIndex + 1, 0, { ...action.payload, sourcePosition: (current?.sourcePosition ?? -1) + 0.5 });
    },
    appendToQueue: (state, action: PayloadAction<QueueItem>) => {
      const last = Math.max(-1, ...state.items.map(item => item.sourcePosition));
      state.items.push({ ...action.payload, sourcePosition: last + 1 });
    },
    removeItem: (state, action: PayloadAction<string>) => {
      const at = state.items.findIndex(item => item.id === action.payload);
      if (at === -1) return;
      state.items.splice(at, 1);
      if (at < state.currentIndex) state.currentIndex -= 1;
    },
    toggleShuffle: (state) => {
      state.shuffleEnabled = !state.shuffleEnabled;
      if (state.shuffleEnabled) {
        currentFirst(state);
      } else {
        const current = state.items[state.currentIndex];
        state.items = [...state.items].sort((a, b) => a.sourcePosition - b.sourcePosition);
        if (current) state.currentIndex = state.items.findIndex(item => item.id === current.id);
      }
    },
    setRepeatMode: (state, action: PayloadAction<QueueState['repeatMode']>) => {
      state.repeatMode = action.payload;
    },
    clearQueue: (state) => {
      state.snapshot = null;
      state.items = [];
      state.currentIndex = -1;
    }
  }
});

export const {
  setQueue,
  setCurrentIndex,
  addNext,
  appendToQueue,
  removeItem,
  toggleShuffle,
  setRepeatMode,
  clearQueue
} = queueSlice.actions;

export default queueSlice.reducer;
