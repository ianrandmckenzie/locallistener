import { describe, it, expect, beforeEach } from 'vitest';
import {
  getDB,
  addTrack,
  createPlaylist,
  getPlaylist,
  updatePlaylist,
  getAllTracks,
  getAllPlaylists,
} from '../../src/lib/db.js';
import {
  exportLibrary,
  importLibrary,
  exportFilename,
  EXPORT_MAGIC,
} from '../../src/lib/backup.js';

function makeTrack(title, content, extra = {}) {
  return {
    title,
    artist: 'Artist',
    album: 'Album',
    duration: 120,
    fileBlob: new Blob([content], { type: 'audio/mpeg' }),
    type: 'single',
    timestamps: [],
    ...extra,
  };
}

async function clearDB() {
  const db = await getDB();
  await Promise.all(
    ['tracks', 'playlists', 'playback_state'].map((s) => db.clear(s))
  );
}

beforeEach(clearDB);

describe('export/import round trip', () => {
  it('restores tracks, audio bytes, mixes, and playlist order', async () => {
    const idA = await addTrack(
      makeTrack('Alpha', 'alpha-audio-bytes', {
        favorite: true,
        paid: true,
        supportLink: 'https://support.example/alpha',
        source: { kind: 'idb', path: '/sensitive/path.mp3' },
      })
    );
    const idB = await addTrack(
      makeTrack('Beta Mix', 'beta-audio-bytes-longer', {
        type: 'mix',
        duration: 3600,
        timestamps: [
          { songName: 'Opener', artist: 'X', timeInSeconds: 0 },
          { songName: 'Closer', artist: 'Y', timeInSeconds: 1800 },
        ],
      })
    );
    const idC = await addTrack(makeTrack('Gamma', 'gamma'));

    const plId = await createPlaylist('Roadtrip');
    const pl = await getPlaylist(plId);
    pl.trackIds = [idC, idA]; // deliberate non-insertion order
    await updatePlaylist(pl);

    const exported = await exportLibrary();

    // Simulate a brand-new device.
    await clearDB();
    expect(await getAllTracks()).toHaveLength(0);

    const counts = await importLibrary(exported);
    expect(counts).toEqual({ tracks: 3, playlists: 1 });

    const tracks = await getAllTracks();
    expect(tracks.map((t) => t.title)).toEqual(['Alpha', 'Beta Mix', 'Gamma']);

    const mix = tracks.find((t) => t.title === 'Beta Mix');
    expect(mix.type).toBe('mix');
    expect(mix.duration).toBe(3600);
    expect(mix.timestamps).toEqual([
      { songName: 'Opener', artist: 'X', timeInSeconds: 0 },
      { songName: 'Closer', artist: 'Y', timeInSeconds: 1800 },
    ]);

    // Audio bytes survive the container intact.
    const alpha = tracks.find((t) => t.title === 'Alpha');
    expect(await alpha.fileBlob.text()).toBe('alpha-audio-bytes');
    expect(alpha.favorite).toBe(true);
    expect(alpha.paid).toBe(true);
    expect(alpha.supportLink).toBe('https://support.example/alpha');
    expect(alpha.source).toEqual({ kind: 'idb' });
    expect(await mix.fileBlob.text()).toBe('beta-audio-bytes-longer');

    // Playlist order is preserved and remapped to the new ids.
    const playlists = await getAllPlaylists();
    expect(playlists).toHaveLength(1);
    expect(playlists[0].name).toBe('Roadtrip');
    const byTitle = (title) => tracks.find((t) => t.title === title).id;
    expect(playlists[0].trackIds).toEqual([byTitle('Gamma'), byTitle('Alpha')]);
  });

  it('appends to an existing library instead of overwriting it', async () => {
    await addTrack(makeTrack('Original', 'original'));
    const exported = await exportLibrary();

    await importLibrary(exported);
    const tracks = await getAllTracks();
    expect(tracks.map((t) => t.title)).toEqual(['Original', 'Original']);
    expect(tracks[0].id).not.toBe(tracks[1].id);
  });

  it('skips playlist references to tracks that were deleted before export', async () => {
    const idA = await addTrack(makeTrack('Kept', 'kept'));
    const plId = await createPlaylist('Partial');
    const pl = await getPlaylist(plId);
    pl.trackIds = [idA, 999]; // 999 no longer exists
    await updatePlaylist(pl);

    const exported = await exportLibrary();
    await clearDB();
    await importLibrary(exported);

    const [playlist] = await getAllPlaylists();
    const [track] = await getAllTracks();
    expect(playlist.trackIds).toEqual([track.id]);
  });

  it('exports an empty library as a valid, importable file', async () => {
    const exported = await exportLibrary();
    await clearDB();
    const counts = await importLibrary(exported);
    expect(counts).toEqual({ tracks: 0, playlists: 0 });
  });
});

describe('import validation', () => {
  it('rejects files without the magic header', async () => {
    const junk = new Blob(['definitely not an export file, but long enough']);
    await expect(importLibrary(junk)).rejects.toThrow('Not a LocalListener export');
    expect(await getAllTracks()).toHaveLength(0);
  });

  it('rejects files that are too small to contain a header', async () => {
    await expect(importLibrary(new Blob(['x']))).rejects.toThrow(
      'Not a LocalListener export'
    );
  });

  it('rejects truncated files', async () => {
    await addTrack(makeTrack('Whole', 'some audio content here'));
    const exported = await exportLibrary();
    const truncated = exported.slice(0, exported.size - 10);
    await clearDB();
    await expect(importLibrary(truncated)).rejects.toThrow('truncated or corrupt');
  });

  it('rejects exports from a newer format version', async () => {
    const manifest = new TextEncoder().encode(
      JSON.stringify({
        format: 'localplayer-export',
        version: 99,
        tracks: [],
        playlists: [],
      })
    );
    const header = new Uint8Array(12);
    for (let i = 0; i < EXPORT_MAGIC.length; i++) header[i] = EXPORT_MAGIC.charCodeAt(i);
    new DataView(header.buffer).setUint32(8, manifest.length, true);
    const file = new Blob([header, manifest]);
    await expect(importLibrary(file)).rejects.toThrow('newer version');
  });
});

describe('exportFilename', () => {
  it('names the file with the export date', () => {
    expect(exportFilename(new Date('2026-07-02T12:00:00Z'))).toBe(
      'localplayer-2026-07-02.lap'
    );
  });
});
