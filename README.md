# LocalListener

A local-first audio player with optional third-party backend support for
tracks and playlists. By default it runs fully offline as a plain browser SPA
or as a Tauri desktop app from the same codebase.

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

## Supported audio formats

Upload, drag-and-drop, and folder linking all accept any format an HTML5
`<audio>` element can plausibly play: MP3, WAV, OGG/OGA, FLAC, M4A/AAC, Opus,
and WebM. Codec support still varies slightly by browser (e.g. FLAC in older
Safari) — a file that fails to decode shows a clear error in the player bar
rather than failing silently. See [`src/lib/utils/audioTypes.js`](src/lib/utils/audioTypes.js).

## Icons

All icons live at `public/icons/duotone-sharp-light/*.svg` and are rendered
through [`src/components/Icon.svelte`](src/components/Icon.svelte) (`<Icon name="play" />`). The files currently
ship as blank placeholders — every emoji/unicode glyph in the UI (play,
pause, shuffle, add, delete, folder, etc.) was routed through this component
so real FontAwesome Pro artwork can be dropped into that folder later without
touching any component markup.

## Where audio lives (storage modes)

Track metadata, mixes, playlists, and playback state always live in
IndexedDB when you use the local library. The audio bytes have three homes,
and each track records its source, so modes can be mixed freely in one
library:

| Source           | How                                             | Where it works        | Storage cost |
| ---------------- | ------------------------------------------------ | --------------------- | ------------ |
| `idb` (upload)   | File copied into IndexedDB as a Blob            | Everywhere            | Counts against the browser quota |
| `folder` (link)  | File System Access directory handle + rel. path | Chromium browsers     | None — plays from disk |
| `tauri` (link)   | Native path streamed over Tauri's asset protocol | Desktop app           | None — plays from disk |

If you enable the third-party backend in **Settings → Advanced**, tracks and
playlists are read and written on that server instead of IndexedDB. Linked
folders, playback state, settings, and privacy preferences remain local to the
device.

The **Settings** tab shows a storage panel with the origin's quota usage
(`navigator.storage.estimate()`), a one-click *persistent storage* request
(protects against Safari's 7-day eviction), and the detected deployment mode.
Folder linking appears automatically where it's supported; browsers without
it (Safari, Firefox) fall back to copy-into-IndexedDB uploads.

Notes on quotas: Chromium allows an origin up to ~60% of the disk, Firefox is
similar, Safari is far more restrictive — on Safari, request persistence and
prefer exports as backups. Linked-folder permissions are re-requested per
browser session (one click on first playback); the Tauri app persists scope
grants across restarts.

## Play counts & listening time

A play is counted once playback of a track reaches 80% of its duration;
listening time accumulates from real playback progress (large jumps — seeks,
mix-timestamp clicks — are ignored so they don't inflate the total). Both are
stored per track and shown inline in the Library and Playlist views, plus
aggregated "Top artists" / "Top albums" and per-playlist totals. Everything
is computed client-side from the `tracks` object store — see
[`src/lib/stores/playbackStats.js`](src/lib/stores/playbackStats.js) (the sampling engine) and
[`src/lib/utils/stats.js`](src/lib/utils/stats.js) (display aggregation).

Recording and display are both gated by **Settings → Privacy → "Track play
counts and listening time"**. Turning it off stops new stats from being
recorded (not just hidden) and immediately hides existing counts from the UI;
turning it back on resumes recording going forward.

## Data model (`LocalAudioPlayerDB`)

| Store            | Contents                                                                 |
| ---------------- | ------------------------------------------------------------------------ |
| `tracks`         | `id`, `title`, `artist`, `album`, `duration`, `fileBlob`, `type` (`single`/`mix`), `timestamps` (`{songName, artist, timeInSeconds}[]`), `source`, `playCount`, `listenSeconds` |
| `playlists`      | `id`, `name`, `trackIds` (ordered)                                        |
| `playback_state` | Singleton snapshot: current track/time, volume, mute, shuffle/repeat mode, queue |
| `folders`        | Linked audio sources: File System Access handles or Tauri paths          |
| `settings`       | Singleton app preferences (currently: `statsEnabled`)                    |

## Features

- Persistent bottom player bar: play/pause, prev/next, seek, volume + mute,
  three-state shuffle (Off → Shuffle Playlist → Shuffle All) and repeat
  (Repeat All → Repeat Song → Don't Repeat; boots on Repeat All)
- Drag-and-drop upload for any supported audio format, stored as Blobs in IndexedDB
- Metadata editor with **Mix** support: mark a track as a DJ set and enter an
  inner tracklist with `MM:SS` / `HH:MM:SS` timestamps. While a mix plays, the
  bottom bar shows the inner song at the playback position; clicking a
  tracklist entry seeks to it
- Playlists: create / rename / delete, quick-add from the library, reorder
  with up/down controls; deleting a track scrubs it from every playlist
- Playback state survives refreshes (restored paused at the saved position)
- Play counts and listening time, per track / artist / album / playlist, with a privacy toggle
- **Import / export**: bundle the whole library (audio, metadata, mixes,
  playlists) into a single `.lap` file — export from **Settings**, import
  from **Upload** on the new device. The container is a JSON manifest
  followed by raw audio bytes — export composes it from stored Blobs without
  copying, and import slices the file lazily, so huge libraries never sit in
  memory. Importing appends; existing data is never overwritten.
  Folder- and Tauri-linked tracks are embedded as bytes on export, so a
  `.lap` file is the universal bridge between storage modes and devices
- **Folder linking**: play music in place from a linked folder (Chromium via
  the File System Access API, desktop app via the native picker) with zero
  browser-storage cost; unlinking removes references, never files

## Navigation

Library, Playlists, and Upload are the primary tabs. **Settings** sits apart
from them — pinned to the bottom of the desktop sidebar (below a divider) and
as the last tab on mobile — and holds everything that isn't day-to-day
library work: the storage panel, linked folders, library export, and the
stats privacy toggle. Import stays on the Upload tab next to the file
uploader, since restoring a backup is conceptually the same action as adding
files.

## Third-party backend

The app can point at an external backend for tracks and playlists. That mode
uses the same API documented in **Settings → Advanced → API docs** and is
implemented by the Rust server in [`src-backend/`](src-backend/README.md).
It is optional: the local IndexedDB library remains the default, and device-
local features such as linked folders, playback state, and settings stay on
the client either way.

## Architecture

```
src/
  lib/
    db.js              IndexedDB schema + data access
    backup.js          .lap library export/import container
    utils/
      time.js          timestamp parsing/formatting, mix-entry lookup
      audioTypes.js     supported audio extensions/MIME + file validation
      stats.js          play-count/listen-time aggregation for display
    storage/
      capabilities.js  deployment detection, quota estimate, persistence
      resolver.js      track source -> playable URL / Blob (idb/folder/tauri)
      probe.js         audio duration probing
    stores/
      audio.js         audio engine: HTML5 Audio + queue/shuffle/repeat state
      playbackStats.js  play-count/listen-time sampling and persistence
      library.js       tracks list + import/delete
      playlists.js     playlist CRUD + ordering
      folders.js       linked-folder scanning and management
      settings.js      app preferences (stats visibility)
      ui.js            active view / open playlist
  components/
    Icon.svelte        renders public/icons/duotone-sharp-light/*.svg
    PlayerBar, Nav, MobileNav, TrackEditor, StoragePanel, LinkedFolders
    views/             LibraryView, PlaylistsView, UploadView, SettingsView
public/icons/duotone-sharp-light/  icon placeholders (fill in from FontAwesome)
src-tauri/             Tauri 2 desktop shell (fs, dialog, persisted-scope)
tests/
  unit/                Vitest: store logic, time/stats/audioType utils
  e2e/                 Playwright: playback, backup, storage, stats flows
```
