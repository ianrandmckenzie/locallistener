import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('music-metadata-browser', () => ({
  parseBlob: vi.fn(),
}));

vi.mock('../../src/lib/storage/probe.js', () => ({
  probeDurationFromBlob: vi.fn(async () => 321),
}));

import { parseBlob } from 'music-metadata-browser';
import { readAudioMetadata } from '../../src/lib/utils/audioMetadata.js';

beforeEach(() => {
  parseBlob.mockReset();
});

describe('readAudioMetadata', () => {
  it('uses embedded tags when available', async () => {
    parseBlob.mockResolvedValue({
      common: { title: 'Tagged Title', artist: 'Tagged Artist', album: 'Tagged Album' },
      format: { duration: 123.4 },
    });

    const file = new File(['audio'], 'podcast-episode.mp3', { type: 'audio/mpeg' });
    await expect(readAudioMetadata(file)).resolves.toEqual({
      title: 'Tagged Title',
      artist: 'Tagged Artist',
      album: 'Tagged Album',
      duration: 123,
    });
  });

  it('falls back to the filename when tags are missing', async () => {
    parseBlob.mockRejectedValue(new Error('no tags'));

    const file = new File(['audio'], '01 - Demo Track.mp3', { type: 'audio/mpeg' });
    await expect(readAudioMetadata(file)).resolves.toMatchObject({
      title: '01 - Demo Track',
      artist: '',
      album: '',
      duration: 321,
    });
  });
});
