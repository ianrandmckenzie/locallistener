<script>
  import { importFile, tracks } from '../../lib/stores/library.js';
  import { enqueueToQueue, playTrackById } from '../../lib/stores/audio.js';
  import { isAudiobookTrack } from '../../lib/utils/libraryKinds.js';
  import { AUDIO_ACCEPT, isAudioFile } from '../../lib/utils/audioTypes.js';
  import { showToast } from '../../lib/toast.js';
  import TrackEditor from '../TrackEditor.svelte';
  import Icon from '../Icon.svelte';

  let audiobookTracks = $derived($tracks.filter(isAudiobookTrack));
  let editingTrack = $state(null);
  let addDialogOpen = $state(false);
  let importBusy = $state(false);
  let importError = $state('');
  let manualTitle = $state('');
  let manualFiles = $state([]);
  let fileInput = $state(null);

  function openAddDialog() {
    addDialogOpen = true;
    importError = '';
  }

  function closeAddDialog() {
    addDialogOpen = false;
    importError = '';
    manualTitle = '';
    manualFiles = [];
  }

  function isAaxFileName(name) {
    return /\.aax$/i.test(name || '');
  }

  function onManualFilesPicked(e) {
    manualFiles = [...(e.currentTarget.files || [])];
    e.currentTarget.value = '';
  }

  async function importManualAudiobooks() {
    if (manualFiles.length === 0) return;
    importBusy = true;
    importError = '';
    const title = manualTitle.trim() || manualFiles[0].name.replace(/\.[^.]+$/, '');
    const results = [];

    try {
      for (const file of manualFiles) {
        if (isAaxFileName(file.name)) {
          results.push({ name: file.name, ok: false, message: 'Audible .aax files are DRM-protected and cannot be imported directly. Convert them to a DRM-free format such as .m4b or .mp3 first.' });
          continue;
        }
        if (!isAudioFile(file)) {
          results.push({ name: file.name, ok: false, message: 'Not a supported audio file' });
          continue;
        }
        await importFile(file, { album: title, libraryKind: 'audiobook' });
        results.push({ name: file.name, ok: true, message: 'Added to Audiobooks' });
      }

      const addedCount = results.filter((r) => r.ok).length;
      if (addedCount > 0) {
        showToast(`Added ${addedCount} audiobook${addedCount === 1 ? '' : 's'} for ${title}.`);
        closeAddDialog();
      } else {
        importError = results[0]?.message || 'No supported audiobook files were selected.';
      }
    } catch (err) {
      importError = err.message;
    }

    importBusy = false;
  }
</script>

<section class="p-4 sm:p-6" data-testid="audiobooks-view">
  <div class="mb-4 flex items-center justify-between gap-3">
    <div>
      <h1 class="text-xl font-bold">Audiobooks</h1>
      <p class="mt-1 text-sm text-zinc-500">Audiobooks stay out of Music and can be played, queued, or edited from here.</p>
    </div>
    <button class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400" onclick={openAddDialog} data-testid="add-audiobook">
      <Icon name="add" size={16} class="mr-1.5 -mt-0.5" /> Add Audiobook
    </button>
  </div>

  {#if audiobookTracks.length === 0}
    <div class="rounded-xl border border-dashed border-surface-600 p-8 text-center text-sm text-zinc-400">
      No audiobooks yet. Import files in Music, then mark them as audiobooks in the track editor.
    </div>
  {:else}
    <ul class="divide-y divide-surface-800 rounded-xl bg-surface-900" data-testid="audiobook-list">
      {#each audiobookTracks as track (track.id)}
        <li class="flex items-center gap-2 px-3 py-2.5 sm:px-4">
          <button class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-surface-700" onclick={() => playTrackById(track.id)} aria-label="Play {track.title}" data-testid="play-audiobook-{track.id}">
            <Icon name="play" size={16} />
          </button>
          <button class="min-w-0 flex-1 py-1 text-left" onclick={() => playTrackById(track.id)}>
            <p class="truncate text-sm font-medium">{track.title}</p>
            <p class="truncate text-xs text-zinc-500">{track.artist || 'Unknown artist'}{track.album ? ` · ${track.album}` : ''}</p>
          </button>
          <button class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-surface-700" onclick={() => enqueueToQueue(track.id)} aria-label="Add {track.title} to queue" data-testid="queue-audiobook-{track.id}">
            <Icon name="album-circle-plus" size={16} />
          </button>
          <button class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-surface-700" onclick={() => (editingTrack = track)} aria-label="Edit {track.title}" data-testid="edit-audiobook-{track.id}">
            <Icon name="edit" size={16} />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if editingTrack}
    <TrackEditor track={editingTrack} onclose={() => (editingTrack = null)} />
  {/if}

  {#if addDialogOpen}
    <div class="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-label="Add audiobook" tabindex="0" onclick={(e) => e.currentTarget === e.target && closeAddDialog()} onkeydown={(e) => e.key === 'Escape' && closeAddDialog()}>
      <div class="w-full max-w-xl rounded-2xl border border-surface-700 bg-surface-900 p-4 shadow-2xl">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 class="text-base font-semibold">Add Audiobook</h3>
            <p class="mt-1 text-xs text-zinc-500">Import DRM-free audio files and mark them as audiobooks. Audible .aax files need to be converted first.</p>
          </div>
          <button class="grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:bg-surface-700" onclick={closeAddDialog} aria-label="Close add audiobook">
            <Icon name="close" size={16} />
          </button>
        </div>

        <div class="mt-4 space-y-3">
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Audiobook title</span>
            <input class="w-full rounded-lg border border-surface-600 bg-surface-800 px-3 py-2.5 text-sm outline-none focus:border-accent-500" bind:value={manualTitle} placeholder="Optional: defaults to the first file name" data-testid="audiobook-title" />
          </label>

          <input bind:this={fileInput} type="file" accept={`${AUDIO_ACCEPT},.aax`} multiple class="hidden" onchange={onManualFilesPicked} data-testid="audiobook-files" />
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

          <p class="text-xs leading-relaxed text-zinc-500">
            Audible .aax files are DRM-protected and cannot be imported directly in the browser. Convert them to a DRM-free format such as .m4b or .mp3 before importing.
          </p>

          {#if importError}<p class="text-sm text-red-400" role="alert">{importError}</p>{/if}

          <div class="flex justify-end gap-2">
            <button class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700" onclick={closeAddDialog}>Cancel</button>
            <button class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40" disabled={manualFiles.length === 0 || importBusy} onclick={importManualAudiobooks} data-testid="import-audiobook-files">{importBusy ? 'Importing…' : 'Add Audiobook'}</button>
          </div>
        </div>
      </div>
    </div>
  {/if}
</section>
