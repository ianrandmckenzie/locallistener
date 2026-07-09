import { describe, it, expect } from 'vitest';
import {
  PALETTE,
  COLOR_FAMILIES,
  COLOR_SHADES,
  NO_SHADE_COLOR_FAMILIES,
  PRESETS,
  DEFAULT_THEME,
  HEADING_CASES,
  BODY_CASES,
  hasColorShade,
  normalizeTheme,
  resolveThemeColors,
  presetTheme,
  patternImage,
  extractEmojis,
  applyTheme,
  resolveDarkMode,
  contrastRatio,
  relativeLuminance,
} from '../../src/lib/theme.js';
import { buildThemeExport, readThemeFile, THEME_FILE_VERSION } from '../../src/lib/themeExport.js';

describe('palette', () => {
  it('every family has a full shade scale', () => {
    for (const family of COLOR_FAMILIES) {
      for (const shade of COLOR_SHADES) {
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
      expect(theme.themeName).toBe(preset.label);
    }
  });

  it('loads preset records from JSON files', () => {
    for (const preset of PRESETS) {
      expect(typeof preset.id).toBe('string');
      expect(typeof preset.label).toBe('string');
      expect(preset.theme).toBeTypeOf('object');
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

  it('includes plain black and white families without shades', () => {
    expect(NO_SHADE_COLOR_FAMILIES).toEqual(['black', 'white']);
    expect(hasColorShade('black')).toBe(false);
    expect(hasColorShade('white')).toBe(false);
    expect(hasColorShade('zinc')).toBe(true);
  });
});

describe('explicit color themes', () => {
  it('prefers explicit per-mode colors and falls back to the flat theme fields', () => {
    const theme = normalizeTheme({
      ...DEFAULT_THEME,
      darkMode: false,
      textColor: 'stone',
      bgColor: 'amber',
      borderColor: 'black',
      buttonColor: 'rose',
      colors: {
        light: {
          textColor: 'white',
          borderColor: 'white',
          buttonColor: 'black',
        },
      },
    });

    expect(theme.textColor).toBe('white');
    expect(theme.borderColor).toBe('white');
    expect(theme.buttonColor).toBe('black');
    expect(theme.bgColor).toBe('amber');
    expect(resolveThemeColors(theme, false)).toEqual({
      textColor: 'white',
      borderColor: 'white',
      buttonColor: 'black',
    });
  });

  it('preserves explicit colors through theme export and import', async () => {
    const theme = normalizeTheme({
      ...DEFAULT_THEME,
      darkMode: true,
      textColor: 'zinc',
      bgColor: 'neutral',
      borderColor: 'auto',
      buttonColor: 'blue',
      iconColor: 'auto',
      colors: {
        dark: {
          textColor: 'black',
          bgColor: 'white',
          borderColor: 'black',
          buttonColor: 'black',
          iconColor: 'white',
        },
        light: {
          textColor: 'white',
          bgColor: 'black',
          borderColor: 'white',
          buttonColor: 'white',
          iconColor: 'black',
        },
      },
    });

    const exported = buildThemeExport(theme, { label: 'Explicit Colors' });
    expect(exported.version).toBe(THEME_FILE_VERSION);
    expect(exported.label).toBe('Explicit Colors');
    expect(exported.id).toMatch(/^explicit-colors-[a-z0-9]{6,8}$/);
    expect(exported.theme.colors.dark.textColor).toBe('black');
    expect(exported.theme.colors.dark.borderColor).toBe('black');
    expect(exported.theme.colors.light.buttonColor).toBe('white');

    const file = new File([JSON.stringify(exported)], 'theme.json', { type: 'application/json' });
    const imported = await readThemeFile(file);

    expect(imported.preview).toMatch(/^data:image\/(png|svg\+xml)/);
    expect(imported.id).toBe(exported.id);
    expect(imported.label).toBe('Explicit Colors');
    expect(imported.theme.themeName).toBe('Explicit Colors');
    expect(imported.theme.colors.dark.bgColor).toBe('white');
    expect(imported.theme.colors.light.borderColor).toBe('white');
    expect(imported.theme.colors.light.iconColor).toBe('black');
    expect(imported.theme.borderColor).toBe('black');
    expect(imported.theme.textColor).toBe('black');
    expect(imported.theme.bgColor).toBe('white');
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
    expect(svg).toContain('rgba(0,0,0,0.2)');
  });

  it('uses a light overlay for emoji and rosette tiles in light mode', () => {
    const emojiSvg = decodeURIComponent(
      patternImage({ type: 'emoji', emojis: '🎧' }, 1, 1, false).slice('url("data:image/svg+xml,'.length, -2)
    );
    const rosetteSvg = decodeURIComponent(
      patternImage({ type: 'rosette' }, 1, 1, false).slice('url("data:image/svg+xml,'.length, -2)
    );
    expect(emojiSvg).toContain('rgba(255,255,255,0.2)');
    expect(rosetteSvg).toContain('rgba(255,255,255,0.2)');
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
    // zinc-500 is nudged toward a lighter shade of the family here since the
    // naive zinc[500] pick doesn't clear the 4.5:1 contrast bar against this
    // theme's surface — see the accessibility-correction tests below.
    expect(Object.values(PALETTE.zinc)).toContain(root.style.getPropertyValue('--color-zinc-500'));
  });

  it('mirrors the scales for light themes', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, darkMode: false, bgColor: 'amber', textColor: 'stone' }, root);
    // Page background becomes the pale end of the family…
    expect(root.style.getPropertyValue('--color-surface-950')).toBe(PALETTE.amber[50]);
    // …and light text shades become dark ones.
    expect(root.style.getPropertyValue('--color-zinc-200')).toBe(PALETTE.stone[800]);
  });

  it('respects system mode when provided a dark or light preference', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, darkMode: 'system', bgColor: 'emerald', textColor: 'zinc' }, root, true);
    expect(root.style.getPropertyValue('--color-surface-950')).toBe(PALETTE.emerald[950]);

    applyTheme({ ...DEFAULT_THEME, darkMode: 'system', bgColor: 'emerald', textColor: 'zinc' }, root, false);
    expect(root.style.getPropertyValue('--color-surface-950')).toBe(PALETTE.emerald[50]);
  });

  it('treats string and boolean darkMode values the same way', () => {
    expect(resolveDarkMode('dark', false)).toBe(true);
    expect(resolveDarkMode('light', true)).toBe(false);
    expect(resolveDarkMode(true, false)).toBe(true);
    expect(resolveDarkMode(false, true)).toBe(false);
  });

  it('picks a readable on-accent text color', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, buttonColor: 'yellow' }, root);
    expect(root.style.getPropertyValue('--color-on-accent')).toBe('#111111');
    applyTheme({ ...DEFAULT_THEME, buttonColor: 'indigo' }, root);
    expect(root.style.getPropertyValue('--color-on-accent')).toBe('#ffffff');
  });

  it('respects explicit shade selections when resolving theme colors', () => {
    const root = document.createElement('div');
    applyTheme(
      {
        ...DEFAULT_THEME,
        bgColor: 'amber',
        bgColorShade: 700,
        buttonColor: 'rose',
        buttonColorShade: 800,
        buttonTextColor: 'emerald',
        buttonTextColorShade: 200,
        headingShadow: 'shadow',
        buttonShadow: 'brutal',
        headingShadowColor: 'blue',
        headingShadowColorShade: 300,
        buttonShadowColor: 'purple',
        buttonShadowColorShade: 700,
        iconColor: 'blue',
        iconColorShade: 200,
      },
      root
    );
    expect(root.style.getPropertyValue('--color-surface-950')).toBe(PALETTE.amber[700]);
    expect(root.style.getPropertyValue('--color-surface-900')).toBe(PALETTE.amber[600]);
    expect(root.style.getPropertyValue('--color-accent-500')).toBe(PALETTE.rose[800]);
    expect(root.style.getPropertyValue('--color-accent-400')).toBe(PALETTE.rose[700]);
    expect(root.style.getPropertyValue('--color-accent-600')).toBe(PALETTE.rose[900]);
    expect(root.style.getPropertyValue('--color-on-accent')).toBe(PALETTE.emerald[200]);
    expect(root.style.getPropertyValue('--color-heading-shadow')).toBe(PALETTE.blue[300]);
    expect(root.style.getPropertyValue('--color-button-shadow')).toBe(PALETTE.purple[700]);
    expect(root.style.getPropertyValue('--heading-shadow')).toContain('var(--color-heading-shadow)');
    expect(root.style.getPropertyValue('--btn-shadow')).toContain('var(--color-button-shadow)');
    expect(root.style.getPropertyValue('--color-icon')).toBe(PALETTE.blue[100]);
  });

  it('maps border color families and shades independently from the surface color', () => {
    const root = document.createElement('div');
    applyTheme(
      {
        ...DEFAULT_THEME,
        darkMode: false,
        bgColor: 'amber',
        borderColor: 'blue',
        borderColorShade: 300,
      },
      root
    );
    expect(root.style.getPropertyValue('--color-border-600')).toBe(PALETTE.blue[700]);
    expect(root.style.getPropertyValue('--color-border-700')).toBe(PALETTE.blue[600]);
    expect(root.style.getPropertyValue('--color-border-800')).toBe(PALETTE.blue[500]);
  });

  it('applies button style and shadows via data attributes and variables', () => {
    const root = document.createElement('div');
    applyTheme(
      {
        ...DEFAULT_THEME,
        buttonStyle: 'pill',
        sectionStyle: 'extra-rounded',
        buttonShadow: 'brutal',
        headingShadow: 'shadow',
      },
      root
    );
    expect(root.dataset.edgeStyle).toBe('pill');
    expect(root.dataset.btnStyle).toBe('pill');
    expect(root.dataset.sectionStyle).toBe('extra-rounded');
    expect(root.dataset.btnShadow).toBe('brutal');
    expect(root.style.getPropertyValue('--btn-shadow')).toContain('3px 3px 0');
    expect(root.style.getPropertyValue('--heading-shadow')).toContain('var(--color-heading-shadow)');
  });

  it('shifts the zinc scale when text color shade changes', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, textColor: 'blue', textColorShade: 200 }, root);
    const lightShade = root.style.getPropertyValue('--color-zinc-200');
    applyTheme({ ...DEFAULT_THEME, textColor: 'blue', textColorShade: 800 }, root);
    const darkShade = root.style.getPropertyValue('--color-zinc-200');
    expect(lightShade).not.toBe(darkShade);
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

  it('sets heading/body case CSS variables', () => {
    const root = document.createElement('div');
    applyTheme({ ...DEFAULT_THEME, headingCase: 'uppercase', bodyCase: 'lowercase' }, root);
    expect(root.style.getPropertyValue('--heading-case')).toBe('uppercase');
    expect(root.style.getPropertyValue('--body-case')).toBe('lowercase');

    applyTheme({ ...DEFAULT_THEME, headingCase: 'title', bodyCase: 'default' }, root);
    expect(root.style.getPropertyValue('--heading-case')).toBe('none');
    expect(root.style.getPropertyValue('--body-case')).toBe('none');
  });

  it('every preset keeps body text and muted text at WCAG AA contrast (4.5:1) against its surface, in both dark and light', () => {
    for (const preset of PRESETS) {
      for (const darkMode of [true, false]) {
        const root = document.createElement('div');
        applyTheme({ ...presetTheme(preset.id), darkMode }, root);
        // --color-surface-900 always resolves to applyTheme's own surfaceRef
        // (bg[900] dark / bg[100] light) — see the surfaceMap in theme.js.
        const surfaceRef = root.style.getPropertyValue('--color-surface-900');
        const textBody = root.style.getPropertyValue('--color-text-body');
        const zinc500 = root.style.getPropertyValue('--color-zinc-500');
        const label = `${preset.id} (${darkMode ? 'dark' : 'light'})`;
        expect(contrastRatio(textBody, surfaceRef), `${label} text-body`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(zinc500, surfaceRef), `${label} zinc-500`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('every preset picks whichever of black/white contrasts best against its button color', () => {
    for (const preset of PRESETS) {
      const root = document.createElement('div');
      applyTheme(presetTheme(preset.id), root);
      const accent500 = root.style.getPropertyValue('--color-accent-500');
      const onAccent = root.style.getPropertyValue('--color-on-accent');
      const theme = presetTheme(preset.id);
      if (theme.buttonTextColor !== 'auto') continue;
      const best = Math.max(contrastRatio('#ffffff', accent500), contrastRatio('#111111', accent500));
      expect(contrastRatio(onAccent, accent500), preset.id).toBeCloseTo(best, 5);
    }
  });
});

describe('contrastRatio / relativeLuminance', () => {
  it('black vs white is the maximum ratio', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });

  it('a color against itself is 1', () => {
    expect(contrastRatio('#3366ff', '#3366ff')).toBeCloseTo(1, 5);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#112233', '#eeddcc')).toBeCloseTo(contrastRatio('#eeddcc', '#112233'), 10);
  });

  it('black has zero relative luminance and white has one', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
  });
});

describe('heading/body case', () => {
  it('exposes the three options for each, with the "no-op" one first', () => {
    expect(HEADING_CASES).toEqual(['title', 'uppercase', 'lowercase']);
    expect(BODY_CASES).toEqual(['default', 'uppercase', 'lowercase']);
  });

  it('defaults to no forced transform', () => {
    expect(DEFAULT_THEME.headingCase).toBe('title');
    expect(DEFAULT_THEME.bodyCase).toBe('default');
  });

  it('"name absent©" is lowercase for both heading and body', () => {
    const theme = presetTheme('name-absent');
    expect(theme.headingCase).toBe('lowercase');
    expect(theme.bodyCase).toBe('lowercase');
  });
});

describe('default LocalListener theme', () => {
  it('defines sensible defaults for the new color controls', () => {
    expect(DEFAULT_THEME.textColor).toBe('zinc');
    expect(DEFAULT_THEME.bgColor).toBe('zinc');
    expect(DEFAULT_THEME.borderColor).toBe('auto');
    expect(DEFAULT_THEME.buttonColor).toBe('zinc');
    expect(DEFAULT_THEME.textColorShade).toBe(500);
    expect(DEFAULT_THEME.bgColorShade).toBe(950);
    expect(DEFAULT_THEME.borderColorShade).toBe(500);
    expect(DEFAULT_THEME.buttonColorShade).toBe(500);
    expect(DEFAULT_THEME.buttonTextColor).toBe('auto');
    expect(DEFAULT_THEME.headingShadowColor).toBe('zinc');
    expect(DEFAULT_THEME.buttonShadowColor).toBe('zinc');
  });
});
