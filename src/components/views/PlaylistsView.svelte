<script>
  import {
    playlists,
    addPlaylist,
    renamePlaylist,
    removePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    moveTrackInPlaylist,
    setPlaylistBlurred,
    setPlaylistArtwork,
  } from '../../lib/stores/playlists.js';
  import { tracks } from '../../lib/stores/library.js';
  import { playFromContext, currentTrack } from '../../lib/stores/audio.js';
  import { openPlaylistId } from '../../lib/stores/ui.js';
  import { formatTime } from '../../lib/utils/time.js';
  import { formatListenDuration, totalStats } from '../../lib/utils/stats.js';
  import { statsEnabled, blurPlaylistNames, blurTrackMeta, blurMode } from '../../lib/stores/settings.js';
  import { isBlurred } from '../../lib/privacy.js';
  import { imageFileToWebP } from '../../lib/utils/image.js';
  import Icon from '../Icon.svelte';
  import Artwork from '../Artwork.svelte';

  let newName = $state('');
  let renamingId = $state(null);
  let renameValue = $state('');
  let showAddTracks = $state(false);

  let openPlaylist = $derived($playlists.find((p) => p.id === $openPlaylistId) ?? null);
  let trackById = $derived(new Map($tracks.map((t) => [t.id, t])));
  let playlistTracks = $derived(
    openPlaylist ? openPlaylist.trackIds.map((id) => trackById.get(id)).filter(Boolean) : []
  );
  let addableTracks = $derived(
    openPlaylist ? $tracks.filter((t) => !openPlaylist.trackIds.includes(t.id)) : []
  );
  let playlistStats = $derived(totalStats(playlistTracks));

  async function create() {
    const name = newName.trim();
    if (!name) return;
    await addPlaylist(name);
    newName = '';
  }

  async function commitRename(id) {
    const name = renameValue.trim();
    if (name) await renamePlaylist(id, name);
    renamingId = null;
  }

  function playPlaylist(startIndex = 0) {
    if (playlistTracks.length === 0) return;
    playFromContext(playlistTracks.map((t) => t.id), startIndex);
  }

  async function onArtworkPicked(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file || !openPlaylist) return;
    await setPlaylistArtwork(openPlaylist.id, await imageFileToWebP(file));
  }
</script>

<section class="p-4 sm:p-6" data-testid="playlists-view">
  {#if !openPlaylist}
    <h1 class="mb-4 text-xl font-bold">Playlists</h1>

    <form
      class="mb-5 flex gap-2"
      onsubmit={(e) => {
        e.preventDefault();
        create();
      }}
    >
      <input
        class="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
        placeholder="New playlist name"
        bind:value={newName}
        data-testid="new-playlist-name"
      />
      <button
        type="submit"
        class="btn-solid shrink-0 rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
        disabled={!newName.trim()}
        data-testid="create-playlist"
      >Create</button>
    </form>

    {#if $playlists.length === 0}
      <div class="rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400">
        No playlists yet — create one above.
      </div>
    {:else}
      <ul class="divide-y divide-surface-800 rounded-xl bg-surface-900" data-testid="playlist-list">
        {#each $playlists as pl (pl.id)}
          <li class="flex items-center gap-2 px-3 py-2 sm:px-4">
            {#if renamingId === pl.id}
              <form
                class="flex min-w-0 flex-1 gap-2"
                onsubmit={(e) => {
                  e.preventDefault();
                  commitRename(pl.id);
                }}
              >
                <input
                  class="min-w-0 flex-1 rounded-lg border border-accent-500 bg-surface-900 px-3 py-2 text-sm outline-none"
                  bind:value={renameValue}
                  data-testid="rename-input"
                />
                <button type="submit" class="btn-solid rounded-lg bg-accent-500 px-3 py-2 text-xs font-semibold text-on-accent" data-testid="rename-save">Save</button>
                <button type="button" class="rounded-lg px-3 py-2 text-xs text-zinc-400 hover:bg-surface-700" onclick={() => (renamingId = null)}>Cancel</button>
              </form>
            {:else}
              <button
                class="flex min-w-0 flex-1 items-center gap-2.5 py-2 text-left"
                onclick={() => openPlaylistId.set(pl.id)}
                data-testid="open-playlist-{pl.id}"
              >
                {#if pl.artwork}
                  <Artwork blob={pl.artwork} alt="" size={40} class="shrink-0 rounded {isBlurred($blurMode, $blurPlaylistNames, pl.blurred) ? 'privacy-blur' : ''}" />
                {/if}
                <span class="min-w-0">
                  <span class="block truncate text-sm font-medium {isBlurred($blurMode, $blurPlaylistNames, pl.blurred) ? 'privacy-blur' : ''}">{pl.name}</span>
                  <span class="block text-xs text-zinc-500">
                    {pl.trackIds.length} track{pl.trackIds.length === 1 ? '' : 's'}
                  </span>
                </span>
              </button>
              <button
                class="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-surface-700 {pl.blurred ? 'text-accent-400' : 'text-zinc-400'}"
                onclick={() => setPlaylistBlurred(pl.id, !pl.blurred)}
                title={pl.blurred ? 'Show playlist name' : 'Blur playlist name'}
                aria-label="{pl.blurred ? 'Unblur' : 'Blur'} {pl.name}"
                aria-pressed={!!pl.blurred}
                data-testid="blur-playlist-{pl.id}"
              ><Icon name={pl.blurred ? 'eye-low-vision' : 'eye'} size={16} /></button>
              <button
                class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
                onclick={() => {
                  renamingId = pl.id;
                  renameValue = pl.name;
                }}
                title="Rename playlist"
                aria-label="Rename {pl.name}"
                data-testid="rename-playlist-{pl.id}"
              ><Icon name="edit" size={16} /></button>
              <button
                class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-surface-700 hover:text-red-400"
                onclick={() => removePlaylist(pl.id)}
                title="Delete playlist"
                aria-label="Delete {pl.name}"
                data-testid="delete-playlist-{pl.id}"
              ><Icon name="delete" size={16} /></button>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  {:else}
    <!-- Playlist detail -->
    <div class="mb-1 flex items-center gap-2">
      <button
        class="grid h-10 w-10 place-items-center rounded-full text-zinc-300 hover:bg-surface-700"
        onclick={() => {
          openPlaylistId.set(null);
          showAddTracks = false;
        }}
        aria-label="Back to playlists"
        data-testid="back-to-playlists"
      ><Icon name="back" size={18} /></button>
      {#if openPlaylist.artwork}
        <Artwork blob={openPlaylist.artwork} alt="" size={44} class="shrink-0 rounded-lg {isBlurred($blurMode, $blurPlaylistNames, openPlaylist.blurred) ? 'privacy-blur' : ''}" />
      {/if}
      <h1 class="min-w-0 flex-1 truncate text-xl font-bold {isBlurred($blurMode, $blurPlaylistNames, openPlaylist.blurred) ? 'privacy-blur' : ''}">{openPlaylist.name}</h1>
      <label
        class="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
        title="Set playlist artwork"
      >
        <Icon name="upload" size={16} label="Set playlist artwork" />
        <input type="file" accept="image/*" class="hidden" onchange={onArtworkPicked} data-testid="playlist-artwork-input" />
      </label>
      <button
        class="btn-solid flex shrink-0 items-center gap-1.5 rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
        disabled={playlistTracks.length === 0}
        onclick={() => playPlaylist(0)}
        data-testid="play-playlist"
      ><Icon name="play" size={14} /> Play</button>
    </div>

    {#if $statsEnabled && playlistTracks.length > 0}
      <p class="mb-4 pl-12 text-xs text-zinc-500" data-testid="playlist-stats">
        {playlistStats.playCount} total plays · {formatListenDuration(playlistStats.listenSeconds)} listened
      </p>
    {:else}
      <div class="mb-4"></div>
    {/if}

    {#if playlistTracks.length === 0}
      <div class="mb-4 rounded-xl border border-dashed border-surface-600 p-6 text-center text-sm text-zinc-400">
        This playlist is empty.
      </div>
    {:else}
      <ul class="mb-4 divide-y divide-surface-800 rounded-xl bg-surface-900" data-testid="playlist-tracks">
        {#each playlistTracks as track, i (track.id)}
          <li class="flex items-center gap-1.5 px-2 py-1.5 sm:px-3">
            <button
              class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface-700 text-xs hover:bg-accent-500 hover:text-on-accent"
              onclick={() => playPlaylist(i)}
              aria-label="Play {track.title}"
            ><Icon name="play" size={14} /></button>
            <div class="min-w-0 flex-1 py-1">
              <p class="truncate text-sm font-medium {$currentTrack?.id === track.id ? 'text-accent-400' : ''}">
                <span class={isBlurred($blurMode, $blurTrackMeta, track.blurred) ? 'privacy-blur' : ''}>{track.title}</span>
              </p>
              <p class="truncate text-xs text-zinc-500">
                <span class={isBlurred($blurMode, $blurTrackMeta, track.blurred) ? 'privacy-blur' : ''}>{track.artist || 'Unknown artist'}</span> · {formatTime(track.duration)}
                {#if $statsEnabled}
                  · {track.playCount || 0} play{(track.playCount || 0) === 1 ? '' : 's'}
                {/if}
              </p>
            </div>
            <button
              class="grid h-10 w-9 shrink-0 place-items-center rounded-lg text-zinc-400 hover:bg-surface-700 disabled:opacity-25"
              disabled={i === 0}
              onclick={() => moveTrackInPlaylist(openPlaylist.id, i, -1)}
              aria-label="Move {track.title} up"
              data-testid="move-up-{i}"
            ><Icon name="arrow-up" size={16} /></button>
            <button
              class="grid h-10 w-9 shrink-0 place-items-center rounded-lg text-zinc-400 hover:bg-surface-700 disabled:opacity-25"
              disabled={i === playlistTracks.length - 1}
              onclick={() => moveTrackInPlaylist(openPlaylist.id, i, 1)}
              aria-label="Move {track.title} down"
              data-testid="move-down-{i}"
            ><Icon name="arrow-down" size={16} /></button>
            <button
              class="grid h-10 w-9 shrink-0 place-items-center rounded-lg text-zinc-400 hover:bg-surface-700 hover:text-red-400"
              onclick={() => removeTrackFromPlaylist(openPlaylist.id, track.id)}
              aria-label="Remove {track.title} from playlist"
              data-testid="remove-from-playlist-{track.id}"
            ><Icon name="close" size={14} /></button>
          </li>
        {/each}
      </ul>
    {/if}

    <button
      class="flex items-center gap-1.5 rounded-lg bg-surface-700 px-4 py-2.5 text-sm font-medium hover:bg-surface-600"
      onclick={() => (showAddTracks = !showAddTracks)}
      data-testid="toggle-add-tracks"
    >
      {#if !showAddTracks}<Icon name="add" size={14} />{/if}
      {showAddTracks ? 'Done adding' : 'Add tracks'}
    </button>

    {#if showAddTracks}
      {#if addableTracks.length === 0}
        <p class="mt-3 text-sm text-zinc-500">
          Every library track is already in this playlist.
        </p>
      {:else}
        <ul class="mt-3 divide-y divide-surface-800 rounded-xl bg-surface-900">
          {#each addableTracks as track (track.id)}
            <li class="flex items-center gap-2 px-3 py-1.5">
              <div class="min-w-0 flex-1 py-1">
                <p class="truncate text-sm">{track.title}</p>
                <p class="truncate text-xs text-zinc-500">{track.artist || 'Unknown artist'}</p>
              </div>
              <button
                class="flex shrink-0 items-center gap-1 rounded-full bg-surface-700 px-3.5 py-2 text-xs font-semibold hover:bg-accent-500 hover:text-on-accent"
                onclick={() => addTrackToPlaylist(openPlaylist.id, track.id)}
                data-testid="add-track-{track.id}"
              ><Icon name="add" size={12} /> Add</button>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  {/if}
</section>
