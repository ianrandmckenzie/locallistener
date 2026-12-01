<script>
  import { activeView, navigate } from '../lib/stores/ui.js';
  import { queue } from '../lib/stores/audio.js';
  import { incompleteTracks } from '../lib/assistant.js';
  import { blurMode, theme, setSetting } from '../lib/stores/settings.js';
  import Icon from './Icon.svelte';

  let items = $derived([
    { id: 'library', label: 'Music', icon: 'album-collection' },
    { id: 'upload', label: 'Upload', icon: 'upload' },
    ...($queue.length > 0
      ? [{ id: 'queue', label: 'Queue', icon: 'list-music' }]
      : []),
    { id: 'favorites', label: 'Favorites', icon: 'heart-circle-plus' },
    { id: 'playlists', label: 'Playlists', icon: 'list-music' },
    { id: 'podcasts', label: 'Podcasts', icon: 'podcast' },
    { id: 'audiobooks', label: 'Audiobooks', icon: 'book' },
    ...($incompleteTracks.length > 0
      ? [
          {
            id: 'assistant',
            label: 'Assistant',
            icon: 'headphones',
            badge: $incompleteTracks.length,
          },
        ]
      : []),
  ]);

  const BLUR_MODES = ['selective', 'all', 'none'];
  const blurIcon = {
    selective: 'eye-low-vision',
    all: 'eye-closed',
    none: 'eye',
  };
  const blurLabel = {
    selective: 'Selective blur',
    all: 'Blur all',
    none: 'Blur none',
  };

  const themeModes = ['dark', 'light', 'system'];
  const themeLabels = {
    dark: 'Dark mode',
    light: 'Light mode',
    system: 'System mode',
  };

  function currentThemeMode(value) {
    if (value === 'system') return 'system';
    if (value === 'dark' || value === true) return 'dark';
    if (value === 'light' || value === false) return 'light';
    return value ? 'dark' : 'light';
  }

  function nextThemeMode(value) {
    const current = currentThemeMode(value);
    const index = themeModes.indexOf(current);
    return themeModes[(index + 1) % themeModes.length];
  }

  function cycleBlurMode() {
    const i = BLUR_MODES.indexOf($blurMode);
    setSetting('blurMode', BLUR_MODES[(i + 1) % BLUR_MODES.length]);
  }

  function toggleDarkMode() {
    const mode = nextThemeMode($theme.darkMode);
    setSetting('theme', {
      ...$theme,
      darkMode: mode === 'system' ? 'system' : mode === 'dark',
    });
  }
</script>

<!-- Desktop sidebar; hidden on mobile where MobileNav takes over -->
<nav
  class="pattern-sidebar hidden w-56 shrink-0 flex-col gap-1 border-r border-surface-700 bg-surface-900 p-4 md:flex"
  aria-label="Main"
>
  <h2 class="mb-4 px-2 text-lg font-bold tracking-tight leading-none">
    {$theme.themeName?.trim() || $theme.label?.trim() || 'locallistener'}
  </h2>
  {#each items as item (item.id)}
    <button
      class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors
        {$activeView === item.id
        ? 'bg-surface-700 text-zinc-100'
        : 'text-zinc-400 hover:bg-surface-800 hover:text-zinc-200'}"
      onclick={() => navigate(item.id)}
      data-testid="nav-{item.id}"
    >
      <Icon name={item.icon} size={18} />
      {item.label}
      {#if item.badge}
        <span
          class="ml-auto rounded-full bg-accent-500 px-2 py-0.5 text-[10px] font-bold text-on-accent"
          >{item.badge}</span
        >
      {/if}
    </button>
  {/each}

  <!-- Blur mode + dark/light pinned to the bottom of the sidebar -->
  <div class="mt-auto border-t border-surface-800 pt-3">
    <button
      class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-zinc-400 transition-colors hover:bg-surface-800 hover:text-zinc-200"
      onclick={cycleBlurMode}
      title="Privacy blur: {blurLabel[$blurMode]}. Click to cycle."
      data-testid="nav-blur-mode"
    >
      <Icon name={blurIcon[$blurMode]} size={18} />
      {blurLabel[$blurMode]}
    </button>

    <button
      class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-zinc-400 transition-colors hover:bg-surface-800 hover:text-zinc-200"
      onclick={toggleDarkMode}
      title={themeLabels[currentThemeMode($theme.darkMode)]}
      data-testid="nav-dark-mode"
    >
      <Icon
        name={currentThemeMode($theme.darkMode) === 'dark'
          ? 'sun'
          : currentThemeMode($theme.darkMode) === 'light'
            ? 'moon'
            : 'computer'}
        size={18}
      />
      {themeLabels[currentThemeMode($theme.darkMode)]}
    </button>

    <button
      class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-zinc-400 transition-colors hover:bg-surface-800 hover:text-zinc-200"
      onclick={() => navigate('support')}
      data-testid="nav-support"
    >
      <Icon name="hand-holding-heart" size={18} />
      Support artists
    </button>

    <button
      class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-zinc-400 transition-colors hover:bg-surface-800 hover:text-zinc-200"
      onclick={() => navigate('settings')}
      data-testid="nav-settings"
    >
      <Icon name="gear" size={18} />
      Settings
    </button>
  </div>
</nav>
