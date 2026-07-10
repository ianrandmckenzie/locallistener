<script>
  import {
    importFile,
    tracks,
    refreshTracks,
  } from '../../lib/stores/library.js';
  import { refreshPlaylists } from '../../lib/stores/playlists.js';
  import { importLibrary } from '../../lib/backup.js';
  import { navigate } from '../../lib/stores/ui.js';
  import { AUDIO_ACCEPT, isAudioFile } from '../../lib/utils/audioTypes.js';
  import Icon from '../Icon.svelte';

  let dragging = $state(false);
  let busy = $state(false);
  let results = $state([]); // { name, ok, message }
  let fileInput = $state(null);

  let backupInput = $state(null);
  let importing = $state(false);
  let backupStatus = $state(null); // { ok, message }

  async function doImport(file) {
    if (!file) return;
    importing = true;
    backupStatus = null;
    try {
      const counts = await importLibrary(file);
      await Promise.all([refreshTracks(), refreshPlaylists()]);
      backupStatus = {
        ok: true,
        message: `Imported ${counts.tracks} track${counts.tracks === 1 ? '' : 's'} and ${counts.playlists} playlist${counts.playlists === 1 ? '' : 's'}.`,
      };
    } catch (err) {
      backupStatus = { ok: false, message: `Import failed: ${err.message}` };
    }
    importing = false;
  }

  async function handleFiles(fileList) {
    const files = [...fileList];
    if (files.length === 0) return;
    busy = true;
    const outcome = [];
    for (const file of files) {
      if (!isAudioFile(file)) {
        outcome.push({
          name: file.name,
          ok: false,
          message: 'Not a supported audio file',
        });
        continue;
      }
      try {
        await importFile(file);
        outcome.push({
          name: file.name,
          ok: true,
          message: 'Added to library',
        });
      } catch (err) {
        outcome.push({
          name: file.name,
          ok: false,
          message: `Import failed: ${err.message}`,
        });
      }
    }
    results = outcome;
    busy = false;
  }

  function onDrop(e) {
    e.preventDefault();
    dragging = false;
    handleFiles(e.dataTransfer.files);
  }

  function onDragOver(e) {
    e.preventDefault();
    dragging = true;
  }
</script>

<section class="p-4 sm:p-6" data-testid="upload-view">
  <h1 class="mb-4 text-xl font-bold">Upload</h1>

  <div
    class="grid min-h-52 place-items-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors
      {dragging
      ? 'border-accent-400 bg-accent-500/10'
      : 'border-surface-600 bg-surface-900'}"
    role="button"
    tabindex="0"
    aria-label="Drop audio files here or press Enter to browse"
    ondrop={onDrop}
    ondragover={onDragOver}
    ondragleave={() => (dragging = false)}
    onclick={() => fileInput.click()}
    onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.click()}
    data-testid="dropzone"
  >
    <div>
      <Icon name="headphones" size={40} class="mx-auto opacity-80" />
      <p class="mt-3 font-medium">
        {busy ? 'Importing…' : 'Drag & drop audio files here'}
      </p>
      <p class="mt-1 text-sm text-zinc-500">or tap to browse files</p>
      <p class="mt-1 text-xs text-zinc-600">
        MP3, WAV, OGG, FLAC, M4A/AAC, Opus, WebM
      </p>
    </div>
  </div>

  <input
    type="file"
    accept={AUDIO_ACCEPT}
    multiple
    class="hidden"
    bind:this={fileInput}
    onchange={(e) => {
      handleFiles(e.currentTarget.files);
      e.currentTarget.value = '';
    }}
    data-testid="file-input"
  />

  {#if results.length > 0}
    <ul class="mt-4 space-y-1.5" data-testid="upload-results">
      {#each results as r (r.name)}
        <li
          class="flex items-center justify-between rounded-lg px-3 py-2 text-sm
            {r.ok
            ? 'bg-surface-800 text-zinc-200'
            : 'bg-red-950/50 text-red-300'}"
        >
          <span class="flex min-w-0 items-center gap-1.5 truncate">
            <Icon
              name={r.ok ? 'file-circle-check' : 'triangle-exclamation'}
              size={14}
            />
            {r.name}
          </span>
          <span class="ml-3 shrink-0 text-xs text-zinc-500">{r.message}</span>
        </li>
      {/each}
    </ul>
    {#if results.some((r) => r.ok)}
      <button
        class="mt-4 rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-surface-950 hover:bg-accent-400"
        onclick={() => navigate('library')}
        >Go to Library to edit metadata →</button
      >
    {/if}
  {/if}

  <p class="mt-6 text-xs leading-relaxed text-zinc-500">
    Uploaded files are stored locally in your browser (IndexedDB) — nothing is
    uploaded to any server. Storage settings, linked folders, and library export
    live in <strong>Settings</strong>.
  </p>

  <!-- Restore from a .lap backup; export lives in Settings -->
  <div
    class="mt-6 rounded-2xl border border-surface-700 bg-surface-900 p-4 sm:p-5"
    data-testid="backup-section"
  >
    <h2 class="text-base font-semibold">Restore from a backup</h2>
    <p class="mt-1 text-xs leading-relaxed text-zinc-500">
      Import a <code>.lap</code> file exported from another device. Importing adds
      to the existing library; nothing is overwritten.
    </p>

    <div class="mt-4">
      <button
        class="rounded-lg bg-surface-700 px-4 py-2.5 text-sm font-medium hover:bg-surface-600 disabled:opacity-40"
        disabled={importing}
        onclick={() => backupInput.click()}
        data-testid="import-library"
      >
        <Icon name="upload" size={16} class="mr-1.5 -mt-0.5" />
        {importing ? 'Importing…' : 'Import a .lap file'}
      </button>
    </div>

    <input
      type="file"
      accept=".lap,application/octet-stream"
      class="hidden"
      bind:this={backupInput}
      onchange={(e) => {
        doImport(e.currentTarget.files[0]);
        e.currentTarget.value = '';
      }}
      data-testid="import-input"
    />

    {#if backupStatus}
      <p
        class="mt-3 flex items-center gap-1.5 text-sm {backupStatus.ok
          ? 'text-accent-400'
          : 'text-red-400'}"
        role="status"
        data-testid="backup-status"
      >
        <Icon
          name={backupStatus.ok ? 'file-circle-check' : 'triangle-exclamation'}
          size={14}
        />
        {backupStatus.message}
      </p>
    {/if}
  </div>
</section>
