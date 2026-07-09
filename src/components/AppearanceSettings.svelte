<script>
  import { theme, setSetting } from '../lib/stores/settings.js';
  import { PRESETS, presetTheme } from '../lib/theme.js';
  import { downloadThemeFile, readThemeFile } from '../lib/themeExport.js';
  import { showToast } from '../lib/toast.js';
  import ThemePromptGenerator from './ThemePromptGenerator.svelte';

  function applyPreset(id) {
    setSetting('theme', presetTheme(id));
  }

  let importError = $state('');
  let importPreview = $state(null); // { theme, preview } awaiting confirmation

  function exportTheme() {
    const label = window.prompt('Label for this theme:', 'Custom theme');
    if (label === null) return;
    downloadThemeFile($theme, { label: label.trim() || 'Custom theme' });
    showToast('Theme exported.');
  }

  async function onImportPicked(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    importError = '';
    try {
      importPreview = await readThemeFile(file);
    } catch (err) {
      importError = err.message;
    }
  }

  function confirmImport() {
    if (!importPreview) return;
    setSetting('theme', importPreview.theme);
    importPreview = null;
    showToast('Theme imported.');
  }

  function cancelImport() {
    importPreview = null;
  }
</script>

<div
  class="rounded-2xl border border-surface-700 bg-surface-900 p-4 space-y-4 sm:p-5"
  data-testid="appearance-section"
>
  <h2 class="text-base font-semibold">Appearance</h2>
  <p class="mt-1 text-xs leading-relaxed text-zinc-500">
    Start from a preset, import or export a theme, or generate one with AI.
    Everything is saved on this device. For more fine-grain theme controls,
    scroll down to Advanced at the bottom of this page.
  </p>

  <!-- Presets -->
  <div class="mt-4 flex flex-wrap gap-2">
    {#each PRESETS as preset (preset.id)}
      <button
        class="rounded-lg border px-3 py-2 text-xs font-semibold
          {$theme.preset === preset.id
          ? 'border-accent-500 bg-surface-700 text-accent-400'
          : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}"
        onclick={() => applyPreset(preset.id)}
        data-testid="preset-{preset.id}">{preset.label}</button
      >
    {/each}
  </div>

  <ThemePromptGenerator />

  <!-- Export / import -->
  <div class="rounded-xl border border-surface-600 bg-surface-900/60 p-3">
    <p class="mb-2 text-xs font-medium text-zinc-400">Share this theme</p>
    <div class="flex flex-wrap gap-2">
      <button
        class="btn-solid rounded-lg bg-surface-700 px-3 py-2 text-xs font-medium hover:bg-surface-600"
        onclick={exportTheme}
        data-testid="export-theme">Export theme</button
      >
      <label
        class="btn-solid rounded-lg bg-surface-700 px-3 py-2 text-xs font-medium hover:bg-surface-600"
      >
        Import theme
        <input
          type="file"
          accept="application/json"
          class="hidden"
          onchange={onImportPicked}
          data-testid="import-theme-input"
        />
      </label>
    </div>
    <p class="mt-2 text-xs text-zinc-500">
      Export bundles a little preview picture with the theme so you (or a
      friend) can recognize it later.
    </p>

    {#if importError}
      <p class="mt-2 text-xs text-red-400" role="alert">{importError}</p>
    {/if}

    {#if importPreview}
      <div
        class="section-surface mt-3 rounded-lg border border-surface-600 bg-surface-900 p-2.5"
        data-testid="import-preview"
      >
        {#if importPreview.preview}
          <img
            src={importPreview.preview}
            alt="Theme preview"
            class="w-full rounded-md"
          />
        {/if}
        <div class="mt-2 flex gap-2">
          <button
            class="btn-solid rounded-lg bg-accent-500 px-3 py-2 text-xs font-semibold text-on-accent hover:bg-accent-400"
            onclick={confirmImport}
            data-testid="apply-imported-theme">Apply this theme</button
          >
          <button
            class="rounded-lg px-3 py-2 text-xs text-zinc-400 hover:bg-surface-700"
            onclick={cancelImport}>Cancel</button
          >
        </div>
      </div>
    {/if}
  </div>
</div>
