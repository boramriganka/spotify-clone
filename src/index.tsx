import React, { lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { store } from './store';
import './styles/global.scss';
import AppShell from './layouts/AppShell';
import Home from './containers/Home';
import './containers/page.scss';

// The record page is the front door. The rest is fetched when it is asked for.
const Search = lazy(() => import('./containers/Search'));
const Playlist = lazy(() => import('./containers/Playlist'));
const Library = lazy(() => import('./containers/Library'));
const Artist = lazy(() => import('./containers/Artist'));
const Settings = lazy(() => import('./containers/Settings'));
const Taste = lazy(() => import('./containers/Taste'));
const Notes = lazy(() => import('./containers/Notes'));

const container = document.getElementById('root');
const root = createRoot(container!);

root.render(
  <React.StrictMode>
    <Provider store={store}>
      <HelmetProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route index element={<Home />} />
            <Route path="search" element={<Search />} />
            <Route path="library" element={<Library />} />
            <Route path="liked" element={<Playlist />} />
            <Route path="playlist/:id" element={<Playlist />} />
            <Route path="artist/:name?" element={<Artist />} />
            <Route path="taste" element={<Taste />} />
            {/* Old addresses */}
            <Route path="dna" element={<Navigate to="/taste" replace />} />
            <Route path="debug/providers" element={<Navigate to="/settings" replace />} />
            <Route path="notes" element={<Notes />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
        </BrowserRouter>
      </HelmetProvider>
    </Provider>
  </React.StrictMode>
);
