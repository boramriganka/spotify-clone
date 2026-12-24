import React, { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { say } from '../../store/slices/uiSlice';
import { AnyTrack, isFull, songSeconds, sourceName } from '../../utils/track';
import { NeoTrack } from '../../utils/trackNormalizer';
import { shareTrack } from '../../utils/share';
import { longDate, spoken } from '../../utils/time';

/** The back of the sleeve: who played, where it came from, what the file was called. Only what we know. */
const SleeveNotes: React.FC<{ track: AnyTrack; side: number; onClose: () => void }> = ({ track: given, side, onClose }) => {
  const track = given as NeoTrack;
  const dispatch = useDispatch();
  const [raw, setRaw] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  const full = isFull(track);
  const length = songSeconds(track);
  const album = track.album && track.album !== track.name && track.album !== track.originalName ? track.album : null;

  useEffect(() => { close.current?.focus({ preventScroll: true }); }, []);

  const { releaseDate, genre, bpm, key, link } = track;
  const when = longDate(releaseDate);
  const facts = [genre, bpm && `${bpm} beats a minute`, key && `in ${key}`].filter(Boolean).join(', ');

  const share = async () => { const told = await shareTrack(track); if (told) dispatch(say(told)); };

  return (
    <div className="notes" style={{ fontSize: Math.min(24, Math.max(15, side / 18)) }} onKeyDown={e => { if (e.key === 'Escape') onClose(); }}>
      <div className="notes__text">
        <p className="notes__lead">Played by <Link to={`/artist/${encodeURIComponent(track.artist)}`}>{track.artist}</Link>{album && <> on <cite>{album}</cite></>}.</p>
        <p>
          {full
            ? <>The full song{length > 0 && `, ${spoken(length)}`}, from {sourceName(track)}.</>
            : <>A preview from {sourceName(track)}{length > 0 && `. The whole song runs ${spoken(length)}`}. <Link to={`/search?q=${encodeURIComponent(`${track.name} ${track.artist}`)}&show=full`}>Look for the full song</Link></>}
        </p>
        {(when || facts) && <p>{when && `Released ${when}. `}{facts && `${facts}.`}</p>}
        {track.originalName && (raw
          ? <p className="notes__raw">{track.originalName}</p>
          : <p><button type="button" className="link" onClick={() => setRaw(true)}>What the file calls it</button></p>)}
      </div>
      <div className="notes__acts">
        <button type="button" className="link" ref={close} onClick={onClose}>Turn it back</button>
        {link && <a className="link" href={link} target="_blank" rel="noreferrer">{track.source === 'itunes' || (track as any).provider === 'itunes' ? 'Apple Music' : sourceName(track)}</a>}
        <button type="button" className="link" onClick={share}>Share</button>
      </div>
    </div>
  );
};

export default SleeveNotes;
