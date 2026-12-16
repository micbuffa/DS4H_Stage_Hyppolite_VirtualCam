import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { clickPanel, panelPoint } from './panelProjection';

/**
 * Projection circle (16 December 2026, at the user's request): the ORBITE ←/→ and PLUS HAUT/BAS keys of the panel
 * become two sliders crossing in a movable circle, shown on the right above the panel only while projecting.
 */
type Pose = { position: number[]; fov: number };
const pose = (page: Page) => page.evaluate(() => (window as unknown as { projectionCamera(): Pose }).projectionCamera());
const settled = async (page: Page) => {
  let previous = '';
  await expect.poll(async () => { const now = JSON.stringify(await pose(page)); const same = now === previous; previous = now; return same; }, { timeout: 30_000, intervals: [400] }).toBe(true);
  return pose(page);
};
const pointOf = (page: Page, name: string) => page.evaluate((mesh) => (window as unknown as { meshPoint(name: string): { x: number; y: number } }).meshPoint(mesh), name);
const degrees = async (page: Page, id: 'orbit' | 'height') => Number((await page.locator(`#projection-framing [data-framing="${id}-value"]`).textContent())!.replace('°', ''));

test('shows the ORBITE / HAUTEUR circle only while projecting, on the right above the panel, and lets it be moved', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60_000 });
  const circle = page.locator('#projection-framing');
  await clickPanel(page, 'projection-page');
  await expect(circle).toBeHidden();
  await page.screenshot({ path: 'test-results/pupitre-projection-sans-orbite.png' });

  await page.locator('#state-details > summary').click();
  const toggle = page.locator('[data-projection-output="toggle"]');
  const [popup] = await Promise.all([page.waitForEvent('popup'), toggle.click()]);
  await expect(popup.locator('#wait')).toBeHidden({ timeout: 30_000 });
  await page.locator('#state-details > summary').click();
  await expect(circle).toBeVisible();

  // A circle on the right, above the panel; ORBITE horizontal and HAUTEUR vertical cross at its centre.
  const view = page.viewportSize()!, box = (await circle.boundingBox())!, panelTop = await panelPoint(page, 'projection-page');
  expect(Math.abs(box.width - box.height)).toBeLessThan(1);
  expect(await circle.evaluate((element) => getComputedStyle(element).borderRadius)).toBe('50%');
  expect(box.x).toBeGreaterThan(view.width * 0.6); expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThan(panelTop.y - 10);
  const orbit = (await circle.locator('[data-framing="orbit"]').boundingBox())!, height = (await circle.locator('[data-framing="height"]').boundingBox())!;
  expect(orbit.width).toBeGreaterThan(orbit.height * 4); expect(height.height).toBeGreaterThan(height.width * 4);
  for (const slider of [orbit, height]) {
    expect(Math.abs(slider.x + slider.width / 2 - (box.x + box.width / 2))).toBeLessThan(2);
    expect(Math.abs(slider.y + slider.height / 2 - (box.y + box.height / 2))).toBeLessThan(2);
  }
  await page.screenshot({ path: 'test-results/cercle-projection.png' });

  // At the crossing (ORBITE 0° by default, under HAUTEUR), the first movement chooses the slider: right turns the
  // camera, up raises it. A click high on HAUTEUR raises it more (the top is the highest).
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(centre.x, centre.y); await page.mouse.down();
  await page.mouse.move(centre.x + 24, centre.y + 1, { steps: 6 }); await page.mouse.up();
  expect(await degrees(page, 'orbit')).toBeGreaterThan(30);
  expect(await degrees(page, 'height')).toBe(20);
  await page.mouse.move(centre.x, centre.y); await page.mouse.down();
  await page.mouse.move(centre.x + 1, centre.y - 20, { steps: 6 }); await page.mouse.up();
  expect(await degrees(page, 'height')).toBeGreaterThan(25);
  expect((await circle.boundingBox())!.x).toBeCloseTo(box.x, 0);
  await page.mouse.click(height.x + height.width / 2, height.y + height.height * 0.25);
  expect(await degrees(page, 'height')).toBeGreaterThan(50);
  await page.waitForTimeout(2_500);
  await page.screenshot({ path: 'test-results/cercle-projection-reglee.png' });
  await popup.screenshot({ path: 'test-results/cercle-projection-public.png' });

  // The circle moves by its background; a double click puts it back.
  const grip = { x: box.x + box.width * 0.27, y: box.y + box.height * 0.27 };
  await page.mouse.move(grip.x, grip.y); await page.mouse.down();
  await page.mouse.move(grip.x - 260, grip.y + 40, { steps: 8 }); await page.mouse.up();
  const moved = (await circle.boundingBox())!;
  expect(box.x - moved.x).toBeGreaterThan(200); expect(moved.y - box.y).toBeGreaterThan(25);
  expect(await degrees(page, 'orbit')).toBeGreaterThan(30);
  await page.mouse.dblclick(moved.x + moved.width * 0.27, moved.y + moved.height * 0.27);
  const back = (await circle.boundingBox())!;
  expect(Math.abs(back.x - box.x)).toBeLessThan(2); expect(Math.abs(back.y - box.y)).toBeLessThan(2);

  // Projection stopped: no circle.
  await page.locator('#state-details > summary').click();
  await toggle.click();
  await expect(circle).toBeHidden();
  expect(errors).toEqual([]);
});

test('ORBITE and HAUTEUR turn and raise the general camera, and are disabled while a camera is projected', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tests/e2e/fixtures/projection.html?wm=absent');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  const circle = page.locator('#projection-framing'), orbit = circle.locator('[data-framing="orbit"]'), height = circle.locator('[data-framing="height"]');
  await expect(circle).toBeHidden();
  const general = await settled(page);
  const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
  await expect(popup.locator('#wait')).toBeHidden({ timeout: 30_000 });
  await expect(circle).toBeVisible();
  await expect(orbit).toHaveValue('0'); await expect(height).toHaveValue('20');

  // Keyboard: the native sliders take the arrows. ORBITE: the camera turns around the target at the same height.
  await orbit.focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
  await expect(orbit).toHaveValue('20');
  const turned = await settled(page);
  expect(turned.position[0]).toBeGreaterThan(general.position[0] + 2);
  expect(turned.position[1]).toBeCloseTo(general.position[1], 3);
  expect(turned.fov).toBeCloseTo(general.fov, 6);

  // HAUTEUR: higher, on the same side.
  await height.focus();
  for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowUp');
  await expect(height).toHaveValue('35');
  const raised = await settled(page);
  expect(raised.position[1]).toBeGreaterThan(turned.position[1] + 2);
  expect(raised.position[0]).toBeGreaterThan(general.position[0] + 1);

  // A projected camera cannot be framed: the sliders are disabled and say why.
  const { x, y } = await pointOf(page, 'camera-8-body');
  await page.mouse.click(x, y, { button: 'right' });
  await page.locator('.projection-menu').getByRole('menuitem', { name: 'Projeter C8' }).click();
  await expect(orbit).toBeDisabled(); await expect(height).toBeDisabled();
  await expect(orbit).toHaveAttribute('title', /la projection montre C8/);

  await clickPanel(page, 'projection-start');
  await expect(circle).toBeHidden();
  expect(errors).toEqual([]);
});
