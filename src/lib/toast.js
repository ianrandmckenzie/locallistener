import { writable } from 'svelte/store';

/** Active toast notifications, newest last. */
export const toasts = writable([]);

let nextId = 1;

/**
 * Shows a toast for `duration` ms.
 * @param {string} message
 * @param {{ kind?: 'success'|'error'|'info', duration?: number }} [opts]
 */
export function showToast(message, opts = {}) {
  const id = nextId++;
  const kind = opts.kind || 'success';
  const duration = opts.duration ?? 3000;
  toasts.update((list) => [...list, { id, message, kind }]);
  if (duration > 0) {
    setTimeout(() => dismissToast(id), duration);
  }
  return id;
}

export function dismissToast(id) {
  toasts.update((list) => list.filter((t) => t.id !== id));
}
