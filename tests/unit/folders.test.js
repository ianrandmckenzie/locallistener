import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';

const { db, library } = vi.hoisted(() => ({
  db: {
    addFolder: vi.fn(async () => 12),
    addTrack: vi.fn(async () => 1),
    deleteFolder: vi.fn(async () => {}),
    getAllFolders: vi.fn(async () => []),
  },
  library: {
    refreshTracks: vi.fn(async () => {}),
    removeTrack: vi.fn(async () => {}),
    tracks: { subscribe: (run) => { run([]); return () => {}; } },
  },
}));

vi.mock('../../src/lib/db.js', () => db);
vi.mock('../../src/lib/stores/library.js', () => library);
vi.mock('../../src/lib/storage/probe.js', () => ({
  probeDurationFromBlob: vi.fn(async () => 99),
  probeDurationFromUrl: vi.fn(async () => 88),
}));
vi.mock('../../src/lib/utils/audioMetadata.js', () => ({
  readAudioMetadata: vi.fn(async () => ({
    title: 'Metadata title', artist: 'Artist', album: 'Album', duration: 123, artwork: null,
  })),
}));

import { folders, linkBrowserFolder, unlinkFolder } from '../../src/lib/stores/folders.js';

afterEach(() => {
  vi.restoreAllMocks();
  delete window.showDirectoryPicker;
});

beforeEach(() => {
  vi.clearAllMocks();
  folders.set([]);
});

function directoryHandle() {
  return {
    name: 'Music',
    async *values() {
      yield { kind: 'file', name: 'song.mp3', async getFile() { return new File(['audio'], 'song.mp3'); } };
      yield { kind: 'file', name: 'cover.jpg', async getFile() { return new File(['art'], 'cover.jpg'); } };
      yield { kind: 'directory', name: 'Sets', async *values() {
        yield { kind: 'file', name: 'live.flac', async getFile() { return new File(['audio'], 'live.flac'); } };
      } };
    },
  };
}

describe('folder linking', () => {
  it('returns null when the browser picker is cancelled', async () => {
    window.showDirectoryPicker = vi.fn(async () => {
      throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
    });
    await expect(linkBrowserFolder()).resolves.toBeNull();
    expect(db.addFolder).not.toHaveBeenCalled();
  });

  it('scans supported files, stores linked sources, and clears progress', async () => {
    window.showDirectoryPicker = vi.fn(async () => directoryHandle());
    await expect(linkBrowserFolder()).resolves.toEqual({ name: 'Music', added: 2 });
    expect(db.addFolder).toHaveBeenCalledWith({ kind: 'fsa', name: 'Music', handle: expect.any(Object) });
    expect(db.addTrack).toHaveBeenCalledTimes(2);
    expect(db.addTrack.mock.calls[0][0]).toMatchObject({
      title: 'Metadata title',
      source: { kind: 'folder', folderId: 12, path: 'song.mp3' },
      fileBlob: null,
    });
    expect(get(folders)).toEqual([]);
  });

  it('always clears progress when scanning fails', async () => {
    window.showDirectoryPicker = vi.fn(async () => ({
      name: 'Broken',
      async *values() { throw new Error('read failed'); },
    }));
    await expect(linkBrowserFolder()).rejects.toThrow('read failed');
    expect(get(folders)).toEqual([]);
  });

  it('removes linked tracks before deleting the folder record', async () => {
    library.tracks = { subscribe: (run) => { run([
      { id: 1, source: { kind: 'folder', folderId: 12 } },
      { id: 2, source: { kind: 'idb' } },
    ]); return () => {}; } };
    await unlinkFolder(12);
    expect(library.removeTrack).toHaveBeenCalledWith(1);
    expect(library.removeTrack).toHaveBeenCalledTimes(1);
    expect(db.deleteFolder).toHaveBeenCalledWith(12);
  });
});
