import { describe, it, expect } from 'vitest';
import { formatTime, parseTimestamp, currentMixEntry } from '../../src/lib/utils/time.js';

describe('formatTime', () => {
  it('formats sub-hour durations as M:SS', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(59)).toBe('0:59');
    expect(formatTime(61)).toBe('1:01');
    expect(formatTime(600)).toBe('10:00');
  });

  it('formats hour-plus durations as H:MM:SS', () => {
    expect(formatTime(3600)).toBe('1:00:00');
    expect(formatTime(3661)).toBe('1:01:01');
    expect(formatTime(7325)).toBe('2:02:05');
  });

  it('handles invalid input safely', () => {
    expect(formatTime(NaN)).toBe('0:00');
    expect(formatTime(-5)).toBe('0:00');
    expect(formatTime(Infinity)).toBe('0:00');
  });
});

describe('parseTimestamp', () => {
  it('parses MM:SS', () => {
    expect(parseTimestamp('0:00')).toBe(0);
    expect(parseTimestamp('3:45')).toBe(225);
    expect(parseTimestamp('59:59')).toBe(3599);
  });

  it('parses HH:MM:SS', () => {
    expect(parseTimestamp('1:00:00')).toBe(3600);
    expect(parseTimestamp('2:30:15')).toBe(9015);
  });

  it('tolerates surrounding whitespace', () => {
    expect(parseTimestamp(' 1:30 ')).toBe(90);
  });

  it('rejects invalid input', () => {
    expect(parseTimestamp('')).toBeNull();
    expect(parseTimestamp('90')).toBeNull();
    expect(parseTimestamp('1:60')).toBeNull();
    expect(parseTimestamp('1:2:3:4')).toBeNull();
    expect(parseTimestamp('a:bc')).toBeNull();
    expect(parseTimestamp('-1:30')).toBeNull();
    expect(parseTimestamp(null)).toBeNull();
    expect(parseTimestamp(42)).toBeNull();
  });
});

describe('currentMixEntry', () => {
  const timestamps = [
    { songName: 'Intro', artist: 'A', timeInSeconds: 0 },
    { songName: 'Second', artist: 'B', timeInSeconds: 120 },
    { songName: 'Third', artist: 'C', timeInSeconds: 300 },
  ];

  it('returns the entry at or before the playback position', () => {
    expect(currentMixEntry(timestamps, 0).songName).toBe('Intro');
    expect(currentMixEntry(timestamps, 119).songName).toBe('Intro');
    expect(currentMixEntry(timestamps, 120).songName).toBe('Second');
    expect(currentMixEntry(timestamps, 9999).songName).toBe('Third');
  });

  it('returns null before the first entry or with no timestamps', () => {
    const late = [{ songName: 'X', artist: 'Y', timeInSeconds: 60 }];
    expect(currentMixEntry(late, 30)).toBeNull();
    expect(currentMixEntry([], 30)).toBeNull();
    expect(currentMixEntry(undefined, 30)).toBeNull();
  });

  it('does not depend on input order', () => {
    const shuffled = [timestamps[2], timestamps[0], timestamps[1]];
    expect(currentMixEntry(shuffled, 150).songName).toBe('Second');
  });
});
