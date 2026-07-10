<script>
  import { remote, theme, setSetting } from '../lib/stores/settings.js';
  import { ping } from '../lib/remote.js';
  import { refreshTracks } from '../lib/stores/library.js';
  import { refreshPlaylists } from '../lib/stores/playlists.js';
  import {
    PALETTE,
    COLOR_FAMILIES,
    COLOR_SHADES,
    ICON_SETS,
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
    hasColorShade,
    extractEmojis,
  } from '../lib/theme.js';
  import {
    CURATED_FONTS,
    canQueryLocalFonts,
    listSystemFonts,
  } from '../lib/fonts.js';
  import Icon from './Icon.svelte';

  let open = $state(false);
  let docsOpen = $state(false);
  let baseUrl = $state('');
  let apiToken = $state('');
  let status = $state(null); // { ok, message }
  let fonts = $state(CURATED_FONTS);
  let fontsLoaded = $state(false);

  $effect(() => {
    baseUrl = $remote.baseUrl;
    apiToken = $remote.apiToken;
  });

  async function loadFonts() {
    fonts = await listSystemFonts();
    fontsLoaded = true;
  }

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

  function updatePattern(key, patch) {
    update({ [key]: { ...$theme[key], ...patch } });
  }

  function updateColorShade(key, shade) {
    update({ [key]: Number(shade) });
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

  async function saveRemote(enabled) {
    status = null;
    await setSetting('remote', {
      enabled,
      baseUrl: baseUrl.trim(),
      apiToken: apiToken.trim(),
    });
    await Promise.all([refreshTracks(), refreshPlaylists()]).catch(() => {});
  }

  async function testConnection() {
    status = null;
    await setSetting('remote', {
      ...$remote,
      baseUrl: baseUrl.trim(),
      apiToken: apiToken.trim(),
    });
    try {
      const res = await ping();
      status = {
        ok: true,
        message: `Connected — backend is ${res.status ?? 'ok'}${res.version ? ` (v${res.version})` : ''}.`,
      };
    } catch (err) {
      status = { ok: false, message: err.message };
    }
  }

  const endpoints = [
    [
      'GET',
      '/api/health',
      'Liveness check. Returns { "status": "ok", "version": "…" }.',
    ],
    [
      'GET',
      '/api/tracks',
      'List all tracks (metadata only, plus hasAudio / hasArtwork flags).',
    ],
    [
      'POST',
      '/api/tracks',
      'Create a track from a JSON metadata object. Returns the track with its new id.',
    ],
    ['GET', '/api/tracks/{id}', 'Fetch one track.'],
    [
      'PUT',
      '/api/tracks/{id}',
      'Replace a track’s metadata. Unknown fields are preserved.',
    ],
    [
      'DELETE',
      '/api/tracks/{id}',
      'Delete a track; the server must also remove its id from every playlist.',
    ],
    [
      'GET',
      '/api/tracks/{id}/audio',
      'Raw audio bytes (Content-Type from upload).',
    ],
    [
      'PUT',
      '/api/tracks/{id}/audio',
      'Upload/replace audio. Body is the raw bytes; Content-Type is stored.',
    ],
    ['GET', '/api/tracks/{id}/artwork', 'Square artwork image (webp).'],
    ['PUT', '/api/tracks/{id}/artwork', 'Upload/replace artwork.'],
    ['DELETE', '/api/tracks/{id}/artwork', 'Remove artwork.'],
    ['GET', '/api/playlists', 'List all playlists.'],
    [
      'POST',
      '/api/playlists',
      'Create a playlist: { "name": "…", "trackIds": [] }.',
    ],
    ['GET', '/api/playlists/{id}', 'Fetch one playlist.'],
    [
      'PUT',
      '/api/playlists/{id}',
      'Replace a playlist (name, trackIds, blurred).',
    ],
    ['DELETE', '/api/playlists/{id}', 'Delete a playlist.'],
    [
      'GET | PUT',
      '/api/playlists/{id}/artwork',
      'Playlist artwork, same semantics as track artwork.',
    ],
    [
      'DELETE',
      '/api/playlists/{id}/artwork',
      'Remove playlist artwork.',
    ],
    [
      'GET',
      '/api/ai/status',
      'Optional. { "available": bool, "backend": "none"|"anthropic"|"ollama" } — whether this server can suggest metadata (see the Assistant view’s “3rd-party backend” option).',
    ],
    [
      'POST',
      '/api/ai/complete',
      'Optional. Body: { prompt: string, schema: object }. Returns JSON matching the given JSON Schema — used for metadata suggestions, tracklist parsing, bulk title guesses, and theme generation alike. The server owns its own AI credentials — the browser sends none.',
    ],
  ];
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
      list="advanced-fonts"
      placeholder="System default"
      value={$theme[key]}
      onchange={(e) => update({ [key]: e.currentTarget.value.trim() })}
      data-testid="theme-{key}"
    />
  </label>
{/snippet}

<div
  class="rounded-2xl border border-surface-700 bg-surface-900 p-4 sm:p-5"
  data-testid="advanced-section"
>
  <button
    class="flex w-full items-center justify-between text-left"
    onclick={() => (open = !open)}
    aria-expanded={open}
    data-testid="advanced-toggle"
  >
    <h2 class="text-base font-semibold">Advanced</h2>
    <span class="flex items-center gap-1 text-xs text-zinc-500">
      {open ? 'Hide' : 'Show'}
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={12} />
    </span>
  </button>

  {#if open}
    <div class="mt-3 space-y-5">
      <div>
        <h3 class="text-sm font-semibold">Theme options</h3>
        <p class="mt-1 text-xs leading-relaxed text-zinc-500">
          Fine-tune theme colors, fonts, shapes, shadows, icon sets, and
          background patterns here.
        </p>

        <div class="mt-3 space-y-4">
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
            {@render colorPicker(
              'Border color',
              'borderColor',
              'borderColorShade',
              ['auto']
            )}
            {@render colorPicker(
              'Button color',
              'buttonColor',
              'buttonColorShade'
            )}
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

          <datalist id="advanced-fonts">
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
        </div>
      </div>

      <div>
        <h3 class="text-sm font-semibold">Third-party backend</h3>
        <p class="mt-1 text-xs leading-relaxed text-zinc-500">
          Host your library from your own server instead of this device. Point
          LocalListener at any backend that implements the API below — or run
          the ready-made Rust server in <code>src-backend/</code> (<code
            >cargo run</code
          >, listens on port 8090 by default).
        </p>

        <label class="mt-3 flex items-start gap-3">
          <input
            type="checkbox"
            class="mt-0.5 h-5 w-5 accent-accent-500"
            checked={$remote.enabled}
            onchange={(e) => saveRemote(e.currentTarget.checked)}
            data-testid="remote-enabled-toggle"
          />
          <span class="text-sm">
            Use a remote backend for tracks and playlists
            <span class="block text-xs text-zinc-500">
              When on, all track and playlist reads/writes go to the server
              below. Linked folders, playback state, and settings stay on this
              device.
            </span>
          </span>
        </label>

        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400"
              >Backend URL</span
            >
            <input
              class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
              placeholder="http://localhost:8090"
              bind:value={baseUrl}
              onchange={() => saveRemote($remote.enabled)}
              data-testid="remote-url"
            />
          </label>
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400"
              >API token (optional)</span
            >
            <input
              type="password"
              class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
              placeholder="Sent as Authorization: Bearer …"
              bind:value={apiToken}
              onchange={() => saveRemote($remote.enabled)}
              data-testid="remote-token"
            />
          </label>
        </div>

        <button
          class="btn-solid mt-3 rounded-lg bg-surface-700 px-4 py-2 text-sm font-medium hover:bg-surface-600 disabled:opacity-40"
          disabled={!baseUrl.trim()}
          onclick={testConnection}
          data-testid="remote-test">Test connection</button
        >

        {#if status}
          <p
            class="mt-2 flex items-center gap-1.5 text-sm {status.ok
              ? 'text-accent-400'
              : 'text-red-400'}"
            role="status"
          >
            <Icon
              name={status.ok ? 'file-circle-check' : 'triangle-exclamation'}
              size={14}
            />
            {status.message}
          </p>
        {/if}

        <button
          class="mt-5 flex w-full items-center justify-between border-t border-surface-800 pt-3 text-left"
          onclick={() => (docsOpen = !docsOpen)}
          aria-expanded={docsOpen}
          data-testid="api-docs-toggle"
        >
          <h3 class="text-sm font-semibold">API docs</h3>
          <span class="flex items-center gap-1 text-xs text-zinc-500">
            {docsOpen ? 'Hide' : 'Show'}
            <Icon name={docsOpen ? 'chevron-up' : 'chevron-down'} size={12} />
          </span>
        </button>

        {#if docsOpen}
          <div
            class="mt-2 space-y-3 text-xs leading-relaxed text-zinc-400"
            data-testid="api-docs"
          >
            <p>
              All endpoints are JSON unless noted. If you configure an API
              token, every request includes <code
                >Authorization: Bearer &lt;token&gt;</code
                > — your server should reject requests without it. Enable CORS for
                the origin this app is served from. Ids are stable per backend; the
                bundled Rust server uses numbers.
            </p>
            <p>
              A <strong>track</strong> object:
              <code
                  >{'{ id, title, artist, album, duration, type: "single"|"mix", timestamps: [{ songName, artist, timeInSeconds }], source, favorite, favoriteOrder, paid, supportLink, blurred, metadataComplete, playCount, listenSeconds, libraryKind, podcastFeedUrl, podcastTitle, podcastDescription, podcastArtwork, podcastEpisodeUrl, podcastEpisodeGuid, podcastEpisodeDescription, podcastPublishedAt, podcastDownloaded, podcastAutoDownload, podcastLocalKey, hasAudio, hasArtwork }'}</code
              >
              — <code>hasAudio</code>/<code>hasArtwork</code> are
              server-computed. A <strong>playlist</strong>:
              <code>{'{ id, name, trackIds: [], blurred, hasArtwork }'}</code>.
            </p>
            <table class="w-full border-collapse">
              <thead>
                <tr class="border-b border-surface-700 text-left text-zinc-300">
                  <th class="py-1.5 pr-2 font-semibold">Method</th>
                  <th class="py-1.5 pr-2 font-semibold">Path</th>
                  <th class="py-1.5 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody>
                {#each endpoints as [method, path, description] (method + path)}
                  <tr class="border-b border-surface-800 align-top">
                    <td
                      class="py-1.5 pr-2 font-mono whitespace-nowrap text-accent-400"
                      >{method}</td
                    >
                    <td class="py-1.5 pr-2 font-mono whitespace-nowrap"
                      >{path}</td
                    >
                    <td class="py-1.5">{description}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
            <p>
              Mutations return the updated object (<code>200</code>) or
              <code>204</code> for deletes. Errors use conventional status codes
              with a plain-text body. Binary uploads are capped by your server's
              config; the app sends audio as uploaded and artwork as ≤512px webp.
            </p>
            <p>
              The <code>/api/ai/*</code> endpoints are optional — implement them
              if you want the AI assistant, tracklist parsing, bulk album
              labeling, or AI theme generation to work through this server's
              "3rd-party backend" option. The reference Rust server implements
              them by proxying to Anthropic or a local Ollama instance,
              configured with <code>LOCALPLAYER_AI_BACKEND</code> and friends (see
              its README) — so the browser never holds an AI API key.
            </p>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>
