<div align="center">

# 💿 Runout

**A record player for the web, built with React, TypeScript & Redux.**

Named after the last stretch of groove beside the label, which the needle only reaches if you hear the whole song. Formerly Spotify Neo.

One record at a time, standing inside its own name, in a room painted with the colours of its cover. Real music from several open providers, with full songs and previews side by side.

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-4-3178C6?logo=typescript&logoColor=white)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-1.9-764ABC?logo=redux&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-6-CA4245?logo=reactrouter&logoColor=white)
![Sass](https://img.shields.io/badge/Sass-SCSS-CC6699?logo=sass&logoColor=white)

</div>

---

## ✨ Highlights

- 💿 **The record is the player** — a full song is grooved to the middle, a preview only at the edge. Turn the disc by hand to move through the song, press the sleeve to read its back.
- 🎨 **The album owns the room** — five colours are read from the cover in a worker, corrected until all text passes contrast, and set as one group of tokens. Every surface follows, light or dark.
- 🔀 **Sound and colour cross over together** — two audio decks and one published number. Set the overlap to a clean cut, 0.9, 4 or 8 seconds in Settings.
- 📏 **Length you can see** — records in a crate are as wide as they are long, previews are thin spines, and the line under every song in a list is drawn to scale.
- 🎵 **Real music, multiple sources** — searches **Audius**, **Jamendo** and **iTunes** in parallel. Names are cleaned on the way in ("_Low_Tide__FULL_VIDEO_Song" becomes "Low Tide"), with the original kept.
- 📚 **Your library** — likes, playlists, history and a Taste page that shows the covers before it counts them, all kept in the browser.
- 📱 **One drag on a phone** — the mini player grows into the full player under your finger and can be caught half way.
- ⌨️ **Keyboard and media keys** — Space, arrows, M and /, plus the system media controls. Reduced motion is respected.

---

## 🖼️ Screenshots

The records in these pictures are invented test data.

| The record page | The same page, another record |
| :---: | :---: |
| ![Record page in yellow](screenshots/record.png) | ![Record page in maroon](screenshots/record-dark.png) |

| The back of the sleeve | Full songs and previews side by side |
| :---: | :---: |
| ![Sleeve notes](screenshots/sleeve-notes.png) | ![Search results](screenshots/side-by-side.png) |

<div align="center"><img src="screenshots/phone.png" width="300" alt="The record page on a phone" /></div>

---

## 🧱 Tech Stack

| Area | Choice |
| --- | --- |
| UI | React 18 + TypeScript |
| State | Redux Toolkit (with localStorage persistence middleware) |
| Routing | React Router v6 |
| Styling | Sass / SCSS, with Archivo and Newsreader self-hosted (SIL OFL) |
| Animation | Framer Motion |
| Icons | Lucide |
| Data | Audius, Jamendo & iTunes public APIs (via Axios) |
| Tooling | Create React App, Playwright |

---

## 🏗️ Architecture

The app is organised around a provider-agnostic music service and a dedicated playback core.

```
src/
├── providers/        # Music sources behind a common interface
│   ├── AudiusProvider.ts
│   ├── JamendoProvider.ts
│   ├── iTunesProvider.ts
│   ├── localProvider.ts    # User playlists / local data
│   └── index.ts            # MusicService — searches all providers, ranks results
├── core/
│   ├── player/       # Engine (two decks), crossfade number, playback slice
│   ├── color/        # Palette extraction, contrast, worker, cache
│   ├── queue/        # Queue, shuffle, repeat
│   ├── settings/     # Preferences
│   └── persistence/  # Storage helpers
├── components/
│   ├── Room/         # Reads the crossfade number and paints the tokens
│   ├── Stage/        # Poster title, disc, sleeve, tonearm
│   ├── Crate/        # Records on edge, as wide as they are long
│   ├── PlayerBar/  PlayerSheet/  QueuePanel/  SeekBar/
│   └── TrackList/  SideBySide/  Cover/  TopBar/  Toast/  AudioEngine.tsx
├── containers/       # Screens: Home, Search, Library, Playlist, Artist, Taste, Settings
├── layouts/          # AppShell
├── services/         # Mood search, taste, persistence
├── store/            # Redux slices + persistence middleware
└── styles/           # Tokens, mixins, global SCSS
```

**How data flows:** each screen calls `musicService.search()`, which queries every provider with `Promise.allSettled`, normalises the results into a shared `MediaItem` shape, cleans their names, and puts full songs first. The engine watches the store and drives two audio elements. When a new record makes its first sound it publishes one number from 0 to 1, and volume, colours and cover all follow it. Likes, recently played and created playlists are persisted to `localStorage` and rehydrated on load.

---

## 🚀 Getting Started

**Prerequisites:** Node.js 18+ and npm.

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server (http://localhost:3008)
npm start

# 3. Create a production build
npm run build
```

> The app talks to public music APIs (Audius / Jamendo / iTunes) directly from the browser — no API keys required to run it.

### Available scripts

| Script | What it does |
| --- | --- |
| `npm start` | Runs the app in development on port `3008` |
| `npm run build` | Produces an optimised production build in `build/` |
| `npm test` | Runs the test runner |
| `npm run build-css` | Compiles SCSS to CSS |
| `npm run watch-css` | Watches and recompiles SCSS |

---

## ⚙️ Configuration

Provider endpoints can be overridden with environment variables (e.g. `REACT_APP_AUDIUS_API_BASE`). Crossfade length, full songs first, and hiding previews are set in the app under **Settings**, which can also ask each source whether it is answering. The product name is one constant in `src/brand.ts`, plus `public/index.html` and `public/manifest.json`.

---

## 📦 Deployment

The project ships with configuration for static hosting (`netlify.toml`) and produces a standard CRA `build/` output that can be deployed to any static host.

---

<div align="center">

Built with 🖤 for music.

</div>
