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
import { exportLibrary, importLibrary } from '../../src/lib/backup.js';

async function clearDB() {
  const db = await getDB();
  await Promise.all(['tracks', 'playlists', 'playback_state'].map((s) => db.clear(s)));
}

beforeEach(clearDB);

async function blobText(blob) {
  return new TextDecoder().decode(await blob.arrayBuffer());
}

describe('export v2: artwork and privacy flags', () => {
  it('round-trips track artwork, blur flags, and metadataComplete', async () => {
    await addTrack({
      title: 'With Art',
      artist: 'A',
      album: 'B',
      duration: 10,
      fileBlob: new Blob(['audio-1'], { type: 'audio/mpeg' }),
      artwork: new Blob(['art-bytes-1'], { type: 'image/webp' }),
      blurred: true,
      metadataComplete: true,
      type: 'single',
      timestamps: [],
      source: { kind: 'idb' },
    });
    await addTrack({
      title: 'No Art',
      artist: '',
      album: '',
      duration: 5,
      fileBlob: new Blob(['audio-2'], { type: 'audio/mpeg' }),
      type: 'single',
      timestamps: [],
      source: { kind: 'idb' },
    });

    const exported = await exportLibrary();
    await clearDB();
    const result = await importLibrary(exported);
    expect(result.tracks).toBe(2);

    const tracks = (await getAllTracks()).sort((a, b) => a.title.localeCompare(b.title));
    const [noArt, withArt] = tracks;

    expect(withArt.title).toBe('With Art');
    expect(withArt.blurred).toBe(true);
    expect(withArt.metadataComplete).toBe(true);
    expect(await blobText(withArt.artwork)).toBe('art-bytes-1');
    expect(await blobText(withArt.fileBlob)).toBe('audio-1');

    expect(noArt.artwork).toBeNull();
    expect(noArt.blurred).toBe(false);
    expect(await blobText(noArt.fileBlob)).toBe('audio-2');
  });

  it('round-trips playlist artwork and blur flag', async () => {
    const id = await addTrack({
      title: 'T',
      artist: '',
      album: '',
      duration: 1,
      fileBlob: new Blob(['a'], { type: 'audio/mpeg' }),
      type: 'single',
      timestamps: [],
      source: { kind: 'idb' },
    });
    const plId = await createPlaylist('Secret');
    const pl = await getPlaylist(plId);
    pl.trackIds = [id];
    pl.blurred = true;
    pl.artwork = new Blob(['pl-art'], { type: 'image/webp' });
    await updatePlaylist(pl);

    const exported = await exportLibrary();
    await clearDB();
    await importLibrary(exported);

    const [imported] = await getAllPlaylists();
    expect(imported.name).toBe('Secret');
    expect(imported.blurred).toBe(true);
    expect(imported.trackIds).toHaveLength(1);
    expect(await blobText(imported.artwork)).toBe('pl-art');
  });
});
