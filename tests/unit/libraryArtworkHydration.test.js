import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';

vi.mock('../../src/lib/data.js', () => ({
  getAllTracks: vi.fn(),
  updateTrack: vi.fn(),
  addTrack: vi.fn(),
  deleteTrack: vi.fn(),
  getAllPlaylists: vi.fn(async () => []),
  getPlaylist: vi.fn(),
  createPlaylist: vi.fn(),
  updatePlaylist: vi.fn(),
  deletePlaylist: vi.fn(),
}));

vi.mock('../../src/lib/utils/audioMetadata.js', () => ({
  readAudioMetadata: vi.fn(),
}));

import * as db from '../../src/lib/data.js';
import { readAudioMetadata } from '../../src/lib/utils/audioMetadata.js';
import { tracks, refreshTracks } from '../../src/lib/stores/library.js';

beforeEach(() => {
  vi.resetAllMocks();
  tracks.set([]);
});

describe('refreshTracks artwork hydration', () => {
  it('backfills embedded artwork for stored local tracks', async () => {
    const artwork = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
    const audio = new Blob(['audio bytes'], { type: 'audio/mpeg' });

    db.getAllTracks.mockResolvedValue([
      {
        id: 7,
        title: 'Sample Track',
        artist: 'Artist',
        album: 'Album',
        duration: 123,
        fileBlob: audio,
        artwork: null,
      },
    ]);
    readAudioMetadata.mockResolvedValue({ artwork });

    await refreshTracks();

    expect(readAudioMetadata).toHaveBeenCalledTimes(1);
    expect(db.updateTrack).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, artwork })
    );
    expect(get(tracks)[0].artwork).toBe(artwork);
  });
});
