import { describe, it, expect } from 'vitest';
import { parseTracklistText } from '../../src/lib/utils/tracklist.js';

describe('parseTracklistText', () => {
  it('parses "MM:SS Artist - Song" lines', () => {
    const text = '00:00 Daft Punk - Around the World\n03:45 Justice - Genesis';
    expect(parseTracklistText(text)).toEqual([
      { songName: 'Around the World', artist: 'Daft Punk', timeInSeconds: 0 },
      { songName: 'Genesis', artist: 'Justice', timeInSeconds: 225 },
    ]);
  });

  it('parses timestamps wrapped in brackets or parens', () => {
    const text = '[00:00] Artist - Song\n(03:45) Artist2 - Song2';
    expect(parseTracklistText(text)).toEqual([
      { songName: 'Song', artist: 'Artist', timeInSeconds: 0 },
      { songName: 'Song2', artist: 'Artist2', timeInSeconds: 225 },
    ]);
  });

  it('parses HH:MM:SS timestamps', () => {
    const text = '1:02:03 Artist - Song';
    expect(parseTracklistText(text)).toEqual([
      { songName: 'Song', artist: 'Artist', timeInSeconds: 3723 },
    ]);
  });

  it('strips leading track numbers', () => {
    const text = '1. 00:00 Artist - Song\n2) 01:00 Artist - Song2\n#3 02:00 Artist - Song3';
    expect(parseTracklistText(text)).toEqual([
      { songName: 'Song', artist: 'Artist', timeInSeconds: 0 },
      { songName: 'Song2', artist: 'Artist', timeInSeconds: 60 },
      { songName: 'Song3', artist: 'Artist', timeInSeconds: 120 },
    ]);
  });

  it('treats a line with no " - " separator as song-only, empty artist', () => {
    const text = '00:00 Around the World';
    expect(parseTracklistText(text)).toEqual([
      { songName: 'Around the World', artist: '', timeInSeconds: 0 },
    ]);
  });

  it('skips lines without a recognizable timestamp', () => {
    const text = 'Tracklist:\n00:00 Artist - Song\nThanks for listening!';
    expect(parseTracklistText(text)).toEqual([
      { songName: 'Song', artist: 'Artist', timeInSeconds: 0 },
    ]);
  });

  it('sorts entries by timestamp regardless of input order', () => {
    const text = '05:00 Artist - Third\n00:00 Artist - First\n02:00 Artist - Second';
    expect(parseTracklistText(text).map((e) => e.songName)).toEqual(['First', 'Second', 'Third']);
  });

  it('returns an empty array for blank or garbage input', () => {
    expect(parseTracklistText('')).toEqual([]);
    expect(parseTracklistText('no timestamps here at all')).toEqual([]);
    expect(parseTracklistText(null)).toEqual([]);
  });
});
