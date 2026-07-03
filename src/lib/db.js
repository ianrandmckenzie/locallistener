import { openDB } from 'idb';

const DB_NAME = 'LocalAudioPlayerDB';
const DB_VERSION = 3;

export const TRACKS = 'tracks';
export const PLAYLISTS = 'playlists';
export const PLAYBACK_STATE = 'playback_state';
export const FOLDERS = 'folders';
export const SETTINGS = 'settings';

/** Single key under which the playback state snapshot is stored. */
const STATE_KEY = 'current';

let dbPromise = null;

function isPlainObject(value) {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function cloneForStorage(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => cloneForStorage(item));
  if (!isPlainObject(value)) return value;

  const out = {};
  for (const key of Reflect.ownKeys(value)) {
    out[key] = cloneForStorage(value[key]);
  }
  return out;
}

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(TRACKS)) {
          db.createObjectStore(TRACKS, { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(PLAYLISTS)) {
          db.createObjectStore(PLAYLISTS, { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(PLAYBACK_STATE)) {
          db.createObjectStore(PLAYBACK_STATE);
        }
        // v2: linked audio sources (FileSystemDirectoryHandles / Tauri paths)
        if (!db.objectStoreNames.contains(FOLDERS)) {
          db.createObjectStore(FOLDERS, { keyPath: 'id', autoIncrement: true });
        }
        // v3: app-wide preferences (e.g. play/listen stats visibility)
        if (!db.objectStoreNames.contains(SETTINGS)) {
          db.createObjectStore(SETTINGS);
        }
      },
    });
  }
  return dbPromise;
}

/* ------------------------------- tracks -------------------------------- */

/**
 * @param {{ title: string, artist: string, album: string, duration: number,
 *           fileBlob: Blob, type: 'single'|'mix',
 *           timestamps: Array<{songName: string, artist: string, timeInSeconds: number}> }} track
 * @returns {Promise<number>} the new track id
 */
export async function addTrack(track) {
  const db = await getDB();
  try {
    return await db.add(TRACKS, cloneForStorage(track));
  } catch (err) {
    // Some WebKit builds refuse to store Blobs in IndexedDB. Fall back to
    // raw bytes; the player and export accept either representation.
    if (track.fileBlob instanceof Blob) {
      return db.add(TRACKS, {
        ...cloneForStorage(track),
        fileBlob: await track.fileBlob.arrayBuffer(),
      });
    }
    throw err;
  }
}

export async function updateTrack(track) {
  const db = await getDB();
  return db.put(TRACKS, cloneForStorage(track));
}

export async function getTrack(id) {
  const db = await getDB();
  return db.get(TRACKS, id);
}

export async function getAllTracks() {
  const db = await getDB();
  return db.getAll(TRACKS);
}

/**
 * Deletes a track and removes its id from every playlist, atomically.
 */
export async function deleteTrack(id) {
  const db = await getDB();
  const tx = db.transaction([TRACKS, PLAYLISTS], 'readwrite');
  tx.objectStore(TRACKS).delete(id);
  const playlistStore = tx.objectStore(PLAYLISTS);
  const playlists = await playlistStore.getAll();
  for (const playlist of playlists) {
    if (playlist.trackIds.includes(id)) {
      playlist.trackIds = playlist.trackIds.filter((tid) => tid !== id);
      playlistStore.put(playlist);
    }
  }
  await tx.done;
}

/* ------------------------------ playlists ------------------------------ */

/** @returns {Promise<number>} the new playlist id */
export async function createPlaylist(name) {
  const db = await getDB();
  return db.add(PLAYLISTS, { name, trackIds: [] });
}

export async function updatePlaylist(playlist) {
  const db = await getDB();
  return db.put(PLAYLISTS, cloneForStorage(playlist));
}

export async function getPlaylist(id) {
  const db = await getDB();
  return db.get(PLAYLISTS, id);
}

export async function getAllPlaylists() {
  const db = await getDB();
  return db.getAll(PLAYLISTS);
}

export async function deletePlaylist(id) {
  const db = await getDB();
  return db.delete(PLAYLISTS, id);
}

/* ------------------------------- folders -------------------------------- */

/**
 * A linked audio source. For browsers with the File System Access API:
 * { kind: 'fsa', name, handle: FileSystemDirectoryHandle }. For Tauri:
 * { kind: 'tauri', name, path }.
 * @returns {Promise<number>} the new folder id
 */
export async function addFolder(folder) {
  const db = await getDB();
  return db.add(FOLDERS, cloneForStorage(folder));
}

export async function getFolder(id) {
  const db = await getDB();
  return db.get(FOLDERS, id);
}

export async function getAllFolders() {
  const db = await getDB();
  return db.getAll(FOLDERS);
}

export async function deleteFolder(id) {
  const db = await getDB();
  return db.delete(FOLDERS, id);
}

/* ---------------------------- playback state --------------------------- */

/**
 * @param {{ currentTrackId: number|null, currentTime: number, volume: number,
 *           muted: boolean, repeatMode: string, shuffleMode: string,
 *           queue: number[], queueIndex: number }} state
 */
export async function savePlaybackState(state) {
  const db = await getDB();
  return db.put(PLAYBACK_STATE, cloneForStorage(state), STATE_KEY);
}

export async function loadPlaybackState() {
  const db = await getDB();
  return db.get(PLAYBACK_STATE, STATE_KEY);
}

/* ------------------------------- settings ------------------------------- */

/** @param {{ statsEnabled: boolean }} settings */
export async function saveSettings(settings) {
  const db = await getDB();
  return db.put(SETTINGS, cloneForStorage(settings), STATE_KEY);
}

export async function loadSettings() {
  const db = await getDB();
  return db.get(SETTINGS, STATE_KEY);
}
