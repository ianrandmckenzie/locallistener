import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { getDB, addTrack, getTrack } from '../../src/lib/db.js';
import { statsEnabled, __resetSettingsForTesting } from '../../src/lib/stores/settings.js';
import {
  beginPlaybackSession,
  samplePlayback,
  flushPlaybackSession,
  markLoopRestart,
  clearPlaybackSession,
  clearTrackStats,
  onStatsUpdate,
  __resetPlaybackStatsForTesting,
} from '../../src/lib/stores/playbackStats.js';

function makeTrack(overrides = {}) {
  return {
    title: 'Song',
    artist: 'Artist',
    album: 'Album',
    duration: 100,
    fileBlob: new Blob(['x'], { type: 'audio/mpeg' }),
    type: 'single',
    timestamps: [],
    ...overrides,
  };
}

beforeEach(async () => {
  const db = await getDB();
  await Promise.all(['tracks', 'playlists', 'playback_state', 'settings'].map((s) => db.clear(s)));
  __resetPlaybackStatsForTesting();
  __resetSettingsForTesting();
});

describe('play counting (80% threshold)', () => {
  it('counts a play once 80% of the duration is reached', async () => {
    const id = await addTrack(makeTrack({ duration: 100 }));
    beginPlaybackSession(id);
    samplePlayback(0, 100);
    samplePlayback(79, 100);
    await flushPlaybackSession();
    expect((await getTrack(id)).playCount ?? 0).toBe(0);

    samplePlayback(80, 100);
    await new Promise((r) => setTimeout(r, 0)); // increment is fire-and-forget
    expect((await getTrack(id)).playCount).toBe(1);
  });

  it('does not double-count within the same session', async () => {
    const id = await addTrack(makeTrack({ duration: 100 }));
    beginPlaybackSession(id);
    samplePlayback(85, 100);
    samplePlayback(90, 100);
    samplePlayback(95, 100);
    await new Promise((r) => setTimeout(r, 0));
    expect((await getTrack(id)).playCount).toBe(1);
  });

  it('counts again after a repeat-song loop restart', async () => {
    const id = await addTrack(makeTrack({ duration: 100 }));
    beginPlaybackSession(id);
    samplePlayback(85, 100);
    await new Promise((r) => setTimeout(r, 0));
    expect((await getTrack(id)).playCount).toBe(1);

    markLoopRestart();
    samplePlayback(0, 100); // seek back to start; big negative delta, ignored
    samplePlayback(90, 100);
    await new Promise((r) => setTimeout(r, 0));
    expect((await getTrack(id)).playCount).toBe(2);
  });

  it('does not count a track that never reaches 80%', async () => {
    const id = await addTrack(makeTrack({ duration: 100 }));
    beginPlaybackSession(id);
    samplePlayback(50, 100);
    samplePlayback(79.9, 100);
    await flushPlaybackSession();
    expect((await getTrack(id)).playCount ?? 0).toBe(0);
  });
});

describe('listening time accumulation', () => {
  it('accumulates small forward deltas and flushes on demand', async () => {
    const id = await addTrack(makeTrack());
    beginPlaybackSession(id);
    samplePlayback(0, 100);
    samplePlayback(1, 100);
    samplePlayback(2.5, 100);
    await flushPlaybackSession();
    const track = await getTrack(id);
    expect(track.listenSeconds).toBeCloseTo(2.5, 5);
  });

  it('ignores big jumps as seeks, not listening time', async () => {
    const id = await addTrack(makeTrack());
    beginPlaybackSession(id);
    samplePlayback(0, 100);
    samplePlayback(1, 100);
    samplePlayback(50, 100); // user seeked forward
    samplePlayback(51, 100);
    await flushPlaybackSession();
    const track = await getTrack(id);
    expect(track.listenSeconds).toBeCloseTo(2, 5);
  });

  it('ignores backward jumps (seeking to a mix timestamp, etc.)', async () => {
    const id = await addTrack(makeTrack());
    beginPlaybackSession(id);
    samplePlayback(10, 100);
    samplePlayback(11, 100);
    samplePlayback(0, 100); // seeked back
    samplePlayback(1, 100);
    await flushPlaybackSession();
    const track = await getTrack(id);
    expect(track.listenSeconds).toBeCloseTo(2, 5);
  });

  it('accumulates across multiple flushes for the same session', async () => {
    const id = await addTrack(makeTrack());
    beginPlaybackSession(id);
    samplePlayback(0, 100);
    samplePlayback(1, 100);
    await flushPlaybackSession(); // 1s persisted
    samplePlayback(1.5, 100);
    samplePlayback(2, 100);
    await flushPlaybackSession(); // +1s
    const track = await getTrack(id);
    expect(track.listenSeconds).toBeCloseTo(2, 5);
  });

  it('adds to pre-existing listenSeconds rather than overwriting', async () => {
    const id = await addTrack(makeTrack({ listenSeconds: 42 }));
    beginPlaybackSession(id);
    samplePlayback(0, 100);
    samplePlayback(1, 100);
    samplePlayback(2, 100);
    samplePlayback(3, 100);
    await flushPlaybackSession();
    expect((await getTrack(id)).listenSeconds).toBeCloseTo(45, 5);
  });

  it('does not flush negligible session time', async () => {
    const id = await addTrack(makeTrack());
    beginPlaybackSession(id);
    samplePlayback(0, 100);
    samplePlayback(0.2, 100);
    await flushPlaybackSession();
    expect((await getTrack(id)).listenSeconds ?? 0).toBe(0);
  });

  it('starting a new session flushes the previous track first', async () => {
    const idA = await addTrack(makeTrack({ title: 'A' }));
    const idB = await addTrack(makeTrack({ title: 'B' }));
    beginPlaybackSession(idA);
    samplePlayback(0, 100);
    samplePlayback(1, 100);
    samplePlayback(2, 100);
    samplePlayback(3, 100);
    samplePlayback(4, 100);
    beginPlaybackSession(idB); // should flush A's 4s before switching (fire-and-forget)
    await new Promise((r) => setTimeout(r, 0));
    expect((await getTrack(idA)).listenSeconds).toBeCloseTo(4, 5);
    expect((await getTrack(idB)).listenSeconds ?? 0).toBe(0);
  });
});

describe('statsEnabled gating', () => {
  it('skips sampling and flushing entirely while disabled', async () => {
    statsEnabled.set(false);
    const id = await addTrack(makeTrack({ duration: 100 }));
    beginPlaybackSession(id);
    samplePlayback(0, 100);
    samplePlayback(90, 100);
    await flushPlaybackSession();
    await new Promise((r) => setTimeout(r, 0));
    const track = await getTrack(id);
    expect(track.playCount ?? 0).toBe(0);
    expect(track.listenSeconds ?? 0).toBe(0);
  });
});

describe('clearPlaybackSession', () => {
  it('discards any unflushed session time', async () => {
    const id = await addTrack(makeTrack());
    beginPlaybackSession(id);
    samplePlayback(0, 100);
    samplePlayback(5, 100);
    clearPlaybackSession();
    await flushPlaybackSession();
    expect((await getTrack(id)).listenSeconds ?? 0).toBe(0);
  });
});

describe('onStatsUpdate', () => {
  it('notifies handlers with the persisted track on flush and play-count updates', async () => {
    const id = await addTrack(makeTrack({ duration: 100 }));
    const seen = [];
    const unsubscribe = onStatsUpdate((track) => seen.push(track));
    try {
      beginPlaybackSession(id);
      for (let t = 0; t <= 85; t++) samplePlayback(t, 100);
      await new Promise((r) => setTimeout(r, 0)); // play-count notify
      await flushPlaybackSession(); // listen-time notify
      expect(seen.length).toBeGreaterThanOrEqual(2);
      expect(seen.every((t) => t.id === id)).toBe(true);
    } finally {
      unsubscribe();
    }
  });
});

describe('clearTrackStats', () => {
  it('zeros play counts and listening time for every stored track', async () => {
    const id = await addTrack(makeTrack({ playCount: 3, listenSeconds: 27 }));
    await clearTrackStats();
    const track = await getTrack(id);
    expect(track.playCount ?? 0).toBe(0);
    expect(track.listenSeconds ?? 0).toBe(0);
  });
});
