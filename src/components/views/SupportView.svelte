<script>
  import { saveTrack } from '../../lib/stores/library.js';
  import { tracks } from '../../lib/stores/library.js';
  import {
    groupPendingPodcastSupport,
    groupPendingSupport,
    safeSupportUrl,
  } from '../../lib/utils/support.js';
  import {
    donationSearchUrl,
    purchaseSearchUrl,
  } from '../../lib/utils/supportSearch.js';
  import { showToast } from '../../lib/toast.js';
  import Icon from '../Icon.svelte';

  let pendingSupport = $derived(groupPendingSupport($tracks));
  let pendingPodcastSupport = $derived(groupPendingPodcastSupport($tracks));

  function currentTrack(songId) {
    return $tracks.find((track) => track.id === songId);
  }

  const secondaryButtonClass =
    'rounded-lg border border-surface-600 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-surface-800';

  async function markAsPaid(song) {
    const track = currentTrack(song.id);
    if (!track) return;
    await saveTrack({ ...track, paid: true, supportLink: '' });
    showToast(`Marked "${song.title}" as paid.`);
  }
</script>

<section class="p-4 sm:p-6" data-testid="support-view">
  <h1 class="mb-1 text-xl font-bold">Artist support</h1>
  <p class="mb-4 text-sm text-zinc-500">
    One entry appears per artist while at least one track is still marked
    unpaid. Podcasts are grouped separately so each show gets a single support
    entry instead of one per episode.
  </p>

  {#if pendingSupport.length === 0 && pendingPodcastSupport.length === 0}
    <div
      class="section-surface rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400"
    >
      <Icon name="heart-circle-plus" size={18} class="mx-auto mb-2" />
      Every track in your library is marked paid.
    </div>
  {:else}
    <div class="space-y-6">
      {#if pendingSupport.length > 0}
        <section>
          <h2
            class="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500"
          >
            Artists
          </h2>
          <ul class="space-y-3">
            {#each pendingSupport as artist (artist.artist)}
              <li
                class="section-surface rounded-2xl border border-surface-700 bg-surface-900 p-4"
              >
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0">
                    <h3 class="truncate text-base font-semibold">
                      {artist.artist}
                    </h3>
                    <p class="mt-1 text-xs text-zinc-500">
                      {artist.songs.length} unpaid track{artist.songs.length ===
                      1
                        ? ''
                        : 's'}
                    </p>
                  </div>
                </div>

                <div
                  class="section-surface mt-3 rounded-xl bg-surface-800/60 p-3"
                >
                  <p
                    class="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500"
                  >
                    Pending songs
                  </p>
                  <ul class="space-y-1 text-sm text-zinc-200">
                    {#each artist.songs as song (song.id ?? song.title)}
                      <li
                        class="section-surface flex flex-col gap-2 rounded-lg border border-surface-700/70 bg-surface-900/40 p-2.5"
                      >
                        <div
                          class="flex flex-wrap items-baseline gap-x-2 gap-y-1"
                        >
                          <span class="font-medium">{song.title}</span>
                          {#if song.album}
                            <span class="text-xs text-zinc-500"
                              >{song.album}</span
                            >
                          {/if}
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                          {#if safeSupportUrl(artist.supportLink)}
                            <a
                              class="btn-solid edge-style rounded-lg bg-accent-500 px-3 py-1.5 text-xs font-semibold text-on-accent hover:bg-accent-400"
                              href={safeSupportUrl(artist.supportLink)}
                              target="_blank"
                              rel="noreferrer">Open support link</a
                            >
                          {:else}
                            <a
                              class={`edge-style ${secondaryButtonClass}`}
                              href={donationSearchUrl(artist.artist)}
                              target="_blank"
                              rel="noreferrer">Search for donation link</a
                            >
                            <a
                              class={`edge-style ${secondaryButtonClass}`}
                              href={purchaseSearchUrl(song)}
                              target="_blank"
                              rel="noreferrer">Search for purchase link</a
                            >
                          {/if}
                          <button
                            class="rounded-lg border border-surface-700 bg-surface-800 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-surface-700"
                            onclick={() => markAsPaid(song)}
                            data-testid="mark-paid-{song.id}"
                            >Mark as paid</button
                          >
                        </div>
                      </li>
                    {/each}
                  </ul>
                </div>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      {#if pendingPodcastSupport.length > 0}
        <section>
          <h2
            class="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500"
          >
            Podcasts
          </h2>
          <ul class="space-y-3">
            {#each pendingPodcastSupport as podcast (podcast.key)}
              <li
                class="section-surface rounded-2xl border border-surface-700 bg-surface-900 p-4"
              >
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0">
                    <h3 class="truncate text-base font-semibold">
                      {podcast.title}
                    </h3>
                    <p class="mt-1 text-xs text-zinc-500">
                      {podcast.pendingEpisodeCount} unpaid episode{podcast.pendingEpisodeCount ===
                      1
                        ? ''
                        : 's'}
                      {#if podcast.artist}
                        · {podcast.artist}
                      {/if}
                    </p>
                  </div>
                </div>

                <div class="mt-3 flex flex-wrap items-center gap-2">
                  {#if safeSupportUrl(podcast.supportLink)}
                    <a
                      class="btn-solid edge-style rounded-lg bg-accent-500 px-3 py-1.5 text-xs font-semibold text-on-accent hover:bg-accent-400"
                      href={safeSupportUrl(podcast.supportLink)}
                      target="_blank"
                      rel="noreferrer">Open support link</a
                    >
                  {:else}
                    <a
                      class={`edge-style ${secondaryButtonClass}`}
                      href={podcast.supportSearchUrl}
                      target="_blank"
                      rel="noreferrer">Search for support link</a
                    >
                  {/if}
                </div>
              </li>
            {/each}
          </ul>
        </section>
      {/if}
    </div>
  {/if}
</section>
