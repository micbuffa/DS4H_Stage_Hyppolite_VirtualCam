import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseEffect, clickPanel } from './panelProjection';

/**
 * T25 — section 9 applied to the transitions: cut, dissolve, complex effect, virtual travel, preview at rest,
 * and a dissolve with the projection window active. Three distinct initial sources (C2, C5, C9 on screens 1
 * to 3); passages run back to back on screen 1 for the whole measure. Reports mean/P95 frame time and the
 * peak of simultaneous render targets (captures, effect compositions, monitor and general image).
 * To run alone, preferably on the real GPU:
 *   CONCERT_BENCHMARK=1 CONCERT_GPU=hardware PLAYWRIGHT_CHROMIUM_CHANNEL=chrome npx playwright test transitionPerformance --workers=1
 */
const warmup = Number(process.env.CONCERT_WARMUP_S ?? 10), seconds = Number(process.env.CONCERT_MEASURE_S ?? 60);
const call = <T = unknown>(page: Page, name: string, ...args: unknown[]) =>
  page.evaluate(([method, values]) => (window as unknown as Record<string, (...input: unknown[]) => T>)[method as string](...(values as unknown[])), [name, args] as const);
interface Frames { fps: number; averageMs: number; p95Ms: number; samples: number; drawCalls: number; cpuFrameMs: number; maxTargets: number; peakTargets: string[]; gpu: string }
const idle = /Prêt à diffuser C\d|est déjà sur|Transition annulée/;

/** Back-to-back passages on screen 1 until `until()` is true; a refused travel tries the next camera. */
async function runPassages(page: Page, until: () => boolean, effect: string) {
  const cameras = [7, 4, 2, 6, 3, 8];
  let index = 0, completed = 0, refused = 0;
  while (!until()) {
    // Each camera carries its own effect: attach the measured one after selecting it.
    await clickPanel(page, `camera-${cameras[index++ % cameras.length]}`);
    await chooseEffect(page, effect);
    await clickPanel(page, 'broadcast');
    await expect.poll(async () => {
      const message = page.locator('#panel-message');
      return (await message.getAttribute('data-state')) === 'error' || idle.test((await message.textContent()) ?? '');
    }, { timeout: 60_000 }).toBe(true);
    if ((await page.locator('#panel-message').getAttribute('data-state')) === 'error') refused++; else completed++;
  }
  return { completed, refused };
}

async function measureCase(page: Page, effect: string | null) {
  let done = false;
  const loop = effect ? runPassages(page, () => done, effect) : Promise.resolve({ completed: 0, refused: 0 });
  await page.waitForTimeout(warmup * 1000);
  const frames = await call<Frames>(page, 'measureFrames', seconds);
  done = true;
  return { frames, passages: await loop };
}

test('measures cut, dissolve, complex effect, travel, preview and projection with three distinct sources', async ({ page, browser }) => {
  test.skip(!process.env.CONCERT_BENCHMARK, 'Recette de performance à lancer seule.');
  test.setTimeout(1_800_000);
  const report: Record<string, unknown> = { browser: browser.version(), warmupSeconds: warmup, measureSeconds: seconds };
  const save = () => writeFileSync('test-results/t25-performance-transitions.json', JSON.stringify(report, null, 2));
  await page.goto('/tests/e2e/fixtures/projection.html?wm=absent');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  await page.bringToFront();
  for (const [screens, camera] of [[[], 'camera-2'], [['screen-1', 'screen-2'], 'camera-5'], [['screen-2', 'screen-3'], 'camera-9']] as const) {
    for (const screen of screens) await clickPanel(page, screen);
    await clickPanel(page, camera);
    await clickPanel(page, 'broadcast');
    await expect(page.locator('#panel-message')).not.toContainText('Préparation', { timeout: 30_000 });
  }
  await expect(page.locator('#feed-status')).toHaveText('Écran 1 ← C2 · Écran 2 ← C5 · Écran 3 ← C9');
  // Passages target screen 1 only; screens 2 and 3 keep their distinct live sources.
  await clickPanel(page, 'screen-3'); await clickPanel(page, 'screen-1');
  await clickPanel(page, 'transition-page');

  report.rest = await measureCase(page, null); save();
  for (const [key, name] of [['cut', 'Coupe'], ['dissolve', 'Fondu enchaîné'], ['complex', 'Rolling Cubes'], ['travel', 'Trajet virtuel']] as const) {
    report[key] = await measureCase(page, name); save();
  }
  await clickPanel(page, 'transition-page');
  await clickPanel(page, 'preview-toggle');
  report.previewRest = await measureCase(page, null); save();
  await clickPanel(page, 'preview-toggle');

  // Dissolve while the general image is projected to the local window.
  await clickPanel(page, 'projection-page');
  const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 60_000 });
  await page.bringToFront();
  await clickPanel(page, 'projection-page');
  report.dissolveProjected = await measureCase(page, 'Fondu enchaîné'); save();
  await clickPanel(page, 'projection-page');
  await Promise.all([popup.waitForEvent('close'), clickPanel(page, 'projection-start')]);
  console.log(JSON.stringify(report, null, 2));
});
