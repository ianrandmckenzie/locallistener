import { parseBlob } from 'music-metadata-browser';
import { probeDurationFromBlob } from '../storage/probe.js';

function cleanText(value) {
  return String(value || '').trim();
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
  };

  try {
    const metadata = await parseBlob(file, { duration: true });
    const common = metadata.common || {};
    return {
      title: cleanText(common.title) || fallback.title,
      artist: cleanText(common.artist),
      album: cleanText(common.album),
      duration: Number.isFinite(metadata.format?.duration)
        ? Math.max(0, Math.round(metadata.format.duration))
        : fallback.duration,
    };
  } catch {
    return fallback;
  }
}
