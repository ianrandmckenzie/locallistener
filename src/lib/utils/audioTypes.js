/**
 * Audio formats accepted for upload and folder scanning. Scoped to formats
 * an HTML5 <audio> element can plausibly play across modern browsers —
 * codec support still varies (e.g. FLAC/OGG in older Safari), so playback
 * failures are handled gracefully rather than pre-validated here.
 */
export const AUDIO_EXTENSIONS = [
  'mp3',
  'wav',
  'ogg',
  'oga',
  'opus',
  'weba',
  'webm',
  'm4a',
  'm4b',
  'mp4',
  'aac',
  'flac',
];

export const AUDIO_MIME_PREFIXES = ['audio/'];

/** Value for an <input type="file" accept="..."> covering every supported extension. */
export const AUDIO_ACCEPT = AUDIO_EXTENSIONS.map((ext) => `.${ext}`)
  .concat('audio/*')
  .join(',');

const EXTENSION_RE = new RegExp(`\\.(${AUDIO_EXTENSIONS.join('|')})$`, 'i');

export function isAudioFileName(name) {
  return EXTENSION_RE.test(name);
}

export function isAudioFile(file) {
  return file.type.startsWith('audio/') || isAudioFileName(file.name);
}
