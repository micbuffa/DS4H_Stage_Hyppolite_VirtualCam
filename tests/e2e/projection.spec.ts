import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { clickPanel, slidePanel } from './panelProjection';

type Status = {
  general: boolean; last: boolean; targets: string[]; categories: string[]; size: { width: number; height: number } | null; aspect: number | null;
  previewShows: boolean; cameras: string[]; observer: number[]; layerMask: number | null; outOfOrder: number; checkedFrames: number;
};
type Sample = { inside: boolean; x: number; y: number; color: number[] | null };
type Samples = { screen1: Sample; screen3: Sample; panel: Sample | null; helper: Sample | null; png: string };

const status = (page: Page) => page.evaluate(() => (window as unknown as { generalStatus(): Status }).generalStatus());
const samples = (page: Page) => page.evaluate(() => (window as unknown as { generalSamples(): Promise<Samples> }).generalSamples());
const call = (page: Page, name: 'paintMarkers' | 'restoreMarkers') => page.evaluate((method) => (window as unknown as Record<string, () => void>)[method](), name);
const near = (actual: number[] | null, expected: number[], tolerance = 6) => {
  expect(actual).not.toBeNull();
  expected.forEach((value, index) => expect(Math.abs(actual![index] - value)).toBeLessThanOrEqual(tolerance));
};
const save = (png: string, name: string) => writeFileSync(`test-results/${name}`, Buffer.from(png.split(',')[1], 'base64'));

test('produces one clean terminal general image with the three screens, shown only in its dedicated preview', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/tests/e2e/fixtures/projection.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });

  const initial = await status(page);
  expect(initial.general).toBe(false);
  expect(initial.targets).toEqual(['feed-capture-camera-1']);
  expect(initial.cameras).toContain('projection-camera');
  expect(initial.cameras.filter((name) => name.startsWith('capture-camera-'))).toHaveLength(9);
  const routes = await page.locator('#feed-status').textContent();
  await expect(page.locator('#projection-status')).toHaveText('Aperçu général désactivé · Local uniquement');

  await clickPanel(page, 'projection-preview');
  await expect.poll(async () => (await status(page)).previewShows, { timeout: 30_000 }).toBe(true);
  await expect(page.locator('#projection-status')).toHaveText(/^Vue générale · FOV 60° · Local uniquement$/);
  const open = await status(page);
  expect(open).toMatchObject({ general: true, last: true, size: { width: 1280, height: 720 }, layerMask: 1, outOfOrder: 0 });
  expect(open.targets).toHaveLength(2);
  expect(open.categories).toEqual(['concert', 'video-surface']);
  expect(open.aspect).toBeCloseTo(16 / 9, 4);
  expect(open.observer).toEqual(initial.observer);

  await page.locator('canvas').screenshot({ path: 'test-results/t20-regie-vue-generale.png' });
  const clean = await samples(page);
  save(clean.png, 't20-vue-generale.png');
  expect(clean.screen1.inside && clean.screen3.inside).toBe(true);

  await call(page, 'paintMarkers');
  const marked = await samples(page);
  save(marked.png, 't20-vue-generale-reperes.png');
  near(marked.screen1.color, [255, 0, 255, 255]);
  near(marked.screen3.color, [0, 255, 255, 255]);
  // Green régie and helper planes stand in the middle of the frame, but are never drawn in the general image.
  for (const excluded of [marked.panel, marked.helper]) {
    expect(excluded?.inside).toBe(true);
    const [r, g, b] = excluded!.color!;
    expect(g > 200 && r < 60 && b < 60).toBe(false);
  }
  await call(page, 'restoreMarkers');

  // A capture registered after the general pass is still drawn before it.
  await clickPanel(page, 'camera-4');
  await clickPanel(page, 'broadcast');
  await expect.poll(() => page.locator('#feed-status').textContent(), { timeout: 30_000 }).not.toBe(routes);
  const afterCut = await status(page);
  expect(afterCut.last).toBe(true);
  expect(afterCut.outOfOrder).toBe(0);
  expect(afterCut.checkedFrames).toBeGreaterThan(5);

  const routed = await page.locator('#feed-status').textContent();
  await clickPanel(page, 'projection-preview');
  await expect.poll(async () => (await status(page)).general).toBe(false);
  const closed = await status(page);
  expect(closed.targets).not.toContain('feed-projection-camera');
  expect(closed.previewShows).toBe(false);
  expect(await page.locator('#feed-status').textContent()).toBe(routed);
  await expect(page.locator('#projection-status')).toHaveText('Aperçu général désactivé · Local uniquement');
  expect(errors).toEqual([]);
});

type Pose = { position: number[]; fov: number };
const pose = (page: Page) => page.evaluate(() => (window as unknown as { projectionCamera(): Pose }).projectionCamera());
const settled = async (page: Page) => {
  let previous = '';
  await expect.poll(async () => { const now = JSON.stringify(await pose(page)); const same = now === previous; previous = now; return same; }, { timeout: 30_000, intervals: [400] }).toBe(true);
  return pose(page);
};
const distance = (a: number[], b: number[]) => Math.hypot(...a.map((value, i) => value - b[i]));

test('frames the general camera from its preview and the PROJECTION page without touching the observer, C1…C9 or routes', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/tests/e2e/fixtures/projection.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  await clickPanel(page, 'projection-preview');
  await expect.poll(async () => (await status(page)).previewShows, { timeout: 30_000 }).toBe(true);
  const routes = await page.locator('#feed-status').textContent();
  const captures = await page.evaluate(() => (window as unknown as { captureCameras(): number[][] }).captureCameras());
  const observer = (await status(page)).observer;
  const general = await settled(page);
  const point = await page.evaluate(() => (window as unknown as { previewPoint(): { x: number; y: number } }).previewPoint());

  // Left drag: orbit to the right; the camera moves towards +X around the target.
  await page.mouse.move(point.x, point.y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(point.x + i * 12, point.y);
  await page.mouse.up();
  const orbited = await settled(page);
  expect(orbited.position[0]).toBeGreaterThan(general.position[0] + 2);
  expect(orbited.fov).toBeCloseTo(general.fov, 6);
  expect((await status(page)).observer).toEqual(observer);

  // Right drag: the target moves on its horizontal plane; the camera height is unchanged.
  await page.mouse.move(point.x, point.y); await page.mouse.down({ button: 'right' });
  for (let i = 1; i <= 10; i++) await page.mouse.move(point.x, point.y + i * 6);
  await page.mouse.up({ button: 'right' });
  const panned = await settled(page);
  expect(distance(panned.position, orbited.position)).toBeGreaterThan(0.5);
  expect(panned.position[1]).toBeCloseTo(orbited.position[1], 6);

  // Wheel over the preview: optical zoom only (FOV), the position stays.
  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(0, -400);
  const zoomed = await settled(page);
  expect(zoomed.fov).toBeLessThan(panned.fov - 4);
  expect(distance(zoomed.position, panned.position)).toBeLessThan(1e-6);
  expect((await status(page)).observer).toEqual(observer);

  // Escape during a drag returns to the framing at the start of the gesture.
  await page.mouse.move(point.x, point.y); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(point.x - i * 15, point.y - i * 4);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  const restored = await settled(page);
  expect(distance(restored.position, zoomed.position)).toBeLessThan(1e-3);

  // PROJECTION page of the panel: discrete steps (CIBLE ← twice, 1 m each), then VUE GÉNÉRALE by a validated smooth return.
  // ORBITE and HAUTEUR are the sliders of the projection circle (projectionFraming.spec).
  await clickPanel(page, 'projection-page');
  await clickPanel(page, 'projection-target-left'); await clickPanel(page, 'projection-target-left');
  const stepped = await settled(page);
  expect(distance(stepped.position, restored.position)).toBeGreaterThan(1);
  await page.locator('canvas').screenshot({ path: 'test-results/t21-page-projection.png' });
  await clickPanel(page, 'projection-general');
  const back = await settled(page);
  expect(distance(back.position, general.position)).toBeLessThan(1e-3);
  expect(back.fov).toBeCloseTo(general.fov, 6);

  // ZOOM slider: dragged to 40°, the general camera narrows smoothly to that FOV; its position stays.
  await slidePanel(page, 'projection-zoom', 40, Math.round(back.fov));
  const slid = await settled(page);
  expect(slid.fov).toBeCloseTo(40, 6);
  expect(distance(slid.position, back.position)).toBeLessThan(1e-3);
  await page.locator('canvas').screenshot({ path: 'test-results/zoom-slider.png' });

  // Keyboard-accessible button: Enter on a focused native button, no drag or wheel needed.
  await page.locator('#projection-controls [data-projection-command="zoom-in"]').focus();
  await page.keyboard.press('Enter');
  expect((await settled(page)).fov).toBeCloseTo(40 - 5, 6);

  expect(await page.evaluate(() => (window as unknown as { captureCameras(): number[][] }).captureCameras())).toEqual(captures);
  expect(await page.locator('#feed-status').textContent()).toBe(routes);
  expect((await status(page)).observer).toEqual(observer);
  expect(errors).toEqual([]);
});
