import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [svelte(), tailwindcss(), viteSingleFile({ removeViteModuleLoader: true })],
  server: {
    port: Number(process.env.PORT) || 5173,
    strictPort: false,
  },
  test: {
    environment: 'jsdom',
    fileParallelism: false,
    include: ['tests/unit/**/*.test.js'],
    setupFiles: ['tests/unit/setup.js'],
  },
});
