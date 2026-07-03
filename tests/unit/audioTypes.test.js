import { describe, it, expect } from 'vitest';
import { isAudioFileName, isAudioFile, AUDIO_ACCEPT } from '../../src/lib/utils/audioTypes.js';

describe('isAudioFileName', () => {
  it('accepts every supported extension, case-insensitively', () => {
    for (const ext of ['mp3', 'WAV', 'ogg', 'Oga', 'opus', 'weba', 'webm', 'm4a', 'MP4', 'aac', 'flac']) {
      expect(isAudioFileName(`track.${ext}`)).toBe(true);
    }
  });

  it('rejects non-audio extensions', () => {
    expect(isAudioFileName('cover.jpg')).toBe(false);
    expect(isAudioFileName('notes.txt')).toBe(false);
    expect(isAudioFileName('archive.zip')).toBe(false);
    expect(isAudioFileName('noextension')).toBe(false);
  });
});

describe('isAudioFile', () => {
  it('accepts by MIME type even with an unusual extension', () => {
    expect(isAudioFile(new File(['x'], 'track', { type: 'audio/flac' }))).toBe(true);
  });

  it('accepts by extension when the MIME type is empty (some OS/browser combos)', () => {
    expect(isAudioFile(new File(['x'], 'track.flac', { type: '' }))).toBe(true);
  });

  it('rejects files that are neither audio MIME nor a known extension', () => {
    expect(isAudioFile(new File(['x'], 'photo.png', { type: 'image/png' }))).toBe(false);
  });
});

describe('AUDIO_ACCEPT', () => {
  it('lists every extension plus a wildcard MIME fallback', () => {
    expect(AUDIO_ACCEPT).toContain('.mp3');
    expect(AUDIO_ACCEPT).toContain('.flac');
    expect(AUDIO_ACCEPT).toContain('audio/*');
  });
});
