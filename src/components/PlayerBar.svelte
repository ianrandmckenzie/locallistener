<script>
  import {
    currentTrack,
    currentMixSong,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    shuffleMode,
    repeatMode,
    playbackError,
    togglePlay,
    next,
    previous,
    seek,
    setVolume,
    toggleMute,
    cycleShuffle,
    cycleRepeat,
    skipBy,
  } from '../lib/stores/audio.js';
  import { formatTime } from '../lib/utils/time.js';
  import { blurNowPlaying, blurMode } from '../lib/stores/settings.js';
  import { isBlurred } from '../lib/privacy.js';
  import Icon from './Icon.svelte';
  import Artwork from './Artwork.svelte';

  const shuffleLabels = {
    off: 'Shuffle off',
    playlist: 'Shuffle playlist',
    all: 'Shuffle all',
  };
  const repeatLabels = {
    all: 'Repeat all',
    song: 'Repeat song',
    off: "Don't repeat",
  };

  let blurred = $derived(
    isBlurred($blurMode, $blurNowPlaying, $currentTrack?.blurred)
  );
  let seekPct = $derived($duration > 0 ? ($currentTime / $duration) * 100 : 0);
  let volumePct = $derived($muted ? 0 : $volume * 100);
  let mixDisplaySong = $derived(
    $currentTrack?.type === 'mix' &&
      Array.isArray($currentTrack.timestamps) &&
      $currentTrack.timestamps.length > 0
      ? ($currentMixSong ?? $currentTrack.timestamps[0])
      : null
  );
  let podcastLike = $derived(
    !!$currentTrack &&
      ($currentTrack.source?.kind === 'podcast-episode' ||
        !!$currentTrack.podcastFeedUrl ||
        $currentTrack.libraryKind === 'audiobook')
  );

  function onSeekInput(e) {
    if ($duration > 0) seek((e.currentTarget.value / 100) * $duration);
  }
  function onVolumeInput(e) {
    setVolume(e.currentTarget.value / 100);
  }
</script>

<footer
  class="pattern-player border-t border-surface-700 bg-surface-900/95 backdrop-blur"
  data-testid="player-bar"
>
  <!-- Seek bar spans the full width, flush with the top edge -->
  <div class="px-3 pt-1">
    <input
      type="range"
      min="0"
      max="100"
      step="0.1"
      value={seekPct}
      style="--fill: {seekPct}%"
      class="block h-4 w-full"
      aria-label="Seek"
      disabled={!$currentTrack}
      oninput={onSeekInput}
    />
  </div>

  <div
    class="mx-auto flex max-w-5xl items-center gap-3 px-3 pb-2 sm:gap-4 sm:px-4"
  >
    <!-- Track / mix info -->
    <div
      class="flex min-w-0 flex-1 items-center gap-2.5 py-1"
      data-testid="now-playing"
    >
      {#if $currentTrack?.artwork}
        <Artwork
          blob={$currentTrack.artwork}
          alt=""
          size={40}
          class="hidden shrink-0 rounded sm:block"
        />
      {/if}
      <div class="min-w-0 flex-1">
        {#if $playbackError}
          <p
            class="flex items-center gap-1 truncate text-xs text-red-400"
            data-testid="playback-error"
            title={$playbackError}
          >
            <Icon name="triangle-exclamation" size={12} />
            {$playbackError}
          </p>
        {/if}
        {#if $currentTrack}
          {#if mixDisplaySong}
            <p
              class="truncate text-sm font-semibold {blurred
                ? 'privacy-blur'
                : ''}"
              data-testid="now-playing-title"
            >
              {mixDisplaySong.songName}
            </p>
            <p
              class="truncate text-xs text-zinc-400 {blurred
                ? 'privacy-blur'
                : ''}"
            >
              {mixDisplaySong.artist ||
                $currentTrack.artist ||
                'Unknown artist'}
              <span class="text-zinc-500"> · {$currentTrack.title}</span>
            </p>
          {:else}
            <p
              class="truncate text-sm font-semibold {blurred
                ? 'privacy-blur'
                : ''}"
              data-testid="now-playing-title"
            >
              {$currentTrack.title}
            </p>
            <p
              class="truncate text-xs text-zinc-400 {blurred
                ? 'privacy-blur'
                : ''}"
            >
              {$currentTrack.artist || 'Unknown artist'}
            </p>
          {/if}
          <p class="text-[11px] tabular-nums text-zinc-500">
            {formatTime($currentTime)} / {formatTime($duration)}
          </p>
        {:else}
          <p class="text-sm text-zinc-500">Nothing playing</p>
        {/if}
      </div>
    </div>

    <!-- Transport controls -->
    <div class="flex items-center gap-1 sm:gap-2">
      {#if podcastLike}
        <button
          class="grid h-11 w-11 place-items-center rounded-full text-lg text-zinc-200 transition-colors hover:bg-surface-700"
          onclick={() => skipBy(-10)}
          aria-label="Back 10 seconds"
          data-testid="skip-back-10-btn"
          ><Icon name="arrow-rotate-left-10" size={20} /></button
        >
      {/if}

      <button
        class="relative grid h-11 w-11 place-items-center rounded-full text-lg transition-colors hover:bg-surface-700 {$shuffleMode !==
        'off'
          ? 'text-accent-400'
          : 'text-zinc-400'}"
        onclick={cycleShuffle}
        title={shuffleLabels[$shuffleMode]}
        aria-label={shuffleLabels[$shuffleMode]}
        data-testid="shuffle-btn"
      >
        <Icon name="shuffle" size={20} />
        {#if $shuffleMode === 'playlist'}
          <span
            class="absolute right-1 top-1 text-[9px] font-bold"
            aria-hidden="true">P</span
          >
        {:else if $shuffleMode === 'all'}
          <span
            class="absolute right-1 top-1 text-[9px] font-bold"
            aria-hidden="true">A</span
          >
        {/if}
      </button>

      <button
        class="grid h-11 w-11 place-items-center rounded-full text-xl text-zinc-200 transition-colors hover:bg-surface-700"
        onclick={previous}
        aria-label="Previous track"
        data-testid="prev-btn"><Icon name="backward-step" size={20} /></button
      >

      <button
        class="btn-solid grid h-12 w-12 place-items-center rounded-full bg-accent-500 text-xl text-on-accent transition-colors hover:bg-accent-400"
        style="--color-icon: var(--color-on-accent);"
        onclick={togglePlay}
        aria-label={$isPlaying ? 'Pause' : 'Play'}
        data-testid="play-btn"
        ><Icon name={$isPlaying ? 'pause' : 'play'} size={22} /></button
      >

      <button
        class="grid h-11 w-11 place-items-center rounded-full text-xl text-zinc-200 transition-colors hover:bg-surface-700"
        onclick={next}
        aria-label="Next track"
        data-testid="next-btn"><Icon name="forward-step" size={20} /></button
      >

      {#if podcastLike}
        <button
          class="grid h-11 w-11 place-items-center rounded-full text-lg text-zinc-200 transition-colors hover:bg-surface-700"
          onclick={() => skipBy(10)}
          aria-label="Forward 10 seconds"
          data-testid="skip-forward-10-btn"
          ><Icon name="arrow-rotate-right-10" size={20} /></button
        >
      {/if}

      <button
        class="relative grid h-11 w-11 place-items-center rounded-full text-lg transition-colors hover:bg-surface-700 {$repeatMode !==
        'off'
          ? 'text-accent-400'
          : 'text-zinc-400'}"
        onclick={cycleRepeat}
        title={repeatLabels[$repeatMode]}
        aria-label={repeatLabels[$repeatMode]}
        data-testid="repeat-btn"
      >
        <Icon name="repeat" size={20} />
        {#if $repeatMode === 'song'}
          <span
            class="absolute right-1 top-1 text-[9px] font-bold"
            aria-hidden="true">1</span
          >
        {:else if $repeatMode === 'off'}
          <span
            class="absolute right-1 top-1 text-[9px] font-bold"
            aria-hidden="true">✕</span
          >
        {/if}
      </button>
    </div>

    <!-- Volume: hidden on the smallest screens, mute always reachable -->
    <div class="hidden items-center gap-2 sm:flex">
      <button
        class="grid h-11 w-11 place-items-center rounded-full text-lg text-zinc-300 transition-colors hover:bg-surface-700"
        onclick={toggleMute}
        aria-label={$muted ? 'Unmute' : 'Mute'}
        data-testid="mute-btn"
        ><Icon
          name={$muted || $volume === 0 ? 'volume-slash' : 'volume'}
          size={18}
        /></button
      >
      <input
        type="range"
        min="0"
        max="100"
        value={volumePct}
        style="--fill: {volumePct}%"
        class="h-4 w-24"
        aria-label="Volume"
        oninput={onVolumeInput}
        data-testid="volume-slider"
      />
    </div>
    <button
      class="grid h-11 w-11 place-items-center rounded-full text-lg text-zinc-300 transition-colors hover:bg-surface-700 sm:hidden"
      onclick={toggleMute}
      aria-label={$muted ? 'Unmute' : 'Mute'}
      ><Icon
        name={$muted || $volume === 0 ? 'volume-slash' : 'volume'}
        size={18}
      /></button
    >
  </div>
</footer>
