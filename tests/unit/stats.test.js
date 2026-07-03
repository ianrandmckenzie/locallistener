import { describe, it, expect } from 'vitest';
import { formatListenDuration, aggregateByField, totalStats } from '../../src/lib/utils/stats.js';

describe('formatListenDuration', () => {
  it('formats seconds, minutes, and hours', () => {
    expect(formatListenDuration(0)).toBe('0s');
    expect(formatListenDuration(45)).toBe('45s');
    expect(formatListenDuration(59.6)).toBe('1m'); // rounds up into the next unit
    expect(formatListenDuration(300)).toBe('5m');
    expect(formatListenDuration(3600)).toBe('1h');
    expect(formatListenDuration(4320)).toBe('1h 12m');
  });

  it('handles invalid input', () => {
    expect(formatListenDuration(NaN)).toBe('0s');
    expect(formatListenDuration(-5)).toBe('0s');
    expect(formatListenDuration(undefined)).toBe('0s');
  });
});

describe('aggregateByField', () => {
  const tracks = [
    { artist: 'Aphex Twin', album: 'Selected Ambient Works', playCount: 3, listenSeconds: 300 },
    { artist: 'Aphex Twin', album: 'Drukqs', playCount: 1, listenSeconds: 100 },
    { artist: 'Boards of Canada', album: 'Geogaddi', playCount: 5, listenSeconds: 600 },
    { artist: '', album: '', playCount: 0, listenSeconds: 0 },
  ];

  it('groups by artist, summing counts and time', () => {
    const result = aggregateByField(tracks, 'artist');
    const aphex = result.find((r) => r.name === 'Aphex Twin');
    expect(aphex).toEqual({
      name: 'Aphex Twin',
      trackCount: 2,
      playCount: 4,
      listenSeconds: 400,
    });
  });

  it('sorts descending by total listening time', () => {
    const result = aggregateByField(tracks, 'artist');
    expect(result[0].name).toBe('Boards of Canada');
  });

  it('groups blank/missing values under Unknown', () => {
    const result = aggregateByField(tracks, 'artist');
    const unknown = result.find((r) => r.name === 'Unknown');
    expect(unknown.trackCount).toBe(1);
  });

  it('treats missing playCount/listenSeconds as zero', () => {
    const result = aggregateByField([{ artist: 'X' }], 'artist');
    expect(result[0]).toEqual({ name: 'X', trackCount: 1, playCount: 0, listenSeconds: 0 });
  });
});

describe('totalStats', () => {
  it('sums play count and listening time across tracks', () => {
    const tracks = [
      { playCount: 2, listenSeconds: 30 },
      { playCount: 5, listenSeconds: 70 },
      {},
    ];
    expect(totalStats(tracks)).toEqual({ playCount: 7, listenSeconds: 100 });
  });

  it('returns zeros for an empty list', () => {
    expect(totalStats([])).toEqual({ playCount: 0, listenSeconds: 0 });
  });
});
