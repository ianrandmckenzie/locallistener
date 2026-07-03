import { writable } from 'svelte/store';

/** Active main view: 'library' | 'favorites' | 'playlists' | 'podcasts' | 'audiobooks' | 'support' | 'upload' | 'assistant' | 'settings'. */
export const activeView = writable('library');

/** Playlist currently open in the playlists view, or null for the list. */
export const openPlaylistId = writable(null);

/** Track currently open in the metadata editor, or null. */
export const editingTrackId = writable(null);

export function navigate(view) {
  activeView.set(view);
  if (view !== 'playlists') openPlaylistId.set(null);
}
