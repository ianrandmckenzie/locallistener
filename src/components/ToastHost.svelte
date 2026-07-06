<script>
  import { fly, fade } from 'svelte/transition';
  import { toasts, dismissToast } from '../lib/toast.js';
  import Icon from './Icon.svelte';

  const iconFor = {
    success: 'file-circle-check',
    error: 'triangle-exclamation',
    info: 'file-circle-check',
  };
</script>

<div
  class="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6"
  aria-live="polite"
>
  {#each $toasts as toast (toast.id)}
    <div
      class="pointer-events-auto flex max-w-sm items-center gap-2 rounded-lg border border-surface-600 bg-surface-800 px-4 py-2.5 text-sm shadow-lg
        {toast.kind === 'error' ? 'text-red-300' : 'text-zinc-100'}"
      in:fly={{ y: 12, duration: 180 }}
      out:fade={{ duration: 120 }}
      role="status"
      data-testid="toast"
    >
      <Icon
        name={iconFor[toast.kind] || 'file-circle-check'}
        size={14}
        class={toast.kind === 'error' ? 'text-red-400' : 'text-accent-400'}
      />
      <span class="min-w-0">{toast.message}</span>
      <button
        class="ml-1 shrink-0 text-zinc-500 hover:text-zinc-300"
        onclick={() => dismissToast(toast.id)}
        aria-label="Dismiss"><Icon name="close" size={12} /></button
      >
    </div>
  {/each}
</div>
