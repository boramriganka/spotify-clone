import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { storage } from '../persistence/storage';

export interface Preferences {
  /** Seconds two records overlap. Their colours overlap for exactly as long. 0 is a clean cut. */
  crossfade: number;
  preferFull: boolean;
  hidePreviews: boolean;
  /** The needle, the motor and the last groove. Never over the music. */
  turntable: boolean;
}

export const CROSSFADES = [0, 0.9, 4, 8];

const fromOldSettings = (): Partial<Preferences> => {
  try {
    const old = JSON.parse(localStorage.getItem('spotify_settings_toggles') || 'null');
    return old ? { preferFull: old.preferFullSongs !== false, hidePreviews: !!old.hidePreviews } : {};
  } catch { return {}; }
};

const initialState: Preferences = {
  crossfade: 0.9,
  preferFull: true,
  hidePreviews: false,
  turntable: true,
  ...fromOldSettings(),
  ...storage.load<Partial<Preferences>>('preferences', {}),
};

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState,
  reducers: {
    setPreferences: (state, action: PayloadAction<Partial<Preferences>>) => ({ ...state, ...action.payload }),
  },
});

export const { setPreferences } = preferencesSlice.actions;
export default preferencesSlice.reducer;
