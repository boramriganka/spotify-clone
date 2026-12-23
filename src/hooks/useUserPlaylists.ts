import { useEffect, useState } from 'react';
import { PLAYLISTS_CHANGED, getUserPlaylists } from '../providers/localProvider';

export const useUserPlaylists = () => {
  const [playlists, setPlaylists] = useState(getUserPlaylists);
  useEffect(() => {
    const update = () => setPlaylists(getUserPlaylists());
    window.addEventListener(PLAYLISTS_CHANGED, update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(PLAYLISTS_CHANGED, update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return playlists;
};
