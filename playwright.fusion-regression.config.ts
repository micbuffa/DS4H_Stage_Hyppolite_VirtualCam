import {defineConfig} from '@playwright/test';
import concert from './playwright.concert.config';
export default defineConfig({
 ...concert,testMatch:['headerAlignment.spec.ts','routing.spec.ts','editing.spec.ts'],
 use:{...concert.use,viewport:{width:1280,height:720}},
});
