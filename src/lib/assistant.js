import { get } from 'svelte/store';
import { derived } from 'svelte/store';
import { tracks } from './stores/library.js';
import { anthropicApiKey, aiProvider, ollamaUrl, ollamaModel } from './stores/settings.js';
import { remoteEnabled, aiSuggestTrackMetadata as remoteAiSuggest } from './remote.js';

/**
 * The metadata assistant: finds tracks that are missing metadata and
 * produces suggestions to fill the gaps — locally by parsing the title
 * (which starts life as the uploaded filename), or via an AI provider:
 *
 *   'anthropic' — the Claude API, called directly from this browser with a
 *                 user-supplied key (Settings → Assistant)
 *   'ollama'    — a locally hosted Ollama server, no key needed
 *   'remote'    — the third-party backend configured in Settings → Advanced,
 *                 which owns its own AI credentials server-side
 */

/** True when a track still needs metadata and hasn't been marked complete. */
export function needsMetadata(track) {
  if (track.metadataComplete) return false;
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

/* ------------------------------ AI providers ----------------------------- */

const METADATA_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Song title, cleaned of track numbers and file naming noise. Empty string if unknown.' },
    artist: { type: 'string', description: 'Artist name. Empty string if unknown.' },
    album: { type: 'string', description: 'Album name. Empty string if unknown.' },
  },
  required: ['title', 'artist', 'album'],
  additionalProperties: false,
};

function knownFacts(track) {
  return [
    `Current title (often the original filename): ${JSON.stringify(track.title || '')}`,
    `Known artist: ${JSON.stringify(track.artist || '')}`,
    `Known album: ${JSON.stringify(track.album || '')}`,
    `Duration: ${Math.round(track.duration || 0)} seconds`,
    track.type === 'mix' ? 'This is a DJ mix / continuous set.' : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const PROMPT =
  'You are labeling a music library. Infer the most likely song title, artist, and album for this audio track from the information below. Clean up filename artifacts (track numbers, underscores, extensions). If you recognize the song, fill in the artist/album from your knowledge; use an empty string for anything you cannot determine with reasonable confidence. Never invent placeholder values.\n\n';

function normalizeSuggestion(parsed) {
  return {
    title: typeof parsed?.title === 'string' ? parsed.title : '',
    artist: typeof parsed?.artist === 'string' ? parsed.artist : '',
    album: typeof parsed?.album === 'string' ? parsed.album : '',
  };
}

/** True when the currently selected AI provider has enough configuration to try. */
export function aiAvailable() {
  const provider = get(aiProvider);
  if (provider === 'ollama') return !!get(ollamaUrl).trim();
  if (provider === 'remote') return remoteEnabled();
  return !!get(anthropicApiKey).trim();
}

/**
 * Asks the Claude API to infer track metadata. The key is stored only on
 * this device; requests go straight from the browser to the Anthropic API.
 */
async function anthropicSuggest(track) {
  const apiKey = get(anthropicApiKey).trim();
  if (!apiKey) throw new Error('Add your Anthropic API key in Settings → Assistant.');

  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 1024,
    output_config: { format: { type: 'json_schema', schema: METADATA_SCHEMA } },
    messages: [{ role: 'user', content: PROMPT + knownFacts(track) }],
  });

  if (response.stop_reason === 'refusal') {
    throw new Error('The AI declined to label this track.');
  }
  const text = response.content.find((b) => b.type === 'text')?.text;
  if (!text) throw new Error('The AI returned no suggestion.');
  return normalizeSuggestion(JSON.parse(text));
}

/**
 * Asks a locally hosted Ollama server (https://ollama.com) to infer track
 * metadata. No API key required — the model and your library data never
 * leave your machine.
 */
async function ollamaSuggest(track) {
  const baseUrl = get(ollamaUrl).trim().replace(/\/+$/, '');
  const model = get(ollamaModel).trim() || 'llama3.2';
  if (!baseUrl) throw new Error('Set an Ollama server URL in Settings → Assistant.');

  let res;
  try {
    res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: PROMPT + knownFacts(track),
        format: METADATA_SCHEMA,
        stream: false,
      }),
    });
  } catch (err) {
    throw new Error(`Could not reach Ollama at ${baseUrl}: ${err.message}`);
  }
  if (!res.ok) {
    throw new Error(`Ollama request failed (${res.status}): ${await res.text().catch(() => res.statusText)}`);
  }
  const data = await res.json();
  if (!data.response) throw new Error('Ollama returned no suggestion.');
  return normalizeSuggestion(JSON.parse(data.response));
}

/**
 * Asks the configured third-party backend (Settings → Advanced) to suggest
 * track metadata. The backend owns whatever AI credentials it uses — the
 * browser never sees an API key.
 */
async function remoteSuggest(track) {
  if (!remoteEnabled()) {
    throw new Error('Enable and configure a backend in Settings → Advanced first.');
  }
  return normalizeSuggestion(await remoteAiSuggest(track));
}

const PROVIDERS = {
  anthropic: anthropicSuggest,
  ollama: ollamaSuggest,
  remote: remoteSuggest,
};

/**
 * Asks the currently selected AI provider to infer title/artist/album.
 * @returns {Promise<{title: string, artist: string, album: string}>}
 */
export function aiSuggestTrackMetadata(track) {
  const provider = get(aiProvider);
  const impl = PROVIDERS[provider] || PROVIDERS.anthropic;
  return impl(track);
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
    };
  }
  return {
    title: track.title?.trim() ? track.title : suggestion.title || track.title,
    artist: track.artist?.trim() ? track.artist : suggestion.artist || '',
    album: track.album?.trim() ? track.album : suggestion.album || '',
  };
}
