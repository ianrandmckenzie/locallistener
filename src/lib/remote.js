import { get } from 'svelte/store';
import { remote } from './stores/settings.js';
import { isTauri } from './storage/capabilities.js';

/**
 * Client for a third-party LocalListener backend (Advanced settings).
 *
 * The API contract is documented in Settings → Advanced → API docs and
 * implemented off-the-shelf by the Rust server in src-backend/. All object
 * CRUD goes through JSON endpoints; audio and artwork bytes have their own
 * binary endpoints so metadata stays cheap to list.
 */

function config() {
  const { enabled, baseUrl, apiToken } = get(remote);
  return { enabled, baseUrl: (baseUrl || '').replace(/\/+$/, ''), apiToken };
}

/** True when the user has switched the library to a remote backend. */
export function remoteEnabled() {
  const c = config();
  return c.enabled && !!c.baseUrl;
}

async function request(path, { method = 'GET', body, asBlob = false } = {}) {
  const { baseUrl, apiToken } = config();
  if (!baseUrl) throw new Error('No backend URL configured.');
  const headers = {};
  if (apiToken) headers.Authorization = `Bearer ${apiToken}`;
  let payload;
  if (body instanceof Blob) {
    payload = body;
    headers['Content-Type'] = body.type || 'application/octet-stream';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }

  // Use Tauri HTTP plugin in Tauri context, native fetch in web context
  const fetchFn = isTauri() ? (await import('@tauri-apps/plugin-http')).fetch : fetch;
  const res = await fetchFn(`${baseUrl}/api${path}`, { method, headers, body: payload });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Backend ${method} ${path} failed (${res.status}): ${detail || res.statusText}`);
  }
  if (res.status === 204) return null;
  return asBlob ? res.blob() : res.json();
}

/** @returns {Promise<{status: string, version?: string}>} */
export function ping() {
  return request('/health');
}

/**
 * Whether the configured backend has an AI provider of its own set up
 * (e.g. an Anthropic key or an Ollama instance on the server side), so any
 * AI-backed feature (metadata suggestions, tracklist parsing, theme
 * generation, ...) can proxy through it instead of needing a browser key.
 * @returns {Promise<{available: boolean, backend?: string}>}
 */
export function aiStatus() {
  return request('/ai/status');
}

/**
 * Asks the configured backend to run a JSON-schema-constrained completion.
 * The backend owns whatever AI credentials it uses — the browser never
 * sees an API key. Used by every AI-backed feature via `lib/ai/provider.js`.
 * @param {string} prompt
 * @param {object} schema JSON Schema the result must satisfy
 * @returns {Promise<object>} the parsed JSON result
 */
export function aiComplete(prompt, schema) {
  return request('/ai/complete', { method: 'POST', body: { prompt, schema } });
}

/* ------------------------------- mapping -------------------------------- */

// Fields the backend stores for a track/playlist; everything else (audio,
// artwork) lives behind the binary endpoints.
const TRACK_FIELDS = [
  'title',
  'artist',
  'album',
  'duration',
  'type',
  'timestamps',
  'favorite',
  'favoriteOrder',
  'paid',
  'supportLink',
  'blurred',
  'metadataComplete',
  'playCount',
  'listenSeconds',
  'libraryKind',
  'source',
  'podcastFeedUrl',
  'podcastTitle',
  'podcastDescription',
  'podcastArtwork',
  'podcastEpisodeUrl',
  'podcastEpisodeGuid',
  'podcastEpisodeDescription',
  'podcastPublishedAt',
  'podcastDownloaded',
  'podcastAutoDownload',
  'podcastLocalKey',
];
const PLAYLIST_FIELDS = ['name', 'trackIds', 'blurred'];

function pick(obj, fields) {
  const out = {};
  for (const f of fields) if (obj[f] !== undefined) out[f] = obj[f];
  return out;
}

async function hydrateArtwork(entity, path) {
  if (!entity.hasArtwork) return { ...entity, artwork: null };
  try {
    return { ...entity, artwork: await request(path, { asBlob: true }) };
  } catch {
    return { ...entity, artwork: null };
  }
}

function toAppTrack(t) {
  return { ...t, source: t.source ?? { kind: 'remote' } };
}

/* -------------------------------- tracks -------------------------------- */

export async function getAllTracks() {
  const list = await request('/tracks');
  return Promise.all(
    list.map(async (t) => toAppTrack(await hydrateArtwork(t, `/tracks/${t.id}/artwork`)))
  );
}

export async function getTrack(id) {
  const t = await request(`/tracks/${id}`);
  return toAppTrack(await hydrateArtwork(t, `/tracks/${id}/artwork`));
}

/** Creates the track, then uploads its audio (and artwork when present). */
export async function addTrack(track) {
  const created = await request('/tracks', { method: 'POST', body: pick(track, TRACK_FIELDS) });
  if (track.fileBlob) {
    const blob =
      track.fileBlob instanceof Blob
        ? track.fileBlob
        : new Blob([track.fileBlob], { type: 'audio/mpeg' });
    await request(`/tracks/${created.id}/audio`, { method: 'PUT', body: blob });
  }
  if (track.artwork) {
    await request(`/tracks/${created.id}/artwork`, { method: 'PUT', body: track.artwork });
  }
  return created.id;
}

export async function updateTrack(track) {
  await request(`/tracks/${track.id}`, { method: 'PUT', body: pick(track, TRACK_FIELDS) });
  if (track.fileBlob) {
    const blob =
      track.fileBlob instanceof Blob
        ? track.fileBlob
        : new Blob([track.fileBlob], { type: 'audio/mpeg' });
    await request(`/tracks/${track.id}/audio`, { method: 'PUT', body: blob });
  }
  if (track.artwork instanceof Blob) {
    await request(`/tracks/${track.id}/artwork`, { method: 'PUT', body: track.artwork });
  } else if (track.artwork === null && track.hasArtwork) {
    await request(`/tracks/${track.id}/artwork`, { method: 'DELETE' }).catch(() => {});
  }
  return track.id;
}

export function deleteTrack(id) {
  return request(`/tracks/${id}`, { method: 'DELETE' });
}

/** Full audio bytes for playback/export. */
export function fetchAudioBlob(track) {
  return request(`/tracks/${track.id}/audio`, { asBlob: true });
}

/* ------------------------------ playlists ------------------------------- */

export async function getAllPlaylists() {
  const list = await request('/playlists');
  return Promise.all(list.map((p) => hydrateArtwork(p, `/playlists/${p.id}/artwork`)));
}

export async function getPlaylist(id) {
  return hydrateArtwork(await request(`/playlists/${id}`), `/playlists/${id}/artwork`);
}

export async function createPlaylist(name) {
  const created = await request('/playlists', { method: 'POST', body: { name, trackIds: [] } });
  return created.id;
}

export async function updatePlaylist(playlist) {
  await request(`/playlists/${playlist.id}`, {
    method: 'PUT',
    body: pick(playlist, PLAYLIST_FIELDS),
  });
  if (playlist.artwork instanceof Blob) {
    await request(`/playlists/${playlist.id}/artwork`, { method: 'PUT', body: playlist.artwork });
  }
  return playlist.id;
}

export function deletePlaylist(id) {
  return request(`/playlists/${id}`, { method: 'DELETE' });
}
