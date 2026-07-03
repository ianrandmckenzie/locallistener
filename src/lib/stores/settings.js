import { writable, get } from 'svelte/store';
import { loadSettings, saveSettings } from '../db.js';

/** Whether play counts and listening time are recorded and displayed. */
export const statsEnabled = writable(true);

export async function initSettings() {
  const saved = await loadSettings();
  if (saved && typeof saved.statsEnabled === 'boolean') {
    statsEnabled.set(saved.statsEnabled);
  }
}

export async function setStatsEnabled(value) {
  statsEnabled.set(value);
  await saveSettings({ statsEnabled: value });
}

/** Test hook: reset to defaults without touching IndexedDB. */
export function __resetSettingsForTesting() {
  statsEnabled.set(true);
}
