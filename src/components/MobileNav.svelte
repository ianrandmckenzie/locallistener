<script>
  import { activeView, navigate } from '../lib/stores/ui.js';
  import { queue } from '../lib/stores/audio.js';
  import { incompleteTracks } from '../lib/assistant.js';
  import { blurMode, theme, setSetting } from '../lib/stores/settings.js';
  import Icon from './Icon.svelte';

  let settingsOpen = $state(false);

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
      ? [{ id: 'assistant', label: 'Assistant', icon: 'headphones' }]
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

  function toggleSettingsMenu() {
    settingsOpen = !settingsOpen;
  }

  function navigateAndClose(view) {
    settingsOpen = false;
    navigate(view);
  }
</script>

<!-- Mobile bottom tab bar, rendered below the player bar in the app shell -->
<nav
  class="pattern-sidebar relative flex border-t border-surface-700 bg-surface-900 md:hidden"
  aria-label="Main"
>
  {#each items as item (item.id)}
    <button
      class="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium
        {$activeView === item.id ? 'text-accent-400' : 'text-zinc-400'}"
      onclick={() => navigate(item.id)}
      aria-label={item.label}
      data-testid="mobile-nav-{item.id}"
    >
      <Icon name={item.icon} size={18} />
      <span class="sr-only">{item.label}</span>
    </button>
  {/each}

  <!-- Settings dropup menu -->
  <div class="relative flex-1">
    <button
      class="flex min-h-12 w-full flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium
        {$activeView === 'settings' ? 'text-accent-400' : 'text-zinc-400'}"
      onclick={toggleSettingsMenu}
      aria-label="Settings menu"
      aria-expanded={settingsOpen}
      data-testid="mobile-nav-settings-menu"
    >
      <Icon name="gear" size={18} />
      <span class="sr-only">Settings</span>
    </button>

    {#if settingsOpen}
      <!-- Dropup menu -->
      <div
        class="absolute bottom-full right-0 mb-2 w-48 rounded-lg border border-surface-700 bg-surface-900 shadow-lg"
        data-testid="settings-dropup-menu"
      >
        <button
          class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-zinc-400 transition-colors hover:bg-surface-800 hover:text-zinc-200"
          onclick={() => navigateAndClose('settings')}
          data-testid="dropup-all-settings"
        >
          <Icon name="gear" size={16} />
          All Settings
        </button>

        <button
          class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-zinc-400 transition-colors hover:bg-surface-800 hover:text-zinc-200"
          onclick={cycleBlurMode}
          title="Privacy blur: {blurLabel[$blurMode]}. Click to cycle."
          data-testid="dropup-blur-mode"
        >
          <Icon name={blurIcon[$blurMode]} size={16} />
          {blurLabel[$blurMode]}
        </button>

        <button
          class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-zinc-400 transition-colors hover:bg-surface-800 hover:text-zinc-200"
          onclick={toggleDarkMode}
          title={themeLabels[currentThemeMode($theme.darkMode)]}
          data-testid="dropup-theme-mode"
        >
          <Icon
            name={currentThemeMode($theme.darkMode) === 'dark'
              ? 'sun'
              : currentThemeMode($theme.darkMode) === 'light'
                ? 'moon'
                : 'computer'}
            size={16}
          />
          {themeLabels[currentThemeMode($theme.darkMode)]}
        </button>

        <button
          class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-zinc-400 transition-colors hover:bg-surface-800 hover:text-zinc-200"
          onclick={() => navigateAndClose('support')}
          data-testid="dropup-support"
        >
          <Icon name="hand-holding-heart" size={16} />
          Support Artists
        </button>
      </div>
    {/if}
  </div>
</nav>
