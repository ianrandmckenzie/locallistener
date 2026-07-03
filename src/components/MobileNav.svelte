<script>
  import { activeView, navigate } from '../lib/stores/ui.js';

  const items = [
    { id: 'library', label: 'Library', icon: '🎵' },
    { id: 'playlists', label: 'Playlists', icon: '🗂️' },
    { id: 'upload', label: 'Upload', icon: '⬆️' },
  ];
</script>

<!-- Mobile bottom tab bar, rendered below the player bar in the app shell -->
<nav
  class="flex border-t border-surface-700 bg-surface-900 md:hidden"
  aria-label="Main"
>
  {#each items as item (item.id)}
    <button
      class="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium
        {$activeView === item.id ? 'text-accent-400' : 'text-zinc-400'}"
      onclick={() => navigate(item.id)}
      data-testid="mobile-nav-{item.id}"
    >
      <span class="text-base" aria-hidden="true">{item.icon}</span>
      {item.label}
    </button>
  {/each}
</nav>
