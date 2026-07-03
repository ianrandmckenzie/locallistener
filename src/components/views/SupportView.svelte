<script>
  import { tracks } from '../../lib/stores/library.js';
  import { groupPendingSupport } from '../../lib/utils/support.js';
  import Icon from '../Icon.svelte';

  let pendingSupport = $derived(groupPendingSupport($tracks));
</script>

<section class="p-4 sm:p-6" data-testid="support-view">
  <h1 class="mb-1 text-xl font-bold">Artist support</h1>
  <p class="mb-4 text-sm text-zinc-500">
    One entry appears per artist while at least one track is still marked unpaid. The list groups the pending song titles and shows the first saved support link, if any.
  </p>

  {#if pendingSupport.length === 0}
    <div class="rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400">
      <Icon name="heart" size={18} class="mx-auto mb-2" />
      Every track in your library is marked paid.
    </div>
  {:else}
    <ul class="space-y-3">
      {#each pendingSupport as artist (artist.artist)}
        <li class="rounded-2xl border border-surface-700 bg-surface-900 p-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <h2 class="truncate text-base font-semibold">{artist.artist}</h2>
              <p class="mt-1 text-xs text-zinc-500">
                {artist.songs.length} unpaid track{artist.songs.length === 1 ? '' : 's'}
              </p>
            </div>
            {#if artist.supportLink}
              <a
                class="rounded-lg bg-accent-500 px-3 py-2 text-xs font-semibold text-on-accent hover:bg-accent-400"
                href={artist.supportLink}
                target="_blank"
                rel="noreferrer"
              >Open support link</a>
            {/if}
          </div>

          <div class="mt-3 rounded-xl bg-surface-800/60 p-3">
            <p class="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Pending songs</p>
            <ul class="space-y-1 text-sm text-zinc-200">
              {#each artist.songs as song (song.id ?? song.title)}
                <li class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span class="font-medium">{song.title}</span>
                  {#if song.album}
                    <span class="text-xs text-zinc-500">{song.album}</span>
                  {/if}
                </li>
              {/each}
            </ul>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>
