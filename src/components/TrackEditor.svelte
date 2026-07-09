<script>
  import { get } from 'svelte/store';
  import { tracks, saveTrack } from '../lib/stores/library.js';
  import { parseTimestamp, formatTime } from '../lib/utils/time.js';
  import { parseTracklistText } from '../lib/utils/tracklist.js';
  import {
    suggestTrackMetadata,
    aiAvailable,
    aiParseTracklist,
  } from '../lib/assistant.js';
  import { imageFileToWebP } from '../lib/utils/image.js';
  import { showToast } from '../lib/toast.js';
  import Icon from './Icon.svelte';
  import Artwork from './Artwork.svelte';

  let { track, onclose } = $props();

  let title = $state(track.title);
  let artist = $state(track.artist);
  let album = $state(track.album);
  let artwork = $state(track.artwork ?? null);
  let paid = $state(!!track.paid);
  let supportLink = $state(track.supportLink ?? '');
  let libraryKind = $state(track.libraryKind === 'audiobook');
  let applyArtToAlbum = $state(false);
  let suggesting = $state(false);
  let suggestError = $state('');
  let isMix = $state(track.type === 'mix');
  // Editable rows keep the timestamp as raw text until save-time parsing.
  let rows = $state(
    (track.timestamps || []).map((t) => ({
      songName: t.songName,
      artist: t.artist,
      time: formatTime(t.timeInSeconds),
    }))
  );
  let error = $state('');
  let showPaste = $state(false);
  let pasteText = $state('');
  let parsingPaste = $state(false);
  let aiAssistOpen = $state(false);

  function addRow() {
    rows.push({ songName: '', artist: '', time: '' });
  }

  function removeRow(index) {
    rows.splice(index, 1);
  }

  function entriesToRows(entries) {
    return entries.map((e) => ({
      songName: e.songName,
      artist: e.artist,
      time: formatTime(e.timeInSeconds),
    }));
  }

  function applyPastedTracklist(newRows, source) {
    // Replace any still-empty rows, keep rows the user already filled in.
    const kept = rows.filter((r) => r.songName.trim() || r.time.trim());
    rows = [...kept, ...newRows];
    showToast(
      `Added ${newRows.length} track${newRows.length === 1 ? '' : 's'} from ${source}.`
    );
    showPaste = false;
    pasteText = '';
  }

  function parsePasteLocally() {
    const entries = parseTracklistText(pasteText);
    if (entries.length === 0) {
      showToast('Could not find any timestamps in that text.', {
        kind: 'error',
      });
      return;
    }
    applyPastedTracklist(entriesToRows(entries), 'the pasted text');
  }

  async function parsePasteWithAi() {
    parsingPaste = true;
    try {
      const entries = await aiParseTracklist(pasteText);
      if (entries.length === 0) {
        showToast('The AI could not find a tracklist in that text.', {
          kind: 'error',
        });
      } else {
        applyPastedTracklist(entriesToRows(entries), 'AI parsing');
      }
    } catch (err) {
      showToast(err.message, { kind: 'error' });
    }
    parsingPaste = false;
  }

  async function onArtworkPicked(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    error = '';
    try {
      artwork = await imageFileToWebP(file);
    } catch (err) {
      error = `Artwork failed: ${err.message}`;
    }
  }

  function openAiAssist() {
    aiAssistOpen = true;
  }

  async function suggestTrackMetadataOnly() {
    suggesting = true;
    suggestError = '';
    try {
      const s = await suggestTrackMetadata({ ...track, title, artist, album });
      title = s.title || title;
      artist = s.artist || artist;
      album = s.album || album;
      if (!paid && s.supportLink) supportLink = s.supportLink;
      showToast('Filled in suggested metadata.');
    } catch (err) {
      suggestError = err.message;
    }
    suggesting = false;
    aiAssistOpen = false;
  }

  async function assistMixMetadata() {
    aiAssistOpen = false;
    isMix = true;
    showPaste = true;
    if (!pasteText.trim()) {
      showToast(
        'Paste a mix tracklist below, then use Parse tracklist or Parse with AI.'
      );
      return;
    }
    if (aiAvailable()) {
      await parsePasteWithAi();
      return;
    }
    parsePasteLocally();
  }

  async function save() {
    error = '';
    let timestamps = [];
    if (isMix) {
      for (const [i, row] of rows.entries()) {
        if (!row.songName.trim() && !row.time.trim()) continue; // skip empty rows
        const seconds = parseTimestamp(row.time);
        if (seconds === null) {
          error = `Row ${i + 1}: "${row.time}" is not a valid MM:SS or HH:MM:SS timestamp.`;
          return;
        }
        if (!row.songName.trim()) {
          error = `Row ${i + 1}: song name is required.`;
          return;
        }
        timestamps.push({
          songName: row.songName.trim(),
          artist: row.artist.trim(),
          timeInSeconds: seconds,
        });
      }
      timestamps.sort((a, b) => a.timeInSeconds - b.timeInSeconds);
    }

    await saveTrack({
      ...track,
      title: title.trim() || track.title,
      artist: artist.trim(),
      album: album.trim(),
      artwork,
      paid,
      supportLink: supportLink.trim(),
      libraryKind: libraryKind ? 'audiobook' : '',
      type: isMix ? 'mix' : 'single',
      timestamps,
    });

    // Optionally share this artwork with every other track on the album.
    const albumName = album.trim();
    if (applyArtToAlbum && artwork && albumName) {
      const albumTracks = get(tracks).filter(
        (t) => t.id !== track.id && (t.album || '').trim() === albumName
      );
      for (const t of albumTracks) {
        await saveTrack({ ...t, artwork });
      }
    }
    showToast('Track saved.');
    onclose();
  }
</script>

<div
  class="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center"
  role="dialog"
  aria-modal="true"
  aria-label="Edit track"
  onclick={(e) => e.currentTarget === e.target && onclose()}
>
  <div
    class="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-surface-800 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:rounded-2xl"
    data-testid="track-editor"
  >
    <div class="mb-4 flex items-center justify-between">
      <h2 class="text-lg font-semibold">Edit track</h2>
      <div class="flex items-center gap-1">
        <button
          class="rounded-lg bg-surface-700 px-3 py-2 text-xs font-semibold hover:bg-surface-600 disabled:opacity-40"
          onclick={openAiAssist}
          disabled={suggesting}
          title={aiAvailable()
            ? 'Fill missing fields using the configured AI provider'
            : 'Fill missing fields by parsing the filename (configure an AI provider in the Assistant view)'}
          data-testid="ai-suggest"
          >{suggesting ? 'Thinking…' : '✨ AI assist'}</button
        >
        <button
          class="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-surface-700"
          onclick={onclose}
          aria-label="Close editor"><Icon name="close" size={18} /></button
        >
      </div>
    </div>

    {#if suggestError}
      <p class="mb-3 text-sm text-red-400" role="alert">{suggestError}</p>
    {/if}

    <div class="space-y-3">
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-zinc-400">Title</span>
        <input
          class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
          bind:value={title}
          data-testid="edit-title"
        />
      </label>
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-zinc-400">Artist</span>
        <input
          class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
          bind:value={artist}
          data-testid="edit-artist"
        />
      </label>
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-zinc-400">Album</span>
        <input
          class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
          bind:value={album}
          data-testid="edit-album"
        />
      </label>

      <label
        class="flex items-start gap-3 rounded-xl border border-surface-600 bg-surface-900/60 px-3 py-2.5"
      >
        <input
          type="checkbox"
          class="mt-0.5 h-5 w-5 accent-[var(--color-accent-500)]"
          bind:checked={libraryKind}
          data-testid="track-audiobook"
        />
        <span class="text-sm leading-relaxed">
          This is an <strong>Audiobook</strong>
          <span class="mt-0.5 block text-xs text-zinc-500"
            >Keep narrated tracks out of Music and show them in the Audiobooks
            view.</span
          >
        </span>
      </label>

      <!-- Artwork -->
      <div class="flex items-center gap-3">
        <label
          class="group relative grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-surface-600 bg-surface-900"
          title="Set artwork"
        >
          {#if artwork}
            <Artwork
              blob={artwork}
              alt="Track artwork"
              size={80}
              class="absolute inset-0 h-full w-full"
            />
          {:else}
            <Icon name="upload" size={20} label="Add artwork" />
          {/if}
          <input
            type="file"
            accept="image/*"
            class="hidden"
            onchange={onArtworkPicked}
            data-testid="artwork-input"
          />
        </label>
        <div class="min-w-0 flex-1 text-xs text-zinc-500">
          <p>Square artwork, stored as webp.</p>
          {#if artwork}
            <button
              class="mt-1 text-red-400 hover:underline"
              onclick={() => (artwork = null)}
              data-testid="artwork-remove">Remove artwork</button
            >
            <label class="mt-1 flex items-center gap-2">
              <input
                type="checkbox"
                class="h-4 w-4 accent-[var(--color-accent-500)]"
                bind:checked={applyArtToAlbum}
                data-testid="artwork-apply-album"
              />
              <span
                >Use as album art for every track on “{album.trim() ||
                  '…'}”</span
              >
            </label>
          {/if}
        </div>
      </div>

      <label class="flex items-center gap-3 py-1">
        <input
          type="checkbox"
          class="h-5 w-5 accent-[var(--color-accent-500)]"
          bind:checked={paid}
          data-testid="track-paid"
        />
        <span class="text-sm">Paid</span>
      </label>

      {#if !paid}
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400"
            >Donation / Purchase Link</span
          >
          <input
            class="w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2.5 text-sm outline-none focus:border-accent-500"
            bind:value={supportLink}
            placeholder="https://…"
            data-testid="track-support-link"
          />
        </label>
      {/if}

      <label class="flex items-center gap-3 py-1">
        <input
          type="checkbox"
          class="h-5 w-5 accent-[var(--color-accent-500)]"
          bind:checked={isMix}
          data-testid="mix-toggle"
        />
        <span class="text-sm">
          This is a <strong>Mix</strong> (DJ set / continuous mix with inner tracklist)
        </span>
      </label>

      {#if isMix}
        <div class="rounded-xl border border-surface-600 bg-surface-900/60 p-3">
          <div class="mb-2 flex items-center justify-between">
            <p class="text-xs font-medium text-zinc-400">
              Tracklist — timestamp as MM:SS or HH:MM:SS
            </p>
            <button
              class="inline-flex items-center gap-1 text-xs font-medium text-accent-400 hover:underline"
              onclick={() => (showPaste = !showPaste)}
              aria-expanded={showPaste}
              data-testid="toggle-paste-tracklist"
              >{showPaste ? 'Hide paste box' : 'Paste tracklist'}
              <Icon
                name={showPaste ? 'chevron-up' : 'chevron-down'}
                size={12}
              />
            </button>
          </div>

          {#if showPaste}
            <div
              class="mb-3 rounded-lg border border-surface-600 bg-surface-900 p-2.5"
            >
              <p class="mb-1.5 text-xs text-zinc-500">
                Paste a tracklist from anywhere — liner notes, a forum post, a
                video description. Any line with a timestamp is picked up.
              </p>
              <textarea
                class="h-28 w-full resize-y rounded-lg border border-surface-600 bg-surface-950 px-2.5 py-2 text-xs outline-none focus:border-accent-500"
                placeholder={'00:00 Artist - Song\n03:45 Artist - Song\n...'}
                bind:value={pasteText}
                data-testid="paste-tracklist-input"
              ></textarea>
              <div class="mt-2 flex flex-wrap gap-2">
                <button
                  class="rounded-lg bg-surface-700 px-3 py-1.5 text-xs font-medium hover:bg-surface-600 disabled:opacity-40"
                  disabled={!pasteText.trim()}
                  onclick={parsePasteLocally}
                  data-testid="parse-paste-local">Parse tracklist</button
                >
                {#if aiAvailable()}
                  <button
                    class="rounded-lg bg-surface-700 px-3 py-1.5 text-xs font-medium hover:bg-surface-600 disabled:opacity-40"
                    disabled={!pasteText.trim() || parsingPaste}
                    onclick={parsePasteWithAi}
                    data-testid="parse-paste-ai"
                    >{parsingPaste ? 'Parsing…' : '✨ Parse with AI'}</button
                  >
                {/if}
              </div>
            </div>
          {/if}

          <div class="space-y-2">
            {#each rows as row, i (i)}
              <div class="flex items-center gap-2">
                <input
                  class="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm outline-none focus:border-accent-500"
                  placeholder="Song name"
                  bind:value={row.songName}
                  data-testid="mix-song-{i}"
                />
                <input
                  class="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm outline-none focus:border-accent-500"
                  placeholder="Artist"
                  bind:value={row.artist}
                  data-testid="mix-artist-{i}"
                />
                <input
                  class="w-20 rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-2 text-sm tabular-nums outline-none focus:border-accent-500"
                  placeholder="MM:SS"
                  bind:value={row.time}
                  data-testid="mix-time-{i}"
                />
                <button
                  class="grid h-9 w-9 shrink-0 place-items-center rounded-full text-zinc-500 hover:bg-surface-700 hover:text-red-400"
                  onclick={() => removeRow(i)}
                  aria-label="Remove tracklist entry"
                  ><Icon name="close" size={14} /></button
                >
              </div>
            {/each}
          </div>
          <button
            class="mt-3 flex items-center gap-1.5 rounded-lg bg-surface-700 px-3 py-2 text-sm font-medium hover:bg-surface-600"
            onclick={addRow}
            data-testid="mix-add-row"
            ><Icon name="add" size={14} /> Add entry</button
          >
        </div>
      {/if}

      {#if error}
        <p class="text-sm text-red-400" role="alert">{error}</p>
      {/if}

      <div class="flex justify-end gap-2 pt-2">
        <button
          class="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-surface-700"
          onclick={onclose}>Cancel</button
        >
        <button
          class="btn-solid rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-400"
          onclick={save}
          data-testid="save-track">Save</button
        >
      </div>
    </div>
  </div>
</div>

{#if aiAssistOpen}
  <div
    class="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4"
    role="dialog"
    aria-modal="true"
    aria-label="AI assist options"
    onclick={(e) => e.currentTarget === e.target && (aiAssistOpen = false)}
  >
    <div
      class="w-full max-w-sm rounded-2xl border border-surface-700 bg-surface-900 p-4 shadow-2xl"
    >
      <h3 class="text-base font-semibold">How should AI help?</h3>
      <p class="mt-1 text-xs leading-relaxed text-zinc-500">
        Pick track metadata for title/artist/album, or mix metadata to work on
        the timestamped tracklist.
      </p>
      <div class="mt-4 grid gap-2 sm:grid-cols-2">
        <button
          class="rounded-lg bg-accent-500 px-3 py-2 text-sm font-semibold text-on-accent hover:bg-accent-400"
          onclick={suggestTrackMetadataOnly}>Track metadata</button
        >
        <button
          class="rounded-lg bg-surface-700 px-3 py-2 text-sm font-semibold text-zinc-200 hover:bg-surface-600"
          onclick={assistMixMetadata}>Mix metadata</button
        >
      </div>
      <button
        class="mt-3 w-full rounded-lg px-3 py-2 text-sm text-zinc-400 hover:bg-surface-700"
        onclick={() => (aiAssistOpen = false)}>Cancel</button
      >
    </div>
  </div>
{/if}
