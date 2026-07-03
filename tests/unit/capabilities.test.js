import { describe, it, expect, afterEach } from 'vitest';
import {
  isTauri,
  supportsFolderLinking,
  deploymentMode,
  getStorageEstimate,
  requestPersistentStorage,
  formatBytes,
} from '../../src/lib/storage/capabilities.js';

afterEach(() => {
  delete window.__TAURI_INTERNALS__;
  delete window.showDirectoryPicker;
  delete navigator.storage;
});

describe('deployment mode detection', () => {
  it('defaults to copy-only when no special APIs exist', () => {
    expect(isTauri()).toBe(false);
    expect(supportsFolderLinking()).toBe(false);
    expect(deploymentMode()).toBe('copy-only');
  });

  it('detects folder-capable browsers via showDirectoryPicker', () => {
    window.showDirectoryPicker = () => {};
    expect(supportsFolderLinking()).toBe(true);
    expect(deploymentMode()).toBe('folder-capable');
  });

  it('detects Tauri and prefers it over folder linking', () => {
    window.__TAURI_INTERNALS__ = {};
    window.showDirectoryPicker = () => {};
    expect(isTauri()).toBe(true);
    expect(supportsFolderLinking()).toBe(false);
    expect(deploymentMode()).toBe('tauri');
  });
});

describe('storage estimate and persistence', () => {
  it('reports usage and quota when the API exists', async () => {
    navigator.storage = { estimate: async () => ({ usage: 1024, quota: 2048 }) };
    expect(await getStorageEstimate()).toEqual({ usage: 1024, quota: 2048 });
  });

  it('returns null when the API is missing', async () => {
    expect(await getStorageEstimate()).toBeNull();
    expect(await requestPersistentStorage()).toBeNull();
  });

  it('requests persistence only when not already granted', async () => {
    let persistCalls = 0;
    navigator.storage = {
      persisted: async () => false,
      persist: async () => {
        persistCalls++;
        return true;
      },
    };
    expect(await requestPersistentStorage()).toBe(true);
    expect(persistCalls).toBe(1);

    navigator.storage.persisted = async () => true;
    expect(await requestPersistentStorage()).toBe(true);
    expect(persistCalls).toBe(1); // not called again
  });

  it('reports a declined persistence request', async () => {
    navigator.storage = {
      persisted: async () => false,
      persist: async () => false,
    };
    expect(await requestPersistentStorage()).toBe(false);
  });
});

describe('formatBytes', () => {
  it('formats across unit boundaries', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(64.2 * 1024 * 1024 * 1024)).toBe('64 GB');
  });

  it('handles invalid input', () => {
    expect(formatBytes(NaN)).toBe('0 B');
    expect(formatBytes(-1)).toBe('0 B');
  });
});
