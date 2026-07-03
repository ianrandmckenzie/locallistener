import { describe, it, expect, beforeEach } from 'vitest';
import { getDB, addTrack, getTrack, updateTrack } from '../../src/lib/db.js';

function makeTrack(extra = {}) {
  return {
    title: 'Mix',
    artist: 'Artist',
    album: 'Album',
    duration: 360,
    fileBlob: new Blob(['audio bytes'], { type: 'audio/mpeg' }),
    type: 'mix',
    timestamps: [
      { songName: 'Intro', artist: '', timeInSeconds: 0 },
      { songName: 'Main Set', artist: 'DJ', timeInSeconds: 120 },
    ],
    ...extra,
  };
}

beforeEach(async () => {
  const db = await getDB();
  await Promise.all(['tracks', 'playlists', 'playback_state', 'folders', 'settings'].map((s) => db.clear(s)));
});

describe('track persistence', () => {
  it('accepts proxy-wrapped track payloads when updating mixes', async () => {
    const id = await addTrack(makeTrack());
    const stored = await getTrack(id);
    const proxy = new Proxy(stored, {});

    proxy.title = 'Updated Mix';
    proxy.timestamps = proxy.timestamps.map((entry, index) =>
      index === 1 ? { ...entry, songName: 'Updated Set' } : entry
    );

    await expect(updateTrack(proxy)).resolves.toBe(id);

    const updated = await getTrack(id);
    expect(updated.title).toBe('Updated Mix');
    expect(updated.timestamps[1].songName).toBe('Updated Set');
  });
});
