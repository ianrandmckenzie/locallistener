<script>
  import { setSetting } from '../lib/stores/settings.js';
  import { aiAvailable } from '../lib/ai/provider.js';
  import { aiGenerateTheme } from '../lib/aiTheme.js';
  import { showToast } from '../lib/toast.js';

  let prompt = $state('');
  let busy = $state(false);
  let error = $state('');

  async function generate() {
    if (!prompt.trim() || busy) return;
    busy = true;
    error = '';
    try {
      const theme = await aiGenerateTheme(prompt.trim());
      await setSetting('theme', theme);
      showToast(`Applied "${theme.themeName}".`);
    } catch (err) {
      error = err.message;
    }
    busy = false;
  }
</script>

<div class="rounded-xl border border-surface-600 bg-surface-900/60 p-3" data-testid="theme-ai-generator">
  <p class="mb-1.5 text-xs font-medium text-zinc-400">Generate a theme with AI</p>

  {#if !aiAvailable()}
    <p class="text-xs text-zinc-500">
      Configure an AI provider in the <span class="font-medium text-zinc-300">Assistant</span> view, or a backend under
      <span class="font-medium text-zinc-300">Advanced → Third-party backend</span>, to use this.
    </p>
  {:else}
    <p class="mb-2 text-xs text-zinc-500">
      Describe the vibe — e.g. "cyberpunk neon nightclub" or "cozy vinyl
      record shop" — and it'll pick colors, fonts, and shapes to match.
    </p>
    <div class="flex flex-wrap gap-2">
      <input
        class="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm outline-none focus:border-accent-500"
        placeholder="Describe a theme…"
        bind:value={prompt}
        onkeydown={(e) => e.key === 'Enter' && generate()}
        data-testid="theme-ai-prompt"
      />
      <button
        class="btn-solid shrink-0 rounded-lg bg-accent-500 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-40"
        disabled={busy || !prompt.trim()}
        onclick={generate}
        data-testid="theme-ai-generate"
      >{busy ? 'Designing…' : '✨ Generate'}</button>
    </div>
    {#if error}
      <p class="mt-2 text-xs text-red-400" role="alert">{error}</p>
    {/if}
  {/if}
</div>
