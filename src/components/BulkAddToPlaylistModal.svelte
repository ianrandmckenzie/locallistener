<script>
  import { playlists, addTrackToPlaylist } from '../lib/stores/playlists.js';
  import Icon from './Icon.svelte';

  let { tracks: tracksToAdd, onclose } = $props();
  let selectedPlaylists = $state(new Set());
  let busy = $state(false);
  let error = $state('');

  function togglePlaylist(id) {
    const next = new Set(selectedPlaylists);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selectedPlaylists = next;
  }

  async function apply() {
    if (selectedPlaylists.size === 0 || tracksToAdd.length === 0) return;
    busy = true;
    error = '';
    try {
      for (const playlistId of selectedPlaylists) {
        for (const track of tracksToAdd) {
          await addTrackToPlaylist(playlistId, track.id);
        }
      }
      onclose();
    } catch (err) {
      error = err.message;
    }
    busy = false;
  }
</script>

<div
  class="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4"
  role="dialog"
  aria-modal="true"
  aria-label="Add tracks to playlist"
  onclick={(e) => e.currentTarget === e.target && onclose()}
>
  <div class="w-full max-w-lg rounded-2xl border border-surface-700 bg-surface-900 p-4 shadow-2xl">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h3 class="text-base font-semibold">Add to playlist</h3>
        <p class="mt-1 text-xs text-zinc-500">Choose one or more playlists for {tracksToAdd.length} selected track{tracksToAdd.length === 1 ? '' : 's'}.</p>
      </div>
      <button class="grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:bg-surface-700" onclick={onclose} aria-label="Close add to playlist">
        <Icon name="close" size={16} />
      </button>
    </div>

    {#if $playlists.length === 0}
      <p class="mt-4 text-sm text-zinc-500">No playlists yet.</p>
    {:else}
      <div class="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
        {#each $playlists as playlist (playlist.id)}
          <label class="flex items-center gap-3 rounded-lg border border-surface-700 bg-surface-800 px-3 py-2">
            <input type="checkbox" class="h-4 w-4 accent-[var(--color-accent-500)]" checked={selectedPlaylists.has(playlist.id)} onchange={() => togglePlaylist(playlist.id)} />
            <span class="min-w-0 flex-1 truncate text-sm">{playlist.name}</span>
            <span class="text-xs text-zinc-500">{playlist.trackIds.length} track{playlist.trackIds.length === 1 ? '' : 's'}</span>
          </label>
        {/each}
      </div>
    {/if}

    {#if error}
      <p class="mt-3 text-sm text-red-400" role="alert">{error}</p>
    {/if}

    <div class="mt-4 flex justify-end gap-2">
      <button class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700" onclick={onclose}>Cancel</button>
      <button class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40" disabled={busy || selectedPlaylists.size === 0} onclick={apply}>{busy ? 'Adding…' : 'Add'}</button>
    </div>
  </div>
</div>
