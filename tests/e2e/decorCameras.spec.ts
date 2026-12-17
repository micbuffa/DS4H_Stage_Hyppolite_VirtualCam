import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createPreset } from '../../packages/stage-kit/src/domain/decors/decorDocument';
import { sourceFromDocument } from '../../src/domain/concert/concertSource';
import { chooseEffect, clickPanel, slidePanel } from './panelProjection';
import { cameraLabelPosition, worldPosition } from './cameraProjection';
import type {} from './fixtures/concertDiagnostics';

/** Régie page with the test-only observations of the decor fusion (no diagnostic global in the delivered build). */
async function openWithDecor(page: Page) {
  await page.route('**/index.html', async (route) => {
    const response = await route.fetch(), html = (await response.text()).replace('/src/main.ts', '/tests/e2e/fixtures/concertDiagnostics.ts');
    await route.fulfill({ response, body: html });
  });
  await page.goto('/index.html');
  await expect(page.locator('#status')).toContainText('Prêt', { timeout: 120_000 });
  const document = createPreset('festival');
  document.audience = { layout: 'rows', count: 0, radius: 18, spacing: 1.6, color: '#445b78' };
  const source = sourceFromDocument(document, 'Festival test', { performers: true, audience: false });
  await page.locator('#concert-file').setInputFiles({ name: 'festival.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(source)) });
  await expect(page.locator('#concert-workspace-status')).toHaveText('Festival test', { timeout: 60_000 });
  await expect(page.locator('#concert-workspace-status')).toHaveAttribute('data-state', 'ready');
}

/**
 * Merge of 17 December 2026: every camera action of the régie still works once a decor of Aya is loaded.
 * Real Chrome rendering; the decor screens are checked through their materials, not their pixels.
 */
test('selects, frames, moves, broadcasts, travels, adds and removes cameras on a loaded decor', async ({ page }, info) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openWithDecor(page);
  const state = () => page.evaluate(() => window.__concertTest.state());
  const decor = await state();
  expect(decor.displays.length).toBeGreaterThan(0);
  expect(decor.cameras).toHaveLength(9);
  await clickPanel(page, 'pause');

  // Selection: panel key, then the camera case in the scene (decor meshes never catch the left click).
  await clickPanel(page, 'camera-4'); await expect(page.locator('#selected-camera')).toContainText('C4');
  const label = cameraLabelPosition(5); await page.mouse.click(label.x, label.y);
  await expect(page.locator('#selected-camera')).toContainText('C5');

  // FOV slider and editing tools (the recording question is refused).
  await slidePanel(page, 'fov-slider', 70); await expect(page.locator('#selected-camera')).toContainText('70°');
  await slidePanel(page, 'fov-slider', 34); await expect(page.locator('#selected-camera')).toContainText('34°');
  await clickPanel(page, 'move');
  await expect(page.locator('#movement-question')).toHaveText('Enregistrer le mouvement de C5 ?');
  await page.locator('[data-movement="refuse"]').click();
  await expect(page.locator('#panel-message')).toContainText('Déplacement monde');
  await clickPanel(page, 'move');
  await clickPanel(page, 'aim'); await clickPanel(page, 'reset');

  // Broadcast with a crossfade on all screens: still three outputs, the decor screens show C5.
  await chooseEffect(page, 'Fondu enchaîné');
  await clickPanel(page, 'all'); await clickPanel(page, 'broadcast');
  await expect(page.locator('#feed-status')).toHaveText('Écran 1 ← C5 · Écran 2 ← C5 · Écran 3 ← C5', { timeout: 60_000 });
  await expect.poll(async () => (await state()).displays.filter((display) => display.sourceId !== undefined).every((display) => display.texture?.includes('capture-camera-5')), { timeout: 30_000 }).toBe(true);
  expect((await state()).capturedVideo).toBe(0);

  // Virtual travel between two framings, through the decor obstacles.
  await clickPanel(page, 'camera-4');
  await chooseEffect(page, 'Trajet virtuel');
  await clickPanel(page, 'broadcast');
  await expect(page.locator('#feed-status')).toHaveText('Écran 1 ← C4 · Écran 2 ← C4 · Écran 3 ← C4', { timeout: 90_000 });
  await page.screenshot({ path: info.outputPath('decor-cameras-diffusion.png') });

  // Right click on the floor in front of the stage: add a camera there, then remove it.
  const menu = page.locator('.projection-menu');
  const spot = worldPosition(-12, 0, -6);
  await page.mouse.click(spot.x, spot.y, { button: 'right' });
  await menu.getByRole('menuitem', { name: 'Ajouter une caméra ici' }).click();
  await expect(page.locator('#panel-message')).toHaveText('C10 ajoutée.');
  await expect(page.locator('#selected-camera')).toContainText('C10');
  await expect.poll(async () => (await state()).cameras.length).toBe(10);
  await page.mouse.click(spot.x, spot.y, { button: 'right' });
  await menu.getByRole('menuitem', { name: 'Supprimer C10' }).click();
  await expect(page.locator('#panel-message')).toHaveText('C10 supprimée.');
  await expect.poll(async () => (await state()).cameras.length).toBe(9);

  // Camera preview over the decor.
  await page.locator('#camera-preview-open').click();
  await expect(page.locator('#camera-preview')).toBeVisible();
  await page.screenshot({ path: info.outputPath('decor-cameras-apercu.png') });
  expect(errors).toEqual([]);
});
