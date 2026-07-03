import { describe, it, expect } from 'vitest';
import {
  PALETTE,
  COLOR_FAMILIES,
  PRESETS,
  DEFAULT_THEME,
  presetTheme,
  patternImage,
  extractEmojis,
  applyTheme,
} from '../../src/lib/theme.js';

describe('palette', () => {
  it('every family has a full shade scale', () => {
    for (const family of COLOR_FAMILIES) {
      for (const shade of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) {
        expect(PALETTE[family][shade], `${family}-${shade}`).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });
});

describe('presets', () => {
  it('resolve into complete theme objects', () => {
    for (const preset of PRESETS) {
      const theme = presetTheme(preset.id);
      for (const key of Object.keys(DEFAULT_THEME)) {
        expect(theme, `${preset.id}.${key}`).toHaveProperty(key);
      }
      expect(theme.preset).toBe(preset.id);
    }
  });

  it('unknown preset falls back to the default theme', () => {
    expect(presetTheme('nope')).toEqual(DEFAULT_THEME);
  });

  it('preset colors reference real palette families', () => {
    for (const preset of PRESETS) {
      const theme = presetTheme(preset.id);
      for (const key of ['textColor', 'bgColor', 'buttonColor']) {
        expect(COLOR_FAMILIES, `${preset.id}.${key}=${theme[key]}`).toContain(theme[key]);
      }
      if (theme.iconColor !== 'auto') {
        expect(COLOR_FAMILIES).toContain(theme.iconColor);
      }
    }
  });
});

describe('patternImage', () => {
  it('returns none for no pattern', () => {
    expect(patternImage(undefined)).toBe('none');
    expect(patternImage({ type: 'none' })).toBe('none');
  });

  it('produces an SVG data URI for each shape', () => {
    for (const type of ['dots', 'rosette', 'squares', 'diamonds', 'pluses', 'minuses', 'plusminus']) {
      expect(patternImage({ type })).toMatch(/^url\("data:image\/svg\+xml,/);
    }
  });

  it('tiles emojis and caps at five', () => {
    const uri = patternImage({ type: 'emoji', emojis: '🎧🎵🎸🥁🎹🎺🎻' });
    const svg = decodeURIComponent(uri.slice('url("data:image/svg+xml,'.length, -2));
    expect((svg.match(/<text/g) || []).length).toBe(5);
  });

  it('emoji pattern without emojis is none', () => {
    expect(patternImage({ type: 'emoji', emojis: '' })).toBe('none');
  });

  it('escapes XML-sensitive characters in emoji input', () => {
    const uri = patternImage({ type: 'emoji', emojis: '<&>' });
    const svg = decodeURIComponent(uri.slice('url("data:image/svg+xml,'.length, -2));
    expect(svg).toContain('&#60;'); // escaped "<"
    expect(svg).not.toContain('><&'); // no raw markup injected into the tile
  });
});

describe('extractEmojis', () => {
  it('keeps at most five graphemes and strips whitespace', () => {
    expect(extractEmojis('🎧 🎵 🎸 🥁 🎹 🎺')).toEqual(['🎧', '🎵', '🎸', '🥁', '🎹']);
  });

  it('handles empty input', () => {
    expect(extractEmojis('')).toEqual([]);
    expect(extractEmojis(null)).toEqual([]);
  });
});

describe('applyTheme', () => {
  it('sets surface, text, and accent variables on the root element', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, bgColor: 'slate', buttonColor: 'rose' }, root);
    expect(root.style.getPropertyValue('--color-surface-950')).toBe(PALETTE.slate[950]);
    expect(root.style.getPropertyValue('--color-accent-500')).toBe(PALETTE.rose[500]);
    expect(root.style.getPropertyValue('--color-zinc-500')).toBe(PALETTE.zinc[500]);
  });

  it('mirrors the scales for light themes', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, darkMode: false, bgColor: 'amber', textColor: 'stone' }, root);
    // Page background becomes the pale end of the family…
    expect(root.style.getPropertyValue('--color-surface-950')).toBe(PALETTE.amber[50]);
    // …and light text shades become dark ones.
    expect(root.style.getPropertyValue('--color-zinc-200')).toBe(PALETTE.stone[800]);
  });

  it('picks a readable on-accent text color', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, buttonColor: 'yellow' }, root);
    expect(root.style.getPropertyValue('--color-on-accent')).toBe('#111111');
    applyTheme({ ...DEFAULT_THEME, buttonColor: 'indigo' }, root);
    expect(root.style.getPropertyValue('--color-on-accent')).toBe('#ffffff');
  });

  it('applies button style and shadows via data attributes and variables', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, buttonStyle: 'pill', buttonShadow: 'brutal', headingShadow: 'shadow' }, root);
    expect(root.dataset.btnStyle).toBe('pill');
    expect(root.dataset.btnShadow).toBe('brutal');
    expect(root.style.getPropertyValue('--btn-shadow')).toContain('3px 3px 0');
    expect(root.style.getPropertyValue('--heading-shadow')).toContain('rgba');
  });

  it('sets pattern variables per region', () => {
    const root = document.createElement('div');
    applyTheme(
      {
        ...DEFAULT_THEME,
        patternApp: { type: 'dots', emojis: '' },
        patternSidebar: { type: 'none', emojis: '' },
        patternPlayer: { type: 'emoji', emojis: '🎧' },
      },
      root
    );
    expect(root.style.getPropertyValue('--pattern-app')).toMatch(/^url\(/);
    expect(root.style.getPropertyValue('--pattern-sidebar')).toBe('none');
    expect(root.style.getPropertyValue('--pattern-player')).toMatch(/^url\(/);
  });
});
