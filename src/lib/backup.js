import {
  getAllTracks,
  getAllPlaylists,
  addTrack,
  createPlaylist,
  getPlaylist,
  updatePlaylist,
} from './data.js';
import { resolveTrackBlob } from './storage/resolver.js';

/**
 * Library export/import for moving to a new device.
 *
 * File layout (.lap):
 *   bytes 0-7    ASCII magic "LAPEXP01"
 *   bytes 8-11   little-endian uint32: manifest byte length
 *   manifest     UTF-8 JSON (metadata for tracks/playlists, no binary data)
 *   binary data  per track: audio bytes, then artwork bytes (v2);
 *                then each playlist's artwork bytes (v2), in manifest order
 *
 * The container is deliberately not JSON/base64 or zip: composing the export
 * Blob from the stored audio Blobs is copy-free, and importing slices the
 * File lazily, so libraries of large DJ sets never sit in memory.
 *
 * v3 adds podcast metadata and podcast source info on top of v2's artwork,
 * per-item blur flags, metadataComplete, favorites, and payment/support
 * metadata. v1 files import cleanly (the new manifest fields
 * are simply absent).
 */

export const EXPORT_MAGIC = 'LAPEXP01';
export const EXPORT_VERSION = 3;
const HEADER_BYTES = EXPORT_MAGIC.length + 4;

/**
 * Builds the export container from everything in the database. Audio is
 * resolved through the storage layer, so folder-linked and Tauri-linked
 * tracks are embedded as bytes — the export is self-contained and can be
 * imported on any device regardless of where the audio originally lived.
 */
export async function exportLibrary() {
  const [tracks, playlists] = await Promise.all([getAllTracks(), getAllPlaylists()]);

  const binaryParts = [];
  const manifestTracks = [];
  for (const track of tracks) {
    const blob = await resolveTrackBlob(track);
    const art = toImageBlob(track.artwork);
    binaryParts.push(blob);
    if (art) binaryParts.push(art);
    manifestTracks.push({
      title: track.title,
      artist: track.artist,
      album: track.album,
      duration: track.duration,
      type: track.type,
      timestamps: track.timestamps,
      favorite: !!track.favorite,
      paid: !!track.paid,
      supportLink: track.supportLink || '',
      blurred: !!track.blurred,
      metadataComplete: !!track.metadataComplete,
      libraryKind: track.libraryKind || '',
      source: track.source,
      podcastFeedUrl: track.podcastFeedUrl || '',
      podcastTitle: track.podcastTitle || '',
      podcastDescription: track.podcastDescription || '',
      podcastArtwork: track.podcastArtwork || '',
      podcastEpisodeUrl: track.podcastEpisodeUrl || '',
      podcastEpisodeGuid: track.podcastEpisodeGuid || '',
      podcastEpisodeDescription: track.podcastEpisodeDescription || '',
      podcastPublishedAt: track.podcastPublishedAt || '',
      podcastDownloaded: !!track.podcastDownloaded,
      podcastAutoDownload: !!track.podcastAutoDownload,
      podcastLocalKey: track.podcastLocalKey || '',
      mimeType: blob.type || 'audio/mpeg',
      byteLength: blob.size,
      artworkByteLength: art ? art.size : 0,
      artworkMimeType: art ? art.type || 'image/webp' : undefined,
    });
  }

  // Playlists reference tracks by position in the manifest so ids can be
  // freshly assigned on the importing device.
  const idToIndex = new Map(tracks.map((track, i) => [track.id, i]));
  const manifestPlaylists = playlists.map((playlist) => {
    const art = toImageBlob(playlist.artwork);
    if (art) binaryParts.push(art);
    return {
      name: playlist.name,
      blurred: !!playlist.blurred,
      trackIndexes: playlist.trackIds
        .map((id) => idToIndex.get(id))
        .filter((i) => i !== undefined),
      artworkByteLength: art ? art.size : 0,
      artworkMimeType: art ? art.type || 'image/webp' : undefined,
    };
  });

  const manifestBytes = new TextEncoder().encode(
    JSON.stringify({
      format: 'localplayer-export',
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      tracks: manifestTracks,
      playlists: manifestPlaylists,
    })
  );

  const header = new Uint8Array(HEADER_BYTES);
  for (let i = 0; i < EXPORT_MAGIC.length; i++) header[i] = EXPORT_MAGIC.charCodeAt(i);
  new DataView(header.buffer).setUint32(EXPORT_MAGIC.length, manifestBytes.length, true);

  return new Blob([header, manifestBytes, ...binaryParts], {
    type: 'application/octet-stream',
  });
}

/** Normalizes stored artwork (Blob or raw bytes) to a Blob, or null. */
function toImageBlob(artwork) {
  if (!artwork) return null;
  if (artwork instanceof Blob) return artwork;
  return new Blob([artwork], { type: 'image/webp' });
}

async function readManifest(file) {
  if (file.size < HEADER_BYTES) {
    throw new Error('Not a LocalListener export file.');
  }
  const head = new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer());
  const magic = String.fromCharCode(...head.slice(0, EXPORT_MAGIC.length));
  if (magic !== EXPORT_MAGIC) {
    throw new Error('Not a LocalListener export file.');
  }
  const manifestLength = new DataView(head.buffer).getUint32(EXPORT_MAGIC.length, true);
  if (HEADER_BYTES + manifestLength > file.size) {
    throw new Error('Export file is truncated or corrupt.');
  }
  const manifestJson = new TextDecoder().decode(
    await file.slice(HEADER_BYTES, HEADER_BYTES + manifestLength).arrayBuffer()
  );
  let manifest;
  try {
    manifest = JSON.parse(manifestJson);
  } catch {
    throw new Error('Export file is truncated or corrupt.');
  }
  if (
    manifest.format !== 'localplayer-export' ||
    !Array.isArray(manifest.tracks) ||
    !Array.isArray(manifest.playlists)
  ) {
    throw new Error('Not a LocalListener export file.');
  }
  if (manifest.version > EXPORT_VERSION) {
    throw new Error(
      `This export was made by a newer version of LocalListener (v${manifest.version}).`
    );
  }
  return manifest;
}

/**
 * Imports a .lap file, appending its tracks and playlists to the library.
 * Existing data is never modified. Accepts a File or Blob.
 *
 * @returns {Promise<{tracks: number, playlists: number}>} import counts
 */
export async function importLibrary(file) {
  const manifest = await readManifest(file);

  const head = new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer());
  let offset =
    HEADER_BYTES + new DataView(head.buffer).getUint32(EXPORT_MAGIC.length, true);

  // Reads a length-prefixed binary segment at the current offset, or throws.
  // A zero length yields null (used for "no artwork") unless allowEmpty.
  function sliceSegment(rawLength, mimeType, allowEmpty = false) {
    const byteLength = Number(rawLength ?? 0);
    if (!Number.isInteger(byteLength) || byteLength < 0 || offset + byteLength > file.size) {
      throw new Error('Export file is truncated or corrupt.');
    }
    if (byteLength === 0 && !allowEmpty) return null;
    const blob = file.slice(offset, offset + byteLength, mimeType);
    offset += byteLength;
    return blob;
  }

  const newIds = [];
  for (const entry of manifest.tracks) {
    const fileBlob = sliceSegment(entry.byteLength, entry.mimeType || 'audio/mpeg', true);
    const artwork = sliceSegment(entry.artworkByteLength, entry.artworkMimeType || 'image/webp');
    const id = await addTrack({
      title: typeof entry.title === 'string' && entry.title ? entry.title : 'Untitled',
      artist: typeof entry.artist === 'string' ? entry.artist : '',
      album: typeof entry.album === 'string' ? entry.album : '',
      duration: Number.isFinite(entry.duration) ? entry.duration : 0,
      fileBlob,
      artwork,
      favorite: entry.favorite === true,
      paid: entry.paid === true,
      supportLink: typeof entry.supportLink === 'string' ? entry.supportLink : '',
      blurred: entry.blurred === true,
      metadataComplete: entry.metadataComplete === true,
      type: entry.type === 'mix' ? 'mix' : 'single',
      timestamps: Array.isArray(entry.timestamps) ? entry.timestamps : [],
      libraryKind: typeof entry.libraryKind === 'string' ? entry.libraryKind : '',
      // Imported media is embedded in this file; never restore untrusted
      // native or folder paths from the export manifest.
      source: { kind: 'idb' },
      podcastFeedUrl: typeof entry.podcastFeedUrl === 'string' ? entry.podcastFeedUrl : '',
      podcastTitle: typeof entry.podcastTitle === 'string' ? entry.podcastTitle : '',
      podcastDescription: typeof entry.podcastDescription === 'string' ? entry.podcastDescription : '',
      podcastArtwork: typeof entry.podcastArtwork === 'string' ? entry.podcastArtwork : '',
      podcastEpisodeUrl: typeof entry.podcastEpisodeUrl === 'string' ? entry.podcastEpisodeUrl : '',
      podcastEpisodeGuid: typeof entry.podcastEpisodeGuid === 'string' ? entry.podcastEpisodeGuid : '',
      podcastEpisodeDescription: typeof entry.podcastEpisodeDescription === 'string' ? entry.podcastEpisodeDescription : '',
      podcastPublishedAt: typeof entry.podcastPublishedAt === 'string' ? entry.podcastPublishedAt : '',
      podcastDownloaded: entry.podcastDownloaded === true,
      podcastAutoDownload: entry.podcastAutoDownload === true,
      podcastLocalKey: typeof entry.podcastLocalKey === 'string' ? entry.podcastLocalKey : '',
    });
    newIds.push(id);
  }

  let playlistCount = 0;
  for (const entry of manifest.playlists) {
    const artwork = sliceSegment(entry.artworkByteLength, entry.artworkMimeType || 'image/webp');
    if (typeof entry.name !== 'string' || !entry.name) continue;
    const id = await createPlaylist(entry.name);
    const playlist = await getPlaylist(id);
    playlist.trackIds = (Array.isArray(entry.trackIndexes) ? entry.trackIndexes : [])
      .map((i) => newIds[i])
      .filter((trackId) => trackId !== undefined);
    playlist.blurred = entry.blurred === true;
    playlist.artwork = artwork;
    await updatePlaylist(playlist);
    playlistCount++;
  }

  return { tracks: newIds.length, playlists: playlistCount };
}

/** Suggested filename for an export made today. */
export function exportFilename(date = new Date()) {
  return `localplayer-${date.toISOString().slice(0, 10)}.lap`;
}
