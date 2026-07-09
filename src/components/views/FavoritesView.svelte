<script>
  import { tracks, saveTrack } from '../../lib/stores/library.js';
  import { currentTrack, playFromContext } from '../../lib/stores/audio.js';
  import { formatTime } from '../../lib/utils/time.js';
  import { formatListenDuration } from '../../lib/utils/stats.js';
  import {
    statsEnabled,
    blurTrackMeta,
    blurMode,
  } from '../../lib/stores/settings.js';
  import { isBlurred } from '../../lib/privacy.js';
  import Icon from '../Icon.svelte';
  import Artwork from '../Artwork.svelte';

  function favoriteOrderValue(track) {
    return Number.isFinite(track.favoriteOrder)
      ? track.favoriteOrder
      : track.id;
  }

  let favoriteTracks = $derived(
    $tracks
      .filter((track) => track.favorite)
      .slice()
      .sort(
        (a, b) => favoriteOrderValue(a) - favoriteOrderValue(b) || a.id - b.id
      )
  );

  function play(index) {
    playFromContext(
      favoriteTracks.map((track) => track.id),
      index
    );
  }

  async function toggleFavorite(track) {
    await saveTrack({
      ...track,
      favorite: !track.favorite,
      favoriteOrder: track.favorite
        ? null
        : Math.max(
            0,
            ...favoriteTracks.map((item) => favoriteOrderValue(item))
          ) + 1,
    });
  }

  async function moveFavoriteTrack(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= favoriteTracks.length) return;

    const ordered = favoriteTracks.map((track, i) => ({
      ...track,
      favoriteOrder: Number.isFinite(track.favoriteOrder)
        ? track.favoriteOrder
        : i,
    }));

    [ordered[index].favoriteOrder, ordered[target].favoriteOrder] = [
      ordered[target].favoriteOrder,
      ordered[index].favoriteOrder,
    ];

    await Promise.all(ordered.map((track) => saveTrack(track)));
  }
</script>

<section class="p-4 sm:p-6" data-testid="favorites-view">
  <h1 class="mb-4 text-xl font-bold">Favorites</h1>

  {#if favoriteTracks.length === 0}
    <div
      class="section-surface rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400"
    >
      No favorites yet. Click the heart icon on any track in the Library or
      Playlists view.
    </div>
  {:else}
    <ul
      class="divide-y divide-surface-800 rounded-xl bg-surface-900"
      data-testid="favorites-list"
    >
      {#each favoriteTracks as track, i (track.id)}
        <li>
          <div class="flex items-center gap-2 px-3 py-2.5 sm:px-4">
            <button
              class="group relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-700 text-sm hover:bg-accent-500 hover:text-on-accent"
              onclick={() => play(i)}
              aria-label="Play {track.title}"
              data-testid="favorite-play-{track.id}"
            >
              {#if track.artwork}
                <Artwork
                  blob={track.artwork}
                  alt=""
                  size={44}
                  class="absolute inset-0 h-full w-full {isBlurred(
                    $blurMode,
                    $blurTrackMeta,
                    track.blurred
                  )
                    ? 'privacy-blur'
                    : ''}"
                />
                <span
                  class="relative grid h-full w-full place-items-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100"
                  ><Icon name="play" size={16} /></span
                >
              {:else}
                <Icon name="play" size={16} />
              {/if}
            </button>

            <button
              class="min-w-0 flex-1 py-1 text-left"
              onclick={() => play(i)}
            >
              <p
                class="truncate text-sm font-medium {$currentTrack?.id ===
                track.id
                  ? 'text-accent-400'
                  : ''}"
              >
                <span
                  class={isBlurred($blurMode, $blurTrackMeta, track.blurred)
                    ? 'privacy-blur'
                    : ''}>{track.title}</span
                >
                {#if track.type === 'mix'}
                  <span
                    class="ml-1.5 rounded bg-surface-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-400"
                    >Mix</span
                  >
                {/if}
              </p>
              <p class="truncate text-xs text-zinc-500">
                <span
                  class={isBlurred($blurMode, $blurTrackMeta, track.blurred)
                    ? 'privacy-blur'
                    : ''}
                  >{track.artist || 'Unknown artist'}{track.album
                    ? ` · ${track.album}`
                    : ''}</span
                >
                · {formatTime(track.duration)}
                {#if $statsEnabled}
                  · {track.playCount || 0} play{(track.playCount || 0) === 1
                    ? ''
                    : 's'}
                  {#if track.listenSeconds}· {formatListenDuration(
                      track.listenSeconds
                    )} listened{/if}
                {/if}
              </p>
            </button>

            <div class="flex shrink-0 items-center">
              <button
                class="grid h-10 w-10 place-items-center rounded-full text-accent-400 hover:bg-surface-700"
                onclick={() => toggleFavorite(track)}
                aria-label="Remove {track.title} from favorites"
                data-testid="favorite-toggle-{track.id}"
                ><Icon name="hearted" size={16} /></button
              >
              <button
                class="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-700 {track.blurred
                  ? 'text-accent-400'
                  : 'text-zinc-400'}"
                onclick={() => saveTrack({ ...track, blurred: !track.blurred })}
                title={track.blurred
                  ? 'Show title and artist'
                  : 'Blur title and artist'}
                aria-label="{track.blurred ? 'Unblur' : 'Blur'} {track.title}"
                ><Icon
                  name={track.blurred ? 'eye-low-vision' : 'eye'}
                  size={16}
                /></button
              >
              <button
                class="grid h-10 w-9 place-items-center rounded-lg text-zinc-400 hover:bg-surface-700 disabled:opacity-25"
                disabled={i === 0}
                onclick={() => moveFavoriteTrack(i, -1)}
                aria-label="Move {track.title} up"
                data-testid="favorite-move-up-{i}"
                ><Icon name="arrow-up" size={16} /></button
              >
              <button
                class="grid h-10 w-9 place-items-center rounded-lg text-zinc-400 hover:bg-surface-700 disabled:opacity-25"
                disabled={i === favoriteTracks.length - 1}
                onclick={() => moveFavoriteTrack(i, 1)}
                aria-label="Move {track.title} down"
                data-testid="favorite-move-down-{i}"
                ><Icon name="arrow-down" size={16} /></button
              >
            </div>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>
