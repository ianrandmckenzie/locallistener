import { DEFAULT_THEME, applyTheme, normalizeTheme } from './theme.js';

/**
 * Sharing themes as a single file: bundles the theme JSON with a small
 * rendered preview thumbnail (a mockup of the app's own UI, not a real
 * screenshot) so the person importing it — or looking at it again later —
 * can tell what it looks like without applying it first.
 */

export const THEME_FILE_FORMAT = 'localplayer-theme';
export const THEME_FILE_VERSION = 4;

function slugifyThemeLabel(label) {
  return String(label || 'theme')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'theme';
}

export function generateThemeId(label) {
  const slug = slugifyThemeLabel(label);
  const suffix = globalThis.crypto?.randomUUID?.().slice(0, 8) || Math.random().toString(36).slice(2, 8);
  return `${slug}-${suffix}`;
}

/**
 * Resolves the CSS custom properties a theme would produce, without
 * touching the live page — applies the theme to a detached probe element
 * and reads the computed values back off it.
 */
function themeToColors(theme) {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;overflow:hidden;';
  document.body.appendChild(probe);

  // applyTheme also nudges the mobile theme-color meta tag as a side
  // effect; restore it afterwards so previewing a theme doesn't leave the
  // real page's status-bar color mismatched.
  const metaEl = document.querySelector('meta[name="theme-color"]');
  const originalMeta = metaEl?.getAttribute('content');

  applyTheme(theme, probe);
  const cs = getComputedStyle(probe);
  const pick = (name) => cs.getPropertyValue(name).trim();
  const colors = {
    surface950: pick('--color-surface-950') || '#09090b',
    surface900: pick('--color-surface-900') || '#101013',
    border700: pick('--color-border-700') || pick('--color-surface-700') || '#232329',
    zinc500: pick('--color-zinc-500') || '#71717a',
    textBody: pick('--color-text-body') || '#e4e4e7',
    accent500: pick('--color-accent-500') || '#71717a',
    onAccent: pick('--color-on-accent') || '#ffffff',
  };

  document.body.removeChild(probe);
  if (metaEl && originalMeta != null) metaEl.setAttribute('content', originalMeta);
  return colors;
}

function svgPreviewDataUrl(theme, colors, width, height) {
  const bodyFont = theme.bodyFont ? theme.bodyFont.replace(/"/g, '') : 'sans-serif';
  const headingFont = theme.headingFont ? theme.headingFont.replace(/"/g, '') : 'sans-serif';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="100%" height="100%" fill="${colors.surface950}"/>
      <rect x="0" y="0" width="${Math.round(width * 0.28)}" height="${height}" fill="${colors.surface900}"/>
      <rect x="${Math.round(width * 0.28) + 24}" y="86" width="${width - Math.round(width * 0.28) - 48}" height="52" rx="${theme.sectionStyle === 'sharp' ? 0 : theme.sectionStyle === 'rounded' ? 8 : theme.sectionStyle === 'extra-rounded' ? 24 : 10}" fill="${colors.surface900}"/>
      <text x="${Math.round(width * 0.28) + 24}" y="26" fill="${colors.textBody}" font-family="${headingFont}, sans-serif" font-size="22" font-weight="700">${theme.headingCase === 'uppercase' ? 'LOCALLISTENER' : theme.headingCase === 'lowercase' ? 'locallistener' : 'LocalListener'}</text>
      <text x="${Math.round(width * 0.28) + 24}" y="54" fill="${colors.zinc500}" font-family="${bodyFont}, sans-serif" font-size="13">${theme.bodyCase === 'uppercase' ? 'LIBRARY — 12 TRACKS' : theme.bodyCase === 'lowercase' ? 'library — 12 tracks' : 'Library — 12 tracks'}</text>
      <circle cx="${Math.round(width * 0.28) + 26}" cy="112" r="16" fill="${colors.accent500}"/>
      <text x="${Math.round(width * 0.28) + 52}" y="102" fill="${colors.textBody}" font-family="${bodyFont}, sans-serif" font-size="14">${theme.bodyCase === 'uppercase' ? 'AROUND THE WORLD' : theme.bodyCase === 'lowercase' ? 'around the world' : 'Around the World'}</text>
      <text x="${Math.round(width * 0.28) + 52}" y="122" fill="${colors.zinc500}" font-family="${bodyFont}, sans-serif" font-size="11">${theme.bodyCase === 'uppercase' ? 'DAFT PUNK · HOMEWORK' : theme.bodyCase === 'lowercase' ? 'daft punk · homework' : 'Daft Punk · Homework'}</text>
    </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function applyCase(text, mode) {
  if (mode === 'uppercase') return text.toUpperCase();
  if (mode === 'lowercase') return text.toLowerCase();
  return text;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function sectionRadius(style) {
  if (style === 'sharp') return 0;
  if (style === 'rounded') return 8;
  if (style === 'extra-rounded') return 24;
  return 10;
}

/** Renders a mockup of the app's UI colored/shaped per `theme`, as a PNG data URL. */
export function renderThemePreviewDataUrl(theme, { width = 480, height = 280 } = {}) {
  const t = { ...DEFAULT_THEME, ...theme };
  const c = themeToColors(t);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  let ctx;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return svgPreviewDataUrl(t, c, width, height);

  ctx.fillStyle = c.surface950;
  ctx.fillRect(0, 0, width, height);

  const sidebarW = Math.round(width * 0.28);
  ctx.fillStyle = c.surface900;
  ctx.fillRect(0, 0, sidebarW, height);
  ctx.strokeStyle = c.border700;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, sidebarW - 1, height - 1);
  ctx.fillStyle = c.zinc500;
  for (let i = 0; i < 3; i++) {
    roundRect(ctx, 16, 20 + i * 28, sidebarW - 32, 14, 4);
    ctx.fill();
  }

  const headingFont = t.headingFont ? `"${t.headingFont.replace(/"/g, '')}", ` : '';
  const bodyFont = t.bodyFont ? `"${t.bodyFont.replace(/"/g, '')}", ` : '';

  ctx.textBaseline = 'top';
  ctx.fillStyle = c.textBody;
  ctx.font = `bold 22px ${headingFont}sans-serif`;
  ctx.fillText(applyCase('LocalListener', t.headingCase), sidebarW + 24, 22);

  ctx.fillStyle = c.zinc500;
  ctx.font = `13px ${bodyFont}sans-serif`;
  ctx.fillText(applyCase('Library — 12 tracks', t.bodyCase), sidebarW + 24, 54);

  const cardX = sidebarW + 24;
  const cardY = 86;
  const cardW = width - sidebarW - 48;
  const cardH = 52;
  ctx.fillStyle = c.surface900;
  roundRect(ctx, cardX, cardY, cardW, cardH, sectionRadius(t.sectionStyle));
  ctx.fill();
  ctx.strokeStyle = c.border700;
  ctx.lineWidth = 1;
  ctx.stroke();

  const cx = cardX + 26;
  const cy = cardY + cardH / 2;
  const r = 16;
  if (t.buttonFill === 'gradient') {
    const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    grad.addColorStop(0, c.accent500);
    grad.addColorStop(1, c.onAccent);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = c.accent500;
  }
  if (t.buttonStyle === 'sharp') {
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = c.onAccent;
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy - 7);
  ctx.lineTo(cx - 5, cy + 7);
  ctx.lineTo(cx + 8, cy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = c.textBody;
  ctx.font = `14px ${bodyFont}sans-serif`;
  ctx.fillText(applyCase('Around the World', t.bodyCase), cx + 26, cardY + 10);
  ctx.fillStyle = c.zinc500;
  ctx.font = `11px ${bodyFont}sans-serif`;
  ctx.fillText(applyCase('Daft Punk · Homework', t.bodyCase), cx + 26, cardY + 30);

  return canvas.toDataURL('image/png');
}

/** Bundles a theme + its rendered preview into the exportable JSON shape. */
export function buildThemeExport(theme, { label } = {}) {
  const normalizedTheme = normalizeTheme({ ...structuredClone(DEFAULT_THEME), ...theme });
  const resolvedLabel = typeof label === 'string' && label.trim() ? label.trim() : 'Custom theme';
  return {
    format: THEME_FILE_FORMAT,
    version: THEME_FILE_VERSION,
    exportedAt: new Date().toISOString(),
    id: generateThemeId(resolvedLabel),
    label: resolvedLabel,
    theme: normalizedTheme,
    preview: renderThemePreviewDataUrl(normalizedTheme),
  };
}

/** Triggers a browser download of `theme` as a shareable .json file. */
export function downloadThemeFile(theme, options = {}) {
  const payload = buildThemeExport(theme, options);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `localplayer-theme-${payload.id}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Reads and validates a theme file. Returns the theme merged over the
 * defaults (so older exports missing newer fields still work) plus its
 * preview thumbnail, without applying anything.
 */
export async function readThemeFile(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('Not a valid theme file (bad JSON).');
  }
  if (data?.format !== THEME_FILE_FORMAT || typeof data.theme !== 'object' || !data.theme) {
    throw new Error('Not a LocalListener theme file.');
  }
  const label = typeof data.label === 'string' && data.label.trim() ? data.label.trim() : 'Imported theme';
  return {
    id: typeof data.id === 'string' && data.id.trim() ? data.id.trim() : generateThemeId(label),
    label,
    theme: normalizeTheme({ ...structuredClone(DEFAULT_THEME), ...data.theme, preset: 'custom', themeName: label }),
    preview: typeof data.preview === 'string' ? data.preview : null,
  };
}
