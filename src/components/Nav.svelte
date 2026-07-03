<script>
  import { activeView, navigate } from '../lib/stores/ui.js';
  import { incompleteTracks } from '../lib/assistant.js';
  import { blurMode, theme, setSetting } from '../lib/stores/settings.js';
  import Icon from './Icon.svelte';

  const baseItems = [
    { id: 'library', label: 'Library', icon: 'library' },
    { id: 'playlists', label: 'Playlists', icon: 'playlists' },
    { id: 'upload', label: 'Upload', icon: 'upload' },
  ];

  let items = $derived(
    $incompleteTracks.length > 0
      ? [...baseItems, { id: 'assistant', label: 'Assistant', icon: 'headphones', badge: $incompleteTracks.length }]
      : baseItems
  );

  const BLUR_MODES = ['selective', 'all', 'none'];
  const blurIcon = { selective: 'eye-low-vision', all: 'eye-closed', none: 'eye' };
  const blurLabel = { selective: 'Selective blur', all: 'Blur all', none: 'Blur none' };

  function cycleBlurMode() {
    const i = BLUR_MODES.indexOf($blurMode);
    setSetting('blurMode', BLUR_MODES[(i + 1) % BLUR_MODES.length]);
  }

  function toggleDarkMode() {
    setSetting('theme', { ...$theme, darkMode: !$theme.darkMode });
  }
</script>

<!-- Desktop sidebar; hidden on mobile where MobileNav takes over -->
<nav
  class="pattern-sidebar hidden w-56 shrink-0 flex-col gap-1 border-r border-surface-700 bg-surface-900 p-4 md:flex"
  aria-label="Main"
>
  <p class="mb-4 px-2 text-lg font-bold tracking-tight text-accent-400">
    LocalPlayer
  </p>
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
        <span class="ml-auto rounded-full bg-accent-500 px-2 py-0.5 text-[10px] font-bold text-on-accent">{item.badge}</span>
      {/if}
    </button>
  {/each}

  <!-- Blur mode + dark/light + Settings pinned to the bottom of the sidebar -->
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
      title={$theme.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      data-testid="nav-dark-mode"
    >
      {#if $theme.darkMode}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>
        Dark mode
      {:else}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
        Light mode
      {/if}
    </button>

    <button
      class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors
        {$activeView === 'settings'
        ? 'bg-surface-700 text-zinc-100'
        : 'text-zinc-400 hover:bg-surface-800 hover:text-zinc-200'}"
      onclick={() => navigate('settings')}
      data-testid="nav-settings"
    >
      <Icon name="settings" size={18} />
      Settings
    </button>
  </div>
</nav>
