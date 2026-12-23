import { Playlist, Track } from '../providers/types';

const PLAYLISTS_KEY = 'spotify_clone_user_playlists';
export const PLAYLISTS_CHANGED = 'playlists_updated';

export const getUserPlaylists = (): Playlist[] => {
  const stored = localStorage.getItem(PLAYLISTS_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored);
  } catch (e) {
    return [];
  }
};

const store = (playlists: Playlist[]) => {
  localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists));
  window.dispatchEvent(new Event(PLAYLISTS_CHANGED));
};

export const saveUserPlaylist = (name: string, tracks: Track[] = [], description = ''): Playlist => {
  const newPlaylist: Playlist = {
    id: `local-playlist-${Date.now()}`,
    name,
    description,
    image: tracks[0]?.image || '',
    owner: 'You',
    tracks,
    provider: 'local',
    type: 'playlist'
  };
  store([...getUserPlaylists(), newPlaylist]);
  return newPlaylist;
};

/** False when the song was already there. */
export const addTrackToPlaylist = (playlistId: string, track: Track): boolean => {
  const playlists = getUserPlaylists();
  const playlist = playlists.find(p => p.id === playlistId);
  if (!playlist || playlist.tracks.some(t => t.id === track.id)) return false;
  playlist.tracks.push(track);
  store(playlists);
  return true;
};

export const removeTrackFromPlaylist = (playlistId: string, trackId: string) =>
  store(getUserPlaylists().map(p => (p.id === playlistId ? { ...p, tracks: p.tracks.filter(t => t.id !== trackId) } : p)));

export const deleteUserPlaylist = (playlistId: string) => store(getUserPlaylists().filter(p => p.id !== playlistId));
