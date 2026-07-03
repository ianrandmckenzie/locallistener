<script>
  import { tracks, removeTrack, saveTrack } from '../../lib/stores/library.js';
  import { playlists, addTrackToPlaylist } from '../../lib/stores/playlists.js';
  import {
    currentTrack,
    currentTime,
    playFromContext,
    seek,
  } from '../../lib/stores/audio.js';
  import { formatTime, currentMixEntry } from '../../lib/utils/time.js';
  import { formatListenDuration, aggregateByField } from '../../lib/utils/stats.js';
  import { statsEnabled, blurTrackMeta, blurMode } from '../../lib/stores/settings.js';
  import { isBlurred } from '../../lib/privacy.js';
  import { imageFileToWebP } from '../../lib/utils/image.js';
  import TrackEditor from '../TrackEditor.svelte';
  import BulkTrackEditor from '../BulkTrackEditor.svelte';
  import BulkAddToPlaylistModal from '../BulkAddToPlaylistModal.svelte';
  import Icon from '../Icon.svelte';
  import Artwork from '../Artwork.svelte';

  let editingTrack = $state(null);
  let expandedMixId = $state(null);
  let addingToPlaylistTrackId = $state(null);
  let confirmDeleteId = $state(null);
  let statsOpen = $state(false);
  let selectMode = $state(false);
  let selectedIds = $state(new Set());
  let bulkEditOpen = $state(false);
  let bulkPlaylistOpen = $state(false);
  let bulkArtworkInput = $state(null);

  let topArtists = $derived(aggregateByField($tracks, 'artist').slice(0, 8));
  let topAlbums = $derived(aggregateByField($tracks, 'album').slice(0, 8));
  let selectedTracks = $derived($tracks.filter((track) => selectedIds.has(track.id)));
  let selectedCount = $derived(selectedIds.size);
  let allSelected = $derived($tracks.length > 0 && selectedIds.size === $tracks.length);

  function play(index) {
    playFromContext($tracks.map((t) => t.id), index);
  }

  function toggleSelectMode() {
    selectMode = !selectMode;
    if (!selectMode) {
      selectedIds = new Set();
      bulkEditOpen = false;
      bulkPlaylistOpen = false;
    }
  }

  function toggleSelected(id) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selectedIds = next;
  }

  function toggleAllSelected() {
    selectedIds = allSelected ? new Set() : new Set($tracks.map((track) => track.id));
  }

  function clearSelection() {
    selectedIds = new Set();
  }

  function toggleFavorite(track) {
    saveTrack({ ...track, favorite: !track.favorite });
  }

  async function bulkBlur() {
    const shouldBlur = selectedTracks.some((track) => !track.blurred);
    await Promise.all(selectedTracks.map((track) => saveTrack({ ...track, blurred: shouldBlur })));
  }

  function openBulkArtworkPicker() {
    bulkArtworkInput?.click();
  }

  async function onBulkArtworkPicked(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file || selectedTracks.length === 0) return;
    const artwork = await imageFileToWebP(file);
    await Promise.all(selectedTracks.map((track) => saveTrack({ ...track, artwork })));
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

  function toggleBlur(track) {
    saveTrack({ ...track, blurred: !track.blurred });
  }
</script>

<section class="p-4 sm:p-6" data-testid="library-view">
  <div class="mb-4 flex items-center justify-between gap-3">
    <h1 class="text-xl font-bold">Library</h1>
    <button
      class="rounded-lg border border-surface-600 px-3 py-2 text-sm font-semibold text-zinc-300 hover:bg-surface-800"
      onclick={toggleSelectMode}
      data-testid="library-select"
    >{selectMode ? 'Done' : 'Select'}</button>
  </div>

  {#if selectMode}
    <div class="sticky top-0 z-20 mb-3 rounded-xl border border-surface-700 bg-surface-900/95 p-3 backdrop-blur">
      <div class="flex flex-wrap items-center gap-2">
        <label class="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" class="h-4 w-4 accent-[var(--color-accent-500)]" checked={allSelected} onclick={toggleAllSelected} />
          <span>Select all</span>
        </label>
        <span class="ml-auto text-xs text-zinc-500">{selectedCount} selected</span>
        {#if selectedCount > 0}
          <button class="grid h-9 w-9 place-items-center rounded-full text-zinc-300 hover:bg-surface-800" onclick={bulkBlur} title="Blur selected" aria-label="Blur selected">
            <Icon name="eye" size={16} />
          </button>
          <button class="grid h-9 w-9 place-items-center rounded-full text-zinc-300 hover:bg-surface-800" onclick={() => (bulkPlaylistOpen = true)} title="Add selected to playlist" aria-label="Add selected to playlist">
            <Icon name="add" size={16} />
          </button>
          <button class="grid h-9 w-9 place-items-center rounded-full text-zinc-300 hover:bg-surface-800" onclick={() => (bulkEditOpen = true)} title="Edit selected" aria-label="Edit selected">
            <Icon name="edit" size={16} />
          </button>
          <button class="grid h-9 w-9 place-items-center rounded-full text-zinc-300 hover:bg-surface-800" onclick={openBulkArtworkPicker} title="Set thumbnail image" aria-label="Set thumbnail image">
            <Icon name="upload" size={16} />
          </button>
        {/if}
      </div>
    </div>
  {/if}

  {#if $tracks.length === 0}
    <div class="rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400">
      No tracks yet. Head to <strong>Upload</strong> to add audio files.
    </div>
  {:else}
    <ul class="divide-y divide-surface-800 rounded-xl bg-surface-900" data-testid="track-list">
      {#each $tracks as track, i (track.id)}
        <li>
          <div class="flex items-center gap-2 px-3 py-2.5 sm:px-4">
            {#if selectMode}
              <input
                type="checkbox"
                class="h-4 w-4 shrink-0 accent-[var(--color-accent-500)]"
                checked={selectedIds.has(track.id)}
                onchange={() => toggleSelected(track.id)}
                aria-label="Select {track.title}"
                data-testid="select-track-{track.id}"
              />
            {/if}
            <button
              class="group relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-700 text-sm hover:bg-accent-500 hover:text-on-accent"
              onclick={() => play(i)}
              aria-label="Play {track.title}"
              data-testid="play-track-{track.id}"
            >
              {#if track.artwork}
                <Artwork blob={track.artwork} alt="" size={44} class="absolute inset-0 h-full w-full {isBlurred($blurMode, $blurTrackMeta, track.blurred) ? 'privacy-blur' : ''}" />
                <span class="relative grid h-full w-full place-items-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100"><Icon name="play" size={16} /></span>
              {:else}
                <Icon name="play" size={16} />
              {/if}
            </button>

            <button
              class="min-w-0 flex-1 py-1 text-left"
              onclick={() => track.type === 'mix'
                ? (expandedMixId = expandedMixId === track.id ? null : track.id)
                : play(i)}
            >
              <p class="truncate text-sm font-medium {$currentTrack?.id === track.id ? 'text-accent-400' : ''}">
                <span class={isBlurred($blurMode, $blurTrackMeta, track.blurred) ? 'privacy-blur' : ''}>{track.title}</span>
                {#if track.type === 'mix'}
                  <span class="ml-1.5 rounded bg-surface-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-400">Mix</span>
                {/if}
                {#if track.source?.kind === 'folder' || track.source?.kind === 'tauri'}
                  <Icon name="folder" size={12} label="Plays from a linked folder on disk" class="ml-1 opacity-70" />
                {/if}
              </p>
              <p class="truncate text-xs text-zinc-500">
                <span class={isBlurred($blurMode, $blurTrackMeta, track.blurred) ? 'privacy-blur' : ''}>{track.artist || 'Unknown artist'}{track.album ? ` · ${track.album}` : ''}</span>
                · {formatTime(track.duration)}
                {#if $statsEnabled}
                  · {track.playCount || 0} play{(track.playCount || 0) === 1 ? '' : 's'}
                  {#if track.listenSeconds}· {formatListenDuration(track.listenSeconds)} listened{/if}
                {/if}
              </p>
            </button>

            <div class="flex shrink-0 items-center">
              <button
                class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700 {track.favorite ? 'text-red-400' : ''}"
                onclick={() => toggleFavorite(track)}
                title={track.favorite ? 'Remove from favorites' : 'Add to favorites'}
                aria-label={track.favorite ? 'Unfavorite {track.title}' : 'Favorite {track.title}'}
                data-testid="favorite-track-{track.id}"
              ><Icon name={track.favorite ? 'hearted' : 'heart'} size={16} /></button>
              <button
                class="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-700 {track.blurred ? 'text-accent-400' : 'text-zinc-400'}"
                onclick={() => toggleBlur(track)}
                title={track.blurred ? 'Show title and artist' : 'Blur title and artist'}
                aria-label="{track.blurred ? 'Unblur' : 'Blur'} {track.title}"
                aria-pressed={!!track.blurred}
                data-testid="blur-track-{track.id}"
              ><Icon name={track.blurred ? 'eye-low-vision' : 'eye'} size={16} /></button>
              <button
                class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
                onclick={() => (addingToPlaylistTrackId = addingToPlaylistTrackId === track.id ? null : track.id)}
                title="Add to playlist"
                aria-label="Add {track.title} to playlist"
                data-testid="add-to-playlist-{track.id}"
              ><Icon name="add" size={16} /></button>
              <button
                class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
                onclick={() => (editingTrack = track)}
                title="Edit metadata"
                aria-label="Edit {track.title}"
                data-testid="edit-track-{track.id}"
              ><Icon name="edit" size={16} /></button>
              <button
                class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700 hover:text-red-400"
                onclick={() => (confirmDeleteId = track.id)}
                title="Delete track"
                aria-label="Delete {track.title}"
                data-testid="delete-track-{track.id}"
              ><Icon name="delete" size={16} /></button>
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
                    <span class="min-w-0 flex-1 {isBlurred($blurMode, $blurTrackMeta, track.blurred) ? 'privacy-blur' : ''}">
                      <span class="block truncate text-sm">{entry.songName}</span>
                      <span class="block truncate text-xs text-zinc-500">{entry.artist}</span>
                    </span>
                    {#if active}<Icon name="play" size={12} />{/if}
                  </button>
                </li>
              {/each}
            </ol>
          {/if}
        </li>
      {/each}
    </ul>

    {#if $statsEnabled}
      <div class="mt-6 rounded-xl bg-surface-900" data-testid="listening-stats">
        <button
          class="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold"
          onclick={() => (statsOpen = !statsOpen)}
        >
          Listening stats
          <span class="text-xs font-normal text-zinc-500">{statsOpen ? 'Hide' : 'Show'}</span>
        </button>
        {#if statsOpen}
          <div class="grid gap-4 border-t border-surface-800 p-4 sm:grid-cols-2">
            <div>
              <p class="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Top artists</p>
              <ul class="space-y-1.5">
                {#each topArtists as row (row.name)}
                  <li class="flex items-center justify-between gap-2 text-sm">
                    <span class="truncate">{row.name}</span>
                    <span class="shrink-0 text-xs tabular-nums text-zinc-500">
                      {row.playCount} plays · {formatListenDuration(row.listenSeconds)}
                    </span>
                  </li>
                {/each}
              </ul>
            </div>
            <div>
              <p class="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Top albums</p>
              <ul class="space-y-1.5">
                {#each topAlbums as row (row.name)}
                  <li class="flex items-center justify-between gap-2 text-sm">
                    <span class="truncate">{row.name}</span>
                    <span class="shrink-0 text-xs tabular-nums text-zinc-500">
                      {row.playCount} plays · {formatListenDuration(row.listenSeconds)}
                    </span>
                  </li>
                {/each}
              </ul>
            </div>
          </div>
        {/if}
      </div>
    {/if}
  {/if}

  <input type="file" accept="image/*" class="hidden" bind:this={bulkArtworkInput} onchange={onBulkArtworkPicked} />

  {#if bulkEditOpen && selectedTracks.length > 0}
    <BulkTrackEditor tracks={selectedTracks} onclose={() => (bulkEditOpen = false)} />
  {/if}

  {#if bulkPlaylistOpen && selectedTracks.length > 0}
    <BulkAddToPlaylistModal tracks={selectedTracks} onclose={() => (bulkPlaylistOpen = false)} />
  {/if}
</section>

{#if editingTrack}
  <TrackEditor track={editingTrack} onclose={() => (editingTrack = null)} />
{/if}
