<script>
  import { tracks, removeTrack } from '../../lib/stores/library.js';
  import { playlists, addTrackToPlaylist } from '../../lib/stores/playlists.js';
  import {
    currentTrack,
    currentTime,
    playFromContext,
    seek,
  } from '../../lib/stores/audio.js';
  import { formatTime, currentMixEntry } from '../../lib/utils/time.js';
  import TrackEditor from '../TrackEditor.svelte';

  let editingTrack = $state(null);
  let expandedMixId = $state(null);
  let addingToPlaylistTrackId = $state(null);
  let confirmDeleteId = $state(null);

  function play(index) {
    playFromContext($tracks.map((t) => t.id), index);
  }

  /**
   * Clicking a mix timestamp: if that mix is already loaded just seek,
   * otherwise start it and seek once loaded.
   */
  async function seekToEntry(track, entry) {
    if ($currentTrack?.id !== track.id) {
      const index = $tracks.findIndex((t) => t.id === track.id);
      await playFromContext($tracks.map((t) => t.id), index);
    }
    seek(entry.timeInSeconds);
  }

  async function confirmDelete(id) {
    await removeTrack(id);
    confirmDeleteId = null;
  }
</script>

<section class="p-4 sm:p-6" data-testid="library-view">
  <h1 class="mb-4 text-xl font-bold">Library</h1>

  {#if $tracks.length === 0}
    <div class="rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400">
      No tracks yet. Head to <strong>Upload</strong> to add MP3s.
    </div>
  {:else}
    <ul class="divide-y divide-surface-800 rounded-xl bg-surface-900" data-testid="track-list">
      {#each $tracks as track, i (track.id)}
        <li>
          <div class="flex items-center gap-2 px-3 py-2.5 sm:px-4">
            <button
              class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-700 text-sm hover:bg-accent-500 hover:text-surface-950"
              onclick={() => play(i)}
              aria-label="Play {track.title}"
              data-testid="play-track-{track.id}"
            >▶</button>

            <button
              class="min-w-0 flex-1 py-1 text-left"
              onclick={() => track.type === 'mix'
                ? (expandedMixId = expandedMixId === track.id ? null : track.id)
                : play(i)}
            >
              <p class="truncate text-sm font-medium {$currentTrack?.id === track.id ? 'text-accent-400' : ''}">
                {track.title}
                {#if track.type === 'mix'}
                  <span class="ml-1.5 rounded bg-surface-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-400">Mix</span>
                {/if}
                {#if track.source?.kind === 'folder' || track.source?.kind === 'tauri'}
                  <span class="ml-1" title="Plays from a linked folder on disk" aria-label="Linked from folder">📁</span>
                {/if}
              </p>
              <p class="truncate text-xs text-zinc-500">
                {track.artist || 'Unknown artist'}{track.album ? ` · ${track.album}` : ''}
                · {formatTime(track.duration)}
              </p>
            </button>

            <div class="flex shrink-0 items-center">
              <button
                class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
                onclick={() => (addingToPlaylistTrackId = addingToPlaylistTrackId === track.id ? null : track.id)}
                title="Add to playlist"
                aria-label="Add {track.title} to playlist"
                data-testid="add-to-playlist-{track.id}"
              >➕</button>
              <button
                class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
                onclick={() => (editingTrack = track)}
                title="Edit metadata"
                aria-label="Edit {track.title}"
                data-testid="edit-track-{track.id}"
              >✏️</button>
              <button
                class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700 hover:text-red-400"
                onclick={() => (confirmDeleteId = track.id)}
                title="Delete track"
                aria-label="Delete {track.title}"
                data-testid="delete-track-{track.id}"
              >🗑️</button>
            </div>
          </div>

          {#if addingToPlaylistTrackId === track.id}
            <div class="flex flex-wrap items-center gap-2 bg-surface-800/60 px-4 py-2.5">
              {#if $playlists.length === 0}
                <p class="text-xs text-zinc-500">No playlists yet — create one in the Playlists tab.</p>
              {:else}
                <span class="text-xs text-zinc-400">Add to:</span>
                {#each $playlists as pl (pl.id)}
                  <button
                    class="rounded-full px-3 py-1.5 text-xs font-medium
                      {pl.trackIds.includes(track.id)
                      ? 'bg-surface-700 text-zinc-500'
                      : 'bg-surface-700 text-zinc-200 hover:bg-accent-500 hover:text-surface-950'}"
                    disabled={pl.trackIds.includes(track.id)}
                    onclick={async () => {
                      await addTrackToPlaylist(pl.id, track.id);
                      addingToPlaylistTrackId = null;
                    }}
                    data-testid="quick-add-{pl.id}"
                  >
                    {pl.name}{pl.trackIds.includes(track.id) ? ' ✓' : ''}
                  </button>
                {/each}
              {/if}
            </div>
          {/if}

          {#if confirmDeleteId === track.id}
            <div class="flex items-center gap-3 bg-red-950/40 px-4 py-2.5">
              <p class="flex-1 text-xs text-red-200">
                Delete “{track.title}”? It will also be removed from all playlists.
                {#if track.source?.kind === 'folder' || track.source?.kind === 'tauri'}
                  The file on disk is not touched.
                {/if}
              </p>
              <button
                class="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400"
                onclick={() => confirmDelete(track.id)}
                data-testid="confirm-delete"
              >Delete</button>
              <button
                class="rounded-lg px-3 py-1.5 text-xs text-zinc-300 hover:bg-surface-700"
                onclick={() => (confirmDeleteId = null)}
              >Cancel</button>
            </div>
          {/if}

          {#if track.type === 'mix' && expandedMixId === track.id}
            <ol class="bg-surface-800/40 px-4 pb-2" data-testid="mix-details-{track.id}">
              {#if track.timestamps.length === 0}
                <p class="py-2 text-xs text-zinc-500">
                  No tracklist yet — edit this mix to add timestamps.
                </p>
              {/if}
              {#each track.timestamps as entry (entry.timeInSeconds)}
                {@const active =
                  $currentTrack?.id === track.id &&
                  currentMixEntry(track.timestamps, $currentTime) === entry}
                <li>
                  <button
                    class="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-700
                      {active ? 'text-accent-400' : 'text-zinc-300'}"
                    onclick={() => seekToEntry(track, entry)}
                  >
                    <span class="w-16 shrink-0 text-xs tabular-nums text-zinc-500">
                      {formatTime(entry.timeInSeconds)}
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-sm">{entry.songName}</span>
                      <span class="block truncate text-xs text-zinc-500">{entry.artist}</span>
                    </span>
                    {#if active}<span class="text-xs">▶</span>{/if}
                  </button>
                </li>
              {/each}
            </ol>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

{#if editingTrack}
  <TrackEditor track={editingTrack} onclose={() => (editingTrack = null)} />
{/if}
