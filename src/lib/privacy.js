/**
 * Resolves whether a name should be blurred, given the sidebar-level blur
 * mode, the relevant granular Privacy setting, and the item's own per-item
 * blur flag (if any).
 *
 *   'all'       — always blurred
 *   'none'      — never blurred
 *   'selective' — blurred when the granular setting or the item flag is on
 */
export function isBlurred(mode, granular, itemFlag = false) {
  if (mode === 'all') return true;
  if (mode === 'none') return false;
  return !!granular || !!itemFlag;
}
