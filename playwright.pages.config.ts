import { defineConfig } from '@playwright/test';
import base from './playwright.decors.config';
export default defineConfig({
  ...base,testMatch:'pages-deployment.spec.ts',metadata:{pagesDeployment:true},
  use:{...base.use,baseURL:'http://127.0.0.1:5198/DS4H_Stage_Hyppolite_VirtualCam/'},
  webServer:process.env.AYA_PAGES_TEST_URL?undefined:{command:`"${process.execPath}" --preserve-symlinks-main tests/e2e/serve-pages.mjs`,url:'http://127.0.0.1:5198/DS4H_Stage_Hyppolite_VirtualCam/',timeout:60000},
});
