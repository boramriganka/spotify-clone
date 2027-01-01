import { useEffect } from 'react';
import { useStore } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store';
import { playbackActions } from '../core/player/usePlaybackController';
import { deckActions } from './useDeck';

export const SHORTCUTS: [string, string][] = [
  ['Space', 'Play or pause'],
  ['Right, left', 'Next record, previous record'],
  ['M', 'Mute'],
  ['F', 'Full screen'],
  ['/', 'Search'],
];

const typing = (el: HTMLElement) => el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);

export const useShortcuts = () => {
  const store = useStore<RootState>();
  const navigate = useNavigate();
  useEffect(() => {
    const deck = deckActions(store);
    const player = playbackActions(store);
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing(el)) return;
      const act = (action: () => void) => { event.preventDefault(); action(); };
      // Space on a button or a link belongs to that button or link.
      if (event.key === ' ' && !el.closest('button, a, [role="slider"], summary')) act(deck.toggle);
      else if (event.key === 'ArrowRight' && !el.closest('[role="slider"]')) act(deck.next);
      else if (event.key === 'ArrowLeft' && !el.closest('[role="slider"]')) act(deck.previous);
      else if (event.key === 'm' || event.key === 'M') act(player.toggleMuted);
      else if ((event.key === 'f' || event.key === 'F') && document.documentElement.requestFullscreen) {
        act(() => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); });
      } else if (event.key === '/') act(() => navigate('/search'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [store, navigate]);
};
