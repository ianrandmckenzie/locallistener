<script>
  import {
    queue,
    setQueueOrder,
    removeFromQueue,
    playFromContext,
  } from '../../lib/stores/audio.js';
  import { tracks } from '../../lib/stores/library.js';
  import Icon from '../Icon.svelte';

  let trackById = $derived(new Map($tracks.map((track) => [track.id, track])));
  let queuedTracks = $derived(
    $queue.map((id) => trackById.get(id)).filter(Boolean)
  );
  let draggingIndex = $state(null);

  function playAt(index) {
    if (queuedTracks.length === 0) return;
    playFromContext($queue, index);
  }

  function startDrag(index, event) {
    draggingIndex = index;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  }

  function dropAt(index, event) {
    event.preventDefault();
    if (draggingIndex == null || draggingIndex === index) return;
    const next = [...$queue];
    const [item] = next.splice(draggingIndex, 1);
    next.splice(index, 0, item);
    setQueueOrder(next);
    draggingIndex = null;
  }

  function endDrag() {
    draggingIndex = null;
  }
</script>

<section class="p-4 sm:p-6" data-testid="queue-view">
  <div class="mb-4 flex items-end justify-between gap-3">
    <div>
      <h1 class="text-xl font-bold">Queue</h1>
      <p class="mt-1 text-sm text-zinc-500">
        {queuedTracks.length} track{queuedTracks.length === 1 ? '' : 's'} queued
      </p>
    </div>
  </div>

  <ul
    class="divide-y divide-surface-800 rounded-xl bg-surface-900"
    data-testid="queue-list"
  >
    {#each queuedTracks as track, index (track.id)}
      <li
        class="flex items-center gap-2 px-3 py-2.5 sm:px-4 {draggingIndex ===
        index
          ? 'bg-surface-800/80'
          : ''}"
        ondragover={(e) => e.preventDefault()}
        ondrop={(e) => dropAt(index, e)}
      >
        <button
          class="grid h-10 w-10 shrink-0 cursor-grab place-items-center rounded-full text-zinc-400 hover:bg-surface-700 active:cursor-grabbing"
          draggable="true"
          ondragstart={(e) => startDrag(index, e)}
          ondragend={endDrag}
          aria-label="Drag to reorder queue"
          title="Drag to reorder"
          data-testid="queue-drag-{track.id}"
          ><Icon name="album-circle-plus" size={18} /></button
        >

        <button
          class="min-w-0 flex-1 py-1 text-left"
          onclick={() => playAt(index)}
        >
          <p class="truncate text-sm font-medium">{track.title}</p>
          <p class="truncate text-xs text-zinc-500">
            {track.artist || 'Unknown artist'}{track.album
              ? ` · ${track.album}`
              : ''}
          </p>
        </button>

        <button
          class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-surface-700 hover:text-red-400"
          onclick={() => removeFromQueue(track.id)}
          aria-label="Remove from queue"
          title="Remove from queue"
          data-testid="queue-remove-{track.id}"
          ><Icon name="close" size={16} /></button
        >
      </li>
    {/each}
  </ul>
</section>
