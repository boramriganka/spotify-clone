import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { NeoTrack } from '../../utils/trackNormalizer';
import { isFull } from '../../utils/track';
import { PlaybackSession, PlaybackCheckpoint } from '../persistence/playbackPersistence';

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'error' | 'unavailable' | 'blocked' | 'ended';

interface PlaybackState {
  currentTrack: NeoTrack | null;
  /** The record on the stage: the one whose colours fill the room. Set when its sound (or its turn) arrives. */
  onAir: NeoTrack | null;
  /** What the listener asked for. `status` is what the audio is doing about it. */
  wantsPlay: boolean;
  /** Goes up with every request to put a record on, so asking for the same one twice still counts. */
  loadId: number;
  seekRequest: { ms: number; n: number };
  status: PlaybackStatus;
  positionMs: number;
  durationMs: number;
  volume: number;
  muted: boolean;
  error: string | null;
  session: PlaybackSession | null;
  checkpoint: PlaybackCheckpoint | null;
  isRestored: boolean;
}

const initialState: PlaybackState = {
  currentTrack: null,
  onAir: null,
  wantsPlay: false,
  loadId: 0,
  seekRequest: { ms: 0, n: 0 },
  status: 'idle',
  positionMs: 0,
  durationMs: 0,
  volume: 0.7,
  muted: false,
  error: null,
  session: null,
  checkpoint: null,
  isRestored: false,
};

const knownLength = (track: NeoTrack | null) => (track && isFull(track) ? track.durationMs || (track.duration || 0) * 1000 : 0);

const playbackSlice = createSlice({
  name: 'playback',
  initialState,
  reducers: {
    setTrack: (state, action: PayloadAction<NeoTrack | null>) => {
      state.currentTrack = action.payload;
      state.status = action.payload ? 'loading' : 'idle';
      state.wantsPlay = !!action.payload;
      state.loadId += 1;
      state.positionMs = 0;
      state.durationMs = knownLength(action.payload);
      state.error = null;
    },
    setWantsPlay: (state, action: PayloadAction<boolean>) => {
      state.wantsPlay = action.payload;
    },
    setOnAir: (state, action: PayloadAction<NeoTrack | null>) => {
      state.onAir = action.payload;
    },
    setStatus: (state, action: PayloadAction<PlaybackStatus>) => {
      state.status = action.payload;
    },
    setPosition: (state, action: PayloadAction<number>) => {
      state.positionMs = action.payload;
    },
    requestSeek: (state, action: PayloadAction<number>) => {
      const ms = Math.max(0, action.payload);
      state.positionMs = ms;
      state.seekRequest = { ms, n: state.seekRequest.n + 1 };
    },
    setDuration: (state, action: PayloadAction<number>) => {
      state.durationMs = action.payload;
    },
    setVolume: (state, action: PayloadAction<number>) => {
      state.volume = action.payload;
      state.muted = false;
    },
    toggleMuted: (state) => {
      state.muted = !state.muted;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
      if (action.payload) {
        state.status = 'error';
      }
    },
    setSession: (state, action: PayloadAction<PlaybackSession | null>) => {
      state.session = action.payload;
    },
    setCheckpoint: (state, action: PayloadAction<PlaybackCheckpoint | null>) => {
      state.checkpoint = action.payload;
    },
    restoreSession: (state, action: PayloadAction<{ session: PlaybackSession; checkpoint: PlaybackCheckpoint | null; track: NeoTrack | null }>) => {
      const { session, checkpoint, track } = action.payload;
      state.session = session;
      state.checkpoint = checkpoint;
      state.currentTrack = track;
      state.positionMs = checkpoint && checkpoint.trackId === track?.id ? checkpoint.positionMs : 0;
      state.durationMs = knownLength(track);
      state.wantsPlay = false;
      state.loadId += 1;
      state.status = track ? 'paused' : 'idle';
      state.isRestored = true;
    },
    completeRestoration: (state) => {
      state.isRestored = true;
    }
  }
});

export const {
  setTrack,
  setWantsPlay,
  setOnAir,
  setStatus,
  setPosition,
  requestSeek,
  setDuration,
  setVolume,
  toggleMuted,
  setError,
  setSession,
  setCheckpoint,
  restoreSession,
  completeRestoration
} = playbackSlice.actions;

export default playbackSlice.reducer;
