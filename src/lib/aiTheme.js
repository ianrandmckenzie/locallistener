import { aiComplete } from './ai/provider.js';
import {
  DEFAULT_THEME,
  COLOR_FAMILIES,
  ICON_SETS,
  BUTTON_STYLES,
  SHADOW_OPTIONS,
  PATTERN_TYPES,
  HEADING_CASES,
  BODY_CASES,
} from './theme.js';

/** JSON Schema the AI must fill in — every field maps 1:1 to a theme.js option. */
const THEME_SCHEMA = {
  type: 'object',
  properties: {
    themeName: { type: 'string', description: 'A short, fun name for this theme.' },
    darkMode: { type: 'boolean' },
    textColor: { type: 'string', enum: COLOR_FAMILIES },
    bgColor: { type: 'string', enum: COLOR_FAMILIES },
    buttonColor: { type: 'string', enum: COLOR_FAMILIES },
    iconColor: { type: 'string', enum: ['auto', ...COLOR_FAMILIES] },
    iconSet: { type: 'string', enum: ICON_SETS },
    headingFont: { type: 'string', description: 'A real, commonly installed font family name, or "" for system default.' },
    bodyFont: { type: 'string', description: 'A real, commonly installed font family name, or "" for system default.' },
    headingShadow: { type: 'string', enum: SHADOW_OPTIONS },
    buttonShadow: { type: 'string', enum: SHADOW_OPTIONS },
    headingCase: { type: 'string', enum: HEADING_CASES },
    bodyCase: { type: 'string', enum: BODY_CASES },
    buttonStyle: { type: 'string', enum: BUTTON_STYLES },
    patternAppType: { type: 'string', enum: PATTERN_TYPES },
    patternSidebarType: { type: 'string', enum: PATTERN_TYPES },
    patternPlayerType: { type: 'string', enum: PATTERN_TYPES },
  },
  required: [
    'themeName', 'darkMode', 'textColor', 'bgColor', 'buttonColor', 'iconColor', 'iconSet',
    'headingFont', 'bodyFont', 'headingShadow', 'buttonShadow', 'headingCase', 'bodyCase',
    'buttonStyle', 'patternAppType', 'patternSidebarType', 'patternPlayerType',
  ],
  additionalProperties: false,
};

function enumOr(value, options, fallback) {
  return options.includes(value) ? value : fallback;
}

/**
 * Asks the configured AI provider to design a full LocalListener theme from a
 * free-text description (e.g. "cyberpunk neon nightclub"). The result is
 * always a complete, valid theme object — unrecognized values fall back to
 * the corresponding default rather than producing a broken theme.
 */
export async function aiGenerateTheme(description) {
  const prompt =
    'You are a UI theme designer for a local music player app called LocalListener. Design a complete theme matching the description below, choosing only from the enumerated options in the schema — pick the closest Tailwind CSS color family rather than inventing new color names. Make bold, cohesive choices that clearly express the description; use background patterns and shadows sparingly, only when they suit the vibe. Font names must be real, commonly available font families, or an empty string for the system default.\n\n' +
    `Description: ${description}`;

  const r = await aiComplete(prompt, THEME_SCHEMA, { maxTokens: 1024 });

  return {
    ...structuredClone(DEFAULT_THEME),
    preset: 'custom',
    themeName: typeof r.themeName === 'string' && r.themeName.trim() ? r.themeName.trim() : 'AI theme',
    darkMode: !!r.darkMode,
    textColor: enumOr(r.textColor, COLOR_FAMILIES, DEFAULT_THEME.textColor),
    bgColor: enumOr(r.bgColor, COLOR_FAMILIES, DEFAULT_THEME.bgColor),
    buttonColor: enumOr(r.buttonColor, COLOR_FAMILIES, DEFAULT_THEME.buttonColor),
    iconColor: r.iconColor === 'auto' ? 'auto' : enumOr(r.iconColor, COLOR_FAMILIES, 'auto'),
    iconSet: enumOr(r.iconSet, ICON_SETS, DEFAULT_THEME.iconSet),
    headingFont: typeof r.headingFont === 'string' ? r.headingFont.trim() : '',
    bodyFont: typeof r.bodyFont === 'string' ? r.bodyFont.trim() : '',
    headingShadow: enumOr(r.headingShadow, SHADOW_OPTIONS, 'none'),
    buttonShadow: enumOr(r.buttonShadow, SHADOW_OPTIONS, 'none'),
    headingCase: enumOr(r.headingCase, HEADING_CASES, 'title'),
    bodyCase: enumOr(r.bodyCase, BODY_CASES, 'default'),
    buttonStyle: enumOr(r.buttonStyle, BUTTON_STYLES, 'default'),
    patternApp: { type: enumOr(r.patternAppType, PATTERN_TYPES, 'none'), emojis: '' },
    patternSidebar: { type: enumOr(r.patternSidebarType, PATTERN_TYPES, 'none'), emojis: '' },
    patternPlayer: { type: enumOr(r.patternPlayerType, PATTERN_TYPES, 'none'), emojis: '' },
  };
}
