import { describe, it, expect, beforeEach } from 'vitest';
import {
  needsMetadata,
  missingFields,
  suggestFromTitle,
  aiAvailable,
} from '../../src/lib/assistant.js';
import {
  aiProvider,
  anthropicApiKey,
  ollamaUrl,
  remote,
  __resetSettingsForTesting,
} from '../../src/lib/stores/settings.js';

const fullTrack = {
  title: 'Around the World',
  artist: 'Daft Punk',
  album: 'Homework',
  artwork: new Blob(['x'], { type: 'image/webp' }),
};

describe('needsMetadata', () => {
  it('is false for a fully-labeled track', () => {
    expect(needsMetadata(fullTrack)).toBe(false);
  });

  it('is true when any field is missing', () => {
    expect(needsMetadata({ ...fullTrack, artist: '' })).toBe(true);
    expect(needsMetadata({ ...fullTrack, album: '  ' })).toBe(true);
    expect(needsMetadata({ ...fullTrack, artwork: null })).toBe(true);
  });

  it('is silenced by metadataComplete', () => {
    expect(needsMetadata({ ...fullTrack, artist: '', metadataComplete: true })).toBe(false);
  });

  it('an otherwise-complete track with an unverified AI-guessed title still needs attention', () => {
    expect(needsMetadata({ ...fullTrack, titleGuessed: true })).toBe(true);
  });

  it('metadataComplete overrides an unverified AI-guessed title too', () => {
    expect(needsMetadata({ ...fullTrack, titleGuessed: true, metadataComplete: true })).toBe(false);
  });
});

describe('missingFields', () => {
  it('lists exactly what is missing', () => {
    expect(missingFields({ title: 'x', artist: '', album: '', artwork: null })).toEqual([
      'artist',
      'album',
      'artwork',
    ]);
  });

  it('flags an AI-guessed title as unverified rather than missing', () => {
    expect(missingFields({ ...fullTrack, titleGuessed: true })).toEqual(['title (unverified)']);
  });
});

describe('suggestFromTitle', () => {
  it('splits "Artist - Title"', () => {
    expect(suggestFromTitle('Daft Punk - Around the World')).toEqual({
      artist: 'Daft Punk',
      title: 'Around the World',
    });
  });

  it('strips leading track numbers and underscores', () => {
    expect(suggestFromTitle('03 - Daft_Punk - Around_the_World')).toEqual({
      artist: 'Daft Punk',
      title: 'Around the World',
    });
  });

  it('treats three parts as Artist - Album - Title', () => {
    expect(suggestFromTitle('Daft Punk - Homework - Around the World')).toEqual({
      artist: 'Daft Punk',
      album: 'Homework',
      title: 'Around the World',
    });
  });

  it('strips a stray file extension', () => {
    expect(suggestFromTitle('Around the World.mp3')).toEqual({ title: 'Around the World' });
  });

  it('falls back to a cleaned title when there is no separator', () => {
    expect(suggestFromTitle('01 around_the_world')).toEqual({ title: 'around the world' });
  });
});

describe('aiAvailable', () => {
  beforeEach(() => __resetSettingsForTesting());

  it('anthropic provider needs a non-empty key', () => {
    aiProvider.set('anthropic');
    expect(aiAvailable()).toBe(false);
    anthropicApiKey.set('  ');
    expect(aiAvailable()).toBe(false);
    anthropicApiKey.set('sk-ant-test');
    expect(aiAvailable()).toBe(true);
  });

  it('ollama provider needs a non-empty url', () => {
    aiProvider.set('ollama');
    ollamaUrl.set('');
    expect(aiAvailable()).toBe(false);
    ollamaUrl.set('http://localhost:11434');
    expect(aiAvailable()).toBe(true);
  });

  it('remote provider needs the backend enabled with a base URL', () => {
    aiProvider.set('remote');
    expect(aiAvailable()).toBe(false);
    remote.set({ enabled: true, baseUrl: '', apiToken: '' });
    expect(aiAvailable()).toBe(false);
    remote.set({ enabled: true, baseUrl: 'http://localhost:8090', apiToken: '' });
    expect(aiAvailable()).toBe(true);
    remote.set({ enabled: false, baseUrl: 'http://localhost:8090', apiToken: '' });
    expect(aiAvailable()).toBe(false);
  });

  it('unknown provider values are not available', () => {
    aiProvider.set('smoke-signals');
    expect(aiAvailable()).toBe(false);
  });
});
