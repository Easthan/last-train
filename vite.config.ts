import { defineConfig } from 'vite';
// Relative base, so the build runs from any folder (GitHub Pages serves /last-train/).
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: { hmr: false },
});
