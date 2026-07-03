import { parseTimestamp } from './time.js';

/**
 * Parses pasted tracklist text into mix timestamp entries, so a DJ mix
 * doesn't require manually typing/copy-pasting each row. Handles common
 * shapes people paste from liner notes, forum posts, or video descriptions:
 *
 *   00:00 Artist - Song
 *   00:00 - Artist - Song
 *   [00:00] Artist - Song
 *   1. 00:00 Artist - Song
 *   00:00:00 Artist - Song
 *
 * Lines with no recognizable timestamp are skipped. Lines with a timestamp
 * but no " - " separator become a song name with an empty artist.
 *
 * @returns {Array<{songName: string, artist: string, timeInSeconds: number}>}
 */
export function parseTracklistText(text) {
  const timestampPattern = /\(?\[?(\d{1,2}:)?\d{1,2}:\d{2}\)?\]?/;
  const entries = [];

  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const match = line.match(timestampPattern);
    if (!match) continue;

    const timeInSeconds = parseTimestamp(match[0].replace(/[[\]()]/g, ''));
    if (timeInSeconds === null) continue;

    let rest = (line.slice(0, match.index) + ' ' + line.slice(match.index + match[0].length)).trim();
    // Strip leading track numbers ("1.", "01)", "#3") and stray separators.
    rest = rest
      .replace(/^#?\d{1,3}[.):]?\s+/, '')
      .replace(/^[-–—:.\s]+/, '')
      .replace(/[-–—:.\s]+$/, '')
      .trim();
    if (!rest) continue;

    const parts = rest.split(/\s+[-–—]\s+/);
    let songName = rest;
    let artist = '';
    if (parts.length >= 2) {
      artist = parts[0].trim();
      songName = parts.slice(1).join(' - ').trim();
    }
    if (!songName) continue;

    entries.push({ songName, artist, timeInSeconds });
  }

  return entries.sort((a, b) => a.timeInSeconds - b.timeInSeconds);
}
