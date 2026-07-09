<script>
  import { theme, setSetting } from '../lib/stores/settings.js';
  import {
    PALETTE,
    COLOR_FAMILIES,
    COLOR_SHADES,
    ICON_SETS,
    PRESETS,
    PATTERN_TYPES,
    SHADOW_OPTIONS,
    BUTTON_FILLS,
    BUTTON_STYLES,
    SECTION_EDGE_STYLES,
    HEADING_CASES,
    BODY_CASES,
    THEME_COLOR_KEYS,
    normalizeTheme,
    resolveDarkMode,
    presetTheme,
    hasColorShade,
    extractEmojis,
  } from '../lib/theme.js';
  import {
    CURATED_FONTS,
    canQueryLocalFonts,
    listSystemFonts,
  } from '../lib/fonts.js';
  import { downloadThemeFile, readThemeFile } from '../lib/themeExport.js';
  import { showToast } from '../lib/toast.js';
  import ThemePromptGenerator from './ThemePromptGenerator.svelte';

  let fonts = $state(CURATED_FONTS);
  let fontsLoaded = $state(false);

  async function loadFonts() {
    fonts = await listSystemFonts();
    fontsLoaded = true;
  }

  /** Applies a partial update and flags the theme as hand-tuned. */
  function update(patch) {
    const next = { ...$theme, ...patch, preset: 'custom' };
    const colorPatchKeys = Object.keys(patch).filter((key) =>
      THEME_COLOR_KEYS.includes(key)
    );
    if (colorPatchKeys.length > 0) {
      const mode = resolveDarkMode(next.darkMode) ? 'dark' : 'light';
      const colors = { ...(next.colors || {}) };
      const modeColors = { ...(colors[mode] || {}) };
      for (const key of colorPatchKeys) {
        modeColors[key] = patch[key];
      }
      colors[mode] = modeColors;
      next.colors = colors;
    }
    setSetting('theme', normalizeTheme(next));
  }

  function applyPreset(id) {
    setSetting('theme', presetTheme(id));
  }

  function updatePattern(key, patch) {
    update({ [key]: { ...$theme[key], ...patch } });
  }

  function updateColorShade(key, shade) {
    update({ [key]: Number(shade) });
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

  const shadowLabels = {
    none: 'None (default)',
    shadow: 'Shadow',
    heavy: 'Heavy shadow',
    brutal: 'Neo-brutalist',
  };
  const edgeStyleLabels = {
    default: 'Mixed (default)',
    sharp: 'Sharp',
    pill: 'Pills & circles',
    rounded: 'Rounded',
  };
  const sectionStyleLabels = {
    default: 'Mixed (default)',
    sharp: 'Sharp',
    rounded: 'Rounded',
    'extra-rounded': 'Extra rounded',
  };
  const buttonFillLabels = {
    flat: 'Flat',
    gradient: 'Gradient',
  };
  const patternLabels = {
    none: 'None',
    dots: 'Dots',
    rosette: 'Rosette dots',
    squares: 'Squares',
    diamonds: 'Diamonds',
    pluses: 'Pluses',
    minuses: 'Minuses',
    plusminus: 'Pluses + minuses',
    emoji: 'Emojis',
  };
  const patternRegions = [
    { key: 'patternApp', label: 'App background' },
    { key: 'patternSidebar', label: 'Sidebar background' },
    { key: 'patternPlayer', label: 'Player background' },
  ];
  const headingCaseLabels = {
    title: 'Title case (default)',
    uppercase: 'UPPERCASE',
    lowercase: 'lowercase',
  };
  const bodyCaseLabels = {
    default: 'Default (grammar-based)',
    uppercase: 'UPPERCASE',
    lowercase: 'lowercase',
  };

  const themeModes = ['dark', 'light', 'system'];
  const themeModeLabels = { dark: 'Dark', light: 'Light', system: 'System' };

  function themeMode(value) {
    if (value === 'system') return 'system';
    if (value === 'dark' || value === true) return 'dark';
    if (value === 'light' || value === false) return 'light';
    return value ? 'dark' : 'light';
  }

  function setThemeMode(mode) {
    update({ darkMode: mode === 'system' ? 'system' : mode === 'dark' });
  }
</script>

{#snippet colorPicker(label, key, shadeKey, extra = [])}
  <div>
    <p class="mb-1.5 text-xs font-medium text-zinc-400">{label}</p>
    <div class="flex flex-wrap gap-1.5">
      {#each extra as option (option)}
        <button
          class="rounded-md border px-2 py-1 text-[11px] font-medium
            {$theme[key] === option
            ? 'border-accent-500 text-accent-400'
            : 'border-surface-600 text-zinc-400 hover:border-zinc-500'}"
          onclick={() => update({ [key]: option })}>{option}</button
        >
      {/each}
      {#each COLOR_FAMILIES as family (family)}
        <button
          class="h-6 w-6 rounded-md border-2 {$theme[key] === family
            ? 'border-accent-400 ring-2 ring-accent-500/50'
            : 'border-surface-600'}"
          style="background-color: {PALETTE[family][500]}"
          title={family}
          aria-label="{label}: {family}"
          aria-pressed={$theme[key] === family}
          data-testid="{key}-{family}"
          onclick={() => update({ [key]: family })}
        ></button>
      {/each}
    </div>
    {#if shadeKey && $theme[key] !== 'auto' && hasColorShade($theme[key])}
      <select
        class="mt-2 w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
        value={$theme[shadeKey]}
        onchange={(e) => updateColorShade(shadeKey, e.currentTarget.value)}
        data-testid="theme-{shadeKey}"
      >
        {#each COLOR_SHADES as shade (shade)}
          <option value={shade}>{shade}</option>
        {/each}
      </select>
    {/if}
  </div>
{/snippet}

{#snippet selectRow(label, key, options, labels)}
  <label class="block">
    <span class="mb-1 block text-xs font-medium text-zinc-400">{label}</span>
    <select
      class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
      value={$theme[key]}
      onchange={(e) => update({ [key]: e.currentTarget.value })}
      data-testid="theme-{key}"
    >
      {#each options as option (option)}
        <option value={option}>{labels ? labels[option] : option}</option>
      {/each}
    </select>
  </label>
{/snippet}

{#snippet fontRow(label, key)}
  <label class="block">
    <span class="mb-1 block text-xs font-medium text-zinc-400">{label}</span>
    <input
      class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
      list="appearance-fonts"
      placeholder="System default"
      value={$theme[key]}
      onchange={(e) => update({ [key]: e.currentTarget.value.trim() })}
      data-testid="theme-{key}"
    />
  </label>
{/snippet}

<div
  class="rounded-2xl border border-surface-700 bg-surface-900 p-4 sm:p-5"
  data-testid="appearance-section"
>
  <h2 class="text-base font-semibold">Appearance</h2>
  <p class="mt-1 text-xs leading-relaxed text-zinc-500">
    Start from a preset, then fine-tune colors, fonts, buttons, and background
    patterns. Everything is saved on this device.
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

  <div class="mt-5 space-y-4">
    <div>
      <p class="mb-1.5 text-xs font-medium text-zinc-400">Theme mode</p>
      <div class="flex flex-wrap gap-2" data-testid="theme-darkMode">
        {#each themeModes as mode (mode)}
          <button
            class="rounded-lg border px-3 py-2 text-xs font-semibold
              {themeMode($theme.darkMode) === mode
              ? 'border-accent-500 bg-surface-700 text-accent-400'
              : 'border-surface-600 text-zinc-300 hover:bg-surface-800'}"
            onclick={() => setThemeMode(mode)}
            aria-pressed={themeMode($theme.darkMode) === mode}
            >{themeModeLabels[mode]}</button
          >
        {/each}
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-3">
      {@render colorPicker('Text color', 'textColor', 'textColorShade')}
      {@render colorPicker('Background color', 'bgColor', 'bgColorShade')}
      {@render colorPicker('Border color', 'borderColor', 'borderColorShade', [
        'auto',
      ])}
      {@render colorPicker('Button color', 'buttonColor', 'buttonColorShade')}
      {@render colorPicker(
        'Button text color',
        'buttonTextColor',
        'buttonTextColorShade',
        ['auto']
      )}
      {@render colorPicker('Icon color', 'iconColor', 'iconColorShade', [
        'auto',
      ])}
      {@render colorPicker(
        'Heading shadow color',
        'headingShadowColor',
        'headingShadowColorShade'
      )}
      {@render colorPicker(
        'Button shadow color',
        'buttonShadowColor',
        'buttonShadowColorShade'
      )}
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      {@render selectRow('Icon type', 'iconSet', ICON_SETS, null)}
      {@render selectRow(
        'Button edge',
        'buttonStyle',
        BUTTON_STYLES,
        edgeStyleLabels
      )}
      {@render selectRow(
        'Section edge',
        'sectionStyle',
        SECTION_EDGE_STYLES,
        sectionStyleLabels
      )}
      {@render selectRow(
        'Button fill',
        'buttonFill',
        BUTTON_FILLS,
        buttonFillLabels
      )}
      {@render fontRow('Heading font', 'headingFont')}
      {@render fontRow('Body font', 'bodyFont')}
      {@render selectRow(
        'Heading shadow',
        'headingShadow',
        SHADOW_OPTIONS,
        shadowLabels
      )}
      {@render selectRow(
        'Button shadow',
        'buttonShadow',
        SHADOW_OPTIONS,
        shadowLabels
      )}
      {@render selectRow(
        'Heading text case',
        'headingCase',
        HEADING_CASES,
        headingCaseLabels
      )}
      {@render selectRow(
        'Body text case',
        'bodyCase',
        BODY_CASES,
        bodyCaseLabels
      )}
    </div>

    <datalist id="appearance-fonts">
      {#each fonts as font (font)}
        <option value={font}></option>
      {/each}
    </datalist>

    {#if canQueryLocalFonts() && !fontsLoaded}
      <button
        class="rounded-lg bg-surface-700 px-3 py-2 text-xs font-medium hover:bg-surface-600"
        onclick={loadFonts}>Load fonts installed on this system</button
      >
    {:else if fontsLoaded}
      <p class="text-xs text-zinc-500">
        {fonts.length} system fonts available in the pickers.
      </p>
    {/if}

    <!-- Background patterns -->
    <div class="grid gap-4 sm:grid-cols-3">
      {#each patternRegions as region (region.key)}
        <div>
          <span class="mb-1 block text-xs font-medium text-zinc-400"
            >{region.label}</span
          >
          <select
            class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
            value={$theme[region.key]?.type ?? 'none'}
            onchange={(e) =>
              updatePattern(region.key, { type: e.currentTarget.value })}
            data-testid="{region.key}-type"
          >
            {#each PATTERN_TYPES as type (type)}
              <option value={type}>{patternLabels[type]}</option>
            {/each}
          </select>
          {#if $theme[region.key]?.type === 'emoji'}
            <input
              class="mt-2 w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm outline-none focus:border-accent-500"
              placeholder="Up to 5 emojis, e.g. 🎧🎵"
              value={$theme[region.key]?.emojis ?? ''}
              onchange={(e) =>
                updatePattern(region.key, {
                  emojis: extractEmojis(e.currentTarget.value).join(''),
                })}
              data-testid="{region.key}-emojis"
            />
          {/if}
        </div>
      {/each}
    </div>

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

    <ThemePromptGenerator />
  </div>
</div>
