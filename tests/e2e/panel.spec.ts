import { expect, test } from '@playwright/test';
import { clickPanel, panelPoint, slidePanel } from './panelProjection';
import { cameraLabelPosition } from './cameraProjection';

test('directs the concert using physical panel buttons, with no orbit or duplicate command', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/'); await expect(page.getByRole('status')).toContainText('Prêt à explorer');
  await page.screenshot({ path: 'test-results/t08-initial.png' });
  await clickPanel(page, 'pause');
  await expect(page.locator('#panel-message')).toContainText('Concert en pause');
  await clickPanel(page, 'camera-4'); await expect(page.locator('#selected-camera')).toContainText('C4');
  await expect(page.locator('#feed-status')).toContainText('Écran 1 ← C1');
  await clickPanel(page, 'broadcast'); await expect(page.locator('#feed-status')).toContainText('Écran 1 ← C4');
  // FOV slider: a drag changes the FOV continuously, a press sets the value under the pointer.
  await slidePanel(page, 'fov-slider', 70, 34); await expect(page.locator('#selected-camera')).toContainText('70°');
  await slidePanel(page, 'fov-slider', 34); await expect(page.locator('#selected-camera')).toContainText('34°');
  await clickPanel(page, 'move'); await expect(page.locator('#panel-message')).toContainText('Déplacement monde');
  await clickPanel(page, 'rotate'); await expect(page.locator('#panel-message')).toContainText('Rotation locale');
  await clickPanel(page, 'aim'); await clickPanel(page, 'reset');
  await clickPanel(page, 'help'); await expect(page.locator('#help-text')).toBeVisible();
  await clickPanel(page, 'help'); await expect(page.locator('#help-text')).toBeHidden();
  for (let id = 1; id <= 9; id++) {
    await clickPanel(page, `camera-${id}`); await expect(page.locator('#selected-camera')).toContainText(`C${id}`);
  }
  const label = cameraLabelPosition(2); await page.mouse.click(label.x, label.y);
  await expect(page.locator('#selected-camera')).toContainText('C2');
  await clickPanel(page, 'all'); await clickPanel(page, 'camera-8'); await clickPanel(page, 'broadcast');
  await expect(page.locator('#feed-status')).toHaveText('Écran 1 ← C8 · Écran 2 ← C8 · Écran 3 ← C8');
  await page.screenshot({ path: 'test-results/t08-panel.png' });
  const stageClip = { x: 405, y: 210, width: 470, height: 34 };
  const stageBefore = await page.screenshot({ clip: stageClip });
  const point = await panelPoint(page, 'camera-4');
  await page.mouse.move(point.x, point.y); await page.mouse.down();
  await page.mouse.move(point.x + 80, point.y - 20, { steps: 8 }); await page.mouse.up();
  await expect(page.locator('#selected-camera')).toContainText('C8');
  expect((await page.screenshot({ clip: stageClip })).equals(stageBefore)).toBe(true);
  await clickPanel(page, 'pause');
  await expect(page.locator('#panel-message')).not.toContainText('Concert en pause');
  expect(errors).toEqual([]);
});


test('excludes the spatial panel from each of three distinct GPU feeds', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/routing.html?panel');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-routes', '{"1":1,"2":1,"3":1}');
  await page.locator('#three').click();
  await expect(body).toHaveAttribute('data-routes', '{"1":1,"2":4,"3":7}');
  await page.locator('#measure').click();
  await expect(body).toHaveAttribute('data-measure', '1');
  const excluded = JSON.parse((await body.getAttribute('data-hashes'))!) as string[];
  expect(new Set(excluded).size).toBe(3);
  // Positive control: temporarily allow the panel into the three framed views.
  await page.locator('#film-panel').click();
  await expect(body).toHaveAttribute('data-panel-filmable', 'true');
  await page.locator('#measure').click();
  await expect(body).toHaveAttribute('data-measure', '2');
  const included = JSON.parse((await body.getAttribute('data-hashes'))!) as string[];
  expect(included.every((hash, index) => hash !== excluded[index])).toBe(true);
});

test('folds and unfolds the state panel, keeping the selection and navigation visible', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/'); await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
  const project = page.locator('[data-projection-output="toggle"]'), aside = page.locator('aside[aria-label="État de la régie"]');
  // Folded at launch: unfolding is the user's choice.
  await expect(project).toBeHidden(); const folded = (await aside.boundingBox())!.height;
  await page.locator('#state-details summary').click();
  await expect(project).toBeVisible(); const open = (await aside.boundingBox())!.height;
  await page.locator('#state-details summary').click();
  await expect(project).toBeHidden(); await expect(page.locator('#panel-message')).toBeHidden();
  expect(folded).toBeLessThan(open / 2);
  await expect(page.locator('#selected-camera')).toBeVisible(); await expect(page.locator('#home-view')).toBeVisible();
  expect((await aside.boundingBox())!.height).toBeLessThan(open / 2);
  await page.screenshot({ path: 'test-results/etat-plie.png' });
  // The folded line still follows the selection.
  await clickPanel(page, 'camera-4'); await expect(page.locator('#selected-camera')).toContainText('C4');
  await page.locator('#state-details summary').focus(); await page.keyboard.press('Enter');
  await expect(project).toBeVisible();
});

test('drags the state panel anywhere on screen, folded or not, and remembers its place', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/'); await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
  const panel = page.locator('#state-panel'), summary = page.locator('#state-details summary'), project = page.locator('[data-projection-output="toggle"]');
  const box = async () => (await panel.boundingBox())!;
  const drag = async (dx: number, dy: number) => {
    const { x, y } = (await summary.boundingBox())!; await page.mouse.move(x + 60, y + 6); await page.mouse.down();
    await page.mouse.move(x + 60 + dx / 2, y + 6 + dy / 2); await page.mouse.move(x + 60 + dx, y + 6 + dy); await page.mouse.up();
  };
  const home = await box();
  // Folded at launch; a drag does not unfold it.
  await expect(project).toBeHidden();
  const folded = await box(); await drag(500, -420);
  await expect(project).toBeHidden();
  const moved = await box(); expect(moved.x).toBeCloseTo(folded.x + 500, 0); expect(moved.y).toBeCloseTo(folded.y - 420, 0);
  await page.screenshot({ path: 'test-results/etat-deplace.png' });
  // The buttons of the moved panel still work, and the 3D panel too.
  await page.locator('#home-view').click(); await clickPanel(page, 'camera-4'); await expect(page.locator('#selected-camera')).toContainText('C4');
  // Never off screen: dragged out, then unfolded near the bottom.
  await drag(3000, 3000); await summary.click(); await expect(project).toBeVisible();
  await expect.poll(async () => { const b = await box(); return b.x >= 0 && b.y >= 0 && b.x + b.width <= 1280 && b.y + b.height <= 720; }).toBe(true);
  const kept = await box(); await page.reload(); await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
  // Folded again at launch: unfolded to compare the same size.
  await expect(project).toBeHidden(); await summary.click(); await expect(project).toBeVisible();
  await expect.poll(async () => Math.abs((await box()).x - kept.x)).toBeLessThan(2);
  // Double click on its background returns it to its place.
  const b = await box(); await page.mouse.dblclick(b.x + b.width - 6, b.y + b.height - 6);
  await expect.poll(async () => Math.abs((await box()).x - home.x)).toBeLessThan(2);
});

test('opens the director panel from the header, drags it anywhere by its case and puts it back', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/'); await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
  const toggle = page.locator('#director-panel-open'), canvas = page.locator('#renderCanvas');
  const center = async () => JSON.parse((await canvas.getAttribute('data-panel-center'))!) as { x: number; y: number };
  // Closed at launch: the button is not highlighted and a click where the panel would be reaches the scene.
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(canvas).toHaveAttribute('data-panel-open', 'false');
  await page.screenshot({ path: 'test-results/pupitre-ferme.png' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await clickPanel(page, 'camera-4'); await expect(page.locator('#selected-camera')).toContainText('C4');
  await page.screenshot({ path: 'test-results/pupitre-ouvert.png' });

  // Drag by the case (its title, outside any key) to the top left.
  const start = await center(), grab = { x: (start.x - 0.18) * 640 + 640, y: (1 - start.y - 0.365) * 360 };
  await page.mouse.move(grab.x, grab.y); await page.mouse.down();
  await page.mouse.move(grab.x - 300, grab.y - 100, { steps: 6 }); await page.mouse.move(grab.x - 600, grab.y - 200, { steps: 6 }); await page.mouse.up();
  const moved = await center();
  expect(moved.x).toBeLessThan(start.x - 0.8); expect(moved.y).toBeGreaterThan(start.y + 0.4);
  // Its keys follow it, and the selection did not change during the drag.
  await expect(page.locator('#selected-camera')).toContainText('C4');
  // Key 9 (right column): since 17 December 2026 the left keys of a panel dragged to the top left lie under the RÉGIE buttons of the header.
  await clickPanel(page, 'camera-9'); await expect(page.locator('#selected-camera')).toContainText('C9');
  await page.screenshot({ path: 'test-results/pupitre-deplace.png' });

  // Kept after a reload (closed again), and never off screen.
  await page.reload(); await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
  await expect(canvas).toHaveAttribute('data-panel-open', 'false');
  expect((await center()).x).toBeCloseTo(moved.x, 2);
  await toggle.click();
  // Double click on the case: back to its place.
  const now = await center(), back = { x: (now.x - 0.18) * 640 + 640, y: (1 - now.y - 0.365) * 360 };
  await page.mouse.dblclick(back.x, back.y);
  await expect.poll(async () => (await center()).x).toBeCloseTo(0.54, 2);
  // Closing hides it and gives the scene back.
  await toggle.click();
  await expect(canvas).toHaveAttribute('data-panel-open', 'false');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(errors).toEqual([]);
});

test('closes the open help with one click anywhere outside it, without acting on the scene', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/'); await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
  const help = page.locator('#help-text'), open = page.locator('#show-help');
  await open.click(); await expect(help).toBeVisible();
  // A click inside the text keeps it open (reading, scrolling).
  await help.locator('h2').click(); await expect(help).toBeVisible();
  await page.screenshot({ path: 'test-results/aide-ouverte.png' });
  // A click on the scene closes it, and does nothing else: no camera selected from its case.
  const label = cameraLabelPosition(3);
  await page.mouse.click(label.x, label.y);
  await expect(help).toBeHidden();
  await expect(page.locator('#selected-camera')).toContainText('C1');
  // Anywhere else too, even on empty sky (the open help covers AIDE itself, bottom left).
  await open.click(); await expect(help).toBeVisible();
  await page.mouse.click(1150, 160); await expect(help).toBeHidden();
  // Closed help: clicks act normally again.
  await page.mouse.click(label.x, label.y);
  await expect(page.locator('#selected-camera')).toContainText('C3');
});
