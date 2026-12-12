import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: 'http://127.0.0.1:5187',
    viewport: { width: 1280, height: 720 },
    launchOptions: { executablePath: process.env.AYA_CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --mode e2e --port 5187 --strictPort',
    url: 'http://127.0.0.1:5187',
    reuseExistingServer: !!process.env.AYA_REUSE_SERVER,
  },
});
