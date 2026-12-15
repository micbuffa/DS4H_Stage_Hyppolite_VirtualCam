import { statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * ENREGISTRER LA PROJECTION (addition of 15 December 2026): while projecting, a movable widget records what the
 * public sees, saves the video on the computer and replays it.
 */
const pointOf = (page: Page, name: string) => page.evaluate((mesh) => (window as unknown as { meshPoint(name: string): { x: number; y: number } }).meshPoint(mesh), name);
const rightClick = async (page: Page, name: string) => { const { x, y } = await pointOf(page, name); await page.mouse.click(x, y, { button: 'right' }); };
/** Size and mean brightness of the frame the player currently shows. */
const playerFrame = (page: Page) => page.evaluate(() => {
  const video = document.querySelector<HTMLVideoElement>('#recording-player video')!;
  const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
  const context = canvas.getContext('2d')!; context.drawImage(video, 0, 0, 160, 90);
  const data = context.getImageData(0, 0, 160, 90).data;
  let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
  return { width: video.videoWidth, height: video.videoHeight, time: video.currentTime, brightness: sum / (data.length / 4) / 3 };
});

test('records the projected image, saves it on the computer, replays it and saves again when the projection stops', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tests/e2e/fixtures/projection.html?wm=absent');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  const widget = page.locator('#projection-recorder'), toggle = widget.locator('[data-recorder="toggle"]'), replay = widget.locator('[data-recorder="replay"]');
  const menu = page.locator('.projection-menu');
  // No projection, no widget.
  await expect(widget).toBeHidden();

  await rightClick(page, 'camera-8-body');
  const [popup] = await Promise.all([page.waitForEvent('popup'), menu.getByRole('menuitem', { name: 'Projeter C8' }).click()]);
  await expect(popup.locator('#wait')).toBeHidden({ timeout: 30_000 });
  await expect(widget).toBeVisible();
  await expect(toggle).toHaveText('● Enregistrer');
  await expect(replay).toBeHidden();

  // The widget moves with the mouse, by its grip.
  const before = (await widget.boundingBox())!, grip = (await widget.locator('.recorder-grip').boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2); await page.mouse.down();
  await page.mouse.move(grip.x + 120, grip.y + 90, { steps: 6 }); await page.mouse.up();
  const after = (await widget.boundingBox())!;
  expect(after.x - before.x).toBeGreaterThan(80); expect(after.y - before.y).toBeGreaterThan(60);

  // One click records, the second saves the video on the computer.
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toHaveText(/^■ 0:0[1-9]$/, { timeout: 10_000 });
  await page.waitForTimeout(1_500);
  const [download] = await Promise.all([page.waitForEvent('download'), toggle.click()]);
  expect(download.suggestedFilename()).toMatch(/^projection-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.(webm|mp4)$/);
  const file = `test-results/${download.suggestedFilename()}`;
  await download.saveAs(file);
  expect(statSync(file).size).toBeGreaterThan(5_000);
  await expect(widget.locator('[data-recorder="status"]')).toHaveText('Vidéo sauvegardée.');
  await expect(widget.locator('[data-recorder="status"]')).toHaveAttribute('title', download.suggestedFilename());
  await expect(toggle).toHaveText('● Enregistrer');

  // « Rejouer » shows the take: the image of the public, at the projection size, not black.
  await replay.click();
  const player = page.locator('#recording-player');
  await expect(player).toBeVisible();
  await expect(player.locator('[data-player="name"]')).toHaveText(download.suggestedFilename());
  await expect.poll(async () => (await playerFrame(page)).time, { timeout: 15_000 }).toBeGreaterThan(0.3);
  const shown = await playerFrame(page);
  expect([shown.width, shown.height]).toEqual([1280, 720]);
  expect(shown.brightness).toBeGreaterThan(8);
  await page.screenshot({ path: 'test-results/projection-rejouee.png' });
  await player.locator('[data-player="close"]').click();
  await expect(player).toBeHidden();

  // A saved file can be opened again from the computer.
  await player.locator('[data-player="file"]').setInputFiles(file);
  await expect(player).toBeVisible();
  await expect(player.locator('[data-player="name"]')).toHaveText(download.suggestedFilename());
  await player.locator('[data-player="close"]').click();

  // Stopping the projection during a take saves it; « Rejouer » stays available.
  await toggle.click();
  await expect(toggle).toHaveText(/^■ 0:0[1-9]$/, { timeout: 10_000 });
  await rightClick(page, 'camera-8-body');
  const [second] = await Promise.all([page.waitForEvent('download'), popup.waitForEvent('close'), menu.getByRole('menuitem', { name: 'Arrêter la projection' }).click()]);
  expect(second.suggestedFilename()).toMatch(/^projection-.*\.(webm|mp4)$/);
  await expect(widget).toBeVisible();
  await expect(toggle).toBeHidden();
  await expect(replay).toBeVisible();
  expect(errors).toEqual([]);
});
