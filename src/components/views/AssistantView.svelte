<script>
  import { saveTrack } from '../../lib/stores/library.js';
  import { enqueueToQueue } from '../../lib/stores/audio.js';
  import {
    aiProvider,
    ollamaUrl,
    ollamaModel,
    remote,
    setSetting,
  } from '../../lib/stores/settings.js';
  import {
    incompleteTracks,
    missingFields,
    suggestTrackMetadata,
    aiGuessTrackTitle,
    aiAvailable,
  } from '../../lib/assistant.js';
  import { imageFileToWebP } from '../../lib/utils/image.js';
  import { showToast } from '../../lib/toast.js';
  import Icon from '../Icon.svelte';
  import Artwork from '../Artwork.svelte';

  const providers = [
    { id: 'ollama', label: 'Ollama (local)' },
    { id: 'remote', label: '3rd-party backend' },
  ];

  // Per-track editable drafts, keyed by track id.
  let drafts = $state({});
  let busyId = $state(null);
  let errors = $state({});
  let ollamaUrlDraft = $state('');
  let ollamaModelDraft = $state('');

  // Bulk edit: select several tracks (e.g. a whole album of "Track 1",
  // "Track 2" placeholders) and apply an artist/album to all of them at
  // once, optionally letting the AI guess song titles per track.
  let selected = $state(new Set());
  let bulkArtist = $state('');
  let bulkAlbum = $state('');
  let bulkContext = $state('');
  let bulkGuessTitles = $state(true);
  let bulkBusy = $state(false);

  $effect(() => {
    ollamaUrlDraft = $ollamaUrl;
    ollamaModelDraft = $ollamaModel;
  });

  // Seed an editable draft for every incomplete track (kept across edits).
  $effect(() => {
    for (const track of $incompleteTracks) {
      if (!drafts[track.id]) {
        drafts[track.id] = {
          title: track.title || '',
          artist: track.artist || '',
          album: track.album || '',
        };
      }
    }
  });

  function draftFor(track) {
    return (
      drafts[track.id] ?? {
        title: track.title || '',
        artist: track.artist || '',
        album: track.album || '',
      }
    );
  }

  async function suggest(track) {
    busyId = track.id;
    errors = { ...errors, [track.id]: '' };
    try {
      const s = await suggestTrackMetadata(track);
      drafts[track.id] = {
        title: s.title || drafts[track.id]?.title || track.title || '',
        artist: s.artist || drafts[track.id]?.artist || track.artist || '',
        album: s.album || drafts[track.id]?.album || track.album || '',
      };
    } catch (err) {
      errors = { ...errors, [track.id]: err.message };
    }
    busyId = null;
  }

  async function apply(track) {
    const d = draftFor(track);
    await saveTrack({
      ...track,
      title: d.title.trim() || track.title,
      artist: d.artist.trim(),
      album: d.album.trim(),
      titleGuessed: false, // an explicit save counts as the user verifying it
    });
    delete drafts[track.id];
    showToast('Track saved.');
  }

  async function markComplete(track) {
    await saveTrack({ ...track, metadataComplete: true });
    delete drafts[track.id];
    showToast('Marked as complete.');
  }

  async function onArtworkPicked(track, e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    errors = { ...errors, [track.id]: '' };
    try {
      await saveTrack({ ...track, artwork: await imageFileToWebP(file) });
      showToast('Artwork saved.');
    } catch (err) {
      errors = { ...errors, [track.id]: `Artwork failed: ${err.message}` };
    }
  }

  async function selectProvider(id) {
    await setSetting('aiProvider', id);
  }

  async function saveOllama() {
    await Promise.all([
      setSetting('ollamaUrl', ollamaUrlDraft.trim()),
      setSetting('ollamaModel', ollamaModelDraft.trim() || 'llama3.2'),
    ]);
    showToast('Ollama settings saved.');
  }

  function toggleSelected(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selected = next;
  }

  function selectAll() {
    selected = new Set($incompleteTracks.map((t) => t.id));
  }

  function clearSelection() {
    selected = new Set();
  }

  async function applyBulk() {
    const targets = $incompleteTracks.filter((t) => selected.has(t.id));
    if (targets.length === 0) return;
    bulkBusy = true;

    const artist = bulkArtist.trim();
    const album = bulkAlbum.trim();
    const context = bulkContext.trim();
    const guessTitles = bulkGuessTitles && aiAvailable();
    let titleGuesses = 0;
    let titleFailures = 0;

    for (const [i, track] of targets.entries()) {
      const patch = { ...track };
      if (artist) patch.artist = artist;
      if (album) patch.album = album;

      // Only guess a title when the current one is missing or looks like a
      // generic placeholder (e.g. "Track 3") — never overwrite a real one.
      if (
        guessTitles &&
        (!track.title?.trim() || /^track\s*\d+$/i.test(track.title.trim()))
      ) {
        try {
          const guess = await aiGuessTrackTitle(track, {
            artist: artist || track.artist,
            album: album || track.album,
            context,
            position: i + 1,
            total: targets.length,
          });
          if (guess) {
            patch.title = guess;
            patch.titleGuessed = true;
            titleGuesses++;
          }
        } catch {
          titleFailures++;
        }
      }

      await saveTrack(patch);
      delete drafts[track.id];
    }

    bulkBusy = false;
    selected = new Set();
    const parts = [
      `Updated ${targets.length} track${targets.length === 1 ? '' : 's'}.`,
    ];
    if (titleGuesses)
      parts.push(
        `${titleGuesses} title${titleGuesses === 1 ? '' : 's'} guessed — please verify.`
      );
    if (titleFailures)
      parts.push(
        `${titleFailures} title guess${titleFailures === 1 ? '' : 'es'} failed.`
      );
    showToast(parts.join(' '), { duration: 5000 });
  }
</script>

<section class="p-4 sm:p-6" data-testid="assistant-view">
  <h1 class="mb-1 text-xl font-bold">Metadata assistant</h1>
  <p class="mb-4 text-sm text-zinc-500">
    These tracks are missing titles, artists, albums, or artwork. Apply a
    suggestion, fill things in yourself, or mark a track as complete to stop
    being asked about it.
  </p>

  <div
    class="mb-5 rounded-2xl border border-surface-700 bg-surface-900 p-4 edge-surface"
  >
    <h2 class="text-sm font-semibold">AI suggestions</h2>
    <p class="mt-1 text-xs leading-relaxed text-zinc-500">
      Suggestions can come from a locally hosted Ollama server or your own
      third-party backend. Without either, suggestions fall back to filename
      parsing.
    </p>

    <div class="mt-3 flex flex-wrap gap-2" data-testid="ai-provider-picker">
      {#each providers as p (p.id)}
        <button
          class="rounded-lg border px-3 py-2 text-xs font-semibold
            {$aiProvider === p.id
            ? 'border-accent-500 bg-surface-700 text-accent-400'
            : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}"
          onclick={() => selectProvider(p.id)}
          data-testid="ai-provider-{p.id}">{p.label}</button
        >
      {/each}
    </div>

    {#if $aiProvider === 'ollama'}
      <div class="mt-3">
        <p class="mb-2 text-xs text-zinc-500">
          Nothing leaves your machine. Point this at a running
          <code>ollama serve</code> instance — start it with
          <code>OLLAMA_ORIGINS=*</code> if this app runs on a different origin.
        </p>
        <div class="grid gap-2 sm:grid-cols-2">
          <input
            class="rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm outline-none focus:border-accent-500"
            placeholder="http://localhost:11434"
            bind:value={ollamaUrlDraft}
            data-testid="ollama-url"
          />
          <input
            class="rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm outline-none focus:border-accent-500"
            placeholder="Model, e.g. llama3.2"
            bind:value={ollamaModelDraft}
            data-testid="ollama-model"
          />
        </div>
        <button
          class="btn-solid mt-2 rounded-lg bg-surface-700 px-4 py-2 text-sm font-medium hover:bg-surface-600"
          onclick={saveOllama}>Save</button
        >
      </div>
    {:else}
      <div class="mt-3 text-xs text-zinc-500">
        {#if $remote.enabled && $remote.baseUrl}
          Using <code>{$remote.baseUrl}</code> — that server decides how it labels
          tracks and which backend credentials it uses.
        {:else}
          No backend configured yet. Set one up under
          <span class="font-medium text-zinc-300"
            >Settings → Advanced → Third-party backend</span
          >.
        {/if}
      </div>
    {/if}
  </div>

  {#if $incompleteTracks.length === 0}
    <div
      class="rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400"
    >
      <Icon name="file-circle-check" size={18} class="mb-2" />
      <p>Every track has full metadata. Nice library!</p>
    </div>
  {:else}
    <div
      class="mb-5 rounded-2xl border border-surface-700 bg-surface-900 p-4 edge-surface"
      data-testid="bulk-panel"
    >
      <h2 class="text-sm font-semibold">Bulk edit selected tracks</h2>
      <p class="mt-1 text-xs leading-relaxed text-zinc-500">
        Handy for a freshly uploaded album with vague titles like "Track 1",
        "Track 2" — select the tracks, tell it the artist/album, and it applies
        to all of them at once. It can also guess song titles from context, but
        always flags guesses for you to verify.
      </p>

      <div class="mt-3 flex flex-wrap items-center gap-2">
        <button
          class="text-xs font-medium text-accent-400 hover:underline"
          onclick={selectAll}
          data-testid="bulk-select-all"
        >
          Select all ({$incompleteTracks.length})
        </button>
        <span class="text-xs text-zinc-600">·</span>
        <button
          class="text-xs font-medium text-zinc-400 hover:underline"
          onclick={clearSelection}
          data-testid="bulk-clear"
        >
          Clear selection
        </button>
        <span class="text-xs text-zinc-500">{selected.size} selected</span>
      </div>

      <div class="mt-3 grid gap-2 sm:grid-cols-2">
        <input
          class="rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm outline-none focus:border-accent-500"
          placeholder="Artist (applied to all selected)"
          bind:value={bulkArtist}
          data-testid="bulk-artist"
        />
        <input
          class="rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm outline-none focus:border-accent-500"
          placeholder="Album (applied to all selected)"
          bind:value={bulkAlbum}
          data-testid="bulk-album"
        />
      </div>
      <textarea
        class="mt-2 h-16 w-full resize-y rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm outline-none focus:border-accent-500"
        placeholder={'Anything else the AI should know, e.g. "This is my Tool album, Lateralus" or track order notes.'}
        bind:value={bulkContext}
        data-testid="bulk-context"
      ></textarea>

      <label
        class="mt-2 flex items-center gap-2 text-xs {aiAvailable()
          ? 'text-zinc-300'
          : 'text-zinc-600'}"
      >
        <input
          type="checkbox"
          class="h-4 w-4 accent-[var(--color-accent-500)]"
          bind:checked={bulkGuessTitles}
          disabled={!aiAvailable()}
          data-testid="bulk-guess-titles"
        />
        Guess song titles with AI for tracks that still look like placeholders
        {#if !aiAvailable()}(configure an AI provider above){/if}
      </label>

      <button
        class="btn-solid mt-3 rounded-lg bg-accent-500 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
        disabled={selected.size === 0 || bulkBusy}
        onclick={applyBulk}
        data-testid="bulk-apply"
        >{bulkBusy
          ? 'Applying…'
          : `Apply to ${selected.size} track${selected.size === 1 ? '' : 's'}`}</button
      >
    </div>

    <ul class="space-y-3" data-testid="assistant-track-list">
      {#each $incompleteTracks as track (track.id)}
        {@const d = draftFor(track)}
        <li
          class="rounded-2xl border border-surface-700 bg-surface-900 p-4 edge-surface"
        >
          <div class="flex items-start gap-3">
            <input
              type="checkbox"
              class="mt-1 h-4 w-4 shrink-0 accent-[var(--color-accent-500)]"
              checked={selected.has(track.id)}
              onchange={() => toggleSelected(track.id)}
              aria-label="Select {track.title || 'track'} for bulk edit"
              data-testid="bulk-select-{track.id}"
            />
            <label
              class="group relative grid h-16 w-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg bg-surface-700"
              title="Set artwork"
            >
              {#if track.artwork}
                <Artwork
                  blob={track.artwork}
                  alt=""
                  size={64}
                  class="absolute inset-0 h-full w-full"
                />
              {:else}
                <Icon name="upload" size={18} label="Add artwork" />
              {/if}
              <input
                type="file"
                accept="image/*"
                class="hidden"
                onchange={(e) => onArtworkPicked(track, e)}
              />
            </label>

            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">
                {track.title || 'Untitled'}
                {#if track.titleGuessed}
                  <span
                    class="ml-1 inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-amber-400"
                    title="This title was guessed by AI — check it before trusting it"
                  >
                    <Icon name="triangle-exclamation" size={10} /> AI guess
                  </span>
                {/if}
              </p>
              <p class="mt-0.5 text-xs text-zinc-500">
                {#if missingFields(track).length > 0}
                  Missing:
                  {#each missingFields(track) as field, i (field)}
                    <span
                      class="ml-1 rounded bg-surface-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-400"
                      >{field}</span
                    >
                  {/each}
                {/if}
              </p>

              <div class="mt-3 grid gap-2 sm:grid-cols-3">
                <input
                  class="rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm outline-none focus:border-accent-500"
                  placeholder="Title"
                  bind:value={d.title}
                  data-testid="assistant-title-{track.id}"
                />
                <input
                  class="rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm outline-none focus:border-accent-500"
                  placeholder="Artist"
                  bind:value={d.artist}
                  data-testid="assistant-artist-{track.id}"
                />
                <input
                  class="rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm outline-none focus:border-accent-500"
                  placeholder="Album"
                  bind:value={d.album}
                  data-testid="assistant-album-{track.id}"
                />
              </div>

              {#if errors[track.id]}
                <p class="mt-2 text-xs text-red-400" role="alert">
                  {errors[track.id]}
                </p>
              {/if}

              <div class="mt-3 flex flex-wrap gap-2">
                <button
                  class="btn-solid rounded-lg bg-accent-500 px-3 py-2 text-xs font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
                  disabled={busyId === track.id}
                  onclick={() => suggest(track)}
                  data-testid="assistant-suggest-{track.id}"
                >
                  {busyId === track.id
                    ? 'Thinking…'
                    : aiAvailable()
                      ? 'Suggest with AI'
                      : 'Suggest from filename'}
                </button>
                <button
                  class="btn-solid rounded-lg bg-surface-700 px-3 py-2 text-xs font-medium hover:bg-surface-600"
                  onclick={() => apply(track)}
                  data-testid="assistant-save-{track.id}">Save</button
                >
                <button
                  class="rounded-lg border border-surface-600 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-surface-800"
                  onclick={() => enqueueToQueue(track.id)}
                  data-testid="assistant-queue-{track.id}"
                  ><Icon name="album-circle-plus" size={14} /> Add to queue</button
                >
                <button
                  class="rounded-lg px-3 py-2 text-xs text-zinc-400 hover:bg-surface-700"
                  onclick={() => markComplete(track)}
                  title="Stop suggesting metadata for this track"
                  data-testid="assistant-complete-{track.id}"
                  >Mark as complete</button
                >
              </div>
            </div>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>
