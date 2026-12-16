import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  base: './',
  // Concurrent Vite servers must never replace each other's hashed shader chunks.
  cacheDir: mode === 'e2e' ? '.cache/vite-e2e' : mode === 'test' ? '.cache/vite-unit' : '.cache/vite-dev',
  server:{watch:{ignored:['**/.cache/**','**/test-results/**','**/docs/site/**','**/dist-receiver/**']}},
  optimizeDeps: {
    entries: mode === 'e2e' ? ['index.html', 'decors.html', 'stage-viewer.html', 'tests/e2e/fixtures/*.html', 'tests/e2e/fixtures/vr-emulator.ts','tests/e2e/fixtures/concertDiagnostics.ts','tests/e2e/fixtures/concertVR.ts','tests/e2e/fixtures/assetDiagnostics.ts'] : ['index.html', 'decors.html', 'stage-viewer.html'],
  },
  build: { rollupOptions: { input: { main: 'index.html', decors: 'decors.html', stageViewer: 'stage-viewer.html' } } },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
  },
}));
