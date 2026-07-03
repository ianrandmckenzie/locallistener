import { writable } from 'svelte/store';
import * as db from '../data.js';

/** All playlists, kept in sync with IndexedDB. */
export const playlists = writable([]);

export async function refreshPlaylists() {
  playlists.set(await db.getAllPlaylists());
}

export async function addPlaylist(name) {
  const id = await db.createPlaylist(name);
  await refreshPlaylists();
  return id;
}

export async function renamePlaylist(id, name) {
  const playlist = await db.getPlaylist(id);
  if (!playlist) return;
  playlist.name = name;
  await db.updatePlaylist(playlist);
  await refreshPlaylists();
}

/** Toggles the per-playlist name blur used by the privacy features. */
export async function setPlaylistBlurred(id, blurred) {
  const playlist = await db.getPlaylist(id);
  if (!playlist) return;
  playlist.blurred = blurred;
  await db.updatePlaylist(playlist);
  await refreshPlaylists();
}

/** @param {Blob|null} artwork square webp image, or null to clear */
export async function setPlaylistArtwork(id, artwork) {
  const playlist = await db.getPlaylist(id);
  if (!playlist) return;
  playlist.artwork = artwork;
  await db.updatePlaylist(playlist);
  await refreshPlaylists();
}

export async function removePlaylist(id) {
  await db.deletePlaylist(id);
  await refreshPlaylists();
}

export async function addTrackToPlaylist(playlistId, trackId) {
  const playlist = await db.getPlaylist(playlistId);
  if (!playlist || playlist.trackIds.includes(trackId)) return;
  playlist.trackIds.push(trackId);
  await db.updatePlaylist(playlist);
  await refreshPlaylists();
}

export async function removeTrackFromPlaylist(playlistId, trackId) {
  const playlist = await db.getPlaylist(playlistId);
  if (!playlist) return;
  playlist.trackIds = playlist.trackIds.filter((id) => id !== trackId);
  await db.updatePlaylist(playlist);
  await refreshPlaylists();
}

/** Moves the track at `index` up (-1) or down (+1) within the playlist. */
export async function moveTrackInPlaylist(playlistId, index, direction) {
  const playlist = await db.getPlaylist(playlistId);
  if (!playlist) return;
  const target = index + direction;
  if (target < 0 || target >= playlist.trackIds.length) return;
  const ids = playlist.trackIds;
  [ids[index], ids[target]] = [ids[target], ids[index]];
  await db.updatePlaylist(playlist);
  await refreshPlaylists();
}
