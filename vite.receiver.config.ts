import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

/**
 * Separate build of the receiver page (T23), served by the local receiver service from `dist-receiver/`.
 * It contains no BabylonJS scene and no régie code; it is never served by the régie dev server build.
 */
export default defineConfig({
  root: fileURLToPath(new URL('./src/receiver/', import.meta.url)),
  base: './',
  cacheDir: fileURLToPath(new URL('./node_modules/.vite-receiver', import.meta.url)),
  build: {
    outDir: fileURLToPath(new URL('./dist-receiver/', import.meta.url)),
    emptyOutDir: true,
    // Inline-free output: the service's Content-Security-Policy allows same-origin scripts only.
    modulePreload: { polyfill: false },
  },
});
