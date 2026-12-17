import { expect, test } from '@playwright/test';
import { clickPanel } from './panelProjection';
import { cameraLabelPosition } from './cameraProjection';

test('selects a 3D camera without orbiting, toggles framing aids and returns to the home view', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Prêt à explorer');
  await page.waitForLoadState('networkidle');
  await clickPanel(page, 'pause');
  await expect(page.locator('#panel-message')).toContainText('Concert en pause');
  const selection = page.locator('#selected-camera');
  await expect(selection).toContainText('C1');
  const clip = { x: 880, y: 240, width: 180, height: 120 };
  const initialScreen = await page.screenshot({ clip });
  const position = cameraLabelPosition(2);
  await page.mouse.move(position.x, position.y);
  await page.mouse.down();
  await page.mouse.move(position.x + 70, position.y + 20, { steps: 10 });
  await page.mouse.up();
  await expect(selection).toContainText('C2');
  expect((await page.screenshot({ clip })).equals(initialScreen)).toBe(true);
  await clickPanel(page, 'aids');
  await page.getByLabel('Vue 3D navigable du laboratoire').focus();
  await page.keyboard.press('h');
  await page.keyboard.down('q');
  await expect(async () => { expect((await page.screenshot({ clip })).equals(initialScreen)).toBe(false); }).toPass();
  await page.keyboard.up('q');
  await page.keyboard.press('r');
  await expect(selection).toContainText('C2');
  await expect(async () => { expect((await page.screenshot({ clip })).equals(initialScreen)).toBe(true); }).toPass();
  await clickPanel(page, 'reset');
  await expect(selection).toContainText('C2');
  await page.mouse.move(1100, 400);
  await page.mouse.down();
  await page.mouse.move(1170, 440, { steps: 10 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Vue régie' }).click();
  expect((await page.screenshot({ clip })).equals(initialScreen)).toBe(true);
  expect(errors).toEqual([]);
});

test('renders nine distinct capture presets with editor helpers excluded', async ({ page }) => {
  // Nine full page loads; references renewed on 17 December 2026 for the merged stage and band models.
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  const views = new Set<string>();
  for (let id = 1; id <= 9; id++) {
    await page.goto(`/tests/e2e/fixtures/cameras.html?camera=${id}`);
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
    const canvas = page.getByLabel('Vue caméra de captation');
    const screenshot = await canvas.screenshot({ path: `test-results/t04-camera-${id}.png` });
    views.add(screenshot.toString('base64'));
    if ([4, 7, 8, 9].includes(id)) await expect(canvas).toHaveScreenshot(`capture-C${id}.png`, { maxDiffPixelRatio: 0.005 });
  }
  expect(views.size).toBe(9);
  expect(errors).toEqual([]);
});

test('shows the yellow frame of a clicked camera, hides it on a second click and shows it again on a third', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Prêt à explorer');
  await clickPanel(page, 'pause');
  await expect(page.locator('#panel-message')).toContainText('Concert en pause');
  await page.locator('#director-panel-open').click();
  const selection = page.locator('#selected-camera'), label = cameraLabelPosition(5);
  // Frame lines are #f2b64c; the selected body and label keep their colour whatever the aids.
  const clip = { x: Math.max(0, label.x - 160), y: Math.max(0, label.y - 140), width: 400, height: 260 };
  const yellow = async () => {
    const data = (await page.screenshot({ clip })).toString('base64');
    return page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
      const context = canvas.getContext('2d')!; context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 110 && pixels[i + 1] > 70 && pixels[i] - pixels[i + 2] > 45 && pixels[i + 1] - pixels[i + 2] > 15) count++;
      return count;
    }, data);
  };
  const click = async () => { await page.mouse.click(label.x, label.y); await page.waitForTimeout(300); };
  await click(); await expect(selection).toContainText('C5');
  const shown = await yellow();
  await page.screenshot({ path: 'test-results/cadre-c5-visible.png' });
  await click(); await expect(selection).toContainText('C5');
  const hidden = await yellow();
  await page.screenshot({ path: 'test-results/cadre-c5-masque.png' });
  expect(shown).toBeGreaterThan(hidden + 300); // Measured: 1 706 against 1 159.
  await click(); await expect(selection).toContainText('C5');
  expect(Math.abs((await yellow()) - shown)).toBeLessThan(20);
  // Hidden on C5, then another camera: it is selected and its frame is shown.
  await click(); expect(Math.abs((await yellow()) - hidden)).toBeLessThan(20);
  const other = cameraLabelPosition(3);
  await page.mouse.click(other.x, other.y); await expect(selection).toContainText('C3');
  await page.mouse.click(label.x, label.y); await expect(selection).toContainText('C5'); await page.waitForTimeout(300);
  expect(await yellow()).toBeGreaterThan(hidden + 300);
  expect(errors).toEqual([]);
});

test('selects every numbered 3D label from the observation view', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Prêt à explorer');
  for (let id = 1; id <= 9; id++) {
    const position = cameraLabelPosition(id);
    await page.mouse.click(position.x, position.y);
    await expect(page.locator('#selected-camera')).toContainText(`C${id} ·`);
  }
});
