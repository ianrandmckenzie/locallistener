<script>
  import { saveTrack } from '../lib/stores/library.js';
  import Icon from './Icon.svelte';

  let { tracks: tracksToEdit, onclose } = $props();

  let artist = $state(tracksToEdit[0]?.artist ?? '');
  let album = $state(tracksToEdit[0]?.album ?? '');
  let paid = $state(!!tracksToEdit[0]?.paid);
  let supportLink = $state(tracksToEdit[0]?.supportLink ?? '');
  let busy = $state(false);
  let error = $state('');

  async function save() {
    if (!Array.isArray(tracksToEdit) || tracksToEdit.length === 0) return;
    busy = true;
    error = '';
    try {
      await Promise.all(
        tracksToEdit.map((track) =>
          saveTrack({
            ...track,
            artist: artist.trim(),
            album: album.trim(),
            paid,
            supportLink: paid ? '' : supportLink.trim(),
          })
        )
      );
      onclose();
    } catch (err) {
      error = err.message;
    }
    busy = false;
  }
</script>

<div
  class="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4"
  role="dialog"
  aria-modal="true"
  aria-label="Bulk edit tracks"
  onclick={(e) => e.currentTarget === e.target && onclose()}
>
  <div
    class="section-surface w-full max-w-lg rounded-2xl border border-surface-700 bg-surface-900 p-4 shadow-2xl"
  >
    <div class="flex items-start justify-between gap-3">
      <div>
        <h3 class="text-base font-semibold">Bulk edit tracks</h3>
        <p class="mt-1 text-xs text-zinc-500">
          Apply Album, Artist, Paid, and support-link changes to {tracksToEdit.length}
          selected track{tracksToEdit.length === 1 ? '' : 's'}.
        </p>
      </div>
      <button
        class="grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
        onclick={onclose}
        aria-label="Close bulk edit"
      >
        <Icon name="close" size={16} />
      </button>
    </div>

    <div class="mt-4 space-y-3">
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-zinc-400">Artist</span>
        <input
          class="w-full rounded-lg border border-surface-600 bg-surface-800 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
          bind:value={artist}
        />
      </label>

      <label class="block">
        <span class="mb-1 block text-xs font-medium text-zinc-400">Album</span>
        <input
          class="w-full rounded-lg border border-surface-600 bg-surface-800 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
          bind:value={album}
        />
      </label>

      <label class="flex items-center gap-3 py-1">
        <input
          type="checkbox"
          class="h-5 w-5 accent-[var(--color-accent-500)]"
          bind:checked={paid}
        />
        <span class="text-sm">Paid</span>
      </label>

      {#if !paid}
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400"
            >Donation / Purchase Link</span
          >
          <input
            class="w-full rounded-lg border border-surface-600 bg-surface-800 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
            bind:value={supportLink}
            placeholder="https://…"
          />
        </label>
      {/if}

      {#if error}
        <p class="text-sm text-red-400" role="alert">{error}</p>
      {/if}
    </div>

    <div class="mt-4 flex justify-end gap-2">
      <button
        class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700"
        onclick={onclose}>Cancel</button
      >
      <button
        class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
        disabled={busy}
        onclick={save}>{busy ? 'Saving…' : 'Apply'}</button
      >
    </div>
  </div>
</div>
