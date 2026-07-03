import { get } from 'svelte/store';
import { aiProvider, ollamaUrl, ollamaModel } from '../stores/settings.js';
import { remoteEnabled, aiComplete as remoteAiComplete } from '../remote.js';

/**
 * A single JSON-in, JSON-out completion primitive shared by every AI-backed
 * feature (metadata suggestions, tracklist parsing, bulk title guesses,
 * theme generation). Which of the three configured providers actually runs
 * the request is decided here, once — callers only supply a prompt and the
 * JSON schema they expect back.
 *   'ollama'    — a locally hosted Ollama server, no key needed
 *   'remote'    — the third-party backend configured in Settings → Advanced,
 *                 which owns its own AI credentials server-side
 */

/** True when the currently selected AI provider has enough configuration to try. */
export function aiAvailable() {
  const provider = get(aiProvider);
  if (provider === 'ollama') return !!get(ollamaUrl).trim();
  if (provider === 'remote') return remoteEnabled();
  return false;
}


async function ollamaComplete(prompt, schema) {
  const baseUrl = get(ollamaUrl).trim().replace(/\/+$/, '');
  const model = get(ollamaModel).trim() || 'llama3.2';
  if (!baseUrl) throw new Error('Set an Ollama server URL in Settings → Assistant.');

  let res;
  try {
    res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, format: schema, stream: false }),
    });
  } catch (err) {
    throw new Error(`Could not reach Ollama at ${baseUrl}: ${err.message}`);
  }
  if (!res.ok) {
    throw new Error(`Ollama request failed (${res.status}): ${await res.text().catch(() => res.statusText)}`);
  }
  const data = await res.json();
  if (!data.response) throw new Error('Ollama returned no result.');
  return JSON.parse(data.response);
}

async function remoteComplete(prompt, schema) {
  if (!remoteEnabled()) {
    throw new Error('Enable and configure a backend in Settings → Advanced first.');
  }
  return remoteAiComplete(prompt, schema);
}

const PROVIDERS = {
  ollama: ollamaComplete,
  remote: remoteComplete,
};

/**
 * Runs `prompt` through the currently selected AI provider, constrained to
 * `schema` (a JSON Schema object), and returns the parsed JSON result.
 */
export function aiComplete(prompt, schema, { maxTokens = 1024 } = {}) {
  const provider = get(aiProvider);
  const impl = PROVIDERS[provider] || PROVIDERS.ollama;
  return impl(prompt, schema, maxTokens);
}
