/**
 * User-configurable theming.
 *
 * A theme is a plain JSON object (persisted with the rest of the settings)
 * that applyTheme() translates into CSS custom properties and data attributes
 * on <html>. Components stay on the existing surface/accent/zinc utility
 * classes — theming works by re-pointing those variables at runtime.
 */

/* ------------------------------ palette -------------------------------- */

// Built-in Tailwind CSS color families (hex). Kept as data rather than
// relying on Tailwind emitting every palette variable into the bundle.
export const PALETTE = {
  slate:   { 50:'#f8fafc',100:'#f1f5f9',200:'#e2e8f0',300:'#cbd5e1',400:'#94a3b8',500:'#64748b',600:'#475569',700:'#334155',800:'#1e293b',900:'#0f172a',950:'#020617' },
  gray:    { 50:'#f9fafb',100:'#f3f4f6',200:'#e5e7eb',300:'#d1d5db',400:'#9ca3af',500:'#6b7280',600:'#4b5563',700:'#374151',800:'#1f2937',900:'#111827',950:'#030712' },
  zinc:    { 50:'#fafafa',100:'#f4f4f5',200:'#e4e4e7',300:'#d4d4d8',400:'#a1a1aa',500:'#71717a',600:'#52525b',700:'#3f3f46',800:'#27272a',900:'#18181b',950:'#09090b' },
  neutral: { 50:'#fafafa',100:'#f5f5f5',200:'#e5e5e5',300:'#d4d4d4',400:'#a3a3a3',500:'#737373',600:'#525252',700:'#404040',800:'#262626',900:'#171717',950:'#0a0a0a' },
  stone:   { 50:'#fafaf9',100:'#f5f5f4',200:'#e7e5e4',300:'#d6d3d1',400:'#a8a29e',500:'#78716c',600:'#57534e',700:'#44403c',800:'#292524',900:'#1c1917',950:'#0c0a09' },
  red:     { 50:'#fef2f2',100:'#fee2e2',200:'#fecaca',300:'#fca5a5',400:'#f87171',500:'#ef4444',600:'#dc2626',700:'#b91c1c',800:'#991b1b',900:'#7f1d1d',950:'#450a0a' },
  orange:  { 50:'#fff7ed',100:'#ffedd5',200:'#fed7aa',300:'#fdba74',400:'#fb923c',500:'#f97316',600:'#ea580c',700:'#c2410c',800:'#9a3412',900:'#7c2d12',950:'#431407' },
  amber:   { 50:'#fffbeb',100:'#fef3c7',200:'#fde68a',300:'#fcd34d',400:'#fbbf24',500:'#f59e0b',600:'#d97706',700:'#b45309',800:'#92400e',900:'#78350f',950:'#451a03' },
  yellow:  { 50:'#fefce8',100:'#fef9c3',200:'#fef08a',300:'#fde047',400:'#facc15',500:'#eab308',600:'#ca8a04',700:'#a16207',800:'#854d0e',900:'#713f12',950:'#422006' },
  lime:    { 50:'#f7fee7',100:'#ecfccb',200:'#d9f99d',300:'#bef264',400:'#a3e635',500:'#84cc16',600:'#65a30d',700:'#4d7c0f',800:'#3f6212',900:'#365314',950:'#1a2e05' },
  green:   { 50:'#f0fdf4',100:'#dcfce7',200:'#bbf7d0',300:'#86efac',400:'#4ade80',500:'#22c55e',600:'#16a34a',700:'#15803d',800:'#166534',900:'#14532d',950:'#052e16' },
  emerald: { 50:'#ecfdf5',100:'#d1fae5',200:'#a7f3d0',300:'#6ee7b7',400:'#34d399',500:'#10b981',600:'#059669',700:'#047857',800:'#065f46',900:'#064e3b',950:'#022c22' },
  teal:    { 50:'#f0fdfa',100:'#ccfbf1',200:'#99f6e4',300:'#5eead4',400:'#2dd4bf',500:'#14b8a6',600:'#0d9488',700:'#0f766e',800:'#115e59',900:'#134e4a',950:'#042f2e' },
  cyan:    { 50:'#ecfeff',100:'#cffafe',200:'#a5f3fc',300:'#67e8f9',400:'#22d3ee',500:'#06b6d4',600:'#0891b2',700:'#0e7490',800:'#155e75',900:'#164e63',950:'#083344' },
  sky:     { 50:'#f0f9ff',100:'#e0f2fe',200:'#bae6fd',300:'#7dd3fc',400:'#38bdf8',500:'#0ea5e9',600:'#0284c7',700:'#0369a1',800:'#075985',900:'#0c4a6e',950:'#082f49' },
  blue:    { 50:'#eff6ff',100:'#dbeafe',200:'#bfdbfe',300:'#93c5fd',400:'#60a5fa',500:'#3b82f6',600:'#2563eb',700:'#1d4ed8',800:'#1e40af',900:'#1e3a8a',950:'#172554' },
  indigo:  { 50:'#eef2ff',100:'#e0e7ff',200:'#c7d2fe',300:'#a5b4fc',400:'#818cf8',500:'#6366f1',600:'#4f46e5',700:'#4338ca',800:'#3730a3',900:'#312e81',950:'#1e1b4b' },
  violet:  { 50:'#f5f3ff',100:'#ede9fe',200:'#ddd6fe',300:'#c4b5fd',400:'#a78bfa',500:'#8b5cf6',600:'#7c3aed',700:'#6d28d9',800:'#5b21b6',900:'#4c1d95',950:'#2e1065' },
  purple:  { 50:'#faf5ff',100:'#f3e8ff',200:'#e9d5ff',300:'#d8b4fe',400:'#c084fc',500:'#a855f7',600:'#9333ea',700:'#7e22ce',800:'#6b21a8',900:'#581c87',950:'#3b0764' },
  fuchsia: { 50:'#fdf4ff',100:'#fae8ff',200:'#f5d0fe',300:'#f0abfc',400:'#e879f9',500:'#d946ef',600:'#c026d3',700:'#a21caf',800:'#86198f',900:'#701a75',950:'#4a044e' },
  pink:    { 50:'#fdf2f8',100:'#fce7f3',200:'#fbcfe8',300:'#f9a8d4',400:'#f472b6',500:'#ec4899',600:'#db2777',700:'#be185d',800:'#9d174d',900:'#831843',950:'#500724' },
  rose:    { 50:'#fff1f2',100:'#ffe4e6',200:'#fecdd3',300:'#fda4af',400:'#fb7185',500:'#f43f5e',600:'#e11d48',700:'#be123c',800:'#9f1239',900:'#881337',950:'#4c0519' },
};

export const COLOR_FAMILIES = Object.keys(PALETTE);
export const COLOR_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** Icon sets are the folders under public/icons/. */
export const ICON_SETS = [
  'duotone',
  'duotone-light',
  'duotone-regular',
  'duotone-thin',
  'light',
  'regular',
  'sharp-duotone-light',
  'sharp-duotone-regular',
  'sharp-duotone-solid',
  'sharp-duotone-thin',
  'sharp-light',
  'sharp-regular',
  'sharp-solid',
  'sharp-thin',
  'solid',
  'thin'
];

export const HEADING_SHADOWS = {
  none: 'none',
  shadow: '0 2px 4px rgba(0, 0, 0, 0.45)',
  heavy: '0 3px 6px rgba(0, 0, 0, 0.65), 0 8px 24px rgba(0, 0, 0, 0.45)',
  brutal: '3px 3px 0 var(--color-accent-500)',
};

export const BUTTON_SHADOWS = {
  none: 'none',
  shadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
  heavy: '0 6px 16px rgba(0, 0, 0, 0.55)',
  brutal: '3px 3px 0 0 #000',
};

export const BUTTON_FILLS = ['flat', 'gradient'];

/** 'default' keeps each edge's own radius from the markup. */
export const BUTTON_STYLES = ['default', 'sharp', 'pill', 'rounded'];
export const SECTION_EDGE_STYLES = ['default', 'sharp', 'rounded', 'extra-rounded'];

export const SHADOW_OPTIONS = ['none', 'shadow', 'heavy', 'brutal'];

/** 'title' leaves headings exactly as authored (the "default" look). */
export const HEADING_CASES = ['title', 'uppercase', 'lowercase'];

/** 'default' leaves body text exactly as authored (normal sentence/grammar casing). */
export const BODY_CASES = ['default', 'uppercase', 'lowercase'];

const CASE_TRANSFORM = { title: 'none', default: 'none', uppercase: 'uppercase', lowercase: 'lowercase' };

/* ------------------------------ patterns ------------------------------- */

export const PATTERN_TYPES = [
  'none',
  'dots',
  'rosette',
  'squares',
  'diamonds',
  'pluses',
  'minuses',
  'plusminus',
  'emoji',
];

const PATTERN_FILL = 'rgba(128, 128, 128, 0.16)';

function svgTile(size, content, height = size) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${height}">${content}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Returns a CSS background-image value for a pattern config, or 'none'.
 * @param {{ type: string, emojis?: string }} pattern
 */
export function patternImage(pattern) {
  if (!pattern || !pattern.type || pattern.type === 'none') return 'none';
  const f = PATTERN_FILL;
  switch (pattern.type) {
    case 'dots':
      return svgTile(24, `<circle cx="12" cy="12" r="2.5" fill="${f}"/>`);
    case 'rosette': {
      // A central dot ringed by six petals, like a rosette stamp.
      const petals = [0, 60, 120, 180, 240, 300]
        .map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x = (24 + Math.cos(rad) * 8).toFixed(2);
          const y = (24 + Math.sin(rad) * 8).toFixed(2);
          return `<circle cx="${x}" cy="${y}" r="2.2" fill="${f}"/>`;
        })
        .join('');
      return svgTile(48, `<circle cx="24" cy="24" r="2.2" fill="${f}"/>${petals}`);
    }
    case 'squares':
      return svgTile(24, `<rect x="8" y="8" width="8" height="8" fill="${f}"/>`);
    case 'diamonds':
      return svgTile(24, `<rect x="8" y="8" width="8" height="8" fill="${f}" transform="rotate(45 12 12)"/>`);
    case 'pluses':
      return svgTile(28, `<path d="M12 6h4v6h6v4h-6v6h-4v-6H6v-4h6z" fill="${f}"/>`);
    case 'minuses':
      return svgTile(28, `<rect x="7" y="12" width="14" height="4" fill="${f}"/>`);
    case 'plusminus':
      return svgTile(
        56,
        `<path d="M12 6h4v6h6v4h-6v6h-4v-6H6v-4h6z" fill="${f}"/><rect x="35" y="34" width="14" height="4" fill="${f}"/>`,
        56
      );
    case 'emoji': {
      const emojis = extractEmojis(pattern.emojis);
      if (emojis.length === 0) return 'none';
      const cell = 40;
      const glyphs = emojis
        .map(
          (e, i) =>
            `<text x="${i * cell + cell / 2}" y="${cell / 2}" font-size="20" text-anchor="middle" dominant-baseline="central" opacity="0.35">${escapeXml(e)}</text>`
        )
        .join('');
      return svgTile(cell * emojis.length, glyphs, cell);
    }
    default:
      return 'none';
  }
}

/** First 5 grapheme clusters of the input, whitespace ignored. */
export function extractEmojis(input) {
  if (!input) return [];
  const stripped = String(input).replace(/\s+/g, '');
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return [...segmenter.segment(stripped)].slice(0, 5).map((s) => s.segment);
  }
  return [...stripped].slice(0, 5);
}

function escapeXml(s) {
  return s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/* ------------------------------- themes -------------------------------- */

export const DEFAULT_THEME = {
  preset: 'default',
  darkMode: true,
  // Black, white, and as-needed grays — no built-in accent hue.
  textColor: 'zinc',
  textColorShade: 500,
  bgColor: 'zinc',
  bgColorShade: 950,
  buttonColor: 'zinc',
  buttonColorShade: 500,
  buttonTextColor: 'auto',
  buttonTextColorShade: 500,
  headingShadowColor: 'zinc',
  headingShadowColorShade: 950,
  buttonShadowColor: 'zinc',
  buttonShadowColorShade: 950,
  iconColor: 'auto', // 'auto' follows the surrounding text color
  iconColorShade: 500,
  iconSet: 'duotone-regular',
  headingFont: '',
  bodyFont: '',
  headingShadow: 'none',
  headingCase: 'title',
  bodyCase: 'default',
  buttonStyle: 'default',
  sectionStyle: 'default',
  buttonFill: 'flat',
  buttonShadow: 'none',
  patternApp: { type: 'none', emojis: '' },
  patternSidebar: { type: 'none', emojis: '' },
  patternPlayer: { type: 'none', emojis: '' },
};

export const PRESETS = [
  {
    id: 'default',
    label: 'LocalListener',
    theme: { ...DEFAULT_THEME },
  },
  {
    id: 'nu-bru',
    label: 'Nu Bru',
    theme: {
      darkMode: false,
      textColor: 'stone',
      bgColor: 'amber',
      buttonColor: 'lime',
      iconColor: 'auto',
      iconSet: 'sharp-duotone-solid',
      headingFont: 'Arial Black',
      bodyFont: '',
      headingShadow: 'brutal',
      buttonStyle: 'sharp',
      buttonShadow: 'brutal',
      patternApp: { type: 'pluses', emojis: '' },
      patternSidebar: { type: 'none', emojis: '' },
      patternPlayer: { type: 'none', emojis: '' },
    },
  },
  {
    id: 'swedish-monopoly',
    label: 'Swedish Monopoly',
    theme: {
      darkMode: true,
      textColor: 'zinc',
      bgColor: 'neutral',
      buttonColor: 'green',
      iconColor: 'auto',
      iconSet: 'sharp-duotone-regular',
      headingFont: '',
      bodyFont: '',
      headingShadow: 'none',
      buttonStyle: 'pill',
      buttonShadow: 'none',
    },
  },
  {
    id: 'fruit-megacorp',
    label: 'Fruit Megacorp',
    theme: {
      darkMode: false,
      textColor: 'slate',
      bgColor: 'slate',
      buttonColor: 'sky',
      iconColor: 'auto',
      iconSet: 'duotone-light',
      headingFont: 'Helvetica Neue',
      bodyFont: 'Helvetica Neue',
      headingShadow: 'none',
      buttonStyle: 'rounded',
      buttonShadow: 'shadow',
    },
  },
  {
    id: 'nostalgia-95',
    label: 'Nostalgia 95',
    theme: {
      darkMode: false,
      textColor: 'stone',
      bgColor: 'zinc',
      buttonColor: 'indigo',
      iconColor: 'indigo',
      iconSet: 'duotone-thin',
      headingFont: 'Tahoma',
      bodyFont: 'Tahoma',
      headingShadow: 'shadow',
      buttonStyle: 'sharp',
      buttonShadow: 'heavy',
      patternApp: { type: 'squares', emojis: '' },
    },
  },
  {
    id: 'nostalgia-xp',
    label: 'Nostalgia XP',
    theme: {
      darkMode: false,
      textColor: 'slate',
      bgColor: 'sky',
      buttonColor: 'blue',
      buttonFill: 'gradient',
      iconColor: 'auto',
      iconSet: 'sharp-regular',
      headingFont: 'Tahoma',
      bodyFont: 'Tahoma',
      headingShadow: 'none',
      buttonStyle: 'rounded',
      buttonShadow: 'shadow',
      patternApp: { type: 'none', emojis: '' },
      patternSidebar: { type: 'none', emojis: '' },
      patternPlayer: { type: 'none', emojis: '' },
    },
  },
  {
    id: 'we-have-a-name',
    label: 'We Have A Name',
    theme: {
      darkMode: false,
      textColor: 'neutral',
      bgColor: 'yellow',
      buttonColor: 'yellow',
      iconColor: 'auto',
      iconSet: 'duotone-regular',
      headingFont: 'Helvetica',
      bodyFont: 'Helvetica',
      headingShadow: 'none',
      headingCase: 'lowercase',
      bodyCase: 'lowercase',
      buttonStyle: 'sharp',
      buttonShadow: 'none',
    },
  },
  {
    id: 'cmyk',
    label: 'CMYK',
    theme: {
      darkMode: false,
      textColor: 'gray',
      bgColor: 'gray',
      buttonColor: 'cyan',
      iconColor: 'fuchsia',
      iconSet: 'duotone-regular',
      headingFont: '',
      bodyFont: '',
      headingShadow: 'heavy',
      buttonStyle: 'rounded',
      buttonShadow: 'shadow',
      patternApp: { type: 'dots', emojis: '' },
    },
  },
  {
    id: 'rgb',
    label: 'RGB',
    theme: {
      darkMode: true,
      textColor: 'gray',
      bgColor: 'neutral',
      buttonColor: 'blue',
      iconColor: 'red',
      iconSet: 'sharp-duotone-thin',
      headingFont: '',
      bodyFont: '',
      headingShadow: 'brutal',
      buttonStyle: 'rounded',
      buttonShadow: 'heavy',
      patternApp: { type: 'dots', emojis: '' },
    },
  },
  {
    id: 'terminal',
    label: 'Terminal',
    theme: {
      darkMode: true,
      textColor: 'green',
      bgColor: 'neutral',
      buttonColor: 'green',
      iconColor: 'green',
      iconSet: 'sharp-duotone-regular',
      headingFont: 'Courier New',
      bodyFont: 'Courier New',
      headingShadow: 'none',
      buttonStyle: 'sharp',
      buttonShadow: 'none',
    },
  },
];

/** Resolves a preset id into a full theme object (over the defaults). */
export function presetTheme(id) {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) return structuredClone(DEFAULT_THEME);
  return { ...structuredClone(DEFAULT_THEME), ...structuredClone(preset.theme), preset: id };
}

/* ----------------------------- application ----------------------------- */

export function relativeLuminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const channel = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

/** WCAG 2 contrast ratio between two hex colors, from 1 (none) to 21 (max). */
export function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const SHADE_INDEX = new Map(SHADE_STEPS.map((shade, index) => [shade, index]));
const DEFAULT_SHADE_INDEX = SHADE_INDEX.get(500);

// Minimum contrast each semantic "zinc-*" slot must hold against the surface
// it's typically read on. Slots this app actually uses for running text
// (50-500, plus the derived text-body) target WCAG AA's 4.5:1; slots that
// only ever decorate borders or faint fills relax progressively.
const ZINC_MIN_CONTRAST = { 50: 4.5, 100: 4.5, 200: 4.5, 300: 4.5, 400: 4.5, 500: 4.5, 600: 3, 700: 3, 800: 2, 900: 1.5, 950: 1.2 };

/**
 * Picks the shade of `family` closest to `naiveShade` that reaches
 * `minRatio` contrast against `bgHex`, walking toward the lighter end for
 * dark surfaces and the darker end for light surfaces. Falls back to the
 * most extreme shade in that direction if none clear the bar.
 */
function pickAccessibleShade(family, naiveShade, bgHex, minRatio, dark) {
  const naiveHex = family[naiveShade] ?? family[500];
  if (contrastRatio(naiveHex, bgHex) >= minRatio) return naiveHex;
  const candidates = SHADE_STEPS.filter((s) => (dark ? s <= naiveShade : s >= naiveShade)).sort(
    (a, b) => (dark ? b - a : a - b)
  );
  for (const s of candidates) {
    const hex = family[s];
    if (contrastRatio(hex, bgHex) >= minRatio) return hex;
  }
  return dark ? family[50] : family[950];
}

function normalizeShade(shade, fallback) {
  const numeric = Number(shade);
  return SHADE_INDEX.has(numeric) ? numeric : fallback;
}

function shiftShade(shade, delta) {
  const index = SHADE_INDEX.get(shade) ?? DEFAULT_SHADE_INDEX;
  const nextIndex = Math.max(0, Math.min(SHADE_STEPS.length - 1, index + delta));
  return SHADE_STEPS[nextIndex];
}

function mirrorShade(shade) {
  const mirrored = 1000 - shade;
  return SHADE_INDEX.has(mirrored) ? mirrored : shade;
}

function resolvePaletteColor(palette, family, shade, fallbackFamily, fallbackShade) {
  const resolvedFamily = palette[family] || palette[fallbackFamily];
  const resolvedShade = normalizeShade(shade, fallbackShade);
  return resolvedFamily[resolvedShade] || palette[fallbackFamily][fallbackShade];
}

function shadowValue(kind, colorVar) {
  if (kind === 'shadow') return `0 2px 4px ${colorVar}`;
  if (kind === 'heavy') return `0 3px 6px ${colorVar}, 0 8px 24px ${colorVar}`;
  if (kind === 'brutal') return `3px 3px 0 ${colorVar}`;
  return 'none';
}

/** Whichever of black/white contrasts better against `hex` (for text drawn on top of it). */
function readableOn(hex) {
  const white = contrastRatio(hex, '#ffffff');
  const black = contrastRatio(hex, '#111111');
  return white >= black ? '#ffffff' : '#111111';
}

function systemPrefersDark() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

/** Resolves the theme mode selector into a concrete dark/light choice. */
export function resolveDarkMode(mode, systemDark = systemPrefersDark()) {
  if (mode === 'system') return !!systemDark;
  if (mode === 'dark' || mode === true) return true;
  if (mode === 'light' || mode === false) return false;
  return !!mode;
}

function fontStack(name, fallback) {
  return name ? `"${name.replace(/"/g, '')}", ${fallback}` : fallback;
}

/**
 * Applies a theme by rewriting the CSS custom properties the app's utility
 * classes resolve to. Safe to call repeatedly; unknown values fall back to
 * the defaults.
 */
export function applyTheme(t, root = document.documentElement, systemDark = systemPrefersDark()) {
  const theme = { ...DEFAULT_THEME, ...t };
  const dark = resolveDarkMode(theme.darkMode, systemDark);
  const bg = PALETTE[theme.bgColor] || PALETTE.zinc;
  const text = PALETTE[theme.textColor] || PALETTE.zinc;
  const btn = PALETTE[theme.buttonColor] || PALETTE.emerald;
  const icon = PALETTE[theme.iconColor] || PALETTE.zinc;
  const set = (k, v) => root.style.setProperty(k, v);
  const bgShade = normalizeShade(theme.bgColorShade, DEFAULT_THEME.bgColorShade);
  const buttonShade = normalizeShade(theme.buttonColorShade, DEFAULT_THEME.buttonColorShade);
  const buttonTextShade = normalizeShade(theme.buttonTextColorShade, DEFAULT_THEME.buttonTextColorShade);
  const headingShadowShade = normalizeShade(theme.headingShadowColorShade, DEFAULT_THEME.headingShadowColorShade);
  const buttonShadowShade = normalizeShade(theme.buttonShadowColorShade, DEFAULT_THEME.buttonShadowColorShade);
  const iconShade = normalizeShade(theme.iconColorShade, DEFAULT_THEME.iconColorShade);

  // Surfaces: dark themes use the deep end of the family, light themes the
  // pale end (surface-950 stays "the page background" in both).
  const pageBgShade = dark ? bgShade : mirrorShade(bgShade);
  const surfaceMap = dark
    ? { 950: 0, 900: -1, 800: -2, 700: -3, 600: -4 }
    : { 950: 0, 900: 1, 800: 2, 700: 3, 600: 4 };
  for (const [token, shade] of Object.entries(surfaceMap)) {
    set(`--color-surface-${token}`, bg[shiftShade(pageBgShade, shade)]);
  }

  // Text: components use the zinc scale, so re-point it at the chosen family
  // (mirrored around 500 for light themes).
  const surfaceRef = dark ? bg[900] : bg[100];
  for (const shade of SHADE_STEPS) {
    const mappedShade = dark ? shade : 1000 - shade;
    set(`--color-zinc-${shade}`, text[mappedShade] || text[500]);
  }
  set('--color-zinc-500', pickAccessibleShade(text, dark ? 200 : 800, surfaceRef, 4.5, dark));
  set('--color-text-body', dark ? text[200] || text[500] : text[800] || text[500]);

  // Buttons & highlights share the accent scale. Light themes flip the
  // hover direction (400 ↔ 600) so hovers darken instead of washing out.
  set('--color-accent-400', btn[shiftShade(buttonShade, dark ? -1 : 1)]);
  set('--color-accent-500', btn[buttonShade]);
  set('--color-accent-600', btn[shiftShade(buttonShade, dark ? 1 : -1)]);
  set(
    '--btn-gradient',
    theme.buttonFill === 'gradient'
      ? `linear-gradient(to bottom, ${btn[dark ? 300 : 200]} 0%, ${btn[buttonShade]} 34%, ${btn[dark ? 700 : 600]} 100%)`
      : 'none'
  );
  set(
    '--color-on-accent',
    theme.buttonTextColor === 'auto'
      ? readableOn(btn[buttonShade])
      : resolvePaletteColor(PALETTE, theme.buttonTextColor, buttonTextShade, DEFAULT_THEME.buttonTextColor, DEFAULT_THEME.buttonTextColorShade)
  );

  // Icons
  set(
    '--color-icon',
    theme.iconColor === 'auto'
      ? 'currentColor'
      : icon[dark ? shiftShade(iconShade, -1) : shiftShade(iconShade, 1)]
  );
  root.dataset.iconSet = ICON_SETS.includes(theme.iconSet)
    ? theme.iconSet
    : DEFAULT_THEME.iconSet;

  // Typography & shadows
  set('--font-body', fontStack(theme.bodyFont, 'ui-sans-serif, system-ui, sans-serif'));
  set('--font-heading', fontStack(theme.headingFont, 'var(--font-body)'));
  set(
    '--color-heading-shadow',
    resolvePaletteColor(PALETTE, theme.headingShadowColor, headingShadowShade, DEFAULT_THEME.headingShadowColor, DEFAULT_THEME.headingShadowColorShade)
  );
  set(
    '--color-button-shadow',
    resolvePaletteColor(PALETTE, theme.buttonShadowColor, buttonShadowShade, DEFAULT_THEME.buttonShadowColor, DEFAULT_THEME.buttonShadowColorShade)
  );
  set('--heading-shadow', shadowValue(theme.headingShadow, 'var(--color-heading-shadow)'));
  set('--btn-shadow', shadowValue(theme.buttonShadow, 'var(--color-button-shadow)'));
  set('--heading-case', CASE_TRANSFORM[theme.headingCase] || 'none');
  set('--body-case', CASE_TRANSFORM[theme.bodyCase] || 'none');
  root.dataset.edgeStyle = BUTTON_STYLES.includes(theme.buttonStyle)
    ? theme.buttonStyle
    : 'default';
  root.dataset.btnStyle = root.dataset.edgeStyle;
  root.dataset.sectionStyle = SECTION_EDGE_STYLES.includes(theme.sectionStyle)
    ? theme.sectionStyle
    : 'default';
  root.dataset.btnShadow = SHADOW_OPTIONS.includes(theme.buttonShadow)
    ? theme.buttonShadow
    : 'none';
  root.dataset.btnFill = BUTTON_FILLS.includes(theme.buttonFill) ? theme.buttonFill : 'flat';

  // Background patterns
  set('--pattern-app', patternImage(theme.patternApp));
  set('--pattern-sidebar', patternImage(theme.patternSidebar));
  set('--pattern-player', patternImage(theme.patternPlayer));

  // Keep the browser UI (mobile status bar) in step with the page background.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? bg[950] : bg[50]);
}
