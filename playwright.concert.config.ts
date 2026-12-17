import {defineConfig} from '@playwright/test';
const graphics=process.env.CONCERT_GPU==='hardware'?['--use-gl=angle','--use-angle=d3d11','--enable-gpu']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
export default defineConfig({
 testDir:'./tests/e2e',testMatch:'concert-integration.spec.ts',workers:1,timeout:240000,
 use:{baseURL:process.env.AYA_INTEGRATION_TEST_URL??'http://127.0.0.1:5188',channel:'chrome',actionTimeout:30000,navigationTimeout:90000,
  viewport:{width:1440,height:900},deviceScaleFactor:1,
  launchOptions:{args:graphics},screenshot:'only-on-failure'},
 webServer:process.env.AYA_INTEGRATION_TEST_URL?undefined:{command:`"${process.execPath}" --preserve-symlinks-main node_modules/vite/bin/vite.js --host 127.0.0.1 --mode e2e --port 5188 --strictPort`,url:'http://127.0.0.1:5188',reuseExistingServer:false,timeout:120000},
});
