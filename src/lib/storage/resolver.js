import { getFolder } from '../db.js';

/**
 * Resolves a track's audio regardless of where it lives:
 *   - { kind: 'idb' } (or no source): Blob/ArrayBuffer stored in IndexedDB
 *   - { kind: 'folder', folderId, path }: File System Access API handle
 *   - { kind: 'tauri', path }: native file served over Tauri's asset protocol
 *   - { kind: 'remote' }: fetched from the configured third-party backend
 */

export function trackSource(track) {
  return track.source ?? { kind: 'idb' };
}

function idbBlob(track) {
  if (track.fileBlob instanceof Blob) return track.fileBlob;
  if (track.fileBlob) return new Blob([track.fileBlob], { type: 'audio/mpeg' });
  throw new Error('Track has no stored audio data.');
}

/**
 * Checks (and, given a user gesture, requests) read permission on a stored
 * directory handle. Browsers reset handle permission per session, so this
 * runs before every folder read; the prompt only appears when needed.
 */
export async function ensureHandlePermission(handle) {
  if ((await handle.queryPermission({ mode: 'read' })) === 'granted') return true;
  return (await handle.requestPermission({ mode: 'read' })) === 'granted';
}

/**
 * Walks a relative path ("Artist/Album/track.mp3") from a directory handle
 * down to the file. Exported for tests.
 */
export async function getFileFromDirectoryHandle(dirHandle, path) {
  const segments = path.split('/').filter(Boolean);
  const fileName = segments.pop();
  let dir = dirHandle;
  for (const segment of segments) {
    dir = await dir.getDirectoryHandle(segment);
  }
  const fileHandle = await dir.getFileHandle(fileName);
  return fileHandle.getFile();
}

async function folderBlob(source) {
  const folder = await getFolder(source.folderId);
  if (!folder) {
    throw new Error('This track’s linked folder was removed.');
  }
  if (!(await ensureHandlePermission(folder.handle))) {
    throw new Error(`Access to "${folder.name}" was denied. Re-grant it and try again.`);
  }
  try {
    return await getFileFromDirectoryHandle(folder.handle, source.path);
  } catch (err) {
    if (err?.name === 'NotFoundError') {
      throw new Error(`"${source.path}" no longer exists in "${folder.name}".`);
    }
    throw err;
  }
}

async function tauriBlob(source) {
  const { readFile } = await import('@tauri-apps/plugin-fs');
  const bytes = await readFile(source.path);
  return new Blob([bytes], { type: 'audio/mpeg' });
}

/**
 * Returns the full audio Blob for a track (used by export, and by any code
 * that needs the bytes). May prompt for folder permission.
 */
export async function resolveTrackBlob(track) {
  const source = trackSource(track);
  switch (source.kind) {
    case 'idb':
      return idbBlob(track);
    case 'folder':
      return folderBlob(source);
    case 'tauri':
      return tauriBlob(source);
    case 'podcast-episode': {
      if (track.fileBlob instanceof Blob || track.fileBlob) return idbBlob(track);
      const audioUrl = source.url || track.podcastEpisodeUrl;
      if (!audioUrl) {
        throw new Error('This podcast episode does not have an audio URL.');
      }
      const res = await fetch(audioUrl);
      if (!res.ok) {
        throw new Error(`Could not fetch podcast episode audio (${res.status}).`);
      }
      const bytes = await res.arrayBuffer();
      const mime = res.headers.get('content-type') || 'audio/mpeg';
      return new Blob([bytes], { type: mime });
    }
    case 'remote': {
      const { fetchAudioBlob } = await import('../remote.js');
      return fetchAudioBlob(track);
    }
    default:
      throw new Error(`Unknown track source "${source.kind}".`);
  }
}

/**
 * Returns a playable URL for a track.
 * `transient` URLs are object URLs the caller must revoke when done;
 * Tauri asset URLs stream straight from disk and need no cleanup.
 *
 * @returns {Promise<{url: string, transient: boolean}>}
 */
export async function resolveTrackSrc(track) {
  const source = trackSource(track);
  if (source.kind === 'tauri') {
    const { convertFileSrc } = await import('@tauri-apps/api/core');
    return { url: convertFileSrc(source.path), transient: false };
  }
  if (source.kind === 'podcast-episode' && !(track.fileBlob instanceof Blob || track.fileBlob)) {
    const audioUrl = source.url || track.podcastEpisodeUrl;
    if (!audioUrl) throw new Error('This podcast episode does not have an audio URL.');
    return { url: audioUrl, transient: false };
  }
  const blob = await resolveTrackBlob(track);
  return { url: URL.createObjectURL(blob), transient: true };
}
