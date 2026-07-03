<script>
  import { saveTrack } from '../../lib/stores/library.js';
  import {
    anthropicApiKey,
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
    aiAvailable,
  } from '../../lib/assistant.js';
  import { imageFileToWebP } from '../../lib/utils/image.js';
  import Icon from '../Icon.svelte';
  import Artwork from '../Artwork.svelte';

  const providers = [
    { id: 'anthropic', label: 'Anthropic API key' },
    { id: 'ollama', label: 'Ollama (local)' },
    { id: 'remote', label: '3rd-party backend' },
  ];

  // Per-track editable drafts, keyed by track id.
  let drafts = $state({});
  let busyId = $state(null);
  let errors = $state({});
  let keyDraft = $state('');
  let ollamaUrlDraft = $state('');
  let ollamaModelDraft = $state('');

  $effect(() => {
    keyDraft = $anthropicApiKey;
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
    });
    delete drafts[track.id];
  }

  async function markComplete(track) {
    await saveTrack({ ...track, metadataComplete: true });
    delete drafts[track.id];
  }

  async function onArtworkPicked(track, e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    errors = { ...errors, [track.id]: '' };
    try {
      await saveTrack({ ...track, artwork: await imageFileToWebP(file) });
    } catch (err) {
      errors = { ...errors, [track.id]: `Artwork failed: ${err.message}` };
    }
  }

  async function selectProvider(id) {
    await setSetting('aiProvider', id);
  }

  async function saveKey() {
    await setSetting('anthropicApiKey', keyDraft.trim());
  }

  async function saveOllama() {
    await Promise.all([
      setSetting('ollamaUrl', ollamaUrlDraft.trim()),
      setSetting('ollamaModel', ollamaModelDraft.trim() || 'llama3.2'),
    ]);
  }
</script>

<section class="p-4 sm:p-6" data-testid="assistant-view">
  <h1 class="mb-1 text-xl font-bold">Metadata assistant</h1>
  <p class="mb-4 text-sm text-zinc-500">
    These tracks are missing titles, artists, albums, or artwork. Apply a
    suggestion, fill things in yourself, or mark a track as complete to stop
    being asked about it.
  </p>

  <div class="mb-5 rounded-2xl border border-surface-700 bg-surface-900 p-4">
    <h2 class="text-sm font-semibold">AI suggestions</h2>
    <p class="mt-1 text-xs leading-relaxed text-zinc-500">
      Suggestions can come from the Anthropic API, a locally hosted Ollama
      server, or your own third-party backend. Without any of these,
      suggestions fall back to filename parsing.
    </p>

    <div class="mt-3 flex flex-wrap gap-2" data-testid="ai-provider-picker">
      {#each providers as p (p.id)}
        <button
          class="rounded-lg border px-3 py-2 text-xs font-semibold
            {$aiProvider === p.id
            ? 'border-accent-500 bg-surface-700 text-accent-400'
            : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}"
          onclick={() => selectProvider(p.id)}
          data-testid="ai-provider-{p.id}"
        >{p.label}</button>
      {/each}
    </div>

    {#if $aiProvider === 'anthropic'}
      <div class="mt-3">
        <p class="mb-2 text-xs text-zinc-500">
          Stored only on this device. Requests go directly from your browser
          to the Anthropic API.
        </p>
        <div class="flex gap-2">
          <input
            type="password"
            class="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm outline-none focus:border-accent-500"
            placeholder="sk-ant-…"
            bind:value={keyDraft}
            data-testid="anthropic-key"
          />
          <button
            class="btn-solid shrink-0 rounded-lg bg-surface-700 px-4 py-2 text-sm font-medium hover:bg-surface-600"
            onclick={saveKey}
          >Save key</button>
        </div>
      </div>
    {:else if $aiProvider === 'ollama'}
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
          onclick={saveOllama}
        >Save</button>
      </div>
    {:else}
      <div class="mt-3 text-xs text-zinc-500">
        {#if $remote.enabled && $remote.baseUrl}
          Using <code>{$remote.baseUrl}</code> — that server decides how it
          labels tracks (its own Anthropic key, its own Ollama, etc.).
        {:else}
          No backend configured yet. Set one up under
          <span class="font-medium text-zinc-300">Settings → Advanced → Third-party backend</span>.
        {/if}
      </div>
    {/if}
  </div>

  {#if $incompleteTracks.length === 0}
    <div class="rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400">
      <Icon name="success" size={18} class="mb-2" />
      <p>Every track has full metadata. Nice library!</p>
    </div>
  {:else}
    <ul class="space-y-3" data-testid="assistant-track-list">
      {#each $incompleteTracks as track (track.id)}
        {@const d = draftFor(track)}
        <li class="rounded-2xl border border-surface-700 bg-surface-900 p-4">
          <div class="flex items-start gap-3">
            <label class="group relative grid h-16 w-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg bg-surface-700" title="Set artwork">
              {#if track.artwork}
                <Artwork blob={track.artwork} alt="" size={64} class="absolute inset-0 h-full w-full" />
              {:else}
                <Icon name="upload" size={18} label="Add artwork" />
              {/if}
              <input type="file" accept="image/*" class="hidden" onchange={(e) => onArtworkPicked(track, e)} />
            </label>

            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{track.title || 'Untitled'}</p>
              <p class="mt-0.5 text-xs text-zinc-500">
                Missing:
                {#each missingFields(track) as field, i (field)}
                  <span class="ml-1 rounded bg-surface-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-400">{field}</span>
                {/each}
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
                <p class="mt-2 text-xs text-red-400" role="alert">{errors[track.id]}</p>
              {/if}

              <div class="mt-3 flex flex-wrap gap-2">
                <button
                  class="btn-solid rounded-lg bg-accent-500 px-3 py-2 text-xs font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
                  disabled={busyId === track.id}
                  onclick={() => suggest(track)}
                  data-testid="assistant-suggest-{track.id}"
                >
                  {busyId === track.id ? 'Thinking…' : aiAvailable() ? 'Suggest with AI' : 'Suggest from filename'}
                </button>
                <button
                  class="btn-solid rounded-lg bg-surface-700 px-3 py-2 text-xs font-medium hover:bg-surface-600"
                  onclick={() => apply(track)}
                  data-testid="assistant-save-{track.id}"
                >Save</button>
                <button
                  class="rounded-lg px-3 py-2 text-xs text-zinc-400 hover:bg-surface-700"
                  onclick={() => markComplete(track)}
                  title="Stop suggesting metadata for this track"
                  data-testid="assistant-complete-{track.id}"
                >Mark as complete</button>
              </div>
            </div>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>
