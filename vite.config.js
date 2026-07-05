import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [svelte(), tailwindcss(), viteSingleFile({ removeViteModuleLoader: true })],
  server: {
    port: Number(process.env.PORT) || 5173,
    // Tauri dev expects the exact devUrl port; fail fast if it's taken.
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.js'],
    setupFiles: ['tests/unit/setup.js'],
  },
});
