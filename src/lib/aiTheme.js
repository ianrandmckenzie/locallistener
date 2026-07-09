import { aiComplete } from './ai/provider.js';
import {
  DEFAULT_THEME,
  COLOR_FAMILIES,
  COLOR_SHADES,
  ICON_SETS,
  BUTTON_FILLS,
  BUTTON_STYLES,
  SECTION_EDGE_STYLES,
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
    textColorShade: { type: 'integer', enum: COLOR_SHADES },
    bgColor: { type: 'string', enum: COLOR_FAMILIES },
    bgColorShade: { type: 'integer', enum: COLOR_SHADES },
    borderColor: { type: 'string', enum: ['auto', ...COLOR_FAMILIES] },
    borderColorShade: { type: 'integer', enum: COLOR_SHADES },
    buttonColor: { type: 'string', enum: COLOR_FAMILIES },
    buttonColorShade: { type: 'integer', enum: COLOR_SHADES },
    buttonFill: { type: 'string', enum: BUTTON_FILLS },
    buttonTextColor: { type: 'string', enum: ['auto', ...COLOR_FAMILIES] },
    buttonTextColorShade: { type: 'integer', enum: COLOR_SHADES },
    headingShadowColor: { type: 'string', enum: COLOR_FAMILIES },
    headingShadowColorShade: { type: 'integer', enum: COLOR_SHADES },
    buttonShadowColor: { type: 'string', enum: COLOR_FAMILIES },
    buttonShadowColorShade: { type: 'integer', enum: COLOR_SHADES },
    iconColor: { type: 'string', enum: ['auto', ...COLOR_FAMILIES] },
    iconColorShade: { type: 'integer', enum: COLOR_SHADES },
    iconSet: { type: 'string', enum: ICON_SETS },
    headingFont: { type: 'string', description: 'A real, commonly installed font family name, or "" for system default.' },
    bodyFont: { type: 'string', description: 'A real, commonly installed font family name, or "" for system default.' },
    headingShadow: { type: 'string', enum: SHADOW_OPTIONS },
    buttonShadow: { type: 'string', enum: SHADOW_OPTIONS },
    headingCase: { type: 'string', enum: HEADING_CASES },
    bodyCase: { type: 'string', enum: BODY_CASES },
    buttonStyle: { type: 'string', enum: BUTTON_STYLES },
    sectionStyle: { type: 'string', enum: SECTION_EDGE_STYLES },
    patternAppType: { type: 'string', enum: PATTERN_TYPES },
    patternSidebarType: { type: 'string', enum: PATTERN_TYPES },
    patternPlayerType: { type: 'string', enum: PATTERN_TYPES },
  },
  required: [
    'themeName', 'darkMode', 'textColor', 'textColorShade', 'bgColor', 'bgColorShade',
    'borderColor', 'borderColorShade', 'buttonColor', 'buttonColorShade', 'buttonFill', 'buttonTextColor', 'buttonTextColorShade',
    'headingShadowColor', 'headingShadowColorShade', 'buttonShadowColor', 'buttonShadowColorShade',
    'iconColor', 'iconColorShade', 'iconSet', 'headingFont', 'bodyFont', 'headingShadow',
    'buttonShadow', 'headingCase', 'bodyCase', 'buttonStyle', 'patternAppType',
    'sectionStyle', 'patternAppType', 'patternSidebarType', 'patternPlayerType',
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
    textColorShade: enumOr(r.textColorShade, COLOR_SHADES, DEFAULT_THEME.textColorShade),
    bgColor: enumOr(r.bgColor, COLOR_FAMILIES, DEFAULT_THEME.bgColor),
    bgColorShade: enumOr(r.bgColorShade, COLOR_SHADES, DEFAULT_THEME.bgColorShade),
    borderColor: r.borderColor === 'auto' ? 'auto' : enumOr(r.borderColor, COLOR_FAMILIES, DEFAULT_THEME.borderColor),
    borderColorShade: enumOr(r.borderColorShade, COLOR_SHADES, DEFAULT_THEME.borderColorShade),
    buttonColor: enumOr(r.buttonColor, COLOR_FAMILIES, DEFAULT_THEME.buttonColor),
    buttonColorShade: enumOr(r.buttonColorShade, COLOR_SHADES, DEFAULT_THEME.buttonColorShade),
    buttonFill: enumOr(r.buttonFill, BUTTON_FILLS, DEFAULT_THEME.buttonFill),
    buttonTextColor: r.buttonTextColor === 'auto' ? 'auto' : enumOr(r.buttonTextColor, COLOR_FAMILIES, DEFAULT_THEME.buttonTextColor),
    buttonTextColorShade: enumOr(r.buttonTextColorShade, COLOR_SHADES, DEFAULT_THEME.buttonTextColorShade),
    headingShadowColor: enumOr(r.headingShadowColor, COLOR_FAMILIES, DEFAULT_THEME.headingShadowColor),
    headingShadowColorShade: enumOr(r.headingShadowColorShade, COLOR_SHADES, DEFAULT_THEME.headingShadowColorShade),
    buttonShadowColor: enumOr(r.buttonShadowColor, COLOR_FAMILIES, DEFAULT_THEME.buttonShadowColor),
    buttonShadowColorShade: enumOr(r.buttonShadowColorShade, COLOR_SHADES, DEFAULT_THEME.buttonShadowColorShade),
    iconColor: r.iconColor === 'auto' ? 'auto' : enumOr(r.iconColor, COLOR_FAMILIES, 'auto'),
    iconColorShade: enumOr(r.iconColorShade, COLOR_SHADES, DEFAULT_THEME.iconColorShade),
    iconSet: enumOr(r.iconSet, ICON_SETS, DEFAULT_THEME.iconSet),
    headingFont: typeof r.headingFont === 'string' ? r.headingFont.trim() : '',
    bodyFont: typeof r.bodyFont === 'string' ? r.bodyFont.trim() : '',
    headingShadow: enumOr(r.headingShadow, SHADOW_OPTIONS, 'none'),
    buttonShadow: enumOr(r.buttonShadow, SHADOW_OPTIONS, 'none'),
    headingCase: enumOr(r.headingCase, HEADING_CASES, 'title'),
    bodyCase: enumOr(r.bodyCase, BODY_CASES, 'default'),
    buttonStyle: enumOr(r.buttonStyle, BUTTON_STYLES, 'default'),
    sectionStyle: enumOr(r.sectionStyle, SECTION_EDGE_STYLES, 'default'),
    patternApp: { type: enumOr(r.patternAppType, PATTERN_TYPES, 'none'), emojis: '' },
    patternSidebar: { type: enumOr(r.patternSidebarType, PATTERN_TYPES, 'none'), emojis: '' },
    patternPlayer: { type: enumOr(r.patternPlayerType, PATTERN_TYPES, 'none'), emojis: '' },
  };
}
