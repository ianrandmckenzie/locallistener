import { afterEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import {
  addTrack,
  deleteTrack,
  fetchAudioBlob,
  getAllTracks,
  getAllPlaylists,
  ping,
  remoteEnabled,
  updateTrack,
} from '../../src/lib/remote.js';
import { __resetSettingsForTesting, remote } from '../../src/lib/stores/settings.js';

afterEach(() => {
  vi.restoreAllMocks();
  __resetSettingsForTesting();
});

function enableRemote() {
  remote.set({ enabled: true, baseUrl: 'https://example.test///', apiToken: 'secret' });
}

function response(body, { status = 200, ok = true } = {}) {
  return {
    ok,
    status,
    statusText: status === 500 ? 'Server Error' : 'OK',
    json: async () => body,
    blob: async () => body,
    text: async () => 'backend detail',
  };
}

describe('remote backend', () => {
  it('only enables when both the flag and URL are configured', () => {
    expect(remoteEnabled()).toBe(false);
    remote.set({ enabled: true, baseUrl: 'https://example.test', apiToken: '' });
    expect(remoteEnabled()).toBe(true);
    remote.set({ enabled: false, baseUrl: 'https://example.test', apiToken: '' });
    expect(remoteEnabled()).toBe(false);
  });

  it('normalizes the URL and sends authorization headers', async () => {
    enableRemote();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response({ status: 'ok' }));

    await expect(ping()).resolves.toEqual({ status: 'ok' });
    expect(fetchMock).toHaveBeenCalledWith('https://example.test/api/health', {
      method: 'GET',
      headers: { Authorization: 'Bearer secret' },
      body: undefined,
    });
  });

  it('maps track metadata and uploads audio and artwork separately', async () => {
    enableRemote();
    const created = { id: 42 };
    const calls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
      calls.push({ url, options });
      return response(url.endsWith('/tracks') ? created : null, { status: url.endsWith('/tracks') ? 200 : 204 });
    });
    const audio = new Blob(['audio'], { type: 'audio/wav' });
    const artwork = new Blob(['art'], { type: 'image/png' });

    await expect(addTrack({ title: 'Song', fileBlob: audio, artwork, ignored: true })).resolves.toBe(42);
    expect(JSON.parse(calls[0].options.body)).toEqual({ title: 'Song' });
    expect(calls[1].url).toBe('https://example.test/api/tracks/42/audio');
    expect(calls[1].options.body).toBe(audio);
    expect(calls[2].url).toBe('https://example.test/api/tracks/42/artwork');
    expect(calls[2].options.body).toBe(artwork);
  });

  it('hydrates artwork but tolerates an unavailable artwork endpoint', async () => {
    enableRemote();
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response([{ id: 1, title: 'Song', hasArtwork: true }]))
      .mockResolvedValueOnce(response(null, { status: 404, ok: false }));

    await expect(getAllTracks()).resolves.toEqual([
      { id: 1, title: 'Song', hasArtwork: true, artwork: null, source: { kind: 'remote' } },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('sends binary updates and deletes', async () => {
    enableRemote();
    const calls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
      calls.push({ url, options });
      return response(null, { status: 204 });
    });
    const audio = new Blob(['audio'], { type: 'audio/mpeg' });

    await updateTrack({ id: 7, title: 'Updated', fileBlob: audio, artwork: null, hasArtwork: true });
    await deleteTrack(7);
    expect(calls.map((call) => [call.url, call.options.method])).toEqual([
      ['https://example.test/api/tracks/7', 'PUT'],
      ['https://example.test/api/tracks/7/audio', 'PUT'],
      ['https://example.test/api/tracks/7/artwork', 'DELETE'],
      ['https://example.test/api/tracks/7', 'DELETE'],
    ]);
  });

  it('returns binary audio responses as blobs', async () => {
    enableRemote();
    const blob = new Blob(['audio'], { type: 'audio/mpeg' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(response(blob));
    await expect(fetchAudioBlob({ id: 9 })).resolves.toBe(blob);
  });

  it('reports backend errors with response details', async () => {
    enableRemote();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(response(null, { status: 500, ok: false }));
    await expect(ping()).rejects.toThrow('Backend GET /health failed (500): backend detail');
  });

  it('maps playlists and preserves the remote store state', async () => {
    enableRemote();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(response([{ id: 3, name: 'List', hasArtwork: false }]));
    await expect(getAllPlaylists()).resolves.toEqual([
      { id: 3, name: 'List', hasArtwork: false, artwork: null },
    ]);
    expect(get(remote).enabled).toBe(true);
  });
});
