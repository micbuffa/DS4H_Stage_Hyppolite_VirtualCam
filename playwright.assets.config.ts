import {defineConfig} from '@playwright/test';
import concert from './playwright.concert.config';
export default defineConfig({
 ...concert,testMatch:'asset-modules.spec.ts',
 use:{...concert.use,baseURL:process.env.AYA_ASSETS_TEST_URL??'http://127.0.0.1:5189'},
 webServer:process.env.AYA_ASSETS_TEST_URL?undefined:{command:`"${process.execPath}" --preserve-symlinks-main node_modules/vite/bin/vite.js --host 127.0.0.1 --mode e2e --port 5189 --strictPort`,url:'http://127.0.0.1:5189',timeout:120000},
});
