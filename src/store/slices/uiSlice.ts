import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Track } from '../../providers/types';

export interface Cue { tracks: Track[]; index: number; sourceId: string }

interface UiState {
  /** Before anything has played: the record standing on the stage, and the crate it came from. */
  cue: Cue | null;
  isQueueOpen: boolean;
  toast: { text: string; n: number } | null;
}

const initialState: UiState = { cue: null, isQueueOpen: false, toast: null };

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setCue: (state, action: PayloadAction<Cue | null>) => {
      state.cue = action.payload;
    },
    moveCue: (state, action: PayloadAction<number>) => {
      if (!state.cue) return;
      const { length } = state.cue.tracks;
      state.cue.index = (state.cue.index + action.payload + length) % length;
    },
    setQueueOpen: (state, action: PayloadAction<boolean>) => {
      state.isQueueOpen = action.payload;
    },
    say: (state, action: PayloadAction<string>) => {
      state.toast = { text: action.payload, n: (state.toast?.n || 0) + 1 };
    },
    hush: (state) => {
      state.toast = null;
    },
  },
});

export const { setCue, moveCue, setQueueOpen, say, hush } = uiSlice.actions;
export default uiSlice.reducer;
