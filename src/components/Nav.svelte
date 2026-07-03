<script>
  import { activeView, navigate } from '../lib/stores/ui.js';
  import Icon from './Icon.svelte';

  const items = [
    { id: 'library', label: 'Library', icon: 'library' },
    { id: 'playlists', label: 'Playlists', icon: 'playlists' },
    { id: 'upload', label: 'Upload', icon: 'upload' },
  ];
</script>

<!-- Desktop sidebar; hidden on mobile where MobileNav takes over -->
<nav
  class="hidden w-56 shrink-0 flex-col gap-1 border-r border-surface-700 bg-surface-900 p-4 md:flex"
  aria-label="Main"
>
  <p class="mb-4 px-2 text-lg font-bold tracking-tight text-accent-400">
    LocalPlayer
  </p>
  {#each items as item (item.id)}
    <button
      class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors
        {$activeView === item.id
        ? 'bg-surface-700 text-white'
        : 'text-zinc-400 hover:bg-surface-800 hover:text-zinc-200'}"
      onclick={() => navigate(item.id)}
      data-testid="nav-{item.id}"
    >
      <Icon name={item.icon} size={18} />
      {item.label}
    </button>
  {/each}

  <!-- Settings pinned to the bottom of the sidebar, separated from the main views -->
  <div class="mt-auto border-t border-surface-800 pt-3">
    <button
      class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors
        {$activeView === 'settings'
        ? 'bg-surface-700 text-white'
        : 'text-zinc-400 hover:bg-surface-800 hover:text-zinc-200'}"
      onclick={() => navigate('settings')}
      data-testid="nav-settings"
    >
      <Icon name="settings" size={18} />
      Settings
    </button>
  </div>
</nav>
