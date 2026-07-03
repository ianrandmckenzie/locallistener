<script>
  import { tracks } from '../../lib/stores/library.js';
  import { playlists } from '../../lib/stores/playlists.js';
  import { exportLibrary, exportFilename } from '../../lib/backup.js';
  import {
    statsEnabled,
    setStatsEnabled,
    blurTrackMeta,
    blurPlaylistNames,
    blurNowPlaying,
    blurMode,
    setSetting,
  } from '../../lib/stores/settings.js';
  import StoragePanel from '../StoragePanel.svelte';
  import LinkedFolders from '../LinkedFolders.svelte';
  import AppearanceSettings from '../AppearanceSettings.svelte';
  import AdvancedSettings from '../AdvancedSettings.svelte';
  import Icon from '../Icon.svelte';

  const blurToggles = [
    {
      key: 'blurTrackMeta',
      label: 'Blur track title, artist, and album names',
      hint: 'Track metadata is blurred in the Library and Playlists views.',
    },
    {
      key: 'blurPlaylistNames',
      label: 'Blur playlist names',
      hint: 'Playlist names are blurred everywhere they appear.',
    },
    {
      key: 'blurNowPlaying',
      label: 'Blur currently playing title and artist',
      hint: 'The player bar hides what is playing right now.',
    },
  ];

  let blurValues = $derived({
    blurTrackMeta: $blurTrackMeta,
    blurPlaylistNames: $blurPlaylistNames,
    blurNowPlaying: $blurNowPlaying,
  });

  const blurModes = [
    { id: 'all', label: 'Blur all' },
    { id: 'selective', label: 'Selective blur' },
    { id: 'none', label: 'Blur none' },
  ];

  let exporting = $state(false);
  let exportStatus = $state(null); // { ok, message }

  async function doExport() {
    exporting = true;
    exportStatus = null;
    try {
      const blob = await exportLibrary();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = exportFilename();
      a.click();
      URL.revokeObjectURL(url);
      exportStatus = {
        ok: true,
        message: `Exported ${$tracks.length} track${$tracks.length === 1 ? '' : 's'} and ${$playlists.length} playlist${$playlists.length === 1 ? '' : 's'}.`,
      };
    } catch (err) {
      exportStatus = { ok: false, message: `Export failed: ${err.message}` };
    }
    exporting = false;
  }
</script>

<section class="p-4 sm:p-6" data-testid="settings-view">
  <h1 class="mb-4 text-xl font-bold">Settings</h1>

  <div class="space-y-6">
    <StoragePanel />
    <LinkedFolders />

    <div class="rounded-2xl border border-surface-700 bg-surface-900 p-4 sm:p-5" data-testid="backup-section">
      <h2 class="text-base font-semibold">Move to another device</h2>
      <p class="mt-1 text-xs leading-relaxed text-zinc-500">
        Export bundles your whole library — audio, metadata, mixes, and
        playlists — into a single <code>.lap</code> file you can copy to a new
        device. Import it from the <strong>Upload</strong> tab there.
      </p>

      <button
        class="btn-solid mt-4 flex items-center gap-1.5 rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
        disabled={exporting || $tracks.length === 0}
        onclick={doExport}
        data-testid="export-library"
      >
        <Icon name="download" size={16} />
        {exporting ? 'Exporting…' : `Export library (${$tracks.length} track${$tracks.length === 1 ? '' : 's'})`}
      </button>

      {#if exportStatus}
        <p
          class="mt-3 flex items-center gap-1.5 text-sm {exportStatus.ok ? 'text-accent-400' : 'text-red-400'}"
          role="status"
          data-testid="export-status"
        >
          <Icon name={exportStatus.ok ? 'success' : 'warning'} size={14} />
          {exportStatus.message}
        </p>
      {/if}
    </div>

    <div class="rounded-2xl border border-surface-700 bg-surface-900 p-4 sm:p-5">
      <h2 class="text-base font-semibold">Privacy</h2>
      <label class="mt-3 flex items-start gap-3">
        <input
          type="checkbox"
          class="mt-0.5 h-5 w-5 accent-[var(--color-accent-500)]"
          checked={$statsEnabled}
          onchange={(e) => setStatsEnabled(e.currentTarget.checked)}
          data-testid="stats-toggle"
        />
        <span class="text-sm">
          Track play counts and listening time
          <span class="block text-xs text-zinc-500">
            When off, no new plays or listening time are recorded, and
            existing counts are hidden from the Library and Playlists views.
          </span>
        </span>
      </label>

      <div class="mt-4">
        <p class="mb-1.5 text-sm">
          Blur mode
          <span class="block text-xs text-zinc-500">
            Also available as a quick toggle in the sidebar. Selective blur
            uses the settings below and any per-item blur toggles.
          </span>
        </p>
        <div class="flex flex-wrap gap-2">
          {#each blurModes as mode (mode.id)}
            <button
              class="rounded-lg border px-3 py-2 text-xs font-semibold
                {$blurMode === mode.id
                ? 'border-accent-500 bg-surface-700 text-accent-400'
                : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}"
              onclick={() => setSetting('blurMode', mode.id)}
              data-testid="blur-mode-{mode.id}"
            >{mode.label}</button>
          {/each}
        </div>
      </div>

      <fieldset class="mt-3" disabled={$blurMode !== 'selective'}>
        {#each blurToggles as toggle (toggle.key)}
          <label class="mt-3 flex items-start gap-3 {$blurMode !== 'selective' ? 'opacity-40' : ''}">
            <input
              type="checkbox"
              class="mt-0.5 h-5 w-5 accent-[var(--color-accent-500)]"
              checked={blurValues[toggle.key]}
              onchange={(e) => setSetting(toggle.key, e.currentTarget.checked)}
              data-testid="{toggle.key}-toggle"
            />
            <span class="text-sm">
              {toggle.label}
              <span class="block text-xs text-zinc-500">{toggle.hint}</span>
            </span>
          </label>
        {/each}
      </fieldset>
      <p class="mt-3 text-xs text-zinc-500">
        Individual tracks and playlists can also be blurred with the
        <Icon name="eye" size={12} class="mx-0.5 inline" /> button next to each item
        (only takes effect in selective blur mode).
      </p>
    </div>

    <AppearanceSettings />
    <AdvancedSettings />
  </div>
</section>
