import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { store } from './store';
import './styles/global.scss';
import AppShell from './layouts/AppShell';
import Home from './containers/Home';
import Search from './containers/Search';
import Playlist from './containers/Playlist';
import Library from './containers/Library';
import Artist from './containers/Artist';
import Settings from './containers/Settings';
import Taste from './containers/Taste';
import './containers/page.scss';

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
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
        </BrowserRouter>
      </HelmetProvider>
    </Provider>
  </React.StrictMode>
);
