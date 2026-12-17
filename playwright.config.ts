import { defineConfig } from '@playwright/test';

// T25: CONCERT_GPU=hardware runs on the machine's GPU (ANGLE/Direct3D 11) for the hardware measures;
// by default the suite stays on SwiftShader so that results do not depend on the graphics driver.
const hardware = process.env.CONCERT_GPU === 'hardware';
const graphics = hardware ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL,
    baseURL: 'http://127.0.0.1:5187',
    viewport: { width: 1280, height: 720 },
    launchOptions: { executablePath: process.env.AYA_CHROME, args: graphics },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run dev -- --mode e2e --port 5187 --strictPort',
      url: 'http://127.0.0.1:5187',
      reuseExistingServer: false,
    },
    {
      // Local receiver service of T23, on loopback only for the tests (no LAN exposure during the suite).
      command: 'npm run build:receiver && node server/receiver/start.ts --host 127.0.0.1 --port 8797',
      url: 'http://127.0.0.1:8797/',
      reuseExistingServer: false,
    },
  ],
});
