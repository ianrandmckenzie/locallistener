import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { getDB } from '../../src/lib/db.js';
import {
  blurTrackMeta,
  blurPlaylistNames,
  blurNowPlaying,
  blurMode,
  theme,
  remote,
  statsEnabled,
  aiProvider,
  ollamaUrl,
  ollamaModel,
  setSetting,
  initSettings,
  __resetSettingsForTesting,
} from '../../src/lib/stores/settings.js';
import { DEFAULT_THEME, presetTheme } from '../../src/lib/theme.js';

beforeEach(async () => {
  const db = await getDB();
  await db.clear('settings');
  __resetSettingsForTesting();
});

describe('privacy blur settings', () => {
  it('default to off', () => {
    expect(get(blurTrackMeta)).toBe(false);
    expect(get(blurPlaylistNames)).toBe(false);
    expect(get(blurNowPlaying)).toBe(false);
  });

  it('persist across a fresh load', async () => {
    await setSetting('blurTrackMeta', true);
    await setSetting('blurNowPlaying', true);

    __resetSettingsForTesting();
    await initSettings();
    expect(get(blurTrackMeta)).toBe(true);
    expect(get(blurPlaylistNames)).toBe(false);
    expect(get(blurNowPlaying)).toBe(true);
  });

  it('saving one setting does not clobber the others', async () => {
    await setSetting('blurPlaylistNames', true);
    await setSetting('statsEnabled', false);

    __resetSettingsForTesting();
    await initSettings();
    expect(get(blurPlaylistNames)).toBe(true);
    expect(get(statsEnabled)).toBe(false);
  });
});

describe('blur mode (sidebar tri-toggle)', () => {
  it('defaults to selective', () => {
    expect(get(blurMode)).toBe('selective');
  });

  it('persists across a fresh load', async () => {
    await setSetting('blurMode', 'all');

    __resetSettingsForTesting();
    expect(get(blurMode)).toBe('selective');
    await initSettings();
    expect(get(blurMode)).toBe('all');
  });

  it('ignores an invalid saved value and keeps the default', async () => {
    const db = await getDB();
    await db.put('settings', { blurMode: 'bogus' }, 'current');

    await initSettings();
    expect(get(blurMode)).toBe('selective');
  });
});

describe('theme persistence', () => {
  it('round-trips a preset through IndexedDB', async () => {
    await setSetting('theme', presetTheme('terminal'));

    __resetSettingsForTesting();
    expect(get(theme)).toEqual(DEFAULT_THEME);
    await initSettings();
    expect(get(theme).preset).toBe('terminal');
    expect(get(theme).textColor).toBe('green');
  });

  it('merges saved themes over defaults so old saves gain new fields', async () => {
    const db = await getDB();
    await db.put('settings', { theme: { textColor: 'rose' } }, 'current');

    await initSettings();
    expect(get(theme).textColor).toBe('rose');
    expect(get(theme).buttonStyle).toBe(DEFAULT_THEME.buttonStyle);
  });
});

describe('remote backend settings', () => {
  it('persist and restore', async () => {
    await setSetting('remote', { enabled: true, baseUrl: 'http://localhost:8090', apiToken: 't' });

    __resetSettingsForTesting();
    await initSettings();
    expect(get(remote)).toEqual({
      enabled: true,
      baseUrl: 'http://localhost:8090',
      apiToken: 't',
    });
  });

  it('rejects unknown setting keys', async () => {
    await expect(setSetting('nope', 1)).rejects.toThrow(/Unknown setting/);
  });
});

describe('AI provider settings', () => {
  it('default to the Anthropic provider', () => {
    expect(get(aiProvider)).toBe('anthropic');
    expect(get(ollamaUrl)).toBe('http://localhost:11434');
    expect(get(ollamaModel)).toBe('llama3.2');
  });

  it('persist provider choice and Ollama config across a fresh load', async () => {
    await setSetting('aiProvider', 'ollama');
    await setSetting('ollamaUrl', 'http://192.168.1.50:11434');
    await setSetting('ollamaModel', 'mistral');

    __resetSettingsForTesting();
    await initSettings();
    expect(get(aiProvider)).toBe('ollama');
    expect(get(ollamaUrl)).toBe('http://192.168.1.50:11434');
    expect(get(ollamaModel)).toBe('mistral');
  });
});
