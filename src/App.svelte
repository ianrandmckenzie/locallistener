<script>
  import { onMount } from 'svelte';
  import Nav from './components/Nav.svelte';
  import MobileNav from './components/MobileNav.svelte';
  import PlayerBar from './components/PlayerBar.svelte';
  import LibraryView from './components/views/LibraryView.svelte';
  import QueueView from './components/views/QueueView.svelte';
  import FavoritesView from './components/views/FavoritesView.svelte';
  import PlaylistsView from './components/views/PlaylistsView.svelte';
  import PodcastsView from './components/views/PodcastsView.svelte';
  import AudiobooksView from './components/views/AudiobooksView.svelte';
  import SupportView from './components/views/SupportView.svelte';
  import SettingsView from './components/views/SettingsView.svelte';
  import UploadView from './components/views/UploadView.svelte';
  import AssistantView from './components/views/AssistantView.svelte';
  import ToastHost from './components/ToastHost.svelte';
  import { activeView, navigate } from './lib/stores/ui.js';
  import { incompleteTracks } from './lib/assistant.js';
  import { initAudio, queue } from './lib/stores/audio.js';
  import { refreshTracks } from './lib/stores/library.js';
  import { refreshPlaylists } from './lib/stores/playlists.js';
  import { refreshFolders } from './lib/stores/folders.js';
  import { initSettings, theme } from './lib/stores/settings.js';
  import { applyTheme } from './lib/theme.js';

  let ready = $state(false);
  let systemDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;

  $effect(() => applyTheme($theme, document.documentElement, systemDark));

  // The assistant view only exists while tracks are missing metadata; if the
  // last one is resolved while the view is open, fall back to the library.
  $effect(() => {
    if (
      $activeView === 'assistant' &&
      ready &&
      $incompleteTracks.length === 0
    ) {
      navigate('library');
    }
    if ($activeView === 'queue' && ready && $queue.length === 0) {
      navigate('library');
    }
  });

  onMount(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    systemDark = media.matches;
    const onChange = (e) => {
      systemDark = e.matches;
    };
    media.addEventListener('change', onChange);
    (async () => {
      // Settings must load first so the remote backend flag is set before
      // any data store tries to pick between IndexedDB and the remote API.
      await initSettings();
      await Promise.all([
        refreshTracks(),
        refreshPlaylists(),
        refreshFolders(),
      ]);
      await initAudio();
      ready = true;
    })();
    return () => media.removeEventListener('change', onChange);
  });
</script>

<div class="flex h-full flex-col">
  <div class="flex min-h-0 flex-1">
    <Nav />
    <main class="pattern-app min-w-0 flex-1 overflow-y-auto" data-testid="main">
      {#if ready}
        {#if $activeView === 'library'}
          <LibraryView />
        {:else if $activeView === 'queue'}
          <QueueView />
        {:else if $activeView === 'favorites'}
          <FavoritesView />
        {:else if $activeView === 'playlists'}
          <PlaylistsView />
        {:else if $activeView === 'podcasts'}
          <PodcastsView />
        {:else if $activeView === 'audiobooks'}
          <AudiobooksView />
        {:else if $activeView === 'support'}
          <SupportView />
        {:else if $activeView === 'assistant'}
          <AssistantView />
        {:else if $activeView === 'settings'}
          <SettingsView />
        {:else if $activeView === 'upload'}
          <UploadView />
        {/if}
      {:else}
        <div class="grid h-full place-items-center text-sm text-zinc-500">
          Loading…
        </div>
      {/if}
    </main>
  </div>

  <!-- Persistent bottom area: player bar always visible, tab bar on mobile -->
  <div class="shrink-0 bg-surface-900 pb-[env(safe-area-inset-bottom)]">
    <PlayerBar />
    <MobileNav />
  </div>

  <ToastHost />
</div>
