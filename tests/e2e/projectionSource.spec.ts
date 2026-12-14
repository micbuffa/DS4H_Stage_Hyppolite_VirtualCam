import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * IMAGE PROJETÉE (addition of 14 December 2026): the projection shows the general view or what one capture camera
 * sees, C1 excepted (right click on a camera case « Projeter Cn »), chosen before or during the projection, on the
 * same window and without touching the concert.
 */
const call = <T = unknown>(page: Page, name: string) => page.evaluate((method) => (window as unknown as Record<string, () => T>)[method](), name);
function errorsOf(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  return errors;
}
const save = async (popup: Page, name: string) => {
  const url = await popup.evaluate(() => document.querySelector('canvas')!.toDataURL('image/png'));
  writeFileSync(`test-results/${name}`, Buffer.from(url.split(',')[1], 'base64'));
};
const pointOf = (page: Page, name: string) => page.evaluate((mesh) => (window as unknown as { meshPoint(name: string): { x: number; y: number } }).meshPoint(mesh), name);
const rightClick = async (page: Page, name: string) => { const { x, y } = await pointOf(page, name); await page.mouse.click(x, y, { button: 'right' }); };
interface Pose { position: number[]; forward: number[]; fov: number }
const poseOf = (page: Page, name: string) => page.evaluate((camera) => (window as unknown as { cameraPose(name: string): Pose }).cameraPose(camera), name);
/** Distance between the projection camera and a capture camera: position, aim and field. */
const gap = async (page: Page, id: number) => {
  const [shown, capture] = await Promise.all([poseOf(page, 'projection-camera'), poseOf(page, `capture-camera-${id}`)]);
  const distance = (a: number[], b: number[]) => Math.hypot(...a.map((value, index) => value - b[index]));
  return Math.max(distance(shown.position, capture.position), distance(shown.forward, capture.forward), Math.abs(shown.fov - capture.fov) / 10);
};

test('projects what a camera sees from a right click on its case, cuts to another camera and stops; never C1', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = errorsOf(page);
  await page.goto('/tests/e2e/fixtures/projection.html?wm=absent');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  const menu = page.locator('.projection-menu'), routes = await page.locator('#feed-status').textContent();

  // A right drag stays a pan of the observer: no menu.
  const centre = await pointOf(page, 'camera-8-body');
  await page.mouse.move(centre.x, centre.y); await page.mouse.down({ button: 'right' });
  await page.mouse.move(centre.x + 40, centre.y + 10, { steps: 4 }); await page.mouse.up({ button: 'right' });
  await expect(menu).toBeHidden();

  // C1 is never offered; Escape closes the menu without projecting.
  await rightClick(page, 'camera-1-body');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: /Projeter/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();

  // « Projeter C8 » starts the projection on the selected output, with C8's own pose and field.
  await rightClick(page, 'camera-8-body');
  await expect(menu.getByRole('menuitem').first()).toHaveText('Projeter C8');
  const [popup] = await Promise.all([page.waitForEvent('popup'), menu.getByRole('menuitem', { name: 'Projeter C8' }).click()]);
  await expect(menu).toBeHidden();
  await expect(popup.locator('#wait')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#projection-status')).toContainText('C8 projetée');
  await expect(page.locator('#projection-status')).toContainText('En projection');
  await expect.poll(() => gap(page, 8), { timeout: 20_000 }).toBeLessThan(0.01);
  await save(popup, 'projection-camera-8.png');

  // During the projection: a direct cut to C5, same window.
  await rightClick(page, 'camera-5-body');
  await expect(menu.getByRole('menuitem').first()).toHaveText('Projeter C5');
  await expect(menu.getByRole('menuitem').last()).toHaveText('Arrêter la projection');
  await menu.getByRole('menuitem', { name: 'Projeter C5' }).click();
  await expect.poll(() => gap(page, 5), { timeout: 20_000 }).toBeLessThan(0.01);
  await expect(page.locator('#projection-status')).toContainText('C5 projetée');
  expect(await call<string[]>(page, 'openedFeatures')).toHaveLength(1);
  await save(popup, 'projection-camera-5.png');

  // The projected camera is shown as such and cannot be removed; « Arrêter la projection » closes the public window.
  await rightClick(page, 'camera-5-body');
  await expect(menu.getByRole('menuitem').first()).toBeDisabled();
  await expect(menu.getByRole('menuitem').first()).toHaveText('C5 projetée');
  await expect(menu.getByRole('menuitem', { name: 'Supprimer C5' })).toHaveAttribute('title', 'C5 est projetée.');
  await Promise.all([popup.waitForEvent('close'), menu.getByRole('menuitem', { name: 'Arrêter la projection' }).click()]);
  await expect(page.locator('#projection-status')).not.toContainText('En projection');
  // No projected-image list in the side panel: the right click is the only way to choose a camera.
  await expect(page.locator('#state-panel select')).toHaveCount(0);
  expect(await page.locator('#feed-status').textContent()).toBe(routes);
  expect(errors).toEqual([]);
});

const worldPoint = (page: Page, x: number, y: number, z: number) => page.evaluate(([a, b, c]) => (window as unknown as { worldPoint(x: number, y: number, z: number): { x: number; y: number } }).worldPoint(a, b, c), [x, y, z]);
const hasMesh = (page: Page, name: string) => page.evaluate((mesh) => (window as unknown as { hasMesh(name: string): boolean }).hasMesh(mesh), name);

test('removes any camera, C1…C9 included, and adds one where the user right-clicks', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = errorsOf(page);
  await page.goto('/tests/e2e/fixtures/projection.html?wm=absent');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  const menu = page.locator('.projection-menu');
  const removeByRightClick = async (id: number) => {
    const box = await pointOf(page, `camera-${id}-body`);
    await page.mouse.click(box.x, box.y, { button: 'right' });
    await expect(menu.getByRole('menuitem', { name: `Supprimer C${id}` })).toBeVisible();
  };

  // A default camera is removed like any other.
  await removeByRightClick(8);
  await menu.getByRole('menuitem', { name: 'Supprimer C8' }).click();
  await expect(page.locator('#panel-message')).toHaveText('C8 supprimée.');
  expect(await hasMesh(page, 'camera-8-body')).toBe(false);

  // A camera on air is refused until another one is broadcast; the reason is a tooltip only.
  await removeByRightClick(1);
  await expect(menu.getByRole('menuitem', { name: 'Supprimer C1' })).toBeDisabled();
  await expect(menu.getByRole('menuitem', { name: 'Supprimer C1' })).toHaveAttribute('title', 'C1 est à l’antenne.');
  await page.keyboard.press('Escape');

  // Right click on the floor, left of the stage, clear of the 3D panels: the smallest free number comes back.
  const spot = await worldPoint(page, -16, 0, -2);
  await page.mouse.click(spot.x, spot.y, { button: 'right' });
  await menu.getByRole('menuitem', { name: 'Ajouter une caméra ici' }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#selected-camera')).toContainText('Sélection : C8 · FOV 50°');
  await expect(page.locator('#panel-message')).toHaveText('C8 ajoutée.');
  await expect.poll(() => hasMesh(page, 'camera-8-body')).toBe(true);
  const [x, y, z] = await page.evaluate(() => (window as unknown as { rigPosition(id: number): number[] }).rigPosition(8));
  // Placed 1.5 m in front of the first surface under the pointer: it appears where the user clicked.
  const shown = await worldPoint(page, x, y, z);
  expect(Math.hypot(shown.x - spot.x, shown.y - spot.y)).toBeLessThan(60);
  expect(y).toBeGreaterThan(0.4);
  await page.screenshot({ path: 'test-results/camera-ajoutee.png' });

  // The selected camera can be removed too: the selection goes to the smallest other number.
  await removeByRightClick(8);
  await menu.getByRole('menuitem', { name: 'Supprimer C8' }).click();
  await expect(page.locator('#selected-camera')).toContainText('Sélection : C1 ·');
  expect(await hasMesh(page, 'camera-8-body')).toBe(false);
  expect(errors).toEqual([]);
});
