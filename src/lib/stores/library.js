import { writable } from 'svelte/store';
import * as db from '../data.js';
import { removeFromQueue } from './audio.js';
import { probeDurationFromBlob } from '../storage/probe.js';
import { onStatsUpdate } from './playbackStats.js';

/** All tracks in the library, kept in sync with IndexedDB. */
export const tracks = writable([]);

// Reflect play count / listen time updates live without a full DB refetch.
onStatsUpdate((updated) => {
  tracks.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
});

export async function refreshTracks() {
  tracks.set(await db.getAllTracks());
}

/**
 * Reads an MP3 File, measures its duration via a temporary object URL,
 * and stores it as a Blob in IndexedDB.
 * @returns {Promise<number>} the new track id
 */
export async function importFile(file) {
  const duration = await probeDurationFromBlob(file);
  const id = await db.addTrack({
    title: file.name.replace(/\.[^.]+$/, ''),
    artist: '',
    album: '',
    duration,
    fileBlob: file,
    type: 'single',
    timestamps: [],
    source: { kind: 'idb' },
  });
  await refreshTracks();
  return id;
}

export async function saveTrack(track) {
  await db.updateTrack(track);
  await refreshTracks();
}

export async function removeTrack(id) {
  await db.deleteTrack(id);
  removeFromQueue(id);
  await refreshTracks();
}
