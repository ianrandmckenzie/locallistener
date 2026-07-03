<script>
  import { activeView, navigate } from '../lib/stores/ui.js';
  import { incompleteTracks } from '../lib/assistant.js';
  import Icon from './Icon.svelte';

  let items = $derived([
    { id: 'library', label: 'Library', icon: 'library' },
    { id: 'favorites', label: 'Favorites', icon: 'heart' },
    { id: 'playlists', label: 'Playlists', icon: 'playlists' },
    { id: 'upload', label: 'Upload', icon: 'upload' },
    ...($incompleteTracks.length > 0
      ? [{ id: 'assistant', label: 'Assistant', icon: 'headphones' }]
      : []),
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ]);
</script>

<!-- Mobile bottom tab bar, rendered below the player bar in the app shell -->
<nav
  class="pattern-sidebar flex border-t border-surface-700 bg-surface-900 md:hidden"
  aria-label="Main"
>
  {#each items as item (item.id)}
    <button
      class="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium
        {$activeView === item.id ? 'text-accent-400' : 'text-zinc-400'}"
      onclick={() => navigate(item.id)}
      data-testid="mobile-nav-{item.id}"
    >
      <Icon name={item.icon} size={18} />
      {item.label}
    </button>
  {/each}
</nav>
