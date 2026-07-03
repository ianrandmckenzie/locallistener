import { writable, get } from 'svelte/store';
import { loadSettings, saveSettings } from '../db.js';
import { DEFAULT_THEME } from '../theme.js';

/** Whether play counts and listening time are recorded and displayed. */
export const statsEnabled = writable(true);

/** Blur track title, artist, and album names in list views. */
export const blurTrackMeta = writable(false);

/** Blur playlist names. */
export const blurPlaylistNames = writable(false);

/** Blur the currently playing title and artist in the player bar. */
export const blurNowPlaying = writable(false);

/**
 * Global blur override, toggled from the sidebar:
 *   'all'       — blur every track/playlist name and now-playing info
 *   'selective' — use the granular Privacy settings + per-item toggles
 *   'none'      — never blur, regardless of the settings above
 */
export const blurMode = writable('selective');

/** Visual theme configuration; see DEFAULT_THEME in theme.js for the shape. */
export const theme = writable(structuredClone(DEFAULT_THEME));

/** Third-party backend integration (Advanced settings). */
export const remote = writable({ enabled: false, baseUrl: '', apiToken: '' });

/** Anthropic API key for the AI metadata assistant (optional). */
export const anthropicApiKey = writable('');

/**
 * Which backend powers the AI metadata assistant:
 *   'anthropic' — calls the Anthropic API directly from this browser
 *   'ollama'    — calls a locally hosted Ollama server
 *   'remote'    — proxies through the configured third-party backend
 *                 (Advanced settings), which owns its own AI credentials
 */
export const aiProvider = writable('anthropic');

/** Base URL of a locally hosted Ollama server. */
export const ollamaUrl = writable('http://localhost:11434');

/** Ollama model name to use for metadata suggestions. */
export const ollamaModel = writable('llama3.2');

/** Every store that round-trips through the settings object in IndexedDB. */
const persisted = {
  statsEnabled,
  blurTrackMeta,
  blurPlaylistNames,
  blurNowPlaying,
  blurMode,
  theme,
  remote,
  anthropicApiKey,
  aiProvider,
  ollamaUrl,
  ollamaModel,
};

const BOOLEAN_KEYS = ['statsEnabled', 'blurTrackMeta', 'blurPlaylistNames', 'blurNowPlaying'];

export async function initSettings() {
  const saved = await loadSettings();
  if (!saved) return;
  for (const key of BOOLEAN_KEYS) {
    if (typeof saved[key] === 'boolean') persisted[key].set(saved[key]);
  }
  if (saved.theme && typeof saved.theme === 'object') {
    // Merge over defaults so themes saved by older versions gain new fields.
    theme.set({ ...structuredClone(DEFAULT_THEME), ...saved.theme });
  }
  if (saved.remote && typeof saved.remote === 'object') {
    remote.set({ enabled: false, baseUrl: '', apiToken: '', ...saved.remote });
  }
  if (typeof saved.anthropicApiKey === 'string') {
    anthropicApiKey.set(saved.anthropicApiKey);
  }
  if (typeof saved.aiProvider === 'string') aiProvider.set(saved.aiProvider);
  if (typeof saved.ollamaUrl === 'string') ollamaUrl.set(saved.ollamaUrl);
  if (typeof saved.ollamaModel === 'string') ollamaModel.set(saved.ollamaModel);
  if (['all', 'selective', 'none'].includes(saved.blurMode)) blurMode.set(saved.blurMode);
}

function snapshot() {
  return Object.fromEntries(
    Object.entries(persisted).map(([key, store]) => [key, get(store)])
  );
}

/** Sets one persisted setting and writes the whole settings object back. */
export async function setSetting(key, value) {
  if (!(key in persisted)) throw new Error(`Unknown setting: ${key}`);
  persisted[key].set(value);
  await saveSettings(snapshot());
}

export const setStatsEnabled = (value) => setSetting('statsEnabled', value);

/** Test hook: reset to defaults without touching IndexedDB. */
export function __resetSettingsForTesting() {
  statsEnabled.set(true);
  blurTrackMeta.set(false);
  blurPlaylistNames.set(false);
  blurNowPlaying.set(false);
  blurMode.set('selective');
  theme.set(structuredClone(DEFAULT_THEME));
  remote.set({ enabled: false, baseUrl: '', apiToken: '' });
  anthropicApiKey.set('');
  aiProvider.set('anthropic');
  ollamaUrl.set('http://localhost:11434');
  ollamaModel.set('llama3.2');
}
