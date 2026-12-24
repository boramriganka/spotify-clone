import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { MotionConfig } from 'framer-motion';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import { Outlet, useLocation } from 'react-router-dom';
import AudioEngine from '../components/AudioEngine';
import PlayerBar from '../components/PlayerBar/PlayerBar';
import Room from '../components/Room/Room';
import Toast from '../components/Toast/Toast';
import TopBar from '../components/TopBar/TopBar';
import { useDeck } from '../hooks/useDeck';
import { useIdle } from '../hooks/useIdle';
import { useNarrow } from '../hooks/useMedia';
import { usePlayerPersistence } from '../hooks/usePlayerPersistence';
import { useShortcuts } from '../hooks/useShortcuts';
import './AppShell.scss';

const PlayerSheet = lazy(() => import('../components/PlayerSheet/PlayerSheet'));
const QueuePanel = lazy(() => import('../components/QueuePanel/QueuePanel'));

const LIGHTS_DOWN_AFTER = 14000;

/** The frame stays still. Pages change inside it, and so do the colours. */
const AppShell: React.FC = () => {
  usePlayerPersistence();
  useShortcuts();
  const { pathname } = useLocation();
  const narrow = useNarrow();
  const { track, isCued, status } = useDeck();
  const isQueueOpen = useSelector((state: RootState) => state.ui.isQueueOpen);
  const onStage = pathname === '/';
  const hasPlayer = !!track && !isCued;

  const queueWanted = useRef(false);
  if (isQueueOpen) queueWanted.current = true;
  const lightsDown = useIdle(LIGHTS_DOWN_AFTER, onStage && status === 'playing' && !isQueueOpen);

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    if (lightsDown) document.documentElement.dataset.lights = 'down';
    else delete document.documentElement.dataset.lights;
  }, [lightsDown]);

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#main">Skip to content</a>
      <Room />
      <AudioEngine />
      <TopBar />
      <main id="main" tabIndex={-1} className="main" data-player={narrow ? (hasPlayer && !onStage ? 'mini' : undefined) : (hasPlayer || onStage ? 'bar' : undefined)}>
        <Suspense fallback={null}><Outlet /></Suspense>
      </main>
      {!narrow && <PlayerBar onStage={onStage} />}
      <Suspense fallback={null}>
        {narrow && !onStage && hasPlayer && <PlayerSheet />}
        {queueWanted.current && <QueuePanel />}
      </Suspense>
      <Toast />
    </MotionConfig>
  );
};

export default AppShell;
