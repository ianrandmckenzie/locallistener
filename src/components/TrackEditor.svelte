<script>
  import { saveTrack } from '../lib/stores/library.js';
  import { parseTimestamp, formatTime } from '../lib/utils/time.js';
  import Icon from './Icon.svelte';

  let { track, onclose } = $props();

  let title = $state(track.title);
  let artist = $state(track.artist);
  let album = $state(track.album);
  let isMix = $state(track.type === 'mix');
  // Editable rows keep the timestamp as raw text until save-time parsing.
  let rows = $state(
    (track.timestamps || []).map((t) => ({
      songName: t.songName,
      artist: t.artist,
      time: formatTime(t.timeInSeconds),
    }))
  );
  let error = $state('');

  function addRow() {
    rows.push({ songName: '', artist: '', time: '' });
  }

  function removeRow(index) {
    rows.splice(index, 1);
  }

  async function save() {
    error = '';
    let timestamps = [];
    if (isMix) {
      for (const [i, row] of rows.entries()) {
        if (!row.songName.trim() && !row.time.trim()) continue; // skip empty rows
        const seconds = parseTimestamp(row.time);
        if (seconds === null) {
          error = `Row ${i + 1}: "${row.time}" is not a valid MM:SS or HH:MM:SS timestamp.`;
          return;
        }
        if (!row.songName.trim()) {
          error = `Row ${i + 1}: song name is required.`;
          return;
        }
        timestamps.push({
          songName: row.songName.trim(),
          artist: row.artist.trim(),
          timeInSeconds: seconds,
        });
      }
      timestamps.sort((a, b) => a.timeInSeconds - b.timeInSeconds);
    }

    await saveTrack({
      ...track,
      title: title.trim() || track.title,
      artist: artist.trim(),
      album: album.trim(),
      type: isMix ? 'mix' : 'single',
      timestamps,
    });
    onclose();
  }
</script>

<div
  class="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center"
  role="dialog"
  aria-modal="true"
  aria-label="Edit track"
>
  <div
    class="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-surface-800 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:rounded-2xl"
    data-testid="track-editor"
  >
    <div class="mb-4 flex items-center justify-between">
      <h2 class="text-lg font-semibold">Edit track</h2>
      <button
        class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
        onclick={onclose}
        aria-label="Close editor"
      ><Icon name="close" size={18} /></button>
    </div>

    <div class="space-y-3">
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-zinc-400">Title</span>
        <input
          class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
          bind:value={title}
          data-testid="edit-title"
        />
      </label>
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-zinc-400">Artist</span>
        <input
          class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
          bind:value={artist}
          data-testid="edit-artist"
        />
      </label>
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-zinc-400">Album</span>
        <input
          class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
          bind:value={album}
          data-testid="edit-album"
        />
      </label>

      <label class="flex items-center gap-3 py-1">
        <input
          type="checkbox"
          class="h-5 w-5 accent-emerald-500"
          bind:checked={isMix}
          data-testid="mix-toggle"
        />
        <span class="text-sm">
          This is a <strong>Mix</strong> (DJ set / continuous mix with inner tracklist)
        </span>
      </label>

      {#if isMix}
        <div class="rounded-xl border border-surface-600 bg-surface-900/60 p-3">
          <p class="mb-2 text-xs font-medium text-zinc-400">
            Tracklist — timestamp as MM:SS or HH:MM:SS
          </p>
          <div class="space-y-2">
            {#each rows as row, i (i)}
              <div class="flex items-center gap-2">
                <input
                  class="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm outline-none focus:border-accent-500"
                  placeholder="Song name"
                  bind:value={row.songName}
                  data-testid="mix-song-{i}"
                />
                <input
                  class="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm outline-none focus:border-accent-500"
                  placeholder="Artist"
                  bind:value={row.artist}
                  data-testid="mix-artist-{i}"
                />
                <input
                  class="w-20 rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm tabular-nums outline-none focus:border-accent-500"
                  placeholder="MM:SS"
                  bind:value={row.time}
                  data-testid="mix-time-{i}"
                />
                <button
                  class="grid h-9 w-9 shrink-0 place-items-center rounded-full text-zinc-500 hover:bg-surface-700 hover:text-red-400"
                  onclick={() => removeRow(i)}
                  aria-label="Remove tracklist entry"
                ><Icon name="close" size={14} /></button>
              </div>
            {/each}
          </div>
          <button
            class="mt-3 flex items-center gap-1.5 rounded-lg bg-surface-700 px-3 py-2 text-sm font-medium hover:bg-surface-600"
            onclick={addRow}
            data-testid="mix-add-row"
          ><Icon name="add" size={14} /> Add entry</button>
        </div>
      {/if}

      {#if error}
        <p class="text-sm text-red-400" role="alert">{error}</p>
      {/if}

      <div class="flex justify-end gap-2 pt-2">
        <button
          class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700"
          onclick={onclose}
        >Cancel</button>
        <button
          class="rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-surface-950 hover:bg-accent-400"
          onclick={save}
          data-testid="save-track"
        >Save</button>
      </div>
    </div>
  </div>
</div>
