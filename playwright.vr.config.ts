import { defineConfig } from '@playwright/test';
import base from './playwright.decors.config';
export default defineConfig({
  ...base, testMatch: 'vr-workflow.spec.ts', timeout: 180000,
  use: { ...base.use, baseURL: process.env.AYA_VR_TEST_URL??'http://127.0.0.1:5196', viewport:{width:1280,height:800},deviceScaleFactor:1 },
  webServer: process.env.AYA_VR_TEST_URL?undefined:{ command: `"${process.execPath}" --preserve-symlinks-main node_modules/vite/bin/vite.js --host 127.0.0.1 --mode e2e --port 5196 --strictPort`,
    url:'http://127.0.0.1:5196',reuseExistingServer:false,timeout:120000 },
});
