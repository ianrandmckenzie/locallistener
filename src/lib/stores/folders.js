import { writable, get } from 'svelte/store';
import * as db from '../db.js';
import { tracks, refreshTracks, removeTrack } from './library.js';
import { probeDurationFromBlob, probeDurationFromUrl } from '../storage/probe.js';
import { isAudioFileName } from '../utils/audioTypes.js';
import { readAudioMetadata } from '../utils/audioMetadata.js';

/** All linked folders (File System Access handles or Tauri paths). */
export const folders = writable([]);

/** Non-null while a folder scan is running: { name, added, total }. */
export const scanProgress = writable(null);

export async function refreshFolders() {
  folders.set(await db.getAllFolders());
}

function titleFromPath(path) {
  const name = path.split('/').pop();
  return name.replace(/\.[^.]+$/, '');
}

/** Recursively collects audio files from a directory handle. Exported for tests. */
export async function collectAudioFiles(dirHandle, prefix = '') {
  const results = [];
  for await (const entry of dirHandle.values()) {
    if (entry.kind === 'directory') {
      results.push(...(await collectAudioFiles(entry, `${prefix}${entry.name}/`)));
    } else if (isAudioFileName(entry.name)) {
      results.push({ path: `${prefix}${entry.name}`, file: await entry.getFile() });
    }
  }
  return results;
}

async function addLinkedTracks(entries, folderId, makeSource, probe) {
  const tauriReadFile = async (path) => {
    try {
      const { readFile } = await import('@tauri-apps/plugin-fs');
      return new Blob([await readFile(path)]);
    } catch {
      return null;
    }
  };

  let added = 0;
  for (const entry of entries) {
    const file = entry.file ?? (entry.path ? await tauriReadFile(entry.path) : null);
    const metadata = file
      ? await readAudioMetadata(file)
      : { title: titleFromPath(entry.path), artist: '', album: '', duration: 0, artwork: null };
    await db.addTrack({
      title: metadata.title || titleFromPath(entry.path),
      artist: metadata.artist,
      album: metadata.album,
      duration: metadata.duration || (await probe(entry)),
      artwork: metadata.artwork ?? null,
      fileBlob: null,
      type: 'single',
      timestamps: [],
      source: makeSource(entry),
    });
    added++;
    scanProgress.update((p) => (p ? { ...p, added } : p));
  }
  return added;
}

/**
 * Browser folder linking via the File System Access API (Chromium).
 * Files stay on disk; tracks store a handle reference plus relative path.
 * @returns {Promise<{name: string, added: number}|null>} null if cancelled
 */
export async function linkBrowserFolder() {
  let handle;
  try {
    handle = await window.showDirectoryPicker({
      id: 'localplayer-music',
      mode: 'read',
    });
  } catch (err) {
    if (err?.name === 'AbortError') return null; // user cancelled the picker
    throw err;
  }

  scanProgress.set({ name: handle.name, added: 0, total: null });
  try {
    const files = await collectAudioFiles(handle);
    scanProgress.set({ name: handle.name, added: 0, total: files.length });
    const folderId = await db.addFolder({ kind: 'fsa', name: handle.name, handle });
    const added = await addLinkedTracks(
      files,
      folderId,
      (entry) => ({ kind: 'folder', folderId, path: entry.path }),
      (entry) => probeDurationFromBlob(entry.file)
    );
    await Promise.all([refreshTracks(), refreshFolders()]);
    return { name: handle.name, added };
  } finally {
    scanProgress.set(null);
  }
}

/** Recursively collects audio file paths under a Tauri directory. */
async function collectTauriAudioFiles(dir) {
  const { readDir } = await import('@tauri-apps/plugin-fs');
  const { join } = await import('@tauri-apps/api/path');
  const results = [];
  const entries = await readDir(dir);
  for (const entry of entries) {
    const path = await join(dir, entry.name);
    if (entry.isDirectory) {
      results.push(...(await collectTauriAudioFiles(path)));
    } else if (entry.isFile && isAudioFileName(entry.name)) {
      results.push({ path });
    }
  }
  return results;
}

/**
 * Tauri folder linking: native directory picker, files play in place over
 * the asset protocol. No browser storage is used at all.
 * @returns {Promise<{name: string, added: number}|null>} null if cancelled
 */
export async function linkTauriFolder() {
  const { open } = await import('@tauri-apps/plugin-dialog');
  const dir = await open({ directory: true, title: 'Choose a music folder' });
  if (!dir) return null;

  const name = dir.split(/[\\/]/).filter(Boolean).pop() || dir;
  scanProgress.set({ name, added: 0, total: null });
  try {
    const { convertFileSrc } = await import('@tauri-apps/api/core');
    const files = await collectTauriAudioFiles(dir);
    scanProgress.set({ name, added: 0, total: files.length });
    const folderId = await db.addFolder({ kind: 'tauri', name, path: dir });
    const added = await addLinkedTracks(
      files,
      folderId,
      (entry) => ({ kind: 'tauri', folderId, path: entry.path }),
      (entry) => probeDurationFromUrl(convertFileSrc(entry.path))
    );
    await Promise.all([refreshTracks(), refreshFolders()]);
    return { name, added };
  } finally {
    scanProgress.set(null);
  }
}

/**
 * Unlinks a folder and removes every track that referenced it (references
 * only — the files on disk are untouched).
 */
export async function unlinkFolder(folderId) {
  const linked = get(tracks).filter((t) => t.source?.folderId === folderId);
  for (const track of linked) {
    await removeTrack(track.id);
  }
  await db.deleteFolder(folderId);
  await refreshFolders();
}
