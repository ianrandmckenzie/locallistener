<script>
  import { onMount } from 'svelte';
  import {
    deploymentMode,
    getStorageEstimate,
    isStoragePersisted,
    requestPersistentStorage,
    formatBytes,
  } from '../lib/storage/capabilities.js';
  import Icon from './Icon.svelte';

  const mode = deploymentMode();
  const modeInfo = {
    tauri: {
      label: 'Desktop app',
      text: 'Audio linked from your file system plays in place with no storage limits. Uploaded files still use the app database below.',
    },
    'folder-capable': {
      label: 'Browser · folder linking available',
      text: 'This browser can link folders directly — linked music plays from disk and uses no browser storage. Uploaded files are copied into the app database below.',
    },
    'copy-only': {
      label: 'Browser · app storage only',
      text: 'This browser stores uploaded audio inside the app database, which has a quota. Keep an eye on the meter; Safari can evict app data after 7 days without a visit unless storage is persistent (or the app is added to your Dock / home screen).',
    },
  };

  let estimate = $state(null);
  let persisted = $state(null);
  let persistResult = $state(null);

  let pct = $derived(
    estimate && estimate.quota > 0
      ? Math.min(100, (estimate.usage / estimate.quota) * 100)
      : 0
  );
  let nearLimit = $derived(pct > 80);

  onMount(async () => {
    [estimate, persisted] = await Promise.all([
      getStorageEstimate(),
      isStoragePersisted(),
    ]);
  });

  async function persist() {
    persistResult = await requestPersistentStorage();
    persisted = persistResult === true;
  }
</script>

<div
  class="rounded-2xl border border-surface-700 bg-surface-900 p-4 sm:p-5"
  data-testid="storage-panel"
>
  <div class="flex items-center justify-between gap-3">
    <h2 class="text-base font-semibold">Storage</h2>
    <span class="rounded-full bg-surface-700 px-2.5 py-1 text-[11px] font-medium text-zinc-300">
      {modeInfo[mode].label}
    </span>
  </div>
  <p class="mt-1 text-xs leading-relaxed text-zinc-500">{modeInfo[mode].text}</p>

  {#if estimate}
    <div class="mt-4" data-testid="storage-meter">
      <div class="flex items-baseline justify-between text-xs">
        <span class="font-medium text-zinc-300">App database usage</span>
        <span class="tabular-nums text-zinc-400">
          {formatBytes(estimate.usage)} of {formatBytes(estimate.quota)}
        </span>
      </div>
      <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-700">
        <div
          class="h-full rounded-full {nearLimit ? 'bg-red-500' : 'bg-accent-500'}"
          style="width: {Math.max(pct, 0.5)}%"
        ></div>
      </div>
      {#if nearLimit}
        <p class="mt-2 text-xs text-red-400">
          Storage is nearly full — consider linking folders instead of
          uploading, or exporting and pruning the library.
        </p>
      {/if}
    </div>
  {:else}
    <p class="mt-4 text-xs text-zinc-500" data-testid="storage-meter">
      This browser doesn't report storage usage.
    </p>
  {/if}

  <div class="mt-4 flex flex-wrap items-center gap-2">
    {#if persisted === true}
      <p class="flex items-center gap-1.5 text-xs text-accent-400" data-testid="persist-status">
        <Icon name="file-circle-check" size={14} />
        Storage is persistent — the browser won't auto-evict your library.
      </p>
    {:else if persisted !== null}
      <button
        class="rounded-lg bg-surface-700 px-3 py-2 text-xs font-medium hover:bg-surface-600"
        onclick={persist}
        data-testid="persist-btn"
      >Protect library from eviction</button>
      {#if persistResult === false}
        <p class="text-xs text-zinc-500" data-testid="persist-status">
          The browser declined for now — it usually grants this once the site
          is used more, installed, or bookmarked.
        </p>
      {/if}
    {/if}
  </div>
</div>
