import { defineConfig } from 'vite';
import { slim } from './tools/pack.mjs';

export default defineConfig({
  base: './',
  plugins: [slim()],
  server: { port: 8321, strictPort: true, hmr: false, watch: { ignored: ['**/tools/**', '**/docs/**'] } },
  preview: { port: 8322 },
  // Todo es ESM nativo: sin pre-bundle no hay recargas inesperadas al descubrir addons nuevos.
  optimizeDeps: { noDiscovery: true, include: [] },
  build: { target: 'esnext', chunkSizeWarningLimit: 4000 },
});
