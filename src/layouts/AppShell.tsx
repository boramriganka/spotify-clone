import React, { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { Outlet, useLocation } from 'react-router-dom';
import AudioEngine from '../components/AudioEngine';
import PlayerBar from '../components/PlayerBar/PlayerBar';
import PlayerSheet from '../components/PlayerSheet/PlayerSheet';
import QueuePanel from '../components/QueuePanel/QueuePanel';
import Room from '../components/Room/Room';
import Toast from '../components/Toast/Toast';
import TopBar from '../components/TopBar/TopBar';
import { useDeck } from '../hooks/useDeck';
import { useNarrow } from '../hooks/useMedia';
import { usePlayerPersistence } from '../hooks/usePlayerPersistence';
import { useShortcuts } from '../hooks/useShortcuts';
import './AppShell.scss';

/** The frame stays still. Pages change inside it, and so do the colours. */
const AppShell: React.FC = () => {
  usePlayerPersistence();
  useShortcuts();
  const { pathname } = useLocation();
  const narrow = useNarrow();
  const { track, isCued } = useDeck();
  const onStage = pathname === '/';
  const hasPlayer = !!track && !isCued;

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#main">Skip to content</a>
      <Room />
      <AudioEngine />
      <TopBar />
      <main id="main" tabIndex={-1} className="main" data-player={narrow ? (hasPlayer && !onStage ? 'mini' : undefined) : (hasPlayer || onStage ? 'bar' : undefined)}>
        <Outlet />
      </main>
      {narrow ? !onStage && <PlayerSheet /> : <PlayerBar onStage={onStage} />}
      <QueuePanel />
      <Toast />
    </MotionConfig>
  );
};

export default AppShell;
