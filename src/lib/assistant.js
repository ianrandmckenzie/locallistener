import { derived } from 'svelte/store';
import { tracks } from './stores/library.js';
import { aiComplete, aiAvailable } from './ai/provider.js';
import { isPodcastTrack } from './utils/libraryKinds.js';

export { aiAvailable };

/**
 * The metadata assistant: finds tracks that are missing metadata and
 * produces suggestions to fill the gaps — locally by parsing the title
 * (which starts life as the uploaded filename), or via whichever AI
 * provider is configured (see lib/ai/provider.js).
 */

/**
 * True when a track still needs metadata and hasn't been marked complete.
 * A track whose title was only an unverified AI guess (see
 * `aiGuessTrackTitle`, used by bulk album labeling) still counts as
 * needing attention until the user confirms or edits it.
 */
export function needsMetadata(track) {
  if (track.metadataComplete) return false;
  if (isPodcastTrack(track)) return false;
  if (track.titleGuessed) return true;
  return (
    !track.title?.trim() ||
    !track.artist?.trim() ||
    !track.album?.trim() ||
    !track.artwork
  );
}

/** Which specific pieces are missing, for display. */
export function missingFields(track) {
  const missing = [];
  if (!track.title?.trim()) missing.push('title');
  else if (track.titleGuessed) missing.push('title (unverified)');
  if (!track.artist?.trim()) missing.push('artist');
  if (!track.album?.trim()) missing.push('album');
  if (!track.artwork) missing.push('artwork');
  return missing;
}

/** Tracks the assistant view should offer to help with. */
export const incompleteTracks = derived(tracks, ($tracks) =>
  $tracks.filter(needsMetadata)
);

/* ----------------------------- local parsing ---------------------------- */

/**
 * Best-effort metadata from a title that is probably a filename, e.g.
 * "03 - Daft Punk - Around the World (Remastered)" or "Artist_-_Title".
 * Returns only the fields it is reasonably confident about.
 */
export function suggestFromTitle(rawTitle) {
  let s = String(rawTitle || '')
    .replace(/\.[a-z0-9]{2,4}$/i, '') // stray extension
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Leading track numbers: "03 - ", "03. ", "03 "
  s = s.replace(/^\d{1,3}\s*[-.]\s*/, '').replace(/^\d{1,3}\s+(?=\D)/, '');

  const suggestion = {};
  const parts = s.split(/\s+-\s+/);
  if (parts.length >= 2) {
    suggestion.artist = parts[0].trim();
    suggestion.title = parts.slice(1).join(' - ').trim();
    // "Artist - Album - Title" is a common 3-part layout
    if (parts.length >= 3) {
      suggestion.album = parts[1].trim();
      suggestion.title = parts.slice(2).join(' - ').trim();
    }
  } else if (s) {
    suggestion.title = s;
  }
  return suggestion;
}

/* --------------------------- AI metadata suggest ------------------------- */

const METADATA_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Song title, cleaned of track numbers and file naming noise. Empty string if unknown.' },
    artist: { type: 'string', description: 'Artist name. Empty string if unknown.' },
    album: { type: 'string', description: 'Album name. Empty string if unknown.' },
    supportLink: { type: 'string', description: 'A donation or purchase link for the artist or release, or empty string if unknown or unavailable.' },
  },
  required: ['title', 'artist', 'album', 'supportLink'],
  additionalProperties: false,
};

function knownFacts(track) {
  return [
    `Current title (often the original filename): ${JSON.stringify(track.title || '')}`,
    `Known artist: ${JSON.stringify(track.artist || '')}`,
    `Known album: ${JSON.stringify(track.album || '')}`,
    `Paid: ${track.paid ? 'yes' : 'no'}`,
    `Current support link: ${JSON.stringify(track.supportLink || '')}`,
    `Duration: ${Math.round(track.duration || 0)} seconds`,
    track.type === 'mix' ? 'This is a DJ mix / continuous set.' : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function normalizeSuggestion(parsed) {
  return {
    title: typeof parsed?.title === 'string' ? parsed.title : '',
    artist: typeof parsed?.artist === 'string' ? parsed.artist : '',
    album: typeof parsed?.album === 'string' ? parsed.album : '',
    supportLink: typeof parsed?.supportLink === 'string' ? parsed.supportLink : '',
  };
}

/**
 * Asks the currently selected AI provider to infer title/artist/album.
 * @returns {Promise<{title: string, artist: string, album: string}>}
 */
export async function aiSuggestTrackMetadata(track) {
  const prompt =
    'You are labeling a music library. Infer the most likely song title, artist, and album for this audio track from the information below. Clean up filename artifacts (track numbers, underscores, extensions). If the track is not marked paid and you have web search skill enabled, also try to find a legitimate donation or purchase link for the artist or release. Use an empty string for anything you cannot determine with reasonable confidence. Never invent placeholder values.\n\n' +
    knownFacts(track);
  return normalizeSuggestion(await aiComplete(prompt, METADATA_SCHEMA));
}

/**
 * One suggestion for a track: AI when available, local parsing otherwise.
 * Never overwrites fields the track already has.
 */
export async function suggestTrackMetadata(track) {
  const base = suggestFromTitle(track.title);
  let suggestion = base;
  if (aiAvailable()) {
    const ai = await aiSuggestTrackMetadata(track);
    suggestion = {
      title: ai.title || base.title || '',
      artist: ai.artist || base.artist || '',
      album: ai.album || base.album || '',
      supportLink: ai.supportLink || '',
    };
  }
  return {
    title: track.title?.trim() ? track.title : suggestion.title || track.title,
    artist: track.artist?.trim() ? track.artist : suggestion.artist || '',
    album: track.album?.trim() ? track.album : suggestion.album || '',
    supportLink: track.supportLink?.trim()
      ? track.supportLink
      : track.paid
        ? ''
        : suggestion.supportLink || '',
  };
}

/* ----------------------------- bulk assistance --------------------------- */

const TITLE_GUESS_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Best-guess song title. Empty string if you cannot make a reasonable guess.' },
  },
  required: ['title'],
  additionalProperties: false,
};

/**
 * Guesses a single track's song title given the artist/album (usually
 * user-supplied for a whole album at once) plus its position and any
 * freeform context. Callers should treat the result as unverified — this
 * is a guess, not a lookup.
 * @param {{ title: string, duration: number }} track
 * @param {{ artist?: string, album?: string, context?: string, position?: number, total?: number }} info
 * @returns {Promise<string>} the guessed title, or '' if unknown
 */
export async function aiGuessTrackTitle(track, info = {}) {
  const parts = [
    'You are helping label a music album where the track titles are missing or generic (e.g. "Track 3"). Guess the most likely song title for ONE track from the album, using the album/artist and the track\'s position in the tracklist. If you are not reasonably confident, return an empty string rather than inventing a title.',
    info.artist ? `Album artist: ${info.artist}` : '',
    info.album ? `Album title: ${info.album}` : '',
    info.position ? `This is track ${info.position}${info.total ? ` of ${info.total}` : ''}.` : '',
    `Current (likely placeholder) title: ${JSON.stringify(track.title || '')}`,
    `Duration: ${Math.round(track.duration || 0)} seconds`,
    info.context ? `Additional context from the user: ${info.context}` : '',
  ].filter(Boolean);
  const result = await aiComplete(parts.join('\n'), TITLE_GUESS_SCHEMA);
  return typeof result?.title === 'string' ? result.title.trim() : '';
}

/* ------------------------------ tracklist AI ------------------------------ */

const TRACKLIST_SCHEMA = {
  type: 'object',
  properties: {
    entries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          timeInSeconds: { type: 'integer', description: 'Timestamp in seconds from the start of the mix.' },
          songName: { type: 'string' },
          artist: { type: 'string', description: 'Empty string if not stated.' },
        },
        required: ['timeInSeconds', 'songName', 'artist'],
        additionalProperties: false,
      },
    },
  },
  required: ['entries'],
  additionalProperties: false,
};

/**
 * Asks the configured AI provider to extract a mix tracklist (timestamp,
 * song, artist) from arbitrary pasted text — liner notes, a forum post, a
 * YouTube description, anything reasonably messy. Use this when the local
 * regex parser (`parseTracklistText` in utils/tracklist.js) doesn't get a
 * clean result.
 * @returns {Promise<Array<{songName: string, artist: string, timeInSeconds: number}>>}
 */
export async function aiParseTracklist(text) {
  const prompt =
    'Extract a DJ mix / continuous-set tracklist from the text below. Each line typically has a timestamp and a song (often "Artist - Title"), but formatting varies. Convert every timestamp to whole seconds from the start of the mix. If the artist is not stated for an entry, use an empty string. Skip lines that are not tracklist entries.\n\n' +
    text;
  const result = await aiComplete(prompt, TRACKLIST_SCHEMA, { maxTokens: 4096 });
  const entries = Array.isArray(result?.entries) ? result.entries : [];
  return entries
    .map((e) => ({
      songName: typeof e.songName === 'string' ? e.songName.trim() : '',
      artist: typeof e.artist === 'string' ? e.artist.trim() : '',
      timeInSeconds: Number.isFinite(e.timeInSeconds) ? Math.max(0, Math.round(e.timeInSeconds)) : 0,
    }))
    .filter((e) => e.songName);
}
