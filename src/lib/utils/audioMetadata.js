import { Buffer as BufferPolyfill } from 'buffer';
import { parseBlob, parseBuffer } from 'music-metadata-browser';
import { probeDurationFromBlob } from '../storage/probe.js';

if (typeof globalThis.Buffer === 'undefined') {
  globalThis.Buffer = BufferPolyfill;
}

function cleanText(value) {
  return String(value || '').trim();
}

function pictureToBlob(picture) {
  if (!picture?.data) return null;
  return new Blob([picture.data], { type: picture.format || 'image/jpeg' });
}

async function parseMetadataFromBytes(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return parseBuffer(bytes, { mimeType: file.type, size: file.size, path: file.name }, {
    duration: true,
  });
}

function titleFromName(name) {
  return cleanText(name).replace(/\.[^.]+$/, '') || 'Untitled';
}

async function safeDuration(file) {
  try {
    return await probeDurationFromBlob(file);
  } catch {
    return 0;
  }
}

/** Best-effort audio metadata extraction for uploads and folder imports. */
export async function readAudioMetadata(file) {
  const fallback = {
    title: titleFromName(file?.name),
    artist: '',
    album: '',
    duration: await safeDuration(file),
    artwork: null,
  };

  try {
    const metadata = await parseBlob(file, { duration: true });
    const common = metadata.common || {};
    const artwork = Array.isArray(common.picture)
      ? pictureToBlob(common.picture[0])
      : null;
    return {
      title: cleanText(common.title) || fallback.title,
      artist: cleanText(common.artist),
      album: cleanText(common.album),
      duration: Number.isFinite(metadata.format?.duration)
        ? Math.max(0, Math.round(metadata.format.duration))
        : fallback.duration,
      artwork,
    };
  } catch {
    try {
      const metadata = await parseMetadataFromBytes(file);
      const common = metadata.common || {};
      const artwork = Array.isArray(common.picture)
        ? pictureToBlob(common.picture[0])
        : null;
      return {
        title: cleanText(common.title) || fallback.title,
        artist: cleanText(common.artist),
        album: cleanText(common.album),
        duration: Number.isFinite(metadata.format?.duration)
          ? Math.max(0, Math.round(metadata.format.duration))
          : fallback.duration,
        artwork,
      };
    } catch {
      return fallback;
    }
  }
}
