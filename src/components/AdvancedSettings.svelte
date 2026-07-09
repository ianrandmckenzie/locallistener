<script>
  import { remote, setSetting } from '../lib/stores/settings.js';
  import { ping } from '../lib/remote.js';
  import { refreshTracks } from '../lib/stores/library.js';
  import { refreshPlaylists } from '../lib/stores/playlists.js';
  import Icon from './Icon.svelte';

  let open = $state(false);
  let docsOpen = $state(false);
  let baseUrl = $state('');
  let apiToken = $state('');
  let status = $state(null); // { ok, message }

  $effect(() => {
    baseUrl = $remote.baseUrl;
    apiToken = $remote.apiToken;
  });

  async function saveRemote(enabled) {
    status = null;
    await setSetting('remote', {
      enabled,
      baseUrl: baseUrl.trim(),
      apiToken: apiToken.trim(),
    });
    // The library now points at a different source — reload it.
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
    <div class="mt-3">
      <h3 class="text-sm font-semibold">Third-party backend</h3>
      <p class="mt-1 text-xs leading-relaxed text-zinc-500">
        Host your library from your own server instead of this device. Point
        LocalListener at any backend that implements the API below — or run the
        ready-made Rust server in <code>src-backend/</code>
        (<code>cargo run</code>, listens on port 8090 by default).
      </p>

      <label class="mt-3 flex items-start gap-3">
        <input
          type="checkbox"
          class="mt-0.5 h-5 w-5 accent-[var(--color-accent-500)]"
          checked={$remote.enabled}
          onchange={(e) => saveRemote(e.currentTarget.checked)}
          data-testid="remote-enabled-toggle"
        />
        <span class="text-sm">
          Use a remote backend for tracks and playlists
          <span class="block text-xs text-zinc-500">
            When on, all track and playlist reads/writes go to the server below.
            Linked folders, playback state, and settings stay on this device.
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

      <!-- API documentation -->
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
            All endpoints are JSON unless noted. If you configure an API token,
            every request includes <code
              >Authorization: Bearer &lt;token&gt;</code
            > — your server should reject requests without it. Enable CORS for the
            origin this app is served from. Ids may be numbers or strings but must
            be stable.
          </p>
          <p>
            A <strong>track</strong> object:
            <code
              >{'{ id, title, artist, album, duration, type: "single"|"mix", timestamps: [{ songName, artist, timeInSeconds }], favorite, paid, supportLink, blurred, libraryKind, metadataComplete, playCount, listenSeconds, hasAudio, hasArtwork }'}</code
            >
            — <code>hasAudio</code>/<code>hasArtwork</code> are server-computed.
            A <strong>playlist</strong>:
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
                  <td class="py-1.5 pr-2 font-mono whitespace-nowrap">{path}</td
                  >
                  <td class="py-1.5">{description}</td>
                </tr>
              {/each}
            </tbody>
          </table>
          <p>
            Mutations return the updated object (<code>200</code>) or
            <code>204</code> for deletes. Errors use conventional status codes with
            a plain-text body. Binary uploads are capped by your server's config;
            the app sends audio as uploaded and artwork as ≤512px webp.
          </p>
          <p>
            The <code>/api/ai/*</code> endpoints are optional — implement them
            if you want the AI assistant, tracklist parsing, bulk album
            labeling, or AI theme generation to work through this server's
            "3rd-party backend" option. The reference Rust server implements
            them by proxying to Anthropic or a local Ollama instance, configured
            with <code>LOCALPLAYER_AI_BACKEND</code> and friends (see its README)
            — so the browser never holds an AI API key.
          </p>
        </div>
      {/if}
    </div>
  {/if}
</div>
