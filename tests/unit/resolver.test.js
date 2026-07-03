import { describe, it, expect } from 'vitest';
import {
  trackSource,
  resolveTrackBlob,
  resolveTrackSrc,
  ensureHandlePermission,
  getFileFromDirectoryHandle,
} from '../../src/lib/storage/resolver.js';
import { collectAudioFiles } from '../../src/lib/stores/folders.js';

/* ------------------- fakes for File System Access API ------------------ */

function fakeFile(name, content = 'audio') {
  return new File([content], name, { type: 'audio/mpeg' });
}

function fakeDir(name, children) {
  return {
    kind: 'directory',
    name,
    children,
    async getDirectoryHandle(childName) {
      const child = children[childName];
      if (!child || child.kind !== 'directory') {
        throw Object.assign(new Error('not found'), { name: 'NotFoundError' });
      }
      return child;
    },
    async getFileHandle(childName) {
      const child = children[childName];
      if (!child || child.kind !== 'file') {
        throw Object.assign(new Error('not found'), { name: 'NotFoundError' });
      }
      return child;
    },
    async *values() {
      yield* Object.values(children);
    },
  };
}

function fakeFileHandle(name, content) {
  return {
    kind: 'file',
    name,
    async getFile() {
      return fakeFile(name, content);
    },
  };
}

/* ------------------------------- tests --------------------------------- */

describe('trackSource', () => {
  it('defaults tracks without a source to idb (pre-v2 records)', () => {
    expect(trackSource({ fileBlob: new Blob(['x']) })).toEqual({ kind: 'idb' });
    expect(trackSource({ source: { kind: 'folder', folderId: 1, path: 'a.mp3' } }).kind).toBe('folder');
  });
});

describe('resolveTrackBlob / resolveTrackSrc for idb tracks', () => {
  it('passes Blobs through untouched', async () => {
    const blob = new Blob(['bytes'], { type: 'audio/mpeg' });
    expect(await resolveTrackBlob({ fileBlob: blob })).toBe(blob);
  });

  it('wraps ArrayBuffers (WebKit fallback storage) in a Blob', async () => {
    const buf = new TextEncoder().encode('raw-bytes').buffer;
    const blob = await resolveTrackBlob({ fileBlob: buf, source: { kind: 'idb' } });
    expect(blob).toBeInstanceOf(Blob);
    expect(await blob.text()).toBe('raw-bytes');
  });

  it('rejects tracks with no audio data', async () => {
    await expect(resolveTrackBlob({ fileBlob: null })).rejects.toThrow(
      'no stored audio'
    );
  });

  it('rejects unknown source kinds', async () => {
    await expect(
      resolveTrackBlob({ source: { kind: 'ftp' } })
    ).rejects.toThrow('Unknown track source');
  });

  it('produces a transient object URL for idb tracks', async () => {
    const src = await resolveTrackSrc({ fileBlob: new Blob(['x']) });
    expect(src.transient).toBe(true);
    expect(src.url).toMatch(/^blob:/);
  });
});

describe('ensureHandlePermission', () => {
  it('is satisfied by an already-granted handle without prompting', async () => {
    let requested = false;
    const handle = {
      queryPermission: async () => 'granted',
      requestPermission: async () => {
        requested = true;
        return 'granted';
      },
    };
    expect(await ensureHandlePermission(handle)).toBe(true);
    expect(requested).toBe(false);
  });

  it('requests permission when needed', async () => {
    const handle = {
      queryPermission: async () => 'prompt',
      requestPermission: async () => 'granted',
    };
    expect(await ensureHandlePermission(handle)).toBe(true);
  });

  it('reports denial', async () => {
    const handle = {
      queryPermission: async () => 'prompt',
      requestPermission: async () => 'denied',
    };
    expect(await ensureHandlePermission(handle)).toBe(false);
  });
});

describe('getFileFromDirectoryHandle', () => {
  const root = fakeDir('Music', {
    'top.mp3': fakeFileHandle('top.mp3', 'top-audio'),
    Artist: fakeDir('Artist', {
      Album: fakeDir('Album', {
        'deep.mp3': fakeFileHandle('deep.mp3', 'deep-audio'),
      }),
    }),
  });

  it('reads a file at the root', async () => {
    const file = await getFileFromDirectoryHandle(root, 'top.mp3');
    expect(await file.text()).toBe('top-audio');
  });

  it('walks nested directories', async () => {
    const file = await getFileFromDirectoryHandle(root, 'Artist/Album/deep.mp3');
    expect(await file.text()).toBe('deep-audio');
  });

  it('throws NotFoundError for missing paths', async () => {
    await expect(
      getFileFromDirectoryHandle(root, 'Artist/Missing/x.mp3')
    ).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});

describe('collectAudioFiles', () => {
  it('recursively finds audio files across formats and records relative paths', async () => {
    const root = fakeDir('Music', {
      'a.mp3': fakeFileHandle('a.mp3'),
      'notes.txt': fakeFileHandle('notes.txt'),
      'B.MP3': fakeFileHandle('B.MP3'),
      'c.flac': fakeFileHandle('c.flac'),
      'd.WAV': fakeFileHandle('d.WAV'),
      'e.m4a': fakeFileHandle('e.m4a'),
      'cover.jpg': fakeFileHandle('cover.jpg'),
      Sets: fakeDir('Sets', {
        'mix.mp3': fakeFileHandle('mix.mp3'),
        'live.ogg': fakeFileHandle('live.ogg'),
        Deep: fakeDir('Deep', { 'deep.mp3': fakeFileHandle('deep.mp3') }),
      }),
    });
    const files = await collectAudioFiles(root);
    const paths = files.map((f) => f.path).sort();
    expect(paths).toEqual([
      'B.MP3',
      'Sets/Deep/deep.mp3',
      'Sets/live.ogg',
      'Sets/mix.mp3',
      'a.mp3',
      'c.flac',
      'd.WAV',
      'e.m4a',
    ]);
  });
});
