import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { setQueueOpen } from '../../store/slices/uiSlice';
import { useQueue } from '../../core/queue/useQueue';
import { heardSeconds, isFull } from '../../utils/track';
import { clock, plural } from '../../utils/time';
import { scaleFor } from '../TrackList/TrackList';
import './QueuePanel.scss';

const QueueList: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { items, currentIndex, goTo, remove } = useQueue();
  const close = useRef<HTMLButtonElement>(null);
  const coming = items.slice(currentIndex + 1);
  const scale = scaleFor(coming.map(i => i.track));
  const minutes = Math.round(coming.reduce((sum, i) => sum + heardSeconds(i.track), 0) / 60);
  useEffect(() => { close.current?.focus({ preventScroll: true }); }, []);

  return (
    <>
      <header>
        <h2>Up next</h2>
        <button type="button" className="link" ref={close} onClick={onClose}>Close</button>
      </header>
      {coming.length ? (
        <>
          <p className="queue__sum">{plural(coming.length, 'song')}, about {plural(Math.max(1, minutes), 'minute')}. Each line is as long as its song.</p>
          <ol>
            {coming.map((item, i) => (
              <li key={item.id}>
                <button type="button" onClick={() => goTo(currentIndex + 1 + i)}><b>{item.track.name}</b><span>{item.track.artist}</span></button>
                <span>{isFull(item.track) ? clock(heardSeconds(item.track)) : 'Preview'}</span>
                <button type="button" className="queue__drop" aria-label={`Take ${item.track.name} out`} onClick={() => remove(item.id)}><X size={18} aria-hidden="true" /></button>
                <i style={{ width: `${Math.max(2, Math.min(1, heardSeconds(item.track) / scale) * 100)}%` }} />
              </li>
            ))}
          </ol>
        </>
      ) : <p className="lead">Nothing after this one. Open the menu on any song and choose “Add to the queue”.</p>}
    </>
  );
};

const QueuePanel: React.FC = () => {
  const open = useSelector((state: RootState) => state.ui.isQueueOpen);
  const dispatch = useDispatch();
  const close = () => dispatch(setQueueOpen(false));
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          className="queue"
          aria-label="Up next"
          initial={{ x: '100%' }}
          animate={{ x: 0, transition: { duration: 0.32, ease: [0.2, 0.8, 0.2, 1] } }}
          exit={{ x: '100%', transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
          onKeyDown={e => { if (e.key === 'Escape') close(); }}
        >
          <QueueList onClose={close} />
        </motion.aside>
      )}
    </AnimatePresence>
  );
};

export default QueuePanel;
