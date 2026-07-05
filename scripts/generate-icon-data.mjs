import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(rootDir, 'public', 'icons');
const outputDir = path.join(rootDir, 'src', 'lib', 'generated');
const outputFile = path.join(outputDir, 'iconSvgs.js');

async function readIconSet(setName) {
  const setDir = path.join(sourceDir, setName);
  const entries = await readdir(setDir, { withFileTypes: true });
  const icons = {};

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.svg')) continue;
    const iconName = entry.name.slice(0, -4);
    const raw = await readFile(path.join(setDir, entry.name), 'utf8');
    icons[iconName] = raw.replace('<svg ', '<svg fill="currentColor" ');
  }

  return icons;
}

const iconSets = await readdir(sourceDir, { withFileTypes: true });
const payload = {};

for (const entry of iconSets) {
  if (!entry.isDirectory()) continue;
  payload[entry.name] = await readIconSet(entry.name);
}

await mkdir(outputDir, { recursive: true });
await writeFile(
  outputFile,
  `export const ICON_SVGS = ${JSON.stringify(payload, null, 2)};\n`
);
