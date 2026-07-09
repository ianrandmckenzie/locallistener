<script>
  import {
    tracks,
    addTrackRecord,
    importFile,
    saveTrack,
    removeTrack,
  } from '../../lib/stores/library.js';
  import { enqueueToQueue, playTrackById } from '../../lib/stores/audio.js';
  import {
    fetchPodcastFeed,
    groupPodcasts,
    downloadStateLabel,
  } from '../../lib/utils/podcasts.js';
  import { resolveTrackBlob } from '../../lib/storage/resolver.js';
  import { AUDIO_ACCEPT } from '../../lib/utils/audioTypes.js';
  import { blurMode, blurTrackMeta } from '../../lib/stores/settings.js';
  import { isBlurred } from '../../lib/privacy.js';
  import { showToast } from '../../lib/toast.js';
  import BulkTrackEditor from '../BulkTrackEditor.svelte';
  import TrackEditor from '../TrackEditor.svelte';
  import Artwork from '../Artwork.svelte';
  import Icon from '../Icon.svelte';

  let podcasts = $derived(groupPodcasts($tracks));
  let activePodcastKey = $state(null);
  let editingTrack = $state(null);
  let expandedEpisodeId = $state(null);
  let selectedIds = $state(new Set());
  let bulkEditOpen = $state(false);
  let confirmDeleteId = $state(null);
  let confirmRemovePodcastKey = $state(null);
  let dialogOpen = $state(false);
  let mode = $state('rss'); // rss | manual
  let feedUrl = $state('');
  let manualTitle = $state('');
  let manualFiles = $state([]);
  let dialogBusy = $state(false);
  let downloadingEpisodeIds = $state(new Set());
  let bulkDownloadState = $state(null);
  let error = $state('');
  let fileInput = $state(null);

  let podcastTracks = $derived(
    $tracks.filter((track) => track.podcastFeedUrl || track.podcastLocalKey)
  );
  let selectedTracks = $derived(
    $tracks.filter((track) => selectedIds.has(track.id))
  );
  let selectedCount = $derived(selectedIds.size);
  let allSelected = $derived(
    podcastTracks.length > 0 && selectedIds.size === podcastTracks.length
  );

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
    expandedEpisodeId = null;
  }

  function toggleSelectMode() {
    if (selectedCount > 0) {
      selectedIds = new Set();
      bulkEditOpen = false;
      return;
    }
    selectedIds = new Set(podcastTracks.map((track) => track.id));
  }

  function toggleSelected(id) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selectedIds = next;
  }

  function toggleAllSelected() {
    selectedIds = allSelected
      ? new Set()
      : new Set(podcastTracks.map((track) => track.id));
  }

  async function bulkBlur() {
    const targets = [...selectedTracks];
    const shouldBlur = targets.some((track) => !track.blurred);
    await Promise.all(
      targets.map((track) => saveTrack({ ...track, blurred: shouldBlur }))
    );
  }

  async function bulkDelete() {
    const targets = [...selectedTracks];
    await Promise.all(targets.map((track) => removeTrack(track.id)));
    selectedIds = new Set();
    showToast(
      `Deleted ${targets.length} episode${targets.length === 1 ? '' : 's'}.`
    );
  }

  async function deleteEpisode(track) {
    await removeTrack(track.id);
    confirmDeleteId = null;
    if (expandedEpisodeId === track.id) expandedEpisodeId = null;
    showToast('Episode deleted.');
  }

  async function removePodcast(podcast) {
    const targets = podcast.episodes.map((episode) => episode.id);
    await Promise.all(targets.map((id) => removeTrack(id)));
    if (activePodcastKey === podcast.key) activePodcastKey = null;
    confirmRemovePodcastKey = null;
    showToast(`Removed ${podcast.title}.`);
  }

  function episodeDescription(episode, podcast) {
    return (
      episode.podcastEpisodeDescription ||
      episode.podcastDescription ||
      podcast.description ||
      'No description available.'
    );
  }

  function togglePodcastBlur(podcast) {
    const shouldBlur = podcast.episodes.some((episode) => !episode.blurred);
    return Promise.all(
      podcast.episodes.map((episode) =>
        saveTrack({ ...episode, blurred: shouldBlur })
      )
    );
  }

  function toggleEpisodeBlur(episode) {
    return saveTrack({ ...episode, blurred: !episode.blurred });
  }

  function playEpisode(track) {
    playTrackById(track.id);
  }

  function openEpisode(track) {
    expandedEpisodeId = expandedEpisodeId === track.id ? null : track.id;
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
    const targets = podcast.episodes.filter(
      (episode) => !episode.fileBlob || !episode.podcastDownloaded
    );
    error = '';
    try {
      if (checked) {
        bulkDownloadState = {
          podcastKey: podcast.key,
          total: targets.length,
          completed: 0,
          cancelled: false,
        };
        await Promise.all(
          podcast.episodes.map((episode) =>
            saveTrack({ ...episode, podcastAutoDownload: true })
          )
        );
        for (const [index, episode] of targets.entries()) {
          if (bulkDownloadState?.cancelled) break;
          await downloadEpisode(episode);
          bulkDownloadState = { ...bulkDownloadState, completed: index + 1 };
        }
        if (bulkDownloadState?.cancelled) {
          await Promise.all(
            podcast.episodes.map((episode) =>
              saveTrack({ ...episode, podcastAutoDownload: false })
            )
          );
          showToast(`Stopped downloading ${podcast.title}.`);
        } else {
          showToast(
            `Downloaded ${podcast.episodes.length} episode${podcast.episodes.length === 1 ? '' : 's'} for ${podcast.title}.`
          );
        }
      } else {
        if (bulkDownloadState?.podcastKey === podcast.key) {
          bulkDownloadState = { ...bulkDownloadState, cancelled: true };
        }
        await Promise.all(
          podcast.episodes.map((episode) =>
            saveTrack({ ...episode, podcastAutoDownload: false })
          )
        );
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
          artwork: null,
          type: 'single',
          timestamps: [],
          source: { kind: 'podcast-episode', url: episode.url },
          podcastFeedUrl: feed.url,
          podcastTitle: feed.title,
          podcastDescription: feed.description,
          podcastArtwork: feed.artwork || '',
          podcastEpisodeUrl: episode.url,
          podcastEpisodeGuid: episode.guid,
          podcastEpisodeDescription: episode.description || feed.description,
          podcastPublishedAt: episode.publishedAt,
          podcastDownloaded: false,
          podcastAutoDownload: false,
        });
        added++;
      }
      showToast(
        `Added ${added} episode${added === 1 ? '' : 's'} from ${feed.title}.`
      );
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
    const title =
      manualTitle.trim() || manualFiles[0].name.replace(/\.[^.]+$/, '');
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const groupKey = `manual:${slug || 'podcast'}`;
    try {
      for (const file of manualFiles) {
        await importFile(file, {
          album: title,
          podcastTitle: title,
          podcastLocalKey: groupKey,
          podcastDownloaded: true,
          artwork: null,
        });
      }
      showToast(
        `Imported ${manualFiles.length} local episode${manualFiles.length === 1 ? '' : 's'} for ${title}.`
      );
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
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <button
        class="rounded-lg border border-surface-600 px-3 py-2 text-sm font-semibold text-zinc-300 hover:bg-surface-800"
        onclick={toggleSelectMode}
        data-testid="podcast-select"
        >{selectedCount > 0 ? 'Done' : 'Select'}</button
      >
      <button
        class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400"
        onclick={openDialog}
        data-testid="add-podcast"
      >
        Add Podcast
      </button>
    </div>
  </div>

  {#if selectedCount > 0}
    <div
      class="section-surface sticky top-0 z-20 mb-3 rounded-xl border border-surface-700 bg-surface-900/95 p-3 backdrop-blur"
    >
      <div class="flex flex-wrap items-center gap-2">
        <label class="flex items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            class="h-4 w-4 accent-accent-500"
            checked={allSelected}
            onclick={toggleAllSelected}
          />
          <span>Select all</span>
        </label>
        <span class="ml-auto text-xs text-zinc-500"
          >{selectedCount} selected</span
        >
        <button
          class="icon-button grid h-9 w-9 place-items-center rounded-full text-zinc-300 hover:bg-surface-800"
          onclick={bulkBlur}
          title="Blur selected"
          aria-label="Blur selected"><Icon name="eye" size={16} /></button
        >
        <button
          class="icon-button grid h-9 w-9 place-items-center rounded-full text-zinc-300 hover:bg-surface-800"
          onclick={() => (bulkEditOpen = true)}
          title="Edit selected"
          aria-label="Edit selected"><Icon name="edit" size={16} /></button
        >
        <button
          class="icon-button grid h-9 w-9 place-items-center rounded-full text-zinc-300 hover:bg-surface-800"
          onclick={bulkDelete}
          title="Delete selected"
          aria-label="Delete selected"><Icon name="trash" size={16} /></button
        >
      </div>
    </div>
  {/if}

  {#if podcasts.length === 0}
    <div
      class="section-surface rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400"
    >
      No podcasts yet. Add one from RSS or import local files.
    </div>
  {:else}
    <div class="space-y-3">
      {#each podcasts as podcast (podcast.key)}
        <article
          class="section-surface rounded-2xl border border-surface-700 bg-surface-900 p-4"
        >
          <div class="flex w-full items-start gap-3 text-left">
            <button
              class="group relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-700"
              onclick={() => openPodcast(podcast.key)}
              aria-label="Open {podcast.title}"
              data-testid="podcast-artwork-{podcast.key}"
            >
              {#if podcast.artwork}
                <Artwork
                  blob={podcast.artwork}
                  alt="Podcast artwork"
                  size={48}
                  class="absolute inset-0 h-full w-full"
                />
              {:else}
                <Icon name="podcast" size={18} />
              {/if}
            </button>
            <button
              class="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
              onclick={() => openPodcast(podcast.key)}
              aria-expanded={activePodcastKey === podcast.key}
              data-testid="podcast-{podcast.key}"
            >
              <div class="min-w-0">
                <h2 class="truncate text-base font-semibold">
                  {podcast.title}
                </h2>
                <p class="mt-1 text-xs text-zinc-500">
                  {downloadStateLabel(podcast)}
                </p>
              </div>
              <Icon
                name={activePodcastKey === podcast.key
                  ? 'chevron-up'
                  : 'chevron-down'}
                size={14}
                class="mt-0.5 text-zinc-500"
              />
            </button>
            <div class="flex shrink-0 items-center gap-2">
              <span
                class="rounded-full border border-surface-600 px-2.5 py-1 text-[11px] font-medium text-zinc-300"
              >
                {podcast.local ? 'Local' : 'RSS'}
              </span>
              <button
                class="icon-button grid h-9 w-9 place-items-center rounded-full hover:bg-surface-700 {podcast.episodes.some(
                  (episode) => episode.blurred
                )
                  ? 'text-accent-400'
                  : 'text-zinc-400'}"
                onclick={() => togglePodcastBlur(podcast)}
                aria-label="{podcast.episodes.some((episode) => episode.blurred)
                  ? 'Unblur'
                  : 'Blur'} {podcast.title}"
                aria-pressed={podcast.episodes.some(
                  (episode) => episode.blurred
                )}
                data-testid="blur-podcast-{podcast.key}"
              >
                <Icon
                  name={podcast.episodes.some((episode) => episode.blurred)
                    ? 'eye-low-vision'
                    : 'eye'}
                  size={16}
                />
              </button>
              <button
                class="icon-button grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:bg-surface-700 hover:text-red-400"
                onclick={() => (confirmRemovePodcastKey = podcast.key)}
                aria-label="Remove {podcast.title}"
                data-testid="remove-podcast-{podcast.key}"
                ><Icon name="trash" size={16} /></button
              >
            </div>
          </div>

          {#if activePodcastKey === podcast.key}
            <div class="mt-4 border-t border-surface-800 pt-4">
              {#if selectedCount > 0}
                <div
                  class="section-surface mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-surface-700 bg-surface-800/60 p-2.5"
                >
                  <span class="text-xs text-zinc-400">Bulk actions</span>
                  <button
                    class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700"
                    onclick={bulkBlur}
                    aria-label="Blur selected episodes"
                    ><Icon name="eye" size={14} /></button
                  >
                  <button
                    class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700"
                    onclick={() => (bulkEditOpen = true)}
                    aria-label="Edit selected episodes"
                    ><Icon name="edit" size={14} /></button
                  >
                  <button
                    class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700"
                    onclick={bulkDelete}
                    aria-label="Delete selected episodes"
                    ><Icon name="trash" size={14} /></button
                  >
                </div>
              {/if}
              <div class="mb-3 flex flex-wrap items-center gap-3">
                <label class="flex items-center gap-2 text-sm text-zinc-300">
                  <input
                    type="checkbox"
                    class="h-4 w-4 accent-accent-500"
                    checked={podcast.episodes.every(
                      (episode) => episode.podcastAutoDownload
                    )}
                    disabled={podcast.local ||
                      dialogBusy ||
                      !!bulkDownloadState}
                    onchange={(e) =>
                      toggleDownloadAll(podcast, e.currentTarget.checked)}
                    data-testid="podcast-download-all-{podcast.key}"
                  />
                  Download all episodes
                </label>
                {#if bulkDownloadState?.podcastKey === podcast.key}
                  <span class="text-xs text-zinc-500"
                    >Downloading {bulkDownloadState.completed}/{bulkDownloadState.total}</span
                  >
                  <button
                    class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700"
                    onclick={() => stopDownloadAll(podcast)}
                    aria-label="Stop downloading"
                    title="Stop downloading"
                  >
                    <Icon name="pause" size={14} />
                  </button>
                {/if}
              </div>

              <ul class="space-y-2 section-surface">
                {#each podcast.episodes as episode (episode.id)}
                  <li
                    class="section-surface flex flex-wrap items-center justify-between gap-3 rounded-lg border border-surface-700/70 bg-surface-800/50 px-3 py-2.5"
                  >
                    <div class="min-w-0 flex-1">
                      <div class="flex min-w-0 items-start gap-2">
                        {#if selectedCount > 0}
                          <input
                            type="checkbox"
                            class="mt-1 h-4 w-4 shrink-0 accent-accent-500"
                            checked={selectedIds.has(episode.id)}
                            onchange={() => toggleSelected(episode.id)}
                            aria-label="Select {episode.title}"
                            data-testid="select-episode-{episode.id}"
                          />
                        {/if}
                        <button
                          class="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                          onclick={() => openEpisode(episode)}
                          aria-expanded={expandedEpisodeId === episode.id}
                          data-testid="episode-{episode.id}"
                        >
                          <div class="min-w-0">
                            <p
                              class="truncate text-sm font-medium {isBlurred(
                                $blurMode,
                                $blurTrackMeta,
                                episode.blurred
                              )
                                ? 'privacy-blur'
                                : ''}"
                            >
                              {episode.title}
                            </p>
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
                          <Icon
                            name={expandedEpisodeId === episode.id
                              ? 'chevron-up'
                              : 'chevron-down'}
                            size={14}
                            class="mt-0.5 text-zinc-500"
                          />
                        </button>
                      </div>
                    </div>
                    <div class="flex shrink-0 flex-wrap gap-2">
                      <button
                        class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700"
                        onclick={() => enqueueToQueue(episode.id)}
                        data-testid="podcast-queue-{episode.id}"
                        title="Add to queue"
                        aria-label="Add {episode.title} to queue"
                        ><Icon name="album-circle-plus" size={14} /></button
                      >
                      <button
                        class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700"
                        onclick={() => playEpisode(episode)}
                        data-testid="podcast-stream-{episode.id}"
                        title={episode.podcastDownloaded || episode.fileBlob
                          ? 'Play'
                          : 'Stream on demand'}
                        aria-label={episode.podcastDownloaded ||
                        episode.fileBlob
                          ? `Play ${episode.title}`
                          : `Stream ${episode.title}`}
                        ><Icon name="play" size={14} /></button
                      >
                      <button
                        class="icon-button grid h-8 w-8 place-items-center rounded-full hover:bg-surface-700 {episode.blurred
                          ? 'text-accent-400'
                          : 'text-zinc-300'}"
                        onclick={() => toggleEpisodeBlur(episode)}
                        aria-label="{episode.blurred
                          ? 'Unblur'
                          : 'Blur'} {episode.title}"
                        aria-pressed={!!episode.blurred}
                        data-testid="podcast-blur-{episode.id}"
                      >
                        <Icon
                          name={episode.blurred ? 'eye-low-vision' : 'eye'}
                          size={14}
                        />
                      </button>
                      <button
                        class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700"
                        onclick={() => (editingTrack = episode)}
                        title="Edit"
                        aria-label="Edit {episode.title}"
                        data-testid="podcast-edit-{episode.id}"
                        ><Icon name="edit" size={14} /></button
                      >
                      <button
                        class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700 hover:text-red-300"
                        onclick={() => (confirmDeleteId = episode.id)}
                        title="Delete"
                        aria-label="Delete {episode.title}"
                        data-testid="podcast-delete-{episode.id}"
                        ><Icon name="trash" size={14} /></button
                      >
                      {#if !episode.fileBlob && !podcast.local}
                        <button
                          class="icon-button grid h-8 w-8 place-items-center rounded-full text-zinc-300 hover:bg-surface-700 disabled:opacity-50"
                          disabled={downloadingEpisodeIds.has(episode.id)}
                          onclick={() => handleDownloadEpisode(episode)}
                          data-testid="download-episode-{episode.id}"
                          title={downloadingEpisodeIds.has(episode.id)
                            ? 'Downloading…'
                            : 'Download'}
                          aria-label={downloadingEpisodeIds.has(episode.id)
                            ? `Downloading ${episode.title}`
                            : `Download ${episode.title}`}
                        >
                          <Icon name="download" size={14} />
                        </button>
                      {/if}
                    </div>
                  </li>
                  {#if confirmDeleteId === episode.id}
                    <li
                      class="-mt-1 rounded-b-lg border border-t-0 border-surface-700/70 bg-red-950/40 px-3 pb-3 pt-2"
                    >
                      <div
                        class="flex items-center gap-3 rounded-lg px-1 py-1.5"
                      >
                        <p class="flex-1 text-xs text-red-200">
                          Delete “{episode.title}”?
                        </p>
                        <button
                          class="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400"
                          onclick={() => deleteEpisode(episode)}
                          data-testid="confirm-delete-episode">Delete</button
                        >
                        <button
                          class="rounded-lg px-3 py-1.5 text-xs text-zinc-300 hover:bg-surface-700"
                          onclick={() => (confirmDeleteId = null)}
                          >Cancel</button
                        >
                      </div>
                    </li>
                  {/if}
                  {#if expandedEpisodeId === episode.id}
                    <li
                      class="-mt-1 rounded-b-lg border border-t-0 border-surface-700/70 bg-surface-800/70 px-3 pb-3 pt-2"
                    >
                      <div class="grid gap-3">
                        <div class="min-w-0">
                          <p
                            class="text-xs uppercase tracking-wide text-zinc-500"
                          >
                            Episode details
                          </p>
                          <p
                            class="mt-1 text-sm leading-relaxed text-zinc-300 {isBlurred(
                              $blurMode,
                              $blurTrackMeta,
                              episode.blurred
                            )
                              ? 'privacy-blur'
                              : ''}"
                          >
                            {episodeDescription(episode, podcast)}
                          </p>
                          {#if !episode.podcastDownloaded && !episode.fileBlob}
                            <button
                              class="icon-button mt-3 grid h-8 w-8 place-items-center rounded-full border border-surface-600 text-zinc-300 hover:bg-surface-800"
                              onclick={() => playEpisode(episode)}
                              title="Stream on demand"
                              aria-label="Stream {episode.title}"
                            >
                              <Icon name="play" size={14} />
                            </button>
                          {/if}
                        </div>
                      </div>
                    </li>
                  {/if}
                {/each}
              </ul>
            </div>
          {/if}

          {#if confirmRemovePodcastKey === podcast.key}
            <div
              class="mt-4 flex items-center gap-3 rounded-lg bg-red-950/40 px-4 py-3"
            >
              <p class="flex-1 text-xs text-red-200">
                Remove all episodes for “{podcast.title}”?
              </p>
              <button
                class="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400"
                onclick={() => removePodcast(podcast)}
                data-testid="confirm-remove-podcast">Remove</button
              >
              <button
                class="rounded-lg px-3 py-1.5 text-xs text-zinc-300 hover:bg-surface-700"
                onclick={() => (confirmRemovePodcastKey = null)}>Cancel</button
              >
            </div>
          {/if}
        </article>
      {/each}
    </div>
  {/if}

  {#if bulkEditOpen && selectedTracks.length > 0}
    <BulkTrackEditor
      tracks={selectedTracks}
      onclose={() => (bulkEditOpen = false)}
    />
  {/if}

  {#if editingTrack}
    <TrackEditor track={editingTrack} onclose={() => (editingTrack = null)} />
  {/if}

  {#if dialogOpen}
    <div
      class="fixed inset-0 z-60 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add podcast"
      tabindex="0"
      onclick={(e) => e.currentTarget === e.target && closeDialog()}
      onkeydown={(e) => e.key === 'Escape' && closeDialog()}
    >
      <div
        class="w-full max-w-xl rounded-2xl border border-surface-700 bg-surface-900 p-4 shadow-2xl"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 class="text-base font-semibold">Add Podcast</h3>
            <p class="mt-1 text-xs text-zinc-500">
              Choose an RSS feed or import local audio files as a podcast.
            </p>
          </div>
          <button
            class="icon-button grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
            onclick={closeDialog}
            aria-label="Close add podcast"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div class="mt-4 flex gap-2">
          <button
            class="rounded-lg border px-3 py-2 text-xs font-semibold {mode ===
            'rss'
              ? 'border-accent-500 bg-surface-700 text-accent-400'
              : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}"
            onclick={() => (mode = 'rss')}>RSS feed</button
          >
          <button
            class="rounded-lg border px-3 py-2 text-xs font-semibold {mode ===
            'manual'
              ? 'border-accent-500 bg-surface-700 text-accent-400'
              : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}"
            onclick={() => (mode = 'manual')}>Manual upload</button
          >
        </div>

        {#if mode === 'rss'}
          <div class="mt-4 space-y-3">
            <label class="block">
              <span class="mb-1 block text-xs font-medium text-zinc-400"
                >RSS feed URL</span
              >
              <input
                class="w-full rounded-lg border border-surface-600 bg-surface-800 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
                bind:value={feedUrl}
                placeholder="https://example.com/feed.xml"
                data-testid="podcast-feed-url"
              />
            </label>
            {#if error}<p class="text-sm text-red-400" role="alert">
                {error}
              </p>{/if}
            <div class="flex justify-end gap-2">
              <button
                class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700"
                onclick={closeDialog}>Cancel</button
              >
              <button
                class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
                disabled={!feedUrl.trim() || dialogBusy}
                onclick={importRssPodcast}
                data-testid="import-podcast-rss"
                >{dialogBusy ? 'Importing…' : 'Add Podcast'}</button
              >
            </div>
          </div>
        {:else}
          <div class="mt-4 space-y-3">
            <label class="block">
              <span class="mb-1 block text-xs font-medium text-zinc-400"
                >Podcast title</span
              >
              <input
                class="w-full rounded-lg border border-surface-600 bg-surface-800 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
                bind:value={manualTitle}
                placeholder="Optional: defaults to the first file name"
                data-testid="podcast-manual-title"
              />
            </label>

            <input
              bind:this={fileInput}
              type="file"
              accept={AUDIO_ACCEPT}
              multiple
              class="hidden"
              onchange={onManualFilesPicked}
              data-testid="podcast-manual-files"
            />
            <button
              class="rounded-lg border border-surface-600 px-3 py-2 text-sm font-medium text-zinc-300 hover:bg-surface-800"
              onclick={() => fileInput.click()}
            >
              Choose audio files{manualFiles.length
                ? ` (${manualFiles.length})`
                : ''}
            </button>

            {#if manualFiles.length > 0}
              <ul
                class="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-surface-700 bg-surface-800/60 p-2 text-xs text-zinc-400"
              >
                {#each manualFiles as file (file.name)}
                  <li>{file.name}</li>
                {/each}
              </ul>
            {/if}

            {#if error}<p class="text-sm text-red-400" role="alert">
                {error}
              </p>{/if}
            <div class="flex justify-end gap-2">
              <button
                class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700"
                onclick={closeDialog}>Cancel</button
              >
              <button
                class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
                disabled={manualFiles.length === 0 || dialogBusy}
                onclick={importManualPodcast}
                data-testid="import-podcast-manual"
                >{dialogBusy ? 'Importing…' : 'Import Podcast'}</button
              >
            </div>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</section>
