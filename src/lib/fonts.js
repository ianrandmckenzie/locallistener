/**
 * Font discovery for the theme font pickers.
 *
 * Chromium exposes installed fonts through queryLocalFonts() (behind a
 * permission prompt triggered by a user gesture). Everywhere else we fall
 * back to a curated list of families that ship with the major OSes.
 */

export const CURATED_FONTS = [
  'Arial',
  'Arial Black',
  'Avenir Next',
  'Baskerville',
  'Comic Sans MS',
  'Courier New',
  'Futura',
  'Georgia',
  'Gill Sans',
  'Helvetica',
  'Helvetica Neue',
  'Impact',
  'Menlo',
  'Monaco',
  'Optima',
  'Palatino',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
];

export function canQueryLocalFonts() {
  return typeof window !== 'undefined' && 'queryLocalFonts' in window;
}

/** @returns {Promise<string[]>} unique family names, sorted */
export async function listSystemFonts() {
  if (canQueryLocalFonts()) {
    try {
      const fonts = await window.queryLocalFonts();
      const families = [...new Set(fonts.map((f) => f.family))].sort((a, b) =>
        a.localeCompare(b)
      );
      if (families.length > 0) return families;
    } catch {
      // Permission denied or unavailable — fall through to the curated list.
    }
  }
  return CURATED_FONTS;
}
