import { writable, derived, get } from 'svelte/store';
import { savePlaybackState, loadPlaybackState } from '../db.js';
import { getTrack, getAllTracks } from '../data.js';
import { currentMixEntry } from '../utils/time.js';
import { resolveTrackSrc } from '../storage/resolver.js';
import {
  beginPlaybackSession,
  samplePlayback,
  flushPlaybackSession,
  markLoopRestart,
  clearPlaybackSession,
  onStatsUpdate,
  __resetPlaybackStatsForTesting,
} from './playbackStats.js';

/* ----------------------------- mode cycles ----------------------------- */

export const SHUFFLE_MODES = ['off', 'playlist', 'all'];
export const REPEAT_MODES = ['all', 'song', 'off'];

export function nextShuffleMode(mode) {
  const i = SHUFFLE_MODES.indexOf(mode);
  return SHUFFLE_MODES[(i + 1) % SHUFFLE_MODES.length];
}

export function nextRepeatMode(mode) {
  const i = REPEAT_MODES.indexOf(mode);
  return REPEAT_MODES[(i + 1) % REPEAT_MODES.length];
}

/**
 * Fisher–Yates shuffle. `rng` is injectable for deterministic tests.
 * If `keepFirst` is provided and present in the array, it is moved to the
 * front so the currently playing track stays at the head of the new queue.
 */
export function shuffleArray(items, rng = Math.random, keepFirst = undefined) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (keepFirst !== undefined) {
    const idx = arr.indexOf(keepFirst);
    if (idx > 0) {
      arr.splice(idx, 1);
      arr.unshift(keepFirst);
    }
  }
  return arr;
}

/* -------------------------------- state -------------------------------- */

export const currentTrack = writable(null); // full track object or null
export const isPlaying = writable(false);
export const currentTime = writable(0);
export const duration = writable(0);
export const volume = writable(1);
export const muted = writable(false);
export const shuffleMode = writable('off');
export const repeatMode = writable('all'); // default on boot per spec
export const queue = writable([]); // ordered track ids
export const queueIndex = writable(-1);

/** Human-readable reason the last track failed to load, or null. */
export const playbackError = writable(null);

/**
 * The unshuffled playback context (playlist order or library order) that the
 * queue was built from, so turning shuffle off can restore the original order.
 */
let playContext = [];

/** For mix tracks: the inner song at the current playback position. */
export const currentMixSong = derived(
  [currentTrack, currentTime],
  ([$track, $time]) => {
    if (!$track || $track.type !== 'mix') return null;
    return currentMixEntry($track.timestamps, $time);
  }
);

/* ---------------------------- audio element ---------------------------- */

let audio = null;
let objectUrl = null;
let lastPersistedTime = 0;

function ensureAudio() {
  if (audio || typeof window === 'undefined') return audio;
  audio = new Audio();
  audio.preload = 'auto';

  audio.addEventListener('timeupdate', () => {
    currentTime.set(audio.currentTime);
    samplePlayback(audio.currentTime, audio.duration);
    // Persist position occasionally so a refresh resumes close to where
    // playback was, without hammering IndexedDB on every timeupdate.
    if (Math.abs(audio.currentTime - lastPersistedTime) >= 5) {
      lastPersistedTime = audio.currentTime;
      persistState();
    }
  });
  audio.addEventListener('durationchange', () => {
    if (Number.isFinite(audio.duration)) duration.set(audio.duration);
  });
  audio.addEventListener('play', () => {
    isPlaying.set(true);
    persistState();
  });
  audio.addEventListener('pause', () => {
    isPlaying.set(false);
    persistState();
    flushPlaybackSession();
  });
  audio.addEventListener('ended', handleEnded);
  if (typeof window !== 'undefined') {
    // Best-effort: capture listening time even if the tab closes mid-track.
    window.addEventListener('pagehide', () => flushPlaybackSession());
  }
  return audio;
}

// Keep the "now playing" track reflecting freshly-persisted play count /
// listen time so the player bar and any future now-playing UI stay live.
onStatsUpdate((updated) => {
  currentTrack.update((t) => (t && t.id === updated.id ? updated : t));
});

/** Test hook: inject a fake media element. */
export function __setAudioElementForTesting(el) {
  audio = el;
}

/* ----------------------------- persistence ----------------------------- */

export async function persistState() {
  try {
    await savePlaybackState({
      currentTrackId: get(currentTrack)?.id ?? null,
      currentTime: get(currentTime),
      volume: get(volume),
      muted: get(muted),
      repeatMode: get(repeatMode),
      shuffleMode: get(shuffleMode),
      queue: get(queue),
      queueIndex: get(queueIndex),
    });
  } catch {
    // Persistence is best-effort; never let it break playback.
  }
}

/**
 * Restores persisted playback state on boot. The last track is loaded
 * paused at its saved position (browsers block autoplay anyway).
 */
export async function initAudio() {
  ensureAudio();
  const saved = await loadPlaybackState();
  if (!saved) return;

  if (typeof saved.volume === 'number') volume.set(saved.volume);
  if (typeof saved.muted === 'boolean') muted.set(saved.muted);
  if (REPEAT_MODES.includes(saved.repeatMode)) repeatMode.set(saved.repeatMode);
  if (SHUFFLE_MODES.includes(saved.shuffleMode)) shuffleMode.set(saved.shuffleMode);
  if (Array.isArray(saved.queue)) {
    queue.set(saved.queue);
    playContext = [...saved.queue];
  }
  if (typeof saved.queueIndex === 'number') queueIndex.set(saved.queueIndex);
  applyVolume();

  if (saved.currentTrackId != null) {
    const track = await getTrack(saved.currentTrackId);
    if (track) {
      await loadTrack(track, { autoplay: false, startTime: saved.currentTime || 0 });
    }
  }
}

/* ------------------------------ core engine ---------------------------- */

function applyVolume() {
  if (!audio) return;
  audio.volume = get(volume);
  audio.muted = get(muted);
}

async function loadTrack(track, { autoplay = true, startTime = 0 } = {}) {
  const el = ensureAudio();
  if (!el) return;
  let src;
  try {
    src = await resolveTrackSrc(track);
  } catch (err) {
    playbackError.set(`Can't play "${track.title}": ${err.message}`);
    return;
  }
  playbackError.set(null);
  beginPlaybackSession(track.id);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = src.transient ? src.url : null;
  el.src = src.url;
  currentTrack.set(track);
  currentTime.set(startTime);
  duration.set(track.duration || 0);
  lastPersistedTime = startTime;
  el.currentTime = startTime;
  applyVolume();
  if (autoplay) {
    try {
      await el.play();
    } catch {
      // Autoplay may be blocked until first user gesture; state stays paused.
    }
  }
  await persistState();
}

/**
 * Starts playback of the track at `index` within `contextIds` (a playlist's
 * ordered ids, or the library order). Respects the active shuffle mode.
 */
export async function playFromContext(contextIds, index) {
  playContext = [...contextIds];
  const startId = contextIds[index];
  const mode = get(shuffleMode);

  let q;
  if (mode === 'off') {
    q = [...contextIds];
  } else if (mode === 'playlist') {
    q = shuffleArray(contextIds, Math.random, startId);
  } else {
    const all = await getAllTracks();
    q = shuffleArray(all.map((t) => t.id), Math.random, startId);
  }
  queue.set(q);
  queueIndex.set(q.indexOf(startId));

  const track = await getTrack(startId);
  if (track) await loadTrack(track);
}

export async function playTrackById(id) {
  const q = get(queue);
  const idx = q.indexOf(id);
  if (idx >= 0) {
    queueIndex.set(idx);
    const track = await getTrack(id);
    if (track) await loadTrack(track);
  } else {
    await playFromContext([...q, id], q.length);
  }
}

export async function togglePlay() {
  const el = ensureAudio();
  if (!el || !get(currentTrack)) return;
  if (el.paused) {
    try {
      await el.play();
    } catch {
      /* blocked until user gesture */
    }
  } else {
    el.pause();
  }
}

export function seek(seconds) {
  const el = ensureAudio();
  if (!el) return;
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  el.currentTime = Number.isFinite(el.duration) && el.duration > 0 ? Math.min(clamped, el.duration) : clamped;
  currentTime.set(el.currentTime);
}

export function skipBy(deltaSeconds) {
  const el = ensureAudio();
  if (!el) return;
  seek(el.currentTime + deltaSeconds);
}

export async function next() {
  const q = get(queue);
  if (q.length === 0) return;
  let idx = get(queueIndex) + 1;
  if (idx >= q.length) {
    if (get(repeatMode) === 'all') {
      idx = 0;
    } else {
      // End of queue with repeat off: stop playback.
      if (audio) audio.pause();
      return;
    }
  }
  queueIndex.set(idx);
  const track = await getTrack(q[idx]);
  if (track) await loadTrack(track);
}

export async function previous() {
  const el = ensureAudio();
  // Standard behavior: restart the track unless we're within its first 3s.
  if (el && el.currentTime > 3) {
    seek(0);
    return;
  }
  const q = get(queue);
  if (q.length === 0) return;
  let idx = get(queueIndex) - 1;
  if (idx < 0) idx = get(repeatMode) === 'all' ? q.length - 1 : 0;
  queueIndex.set(idx);
  const track = await getTrack(q[idx]);
  if (track) await loadTrack(track);
}

async function handleEnded() {
  if (get(repeatMode) === 'song') {
    markLoopRestart(); // a fresh play, counted again once 80% is heard
    seek(0);
    try {
      await audio.play();
    } catch {
      /* ignore */
    }
    return;
  }
  await next();
}

/* ------------------------------- controls ------------------------------ */

export function setVolume(v) {
  const clamped = Math.min(1, Math.max(0, v));
  volume.set(clamped);
  if (clamped > 0) muted.set(false);
  applyVolume();
  persistState();
}

export function toggleMute() {
  muted.update((m) => !m);
  applyVolume();
  persistState();
}

/** Off -> Shuffle Playlist -> Shuffle All -> Off. Rebuilds the queue. */
export async function cycleShuffle() {
  const mode = nextShuffleMode(get(shuffleMode));
  shuffleMode.set(mode);
  const currentId = get(currentTrack)?.id;

  let q;
  if (mode === 'off') {
    q = [...playContext];
  } else if (mode === 'playlist') {
    q = shuffleArray(playContext, Math.random, currentId);
  } else {
    const all = await getAllTracks();
    q = shuffleArray(all.map((t) => t.id), Math.random, currentId);
  }
  queue.set(q);
  queueIndex.set(currentId != null ? Math.max(0, q.indexOf(currentId)) : -1);
  persistState();
}

/** Repeat All -> Repeat Song -> Don't Repeat -> Repeat All. */
export function cycleRepeat() {
  repeatMode.set(nextRepeatMode(get(repeatMode)));
  persistState();
}

function syncQueueIndex(nextQueue) {
  const currentId = get(currentTrack)?.id ?? null;
  if (currentId != null) {
    queueIndex.set(nextQueue.indexOf(currentId));
    return;
  }
  const previousIndex = get(queueIndex);
  if (nextQueue.length === 0) {
    queueIndex.set(-1);
  } else if (previousIndex < 0) {
    queueIndex.set(-1);
  } else {
    queueIndex.set(Math.min(previousIndex, nextQueue.length - 1));
  }
}

export function setQueueOrder(trackIds) {
  const nextQueue = [...trackIds];
  queue.set(nextQueue);
  syncQueueIndex(nextQueue);
  persistState();
}

export function enqueueToQueue(trackId) {
  const q = get(queue);
  if (q.includes(trackId)) return false;
  const nextQueue = [...q, trackId];
  queue.set(nextQueue);
  syncQueueIndex(nextQueue);
  persistState();
  return true;
}

export function moveQueueItem(fromIndex, toIndex) {
  const q = [...get(queue)];
  if (
    fromIndex < 0 ||
    fromIndex >= q.length ||
    toIndex < 0 ||
    toIndex >= q.length ||
    fromIndex === toIndex
  ) {
    return false;
  }
  const [item] = q.splice(fromIndex, 1);
  q.splice(toIndex, 0, item);
  setQueueOrder(q);
  return true;
}

/**
 * Called when a track is deleted from the library: drop it from the queue
 * and clear it from the player if it was loaded.
 */
export function removeFromQueue(trackId) {
  playContext = playContext.filter((id) => id !== trackId);
  const q = get(queue);
  const idx = q.indexOf(trackId);
  if (idx >= 0) {
    const newQueue = q.filter((id) => id !== trackId);
    queue.set(newQueue);
    syncQueueIndex(newQueue);
  }
  if (get(currentTrack)?.id === trackId) {
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    clearPlaybackSession();
    currentTrack.set(null);
    currentTime.set(0);
    duration.set(0);
  }
  persistState();
}

/** Test hook: reset all stores to their boot defaults. */
export function __resetForTesting() {
  playbackError.set(null);
  currentTrack.set(null);
  isPlaying.set(false);
  currentTime.set(0);
  duration.set(0);
  volume.set(1);
  muted.set(false);
  shuffleMode.set('off');
  repeatMode.set('all');
  queue.set([]);
  queueIndex.set(-1);
  playContext = [];
  audio = null;
  objectUrl = null;
  lastPersistedTime = 0;
  __resetPlaybackStatsForTesting();
}
