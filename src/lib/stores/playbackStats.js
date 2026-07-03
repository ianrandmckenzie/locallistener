import { get } from 'svelte/store';
import { getTrack, getAllTracks, updateTrack } from '../data.js';
import { statsEnabled } from './settings.js';

/**
 * Tracks play counts (a "play" is counted once >=80% of a track has been
 * heard) and cumulative listening time per track. This module owns the
 * sampling state so both audio.js (which drives playback) and library.js
 * (which owns the tracks list) can react to updates without importing each
 * other — it depends only on db.js and settings.js.
 */

const SESSION_FLUSH_THRESHOLD = 20; // seconds; periodic autosave during long tracks
const PLAY_COUNT_THRESHOLD = 0.8;
const MAX_SAMPLE_GAP = 2; // seconds; bigger jumps are seeks, not listening

let sessionSeconds = 0;
let lastSample = null;
let playCounted = false;
let activeTrackId = null;

const handlers = new Set();

/**
 * Play-count increments and listen-time flushes both do read-modify-write on
 * the same track record as independent fire-and-forget async calls; without
 * serializing them, one could read a stale copy and clobber the other's
 * write. Chaining every write through this queue keeps them consistent.
 */
let writeChain = Promise.resolve();
function enqueueWrite(fn) {
  const result = writeChain.then(fn, fn);
  writeChain = result.then(
    () => {},
    () => {}
  );
  return result;
}

/** Registers a callback invoked with the updated track whenever stats are persisted. */
export function onStatsUpdate(fn) {
  handlers.add(fn);
  return () => handlers.delete(fn);
}

function notify(track) {
  for (const handler of handlers) handler(track);
}

/** Call when a new track starts loading, before playback begins. */
export function beginPlaybackSession(trackId) {
  flushPlaybackSession();
  activeTrackId = trackId;
  sessionSeconds = 0;
  lastSample = null;
  playCounted = false;
}

/** Resets only the play-counted flag, for a repeat-song loop replaying the same track. */
export function markLoopRestart() {
  playCounted = false;
  sessionSeconds = 0;
  lastSample = null;
}

/** Call on every timeupdate tick with the element's current position and duration. */
export function samplePlayback(currentTime, duration) {
  if (!get(statsEnabled) || activeTrackId == null) return;

  if (lastSample != null) {
    const delta = currentTime - lastSample;
    if (delta > 0 && delta < MAX_SAMPLE_GAP) sessionSeconds += delta;
  }
  lastSample = currentTime;

  if (!playCounted && duration > 0 && currentTime >= duration * PLAY_COUNT_THRESHOLD) {
    playCounted = true;
    incrementPlayCount(activeTrackId);
  }

  if (sessionSeconds >= SESSION_FLUSH_THRESHOLD) {
    flushPlaybackSession();
  }
}

function incrementPlayCount(trackId) {
  return enqueueWrite(async () => {
    const track = await getTrack(trackId);
    if (!track) return;
    const updated = { ...track, playCount: (track.playCount || 0) + 1 };
    await updateTrack(updated);
    notify(updated);
  });
}

/** Persists accumulated listening time for the active track without ending the session. */
export function flushPlaybackSession() {
  if (!get(statsEnabled) || activeTrackId == null || sessionSeconds < 0.5) {
    sessionSeconds = 0;
    return Promise.resolve();
  }
  const trackId = activeTrackId;
  const seconds = sessionSeconds;
  sessionSeconds = 0;
  return enqueueWrite(async () => {
    const track = await getTrack(trackId);
    if (!track) return;
    const updated = { ...track, listenSeconds: (track.listenSeconds || 0) + seconds };
    await updateTrack(updated);
    notify(updated);
  });
}

/** Call when the current track is cleared (e.g. deleted mid-playback). */
export function clearPlaybackSession() {
  activeTrackId = null;
  sessionSeconds = 0;
  lastSample = null;
  playCounted = false;
}

/** Clears play-count and listening-time history for every stored track. */
export async function clearTrackStats() {
  clearPlaybackSession();
  return enqueueWrite(async () => {
    const allTracks = await getAllTracks();
    for (const track of allTracks) {
      if ((track.playCount || 0) === 0 && (track.listenSeconds || 0) === 0) continue;
      const updated = { ...track, playCount: 0, listenSeconds: 0 };
      await updateTrack(updated);
      notify(updated);
    }
  });
}

/**
 * Test hook: resets session state only. Registered handlers are left
 * intact — they represent permanent module-level subscriptions (audio.js,
 * library.js), not per-test state.
 */
export function __resetPlaybackStatsForTesting() {
  clearPlaybackSession();
  writeChain = Promise.resolve();
}
