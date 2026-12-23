import React, { useEffect, useRef, useState } from 'react';
import { Heart, MoreHorizontal } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../../store';
import { toggleLike } from '../../store/slices/playerSlice';
import { say } from '../../store/slices/uiSlice';
import { usePosition } from '../../core/player/usePlaybackController';
import { useQueueActions } from '../../core/queue/useQueue';
import { useUserPlaylists } from '../../hooks/useUserPlaylists';
import { addTrackToPlaylist, saveUserPlaylist } from '../../providers/localProvider';
import { AnyTrack, heardSeconds, isFull } from '../../utils/track';
import { shareTrack } from '../../utils/share';
import { clock } from '../../utils/time';
import Cover from '../Cover/Cover';
import './TrackList.scss';

/** Lines are drawn at one scale up to this length. A two-hour mix would flatten everything else. */
const LONGEST = 480;
export const scaleFor = (tracks: AnyTrack[]) => Math.min(LONGEST, Math.max(60, ...tracks.map(heardSeconds)));

const RowMenu: React.FC<{ track: AnyTrack; onRemove?: () => void }> = ({ track, onRemove }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const playlists = useUserPlaylists();
  const { addNext, append } = useQueueActions();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;
    box.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') { setOpen(false); button.current?.focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const items = Array.from(box.current!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    }
    if (['Escape', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
  };

  const item = (label: string, act: () => string | null | void | Promise<string | null>) => (
    <button key={label} type="button" role="menuitem" tabIndex={-1} onClick={async () => {
      setOpen(false);
      button.current?.focus();
      const told = await act();
      if (told) dispatch(say(told));
    }}>{label}</button>
  );

  return (
    <div className="row__menu" ref={box} onKeyDown={onKeyDown}>
      <button type="button" ref={button} className="row__icon" aria-haspopup="menu" aria-expanded={open} aria-label={`More for ${track.name}`} onClick={() => setOpen(o => !o)}>
        <MoreHorizontal size={20} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" aria-label={`More for ${track.name}`}>
          {item('Play next', () => { addNext(track); return 'Playing next'; })}
          {item('Add to the queue', () => { append(track); return 'Added to the queue'; })}
          {item(`More by ${track.artist}`, () => navigate(`/artist/${encodeURIComponent(track.artist)}`))}
          {item('Share', () => shareTrack(track))}
          {onRemove && item('Remove from this playlist', () => { onRemove(); return 'Removed'; })}
          <hr />
          {playlists.map(p => item(`Add to ${p.name}`, () => (addTrackToPlaylist(p.id, track as any) ? `Added to ${p.name}` : `Already in ${p.name}`)))}
          {item('New playlist with this', () => { saveUserPlaylist(track.name, [track as any]); return 'Playlist made. It is in your library'; })}
        </div>
      )}
    </div>
  );
};

/** In the row that is playing, the length line fills as the song goes. */
const Progress: React.FC = () => {
  const { position, duration } = usePosition();
  return <i className="row__now" style={{ transform: `scaleX(${duration ? Math.min(1, position / duration) : 0})` }} />;
};

interface TrackRowProps {
  track: AnyTrack;
  scale: number;
  active?: boolean;
  onPlay: () => void;
  onRemove?: () => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({ track, scale, active, onPlay, onRemove }) => {
  const dispatch = useDispatch();
  const liked = useSelector((state: RootState) => state.player.likedTrackIds.includes(track.id));
  const full = isFull(track);
  const heard = heardSeconds(track);
  return (
    <li className="row" aria-current={active || undefined}>
      <Cover record={track} size={48} />
      <div className="row__text">
        <button type="button" className="row__play" onClick={onPlay} title={track.name}>{track.name}</button>
        <span>{track.artist}</span>
      </div>
      <span className="row__time">{full ? (heard ? clock(heard) : '') : 'Preview'}</span>
      <button type="button" className="row__icon" aria-pressed={liked} aria-label={`Like ${track.name}`} onClick={() => dispatch(toggleLike(track as any))}>
        <Heart size={18} aria-hidden="true" fill={liked ? 'currentColor' : 'none'} />
      </button>
      <RowMenu track={track} onRemove={onRemove} />
      <span className="row__length" style={{ width: `${Math.max(2, Math.min(1, heard / scale) * 100)}%` }} aria-hidden="true">{active && <Progress />}</span>
    </li>
  );
};

interface TrackListProps {
  tracks: AnyTrack[];
  label: string;
  scale?: number;
  onPlay: (track: AnyTrack) => void;
  onRemove?: (track: AnyTrack) => void;
}

/** A list where the line under each song is as long as the song. */
const TrackList: React.FC<TrackListProps> = ({ tracks, label, scale, onPlay, onRemove }) => {
  const currentId = useSelector((state: RootState) => state.playback.currentTrack?.id);
  const shared = scale || scaleFor(tracks);
  return (
    <ul className="rows" aria-label={label}>
      {tracks.map(track => (
        <TrackRow
          key={track.id}
          track={track}
          scale={shared}
          active={track.id === currentId}
          onPlay={() => onPlay(track)}
          onRemove={onRemove && (() => onRemove(track))}
        />
      ))}
    </ul>
  );
};

export default TrackList;
