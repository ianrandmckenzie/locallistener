import { writable } from 'svelte/store';
import * as db from '../data.js';
import { removeFromQueue } from './audio.js';
import { probeDurationFromBlob } from '../storage/probe.js';
import { onStatsUpdate } from './playbackStats.js';
import { readAudioMetadata } from '../utils/audioMetadata.js';

/** All tracks in the library, kept in sync with IndexedDB. */
export const tracks = writable([]);

// Reflect play count / listen time updates live without a full DB refetch.
onStatsUpdate((updated) => {
  tracks.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
});

export async function refreshTracks() {
  tracks.set(await db.getAllTracks());
}

export async function addTrackRecord(track) {
  const id = await db.addTrack(track);
  await refreshTracks();
  return id;
}

/**
 * Reads an MP3 File, measures its duration via a temporary object URL,
 * and stores it as a Blob in IndexedDB.
 * @returns {Promise<number>} the new track id
 */
export async function importFile(file, extra = {}) {
  const metadata = await readAudioMetadata(file);
  const id = await db.addTrack({
    title: extra.title ?? metadata.title,
    artist: extra.artist ?? metadata.artist,
    album: extra.album ?? metadata.album,
    duration: extra.duration ?? metadata.duration ?? (await probeDurationFromBlob(file)),
    fileBlob: file,
    type: extra.type ?? 'single',
    timestamps: extra.timestamps ?? [],
    source: extra.source ?? { kind: 'idb' },
    ...extra,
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
