import { expect, test } from '@playwright/test';
import { chooseEffect, clickPanel } from './panelProjection';


test('wires a screen added by other code for broadcast, effects and the panel, then forgets it', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/tests/e2e/fixtures/projection.html?wm=absent');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  /** Fixture hooks playing the other code (see tests/e2e/fixtures/projection.ts). */
  const run = (name: string, ...args: unknown[]) => page.evaluate(([hook, values]) => (window as unknown as Record<string, (...items: unknown[]) => unknown>)[hook as string](...(values as unknown[])), [name, args] as const);
  const texture = () => run('addedScreenTexture');
  const routes = page.locator('#feed-status');
  await expect(routes).toHaveText('Écran 1 ← C1 · Écran 2 ← C1 · Écran 3 ← C1');

  // Other code adds a screen above the stage: detected, wired, and showing the image of screen 1 at once.
  await run('addExternalConcertScreen', 'Fond de scène');
  await expect(routes).toHaveText('Écran 1 ← C1 · Écran 2 ← C1 · Écran 3 ← C1 · Écran 4 ← C1', { timeout: 30_000 });
  await expect.poll(texture).toBe('feed-capture-camera-1');
  await page.screenshot({ path: 'test-results/ecran-ajoute.png' });

  // The panel offers it among ÉCRANS CIBLES: C5 on screen 4 only.
  const four = [1, 2, 3, 4];
  await clickPanel(page, 'camera-5', four);
  await clickPanel(page, 'screen-4', four); await clickPanel(page, 'screen-1', four);
  await clickPanel(page, 'broadcast', four);
  await expect(routes).toHaveText('Écran 1 ← C1 · Écran 2 ← C1 · Écran 3 ← C1 · Écran 4 ← C5', { timeout: 30_000 });
  await expect.poll(texture).toBe('feed-capture-camera-5');
  await page.screenshot({ path: 'test-results/ecran-ajoute-c5.png' });

  // TOUS LES ÉCRANS with an effect: the passage also plays on the added screen.
  await clickPanel(page, 'camera-7', four); await chooseEffect(page, 'Fondu enchaîné');
  await clickPanel(page, 'all', four); await clickPanel(page, 'broadcast', four);
  await expect(routes).toHaveText('Écran 1 ← C7 · Écran 2 ← C7 · Écran 3 ← C7 · Écran 4 ← C7', { timeout: 60_000 });
  await expect.poll(texture).toBe('feed-capture-camera-7');

  // The other code removes it: the régie forgets it, the three built-in screens go on.
  await run('removeExternalConcertScreen');
  await expect(routes).toHaveText('Écran 1 ← C7 · Écran 2 ← C7 · Écran 3 ← C7');
  await clickPanel(page, 'camera-2'); await clickPanel(page, 'broadcast');
  await expect(routes).toHaveText('Écran 1 ← C2 · Écran 2 ← C2 · Écran 3 ← C2', { timeout: 30_000 });
  await page.screenshot({ path: 'test-results/ecran-retire.png' });
  expect(errors).toEqual([]);
});
