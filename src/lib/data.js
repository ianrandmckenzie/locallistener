import * as idb from './db.js';
import * as remoteApi from './remote.js';
import { remoteEnabled } from './remote.js';

/**
 * Data access facade for tracks and playlists.
 *
 * Everything that reads or writes library objects goes through here so the
 * whole app transparently switches between the local IndexedDB store and a
 * third-party backend (Settings → Advanced). Folders, playback state, and
 * settings are device-local by design and always stay in IndexedDB.
 */

const backend = () => (remoteEnabled() ? remoteApi : idb);

export const addTrack = (track) => backend().addTrack(track);
export const updateTrack = (track) => backend().updateTrack(track);
export const getTrack = (id) => backend().getTrack(id);
export const getAllTracks = () => backend().getAllTracks();
export const deleteTrack = (id) => backend().deleteTrack(id);

export const createPlaylist = (name) => backend().createPlaylist(name);
export const updatePlaylist = (playlist) => backend().updatePlaylist(playlist);
export const getPlaylist = (id) => backend().getPlaylist(id);
export const getAllPlaylists = () => backend().getAllPlaylists();
export const deletePlaylist = (id) => backend().deletePlaylist(id);
