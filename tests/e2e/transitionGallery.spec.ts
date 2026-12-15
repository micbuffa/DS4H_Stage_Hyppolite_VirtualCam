import { expect, test } from '@playwright/test';
import { clickPanel } from './panelProjection';

/**
 * Effect gallery: replaces the TRANSITIONS page of the 3D panel. Selecting a camera shows real stills in every
 * preview (A = source of the reference screen, B = selected camera); clicking an effect attaches it to the
 * selected camera, a second click removes it. Nothing is chosen by default. Non-modal: cameras and DIFFUSER stay on the 3D panel.
 */
test('previews passages with real stills, attaches an effect per camera and removes it by a second click', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/'); await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 120_000 });
  const opener = page.getByRole('button', { name: /Effets de transition/ });
  const gallery = page.getByRole('dialog', { name: 'Effets de transition' });
  const command = (id: string) => gallery.locator(`[data-panel-command="${id}"]`);
  const press = async (id: string) => { await expect(command(id)).toBeVisible(); await command(id).click({ force: true }); };
  const card = (mode: string) => gallery.locator(`[data-transition-mode="${mode}"]`);
  const cameraLine = gallery.locator('[data-gallery="camera"]');
  const shot = (key: 'a' | 'b') => gallery.evaluate((node, name) => (node as HTMLElement).style.getPropertyValue(name), `--shot-${key}`);
  await expect(opener).toContainText('Aucun'); await expect(opener).toHaveAttribute('aria-expanded', 'false');
  const routes = await page.locator('#feed-status').textContent();

  await opener.click();
  await expect(gallery).toBeVisible(); await expect(opener).toHaveAttribute('aria-expanded', 'true');
  await expect(gallery.locator('[data-transition-mode]')).toHaveCount(13);
  for (const family of ['Essentiels', 'Grilles', 'Graphiques', 'Trajet']) await expect(gallery.getByRole('group', { name: family })).toBeVisible();
  await expect(gallery.locator('[data-transition-mode][aria-pressed="true"]')).toHaveCount(0);
  await expect(cameraLine).toContainText('C1 passera à l’écran par une coupe directe.');
  // Every card, the cut included: first click selects, second click deselects.
  for (const mode of ['cut', 'dissolve', 'drone-spiral']) {
    await card(mode).click(); await expect(card(mode)).toHaveAttribute('aria-pressed', 'true');
    await expect(gallery.locator('[data-transition-mode][aria-pressed="true"]')).toHaveCount(1);
    await card(mode).click(); await expect(gallery.locator('[data-transition-mode][aria-pressed="true"]')).toHaveCount(0);
    await expect(gallery.locator('[data-gallery="status"]')).toHaveText('Aucun effet choisi');
  }
  await expect(opener).toContainText('Aucun'); await expect(page.locator('#transition-status')).toHaveText('Aucun effet choisi');
  // Real stills of the cameras replace the generic A/B colours in every preview.
  await expect(gallery).toHaveClass(/has-shots/, { timeout: 30_000 });
  expect(await shot('a')).toMatch(/^url\("data:image\/jpeg;base64,/);
  await expect(card('dissolve').locator('.thumb-b b')).toHaveText('C1');
  const running = await card('dissolve').locator('.thumb-b').evaluate((node) => node.getAnimations().map((animation) => animation.playState));
  expect(running).toEqual(['running']);

  // Selecting a camera on the 3D panel (gallery open) shows its image as B in all previews.
  const before = await shot('b');
  await clickPanel(page, 'camera-4');
  await expect(card('dissolve').locator('.thumb-b b')).toHaveText('C4', { timeout: 30_000 });
  await expect(card('mosaic').locator('.thumb-a b')).toHaveText('C1');
  expect(await shot('b')).not.toBe(before);
  await expect(cameraLine).toContainText('C4 passera à l’écran par une coupe directe.');
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'test-results/effect-gallery.png' });

  // Camera, then effect: the effect is attached to C4 with its own settings.
  await card('glitch').click();
  await expect(cameraLine).toContainText('Effet de C4 : Glitch.');
  await expect(gallery.locator('[data-gallery="attached"]')).toHaveText('');
  await press('duration-plus');
  await expect(gallery.locator('[data-gallery="status"]')).toHaveText('Glitch · 700 ms');
  await press('wipe-direction'); await press('grid-size'); await expect(command('grid-size')).toHaveText('BANDES · 9');
  await press('wipe-direction');
  // Another camera has no effect (cut) until one is attached to it.
  await clickPanel(page, 'camera-7');
  await expect(gallery.locator('[data-gallery="status"]')).toHaveText('Aucun effet choisi');
  await card('dissolve').click();
  await expect(gallery.locator('[data-gallery="attached"]')).toHaveText('Autres caméras : C4 Glitch');
  // Back to C4: its effect and duration come back.
  await clickPanel(page, 'camera-4');
  await expect(gallery.locator('[data-gallery="status"]')).toHaveText('Glitch · 700 ms');
  await expect(card('glitch')).toHaveAttribute('aria-pressed', 'true');
  // Second click on the chosen effect: nothing is chosen for C4 any more; C7 keeps its effect.
  await card('glitch').click();
  await expect(cameraLine).toContainText('C4 passera à l’écran par une coupe directe.');
  await expect(gallery.locator('[data-transition-mode][aria-pressed="true"]')).toHaveCount(0);
  await expect(gallery.locator('[data-gallery="attached"]')).toHaveText('Autres caméras : C7 Fondu enchaîné');
  await expect(page.locator('#feed-status')).toHaveText(routes!);

  // C7 carries its dissolve: DIFFUSER plays it, cancellable from the gallery.
  await clickPanel(page, 'camera-7');
  await expect(gallery.locator('[data-gallery="status"]')).toContainText('Fondu enchaîné');
  for (let i = 0; i < 6; i++) await press('duration-plus');
  await clickPanel(page, 'broadcast');
  await expect(command('cancel-transition')).toHaveAttribute('aria-disabled', 'false', { timeout: 30_000 });
  await press('cancel-transition');
  await expect(gallery.locator('[data-gallery="message"]')).toContainText('Transition annulée', { timeout: 30_000 });
  await expect(page.locator('#feed-status')).toHaveText(routes!);

  await page.keyboard.press('Escape');
  await expect(gallery).toBeHidden(); await expect(opener).toHaveAttribute('aria-expanded', 'false');
  await clickPanel(page, 'broadcast');
  await expect(page.locator('#feed-status')).toContainText('Écran 1 ← C7', { timeout: 30_000 });
  await page.screenshot({ path: 'test-results/effect-gallery-closed.png' });
  expect(errors).toEqual([]);
});
