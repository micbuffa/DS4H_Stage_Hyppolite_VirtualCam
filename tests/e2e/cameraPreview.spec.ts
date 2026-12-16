import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { clickPanel } from './panelProjection';

async function ready(page: Page) {
  await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
}
const position = async (view: Locator) => (await view.getAttribute('data-position'))!.split(',').map(Number);
const distance = (a: number[], b: number[]) => Math.hypot(...a.map((value, index) => value - b[index]));
/** Mean colour and spread of the preview area, from a real screenshot of the page. */
async function image(page: Page, view: Locator) {
  const box = (await view.boundingBox())!;
  const png = await page.screenshot({ clip: { x: box.x + 2, y: box.y + 2, width: box.width - 4, height: box.height - 4 } });
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let sum = 0, square = 0, count = 0;
    for (let i = 0; i < pixels.length; i += 16) { const value = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3; sum += value; square += value * value; count++; }
    const mean = sum / count;
    return { mean, spread: Math.sqrt(square / count - mean * mean), png: data };
  }, png.toString('base64'));
}

test('previews any camera off air and navigates its view like Blender: orbit, Shift pan, Ctrl travelling, wheel, Escape', async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/'); await ready(page);
  const window = page.locator('#camera-preview'), view = window.locator('[data-preview="view"]'), status = window.locator('[data-preview="status"]');
  await expect(window).toBeHidden();
  await page.locator('#camera-preview-open').click();
  await expect(window).toBeVisible();
  await expect(page.locator('#camera-preview-open')).toHaveAttribute('aria-expanded', 'true');
  // C1 is on the three screens at start.
  await expect(window.locator('[data-preview="title"]')).toHaveText('Aperçu C1');
  await expect(status).toHaveText('À l’antenne · écrans 1, 2, 3');
  await expect(window.locator('[data-preview="project"]')).toBeDisabled();

  // Another camera, off air: the panel selection follows, the screens do not change.
  await window.locator('[data-preview="camera"]').selectOption('5');
  await expect(window.locator('[data-preview="title"]')).toHaveText('Aperçu C5');
  await expect(status).toHaveText('Hors antenne');
  await expect(page.locator('#selected-camera')).toContainText('C5');
  await expect(page.locator('#feed-status')).toContainText('Écran 1 ← C1');
  await expect(window.locator('[data-preview="project"]')).toBeEnabled();
  await clickPanel(page, 'pause');
  await expect.poll(async () => (await image(page, view)).spread, { timeout: 30000 }).toBeGreaterThan(8);
  const shot = await image(page, view);
  await view.screenshot({ path: 'test-results/apercu-c5.png' });

  const box = (await view.boundingBox())!, cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const drag = async (dx: number, dy: number, modifier?: 'Shift' | 'Control', escape = false) => {
    if (modifier) await page.keyboard.down(modifier);
    await page.mouse.move(cx, cy); await page.mouse.down();
    await page.mouse.move(cx + dx, cy + dy, { steps: 8 });
    if (escape) await page.keyboard.press('Escape');
    await page.mouse.up();
    if (modifier) await page.keyboard.up(modifier);
  };
  const start = await position(view);
  // Orbit: around the pivot in front of the camera; the distance to it stays.
  await drag(120, 0);
  const orbited = await position(view);
  expect(distance(orbited, start)).toBeGreaterThan(1);
  await expect.poll(async () => (await image(page, view)).png).not.toBe(shot.png);
  // Shift: pan, the height changes with a vertical drag.
  await drag(0, 60, 'Shift');
  const panned = await position(view);
  expect(panned[1]).toBeGreaterThan(orbited[1] + 0.2);
  // Ctrl: travelling, then the wheel back.
  await drag(0, -80, 'Control');
  const travelled = await position(view);
  expect(distance(travelled, panned)).toBeGreaterThan(0.5);
  await page.mouse.move(cx, cy); await page.mouse.wheel(0, 300);
  await expect.poll(async () => distance(await position(view), travelled)).toBeGreaterThan(0.5);
  const wheeled = await position(view);
  // Escape during a drag puts the camera back where the drag started.
  await drag(200, 40, undefined, true);
  expect(distance(await position(view), wheeled)).toBeLessThan(0.011);
  await view.screenshot({ path: 'test-results/apercu-navigation.png' });

  // DIFFUSER from the preview: C5 goes on the target screen, the status says so.
  await window.locator('[data-preview="broadcast"]').click();
  await expect(page.locator('#feed-status')).toContainText('Écran 1 ← C5', { timeout: 30000 });
  await expect(status).toHaveText('À l’antenne · écran 1');

  // The window moves by its title bar and closes; nothing is rendered for it once closed.
  const head = window.locator('.camera-preview-head'), before = (await window.boundingBox())!;
  const grip = (await head.locator('.recorder-grip').boundingBox())!;
  await page.mouse.move(grip.x + 4, grip.y + 4); await page.mouse.down(); await page.mouse.move(grip.x - 200, grip.y + 120, { steps: 6 }); await page.mouse.up();
  const after = (await window.boundingBox())!;
  expect(after.x).toBeLessThan(before.x - 150); expect(after.y).toBeGreaterThan(before.y + 80);
  await page.screenshot({ path: 'test-results/apercu-fenetre.png' });
  const shown = await image(page, view), area = (await view.boundingBox())!;
  await window.locator('[data-preview="close"]').click();
  await expect(window).toBeHidden();
  // Behind the closed window: the observer's view, not the camera image any more.
  const behind = await page.screenshot({ clip: { x: area.x + 2, y: area.y + 2, width: area.width - 4, height: area.height - 4 } });
  expect(behind.toString('base64')).not.toBe(shown.png);
  await expect(page.locator('#camera-preview-open')).toHaveAttribute('aria-expanded', 'false');
  expect(errors).toEqual([]);
});
