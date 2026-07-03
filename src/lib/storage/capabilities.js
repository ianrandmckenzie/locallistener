/**
 * Runtime capability detection so the UI can offer the right storage
 * options per deployment (Tauri desktop, Chromium browser, Safari/Firefox).
 */

export function isTauri() {
  return (
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
  );
}

/** File System Access API folder linking (Chromium browsers, not Tauri). */
export function supportsFolderLinking() {
  return (
    typeof window !== 'undefined' &&
    typeof window.showDirectoryPicker === 'function' &&
    !isTauri()
  );
}

/**
 * @returns {'tauri' | 'folder-capable' | 'copy-only'}
 *   tauri          — desktop app, native filesystem, no quota
 *   folder-capable — browser with showDirectoryPicker (Chromium)
 *   copy-only      — audio must be copied into IndexedDB (Safari, Firefox)
 */
export function deploymentMode() {
  if (isTauri()) return 'tauri';
  if (supportsFolderLinking()) return 'folder-capable';
  return 'copy-only';
}

/** @returns {Promise<{usage: number, quota: number}|null>} */
export async function getStorageEstimate() {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    return { usage, quota };
  } catch {
    return null;
  }
}

/**
 * Asks the browser to mark this origin's storage as persistent, which
 * protects the library from eviction (notably Safari's 7-day cleanup).
 * @returns {Promise<boolean|null>} granted, or null when unsupported
 */
export async function requestPersistentStorage() {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

/** @returns {Promise<boolean|null>} current persistence, null if unsupported */
export async function isStoragePersisted() {
  if (typeof navigator === 'undefined' || !navigator.storage?.persisted) return null;
  try {
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}
