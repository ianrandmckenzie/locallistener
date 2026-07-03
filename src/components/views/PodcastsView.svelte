<script>
  import { tracks, addTrackRecord, importFile, saveTrack } from '../../lib/stores/library.js';
  import { enqueueToQueue } from '../../lib/stores/audio.js';
  import { fetchPodcastFeed, groupPodcasts, downloadStateLabel } from '../../lib/utils/podcasts.js';
  import { resolveTrackBlob } from '../../lib/storage/resolver.js';
  import { AUDIO_ACCEPT } from '../../lib/utils/audioTypes.js';
  import { showToast } from '../../lib/toast.js';
  import Icon from '../Icon.svelte';

  let podcasts = $derived(groupPodcasts($tracks));
  let activePodcastKey = $state(null);
  let dialogOpen = $state(false);
  let mode = $state('rss'); // rss | manual
  let feedUrl = $state('');
  let manualTitle = $state('');
  let manualFiles = $state([]);
  let dialogBusy = $state(false);
  let downloadingEpisodeIds = $state(new Set());
  let bulkDownloadState = $state(null);
  let error = $state('');
  let fileInput;

  function openDialog() {
    dialogOpen = true;
    error = '';
  }

  function closeDialog() {
    dialogOpen = false;
    error = '';
    feedUrl = '';
    manualTitle = '';
    manualFiles = [];
  }

  function openPodcast(key) {
    activePodcastKey = activePodcastKey === key ? null : key;
  }

  async function downloadEpisode(track) {
    if (track.fileBlob) return;
    downloadingEpisodeIds = new Set([...downloadingEpisodeIds, track.id]);
    try {
      const blob = await resolveTrackBlob(track);
      await saveTrack({ ...track, fileBlob: blob, podcastDownloaded: true });
    } finally {
      const next = new Set(downloadingEpisodeIds);
      next.delete(track.id);
      downloadingEpisodeIds = next;
    }
  }

  async function handleDownloadEpisode(track) {
    dialogBusy = true;
    error = '';
    try {
      await downloadEpisode(track);
    } catch (err) {
      error = err.message;
    }
    dialogBusy = false;
  }

  async function toggleDownloadAll(podcast, checked) {
    const targets = podcast.episodes.filter((episode) => !episode.fileBlob || !episode.podcastDownloaded);
    error = '';
    try {
      if (checked) {
        bulkDownloadState = { podcastKey: podcast.key, total: targets.length, completed: 0, cancelled: false };
        await Promise.all(podcast.episodes.map((episode) => saveTrack({ ...episode, podcastAutoDownload: true })));
        for (const [index, episode] of targets.entries()) {
          if (bulkDownloadState?.cancelled) break;
          await downloadEpisode(episode);
          bulkDownloadState = { ...bulkDownloadState, completed: index + 1 };
        }
        if (bulkDownloadState?.cancelled) {
          await Promise.all(podcast.episodes.map((episode) => saveTrack({ ...episode, podcastAutoDownload: false })));
          showToast(`Stopped downloading ${podcast.title}.`);
        } else {
          showToast(`Downloaded ${podcast.episodes.length} episode${podcast.episodes.length === 1 ? '' : 's'} for ${podcast.title}.`);
        }
      } else {
        if (bulkDownloadState?.podcastKey === podcast.key) {
          bulkDownloadState = { ...bulkDownloadState, cancelled: true };
        }
        await Promise.all(podcast.episodes.map((episode) => saveTrack({ ...episode, podcastAutoDownload: false })));
        showToast(`Stopped auto-downloading ${podcast.title}.`);
      }
    } catch (err) {
      error = err.message;
    }
    bulkDownloadState = null;
  }

  function stopDownloadAll(podcast) {
    if (bulkDownloadState?.podcastKey !== podcast.key) return;
    bulkDownloadState = { ...bulkDownloadState, cancelled: true };
  }

  async function importRssPodcast() {
    const url = feedUrl.trim();
    if (!url) return;
    dialogBusy = true;
    error = '';
    try {
      const feed = await fetchPodcastFeed(url);
      const existingGuids = new Set(
        $tracks
          .filter((track) => track.podcastFeedUrl === feed.url)
          .map((track) => track.podcastEpisodeGuid)
          .filter(Boolean)
      );
      let added = 0;
      for (const episode of feed.episodes) {
        if (existingGuids.has(episode.guid)) continue;
        await addTrackRecord({
          title: episode.title,
          artist: feed.author || '',
          album: feed.title,
          duration: episode.duration,
          fileBlob: null,
          type: 'single',
          timestamps: [],
          source: { kind: 'podcast-episode', url: episode.url },
          podcastFeedUrl: feed.url,
          podcastTitle: feed.title,
          podcastDescription: feed.description,
          podcastArtwork: feed.artwork || '',
          podcastEpisodeUrl: episode.url,
          podcastEpisodeGuid: episode.guid,
          podcastPublishedAt: episode.publishedAt,
          podcastDownloaded: false,
          podcastAutoDownload: false,
        });
        added++;
      }
      showToast(`Added ${added} episode${added === 1 ? '' : 's'} from ${feed.title}.`);
      closeDialog();
    } catch (err) {
      error = err.message;
    }
    dialogBusy = false;
  }

  async function importManualPodcast() {
    if (manualFiles.length === 0) return;
    dialogBusy = true;
    error = '';
    const title = manualTitle.trim() || manualFiles[0].name.replace(/\.[^.]+$/, '');
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const groupKey = `manual:${slug || 'podcast'}`;
    try {
      for (const file of manualFiles) {
        await importFile(file, {
          album: title,
          podcastTitle: title,
          podcastLocalKey: groupKey,
          podcastDownloaded: true,
        });
      }
      showToast(`Imported ${manualFiles.length} local episode${manualFiles.length === 1 ? '' : 's'} for ${title}.`);
      closeDialog();
    } catch (err) {
      error = err.message;
    }
    dialogBusy = false;
  }

  function onManualFilesPicked(e) {
    manualFiles = [...(e.currentTarget.files || [])];
    e.currentTarget.value = '';
  }
</script>

<section class="p-4 sm:p-6" data-testid="podcasts-view">
  <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
    <div>
      <h1 class="text-xl font-bold">Podcasts</h1>
      <p class="mt-1 text-sm text-zinc-500">
        Add a podcast from RSS, or import local audio files as a manually managed podcast.
      </p>
    </div>
    <button class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400" onclick={openDialog} data-testid="add-podcast">
      <Icon name="add" size={16} class="mr-1.5 -mt-0.5" /> Add Podcast
    </button>
  </div>

  {#if podcasts.length === 0}
    <div class="rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400">
      No podcasts yet. Add one from RSS or import local files.
    </div>
  {:else}
    <div class="space-y-3">
      {#each podcasts as podcast (podcast.key)}
        <article class="rounded-2xl border border-surface-700 bg-surface-900 p-4">
          <button class="flex w-full items-start justify-between gap-3 text-left" onclick={() => openPodcast(podcast.key)} data-testid="podcast-{podcast.key}">
            <div class="min-w-0">
              <h2 class="truncate text-base font-semibold">{podcast.title}</h2>
              <p class="mt-1 text-xs text-zinc-500">{downloadStateLabel(podcast)}</p>
            </div>
            <span class="rounded-full border border-surface-600 px-2.5 py-1 text-[11px] font-medium text-zinc-300">{podcast.local ? 'Local' : 'RSS'}</span>
          </button>

          {#if activePodcastKey === podcast.key}
            <div class="mt-4 border-t border-surface-800 pt-4">
              <div class="mb-3 flex flex-wrap items-center gap-3">
                <label class="flex items-center gap-2 text-sm text-zinc-300">
                  <input
                    type="checkbox"
                    class="h-4 w-4 accent-[var(--color-accent-500)]"
                    checked={podcast.episodes.every((episode) => episode.podcastAutoDownload)}
                    disabled={podcast.local || dialogBusy || !!bulkDownloadState}
                    onchange={(e) => toggleDownloadAll(podcast, e.currentTarget.checked)}
                    data-testid="podcast-download-all-{podcast.key}"
                  />
                  Download all episodes
                </label>
                {#if bulkDownloadState?.podcastKey === podcast.key}
                  <span class="text-xs text-zinc-500">Downloading {bulkDownloadState.completed}/{bulkDownloadState.total}</span>
                  <button class="rounded-lg border border-surface-600 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-surface-800" onclick={() => stopDownloadAll(podcast)}>Stop</button>
                {/if}
              </div>

              <ul class="space-y-2">
                {#each podcast.episodes as episode (episode.id)}
                  <li class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-surface-700/70 bg-surface-800/50 px-3 py-2.5">
                    <div class="min-w-0">
                      <p class="truncate text-sm font-medium">{episode.title}</p>
                      <p class="mt-0.5 text-xs text-zinc-500">
                        {downloadingEpisodeIds.has(episode.id)
                          ? 'Downloading…'
                          : episode.podcastDownloaded || episode.fileBlob
                            ? 'Downloaded'
                            : 'Stream on demand'}
                        {#if episode.podcastPublishedAt}
                          · {episode.podcastPublishedAt}
                        {/if}
                      </p>
                    </div>
                    <div class="flex shrink-0 flex-wrap gap-2">
                      <button class="rounded-lg border border-surface-600 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-surface-800" onclick={() => enqueueToQueue(episode.id)} data-testid="podcast-queue-{episode.id}"><Icon name="album-circle-plus" size={14} class="mr-1 -mt-0.5" /> Add to queue</button>
                      {#if !episode.fileBlob && !podcast.local}
                        <button class="rounded-lg border border-surface-600 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-surface-700 disabled:opacity-50" disabled={downloadingEpisodeIds.has(episode.id)} onclick={() => handleDownloadEpisode(episode)} data-testid="download-episode-{episode.id}">
                          {downloadingEpisodeIds.has(episode.id) ? 'Downloading…' : 'Download'}
                        </button>
                      {/if}
                    </div>
                  </li>
                {/each}
              </ul>
            </div>
          {/if}
        </article>
      {/each}
    </div>
  {/if}

  {#if dialogOpen}
    <div class="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-label="Add podcast" onclick={(e) => e.currentTarget === e.target && closeDialog()}>
      <div class="w-full max-w-xl rounded-2xl border border-surface-700 bg-surface-900 p-4 shadow-2xl">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 class="text-base font-semibold">Add Podcast</h3>
            <p class="mt-1 text-xs text-zinc-500">Choose an RSS feed or import local audio files as a podcast.</p>
          </div>
          <button class="grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:bg-surface-700" onclick={closeDialog} aria-label="Close add podcast">
            <Icon name="close" size={16} />
          </button>
        </div>

        <div class="mt-4 flex gap-2">
          <button class="rounded-lg border px-3 py-2 text-xs font-semibold {mode === 'rss' ? 'border-accent-500 bg-surface-700 text-accent-400' : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}" onclick={() => (mode = 'rss')}>RSS feed</button>
          <button class="rounded-lg border px-3 py-2 text-xs font-semibold {mode === 'manual' ? 'border-accent-500 bg-surface-700 text-accent-400' : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}" onclick={() => (mode = 'manual')}>Manual upload</button>
        </div>

        {#if mode === 'rss'}
          <div class="mt-4 space-y-3">
            <label class="block">
              <span class="mb-1 block text-xs font-medium text-zinc-400">RSS feed URL</span>
              <input class="w-full rounded-lg border border-surface-600 bg-surface-800 px-3 py-2.5 text-sm outline-none focus:border-accent-500" bind:value={feedUrl} placeholder="https://example.com/feed.xml" data-testid="podcast-feed-url" />
            </label>
            {#if error}<p class="text-sm text-red-400" role="alert">{error}</p>{/if}
            <div class="flex justify-end gap-2">
              <button class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700" onclick={closeDialog}>Cancel</button>
              <button class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40" disabled={!feedUrl.trim() || dialogBusy} onclick={importRssPodcast} data-testid="import-podcast-rss">{dialogBusy ? 'Importing…' : 'Add Podcast'}</button>
            </div>
          </div>
        {:else}
          <div class="mt-4 space-y-3">
            <label class="block">
              <span class="mb-1 block text-xs font-medium text-zinc-400">Podcast title</span>
              <input class="w-full rounded-lg border border-surface-600 bg-surface-800 px-3 py-2.5 text-sm outline-none focus:border-accent-500" bind:value={manualTitle} placeholder="Optional: defaults to the first file name" data-testid="podcast-manual-title" />
            </label>

            <input bind:this={fileInput} type="file" accept={AUDIO_ACCEPT} multiple class="hidden" onchange={onManualFilesPicked} data-testid="podcast-manual-files" />
            <button class="rounded-lg border border-surface-600 px-3 py-2 text-sm font-medium text-zinc-300 hover:bg-surface-800" onclick={() => fileInput.click()}>
              Choose audio files{manualFiles.length ? ` (${manualFiles.length})` : ''}
            </button>

            {#if manualFiles.length > 0}
              <ul class="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-surface-700 bg-surface-800/60 p-2 text-xs text-zinc-400">
                {#each manualFiles as file (file.name)}
                  <li>{file.name}</li>
                {/each}
              </ul>
            {/if}

            {#if error}<p class="text-sm text-red-400" role="alert">{error}</p>{/if}
            <div class="flex justify-end gap-2">
              <button class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700" onclick={closeDialog}>Cancel</button>
              <button class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40" disabled={manualFiles.length === 0 || dialogBusy} onclick={importManualPodcast} data-testid="import-podcast-manual">{dialogBusy ? 'Importing…' : 'Import Podcast'}</button>
            </div>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</section>
