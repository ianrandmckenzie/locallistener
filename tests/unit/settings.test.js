import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { getDB } from '../../src/lib/db.js';
import {
  statsEnabled,
  initSettings,
  setStatsEnabled,
  __resetSettingsForTesting,
} from '../../src/lib/stores/settings.js';

beforeEach(async () => {
  const db = await getDB();
  await db.clear('settings');
  __resetSettingsForTesting();
});

describe('settings persistence', () => {
  it('defaults statsEnabled to true', () => {
    expect(get(statsEnabled)).toBe(true);
  });

  it('persists a change across a fresh load', async () => {
    await setStatsEnabled(false);
    expect(get(statsEnabled)).toBe(false);

    __resetSettingsForTesting(); // simulate a fresh module load
    expect(get(statsEnabled)).toBe(true); // back to default until initSettings runs
    await initSettings();
    expect(get(statsEnabled)).toBe(false); // restored from IndexedDB
  });

  it('initSettings leaves the default when nothing was ever saved', async () => {
    await initSettings();
    expect(get(statsEnabled)).toBe(true);
  });
});
