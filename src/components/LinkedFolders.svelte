<script>
  import {
    folders,
    scanProgress,
    linkBrowserFolder,
    linkTauriFolder,
    unlinkFolder,
  } from '../lib/stores/folders.js';
  import { tracks } from '../lib/stores/library.js';
  import {
    isTauri,
    supportsFolderLinking,
  } from '../lib/storage/capabilities.js';
  import Icon from './Icon.svelte';

  const available = isTauri() || supportsFolderLinking();

  let status = $state(null); // { ok, message }
  let confirmUnlinkId = $state(null);

  let trackCounts = $derived(
    new Map(
      $folders.map((f) => [
        f.id,
        $tracks.filter((t) => t.source?.folderId === f.id).length,
      ])
    )
  );

  async function link() {
    status = null;
    try {
      const result = isTauri()
        ? await linkTauriFolder()
        : await linkBrowserFolder();
      if (!result) return; // picker cancelled
      status = {
        ok: true,
        message: `Linked "${result.name}" — ${result.added} audio file${result.added === 1 ? '' : 's'} added.`,
      };
    } catch (err) {
      status = { ok: false, message: `Linking failed: ${err.message}` };
    }
  }

  async function unlink(id) {
    await unlinkFolder(id);
    confirmUnlinkId = null;
  }
</script>

<div
  class="rounded-2xl border border-surface-700 bg-surface-900 p-4 sm:p-5"
  data-testid="linked-folders"
>
  <h2 class="text-base font-semibold">Linked folders</h2>
  <p class="mt-1 text-xs leading-relaxed text-zinc-500">
    {#if available}
      Linked folders play music straight from disk — nothing is copied into
      browser storage. Files stay where they are; unlinking only removes the
      references.
    {:else}
      This browser can't link folders. Folder linking needs the File System
      Access API, so it only works when the browser exposes <code
        >showDirectoryPicker</code
      >. Brave can be chromium-based and still say no here if that API is
      unavailable or disabled.
    {/if}
  </p>

  {#if available}
    {#if $folders.length > 0}
      <ul class="mt-3 divide-y divide-surface-800 rounded-xl bg-surface-800/50">
        {#each $folders as folder (folder.id)}
          <li class="flex items-center gap-2 px-3 py-2">
            <Icon name="folder" size={18} />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{folder.name}</p>
              <p class="text-xs text-zinc-500">
                {trackCounts.get(folder.id) ?? 0} track{(trackCounts.get(
                  folder.id
                ) ?? 0) === 1
                  ? ''
                  : 's'}
                · {folder.kind === 'tauri'
                  ? folder.path
                  : 'browser folder link'}
              </p>
            </div>
            {#if confirmUnlinkId === folder.id}
              <button
                class="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400"
                onclick={() => unlink(folder.id)}
                data-testid="confirm-unlink">Unlink</button
              >
              <button
                class="rounded-lg px-2 py-1.5 text-xs text-zinc-300 hover:bg-surface-700"
                onclick={() => (confirmUnlinkId = null)}>Keep</button
              >
            {:else}
              <button
                class="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:bg-surface-700 hover:text-red-400"
                onclick={() => (confirmUnlinkId = folder.id)}
                data-testid="unlink-folder-{folder.id}">Unlink</button
              >
            {/if}
          </li>
        {/each}
      </ul>
    {/if}

    <button
      class="mt-3 flex items-center gap-1.5 rounded-lg bg-surface-700 px-4 py-2.5 text-sm font-medium hover:bg-surface-600 disabled:opacity-40"
      disabled={$scanProgress !== null}
      onclick={link}
      data-testid="link-folder"
    >
      {#if $scanProgress}
        Scanning "{$scanProgress.name}"…
        {$scanProgress.total !== null
          ? `${$scanProgress.added}/${$scanProgress.total}`
          : ''}
      {:else}
        <Icon name="folder" size={16} />
        Link a music folder
      {/if}
    </button>

    {#if status}
      <p
        class="mt-2 flex items-center gap-1.5 text-sm {status.ok
          ? 'text-accent-400'
          : 'text-red-400'}"
        role="status"
      >
        <Icon name={status.ok ? 'file-circle-check' : 'triangle-exclamation'} size={14} />
        {status.message}
      </p>
    {/if}
  {/if}
</div>
