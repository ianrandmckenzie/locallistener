# LocalPlayer

A local-first, offline audio player. There is no backend, no uploads, no
accounts. It runs as a plain browser SPA and as a Tauri desktop app from the
same codebase.

## Stack

- **Svelte 5** (runes) + **Vite** — plain SPA, no SvelteKit server routes
- **TailwindCSS v4** — dark, mobile-first UI with safe-area support
- **IndexedDB** via the [`idb`](https://github.com/jakearchibald/idb) wrapper
- **Tauri 2** desktop shell (optional) with fs / dialog / persisted-scope plugins
- **Vitest** (unit, jsdom + fake-indexeddb) and **Playwright** (E2E)

## Commands

```sh
npm install
npm run dev          # dev server (browser)
npm run build        # production build to dist/
npm test             # Vitest unit tests
npm run test:e2e     # Playwright E2E (needs: npx playwright install chromium webkit)
npm run tauri dev    # desktop app, dev mode (needs Rust)
npm run tauri build  # desktop app bundles (.app / .dmg etc.)
```

## Where audio lives (storage modes)

Track metadata, mixes, playlists, and playback state always live in
IndexedDB. The audio bytes have three homes, and each track records its
source, so modes can be mixed freely in one library:

| Source           | How                                             | Where it works        | Storage cost |
| ---------------- | ------------------------------------------------ | --------------------- | ------------ |
| `idb` (upload)   | File copied into IndexedDB as a Blob            | Everywhere            | Counts against the browser quota |
| `folder` (link)  | File System Access directory handle + rel. path | Chromium browsers     | None — plays from disk |
| `tauri` (link)   | Native path streamed over Tauri's asset protocol | Desktop app           | None — plays from disk |

The **Upload** tab shows a storage panel with the origin's quota usage
(`navigator.storage.estimate()`), a one-click *persistent storage* request
(protects against Safari's 7-day eviction), and the detected deployment mode.
Folder linking appears automatically where it's supported; browsers without
it (Safari, Firefox) fall back to copy-into-IndexedDB uploads.

Notes on quotas: Chromium allows an origin up to ~60% of the disk, Firefox is
similar, Safari is far more restrictive — on Safari, request persistence and
prefer exports as backups. Linked-folder permissions are re-requested per
browser session (one click on first playback); the Tauri app persists scope
grants across restarts.

## Data model (`LocalAudioPlayerDB`)

| Store            | Contents                                                                 |
| ---------------- | ------------------------------------------------------------------------ |
| `tracks`         | `id`, `title`, `artist`, `album`, `duration`, `fileBlob`, `type` (`single`/`mix`), `timestamps` (`{songName, artist, timeInSeconds}[]`) |
| `playlists`      | `id`, `name`, `trackIds` (ordered)                                        |
| `playback_state` | Singleton snapshot: current track/time, volume, mute, shuffle/repeat mode, queue |

## Features

- Persistent bottom player bar: play/pause, prev/next, seek, volume + mute,
  three-state shuffle (Off → Shuffle Playlist → Shuffle All) and repeat
  (Repeat All → Repeat Song → Don't Repeat; boots on Repeat All)
- Drag-and-drop MP3 upload, stored as Blobs in IndexedDB
- Metadata editor with **Mix** support: mark a track as a DJ set and enter an
  inner tracklist with `MM:SS` / `HH:MM:SS` timestamps. While a mix plays, the
  bottom bar shows the inner song at the playback position; clicking a
  tracklist entry seeks to it
- Playlists: create / rename / delete, quick-add from the library, reorder
  with up/down controls; deleting a track scrubs it from every playlist
- Playback state survives refreshes (restored paused at the saved position)
- **Import / export**: bundle the whole library (audio, metadata, mixes,
  playlists) into a single `.lap` file from the Upload tab and import it on a
  new device. The container is a JSON manifest followed by raw audio bytes —
  export composes it from stored Blobs without copying, and import slices the
  file lazily, so huge libraries never sit in memory. Importing appends;
  existing data is never overwritten. Folder- and Tauri-linked tracks are
  embedded as bytes on export, so a `.lap` file is the universal bridge
  between storage modes and devices
- **Folder linking**: play music in place from a linked folder (Chromium via
  the File System Access API, desktop app via the native picker) with zero
  browser-storage cost; unlinking removes references, never files

## Architecture

```
src/
  lib/
    db.js              IndexedDB schema + data access
    backup.js          .lap library export/import container
    storage/
      capabilities.js  deployment detection, quota estimate, persistence
      resolver.js      track source -> playable URL / Blob (idb/folder/tauri)
      probe.js         audio duration probing
src-tauri/             Tauri 2 desktop shell (fs, dialog, persisted-scope)
    utils/time.js      timestamp parsing/formatting, mix-entry lookup
    stores/
      audio.js         audio engine: HTML5 Audio + queue/shuffle/repeat state
      library.js       tracks list + import/delete
      playlists.js     playlist CRUD + ordering
      ui.js            active view / open playlist
  components/          PlayerBar, Nav, MobileNav, TrackEditor, views/
tests/
  unit/                Vitest: store logic, time utils
  e2e/                 Playwright: create playlist → play flow
```
