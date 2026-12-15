import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { clickPanel } from './panelProjection';

async function ready(page: Page) {
  await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
}
const rows = (page: Page) => page.locator('#movement-list li');

test('asks before recording a camera, lists movement_1 in the dropdown under the régie panel button, then applies and broadcasts it', async ({ page }) => {
  test.setTimeout(240000); const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/'); await ready(page);
  await expect(page.locator('#movement-prompt')).toBeHidden(); await expect(page.locator('#movement-list')).toBeHidden();
  await clickPanel(page, 'camera-4'); await clickPanel(page, 'move');
  await expect(page.locator('#movement-question')).toHaveText('Enregistrer le mouvement de C4 ?');
  await page.screenshot({ path: 'test-results/mouvement-question.png' });
  await page.getByRole('button', { name: 'Ne pas enregistrer' }).click();
  await expect(page.locator('#movement-prompt')).toBeHidden();
  // Second press: the tool is released; pressed again it asks, and a second press drops the question.
  await clickPanel(page, 'move'); await expect(page.locator('#panel-message')).not.toContainText('Déplacement');
  await clickPanel(page, 'move'); await expect(page.locator('#movement-prompt')).toBeVisible();
  await clickPanel(page, 'move'); await expect(page.locator('#movement-prompt')).toBeHidden();

  // Second press: yes. Every change is kept: FOV, aim and FOV again.
  await clickPanel(page, 'rotate'); await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  // The list appears folded: only its header, showing REC; the user unfolds it.
  const list = page.locator('#movement-list'), toggle = list.locator('summary');
  await expect(list).toBeVisible(); await expect(list).not.toHaveAttribute('open', '');
  await expect(list.locator('[data-movements="count"]')).toHaveText('REC');
  await expect(page.getByRole('button', { name: 'Arrêter l’enregistrement' })).toBeHidden();
  await toggle.click();
  await expect(page.getByRole('button', { name: 'Arrêter l’enregistrement' })).toBeVisible();
  await clickPanel(page, 'fov-plus'); await clickPanel(page, 'fov-plus'); await clickPanel(page, 'aim'); await clickPanel(page, 'fov-plus');
  await expect(page.locator('#selected-camera')).toHaveText('Sélection : C4 · FOV 49°');
  // No stop command: the recording ends when the camera stops changing.
  await expect(page.getByRole('button', { name: 'Arrêter l’enregistrement' })).toBeHidden({ timeout: 15000 });
  await expect(rows(page)).toHaveCount(1); await expect(rows(page).first()).toContainText('movement_1 C4');
  await expect(list.locator('[data-movements="count"]')).toHaveText('1');
  // Under « Pupitre de régie », in the same column and with the same width.
  const panel = (await page.locator('#director-panel-open').boundingBox())!, head = (await toggle.boundingBox())!;
  expect(head.y).toBeGreaterThanOrEqual(panel.y + panel.height); expect(head.x).toBeCloseTo(panel.x, 0); expect(head.width).toBeCloseTo(panel.width, 0);
  // Folding hides the rows, unfolding shows them again.
  await toggle.click(); await expect(rows(page).first()).toBeHidden();
  await toggle.click(); await expect(rows(page).first()).toBeVisible();
  await page.keyboard.press('Escape');

  // Montage: another camera, then on air.
  await clickPanel(page, 'camera-5');
  await page.getByRole('button', { name: 'Appliquer movement_1 à C5' }).click();
  await expect(page.locator('#movement-list [data-movements="status"]')).toHaveText('movement_1 terminé sur C5.', { timeout: 30000 });
  await expect(page.locator('#selected-camera')).toHaveText('Sélection : C5 · FOV 49°');
  await page.screenshot({ path: 'test-results/mouvement-liste.png' });
  await clickPanel(page, 'camera-6');
  await page.getByRole('button', { name: 'Diffuser C6 sur les écrans cibles avec movement_1' }).click();
  await expect(page.locator('#route-1')).toHaveText('Écran 1 ← C6', { timeout: 30000 });
  await expect(page.locator('#movement-list [data-movements="status"]')).toHaveText('movement_1 terminé sur C6.', { timeout: 30000 });

  // The list survives a reload (folded again), and an entry can be removed.
  await page.reload(); await ready(page);
  await expect(rows(page)).toHaveCount(1); await expect(rows(page).first()).toBeHidden();
  await toggle.click();
  await page.getByRole('button', { name: 'Supprimer movement_1' }).click(); await expect(rows(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('records a real mouse drag and replays it on another camera that is on air', async ({ page }) => {
  test.setTimeout(240000);
  await page.goto('/tests/e2e/fixtures/projection.html?wm=absent');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120000 });
  const position = (id: number) => page.evaluate((camera) => (window as unknown as { rigPosition(id: number): number[] }).rigPosition(camera), id);
  const global = (id: number) => page.evaluate((camera) => (window as unknown as { rigAxis(id: number): { x: number; y: number }[] }).rigAxis(camera), id);
  await clickPanel(page, 'camera-4'); await clickPanel(page, 'move');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  const [origin, unit] = await global(4), length = Math.hypot(unit.x - origin.x, unit.y - origin.y), axis = { x: (unit.x - origin.x) / length, y: (unit.y - origin.y) / length };
  // Find the visible X arrow of the gizmo, then drag it with the mouse.
  const initial = await position(4);
  let moved = 0;
  for (let reach = 62; reach <= 104 && moved < 0.2; reach += 6) {
    const from = { x: origin.x + axis.x * reach, y: origin.y + axis.y * reach };
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(from.x + axis.x * 4 * i, from.y + axis.y * 4 * i); await page.waitForTimeout(40); }
    await page.mouse.up();
    moved = Math.abs((await position(4))[0] - initial[0]);
    if (moved < 0.2) await clickPanel(page, 'home');
  }
  expect(moved).toBeGreaterThan(0.2);
  await expect(rows(page)).toHaveCount(1, { timeout: 15000 }); await expect(rows(page).first()).toContainText('movement_1');
  await page.keyboard.press('Escape');
  await page.locator('#movement-list summary').click();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('virtual-concert-movements')!) as { movements: { samples: { position: number[] }[] }[] });
  expect(stored.movements[0].samples.length).toBeGreaterThan(4);
  await clickPanel(page, 'camera-5');
  const before = await position(5), c4 = await position(4);
  await page.getByRole('button', { name: 'Diffuser C5 sur les écrans cibles avec movement_1' }).click();
  await expect(page.locator('#feed-status')).toContainText('Écran 1 ← C5', { timeout: 30000 });
  await expect(page.locator('#movement-list [data-movements="status"]')).toHaveText('movement_1 terminé sur C5.', { timeout: 30000 });
  const after = await position(5);
  // Launching again ends at the same place instead of going further.
  await page.getByRole('button', { name: 'Appliquer movement_1 à C5' }).click();
  await expect(page.locator('#movement-list [data-movements="status"]')).toHaveText('movement_1 joué sur C5.');
  await expect(page.locator('#movement-list [data-movements="status"]')).toHaveText('movement_1 terminé sur C5.', { timeout: 30000 });
  (await position(5)).forEach((value, i) => expect(value).toBeCloseTo(after[i], 4));
  expect(Math.hypot(...after.map((value, i) => value - before[i]))).toBeGreaterThan(0.2);
  expect(await position(4)).toEqual(c4);
});

/** Tip of a drawn arrow, found by its colour as a person sees it. */
async function arrow(page: Page, colour: 'red' | 'green', above = Infinity) {
  const shot = (await page.screenshot()).toString('base64');
  return page.evaluate(async ([data, wanted, limit]) => {
    const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext('2d')!; context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data, found: number[][] = [];
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      const [r, g, b] = pixels.subarray((y * canvas.width + x) * 4);
      if (b < 25 && (wanted === 'red' ? r > 200 && g < 25 : g > 200 && r < 25 && y < limit)) found.push([x, y]);
    }
    found.sort((p, q) => wanted === 'red' ? p[0] - q[0] : p[1] - q[1]);
    // Green: the middle of the shaft above the case (its tip may be under a header list).
    return found[Math.floor(found.length * (wanted === 'red' ? 0.8 : 0.5))] ?? null;
  }, [shot, colour, above] as const);
}

test('asks and records real arrow drags on each of the nine cameras', async ({ page }) => {
  test.setTimeout(420000);
  await page.goto('/'); await ready(page); await clickPanel(page, 'pause');
  for (let id = 1; id <= 9; id++) {
    await page.locator('#home-view').click();
    await clickPanel(page, `camera-${id}` as 'camera-1'); await clickPanel(page, 'move');
    await expect(page.locator('#movement-question')).toHaveText(`Enregistrer le mouvement de C${id} ?`);
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await page.waitForTimeout(250);
    const red = await arrow(page, 'red'), green = red && await arrow(page, 'green', red[1] - 20);
    expect(red && green, `C${id}`).not.toBeNull();
    // The green arrow follows the first drag: both gestures belong to the same recording.
    for (const [point, dx, dy] of [[red, 40, 0], [[green![0] + 40, green![1]], 0, -30]] as const) {
      await page.mouse.move(point![0], point![1]); await page.waitForTimeout(150); await page.mouse.down();
      for (let i = 1; i <= 8; i++) { await page.mouse.move(point![0] + dx * i / 8, point![1] + dy * i / 8); await page.waitForTimeout(50); }
      await page.mouse.up();
    }
    await expect(page.locator('#selected-camera')).toContainText(`C${id} ·`);
    await expect(rows(page)).toHaveCount(id, { timeout: 15000 }); await expect(rows(page).last()).toContainText(`movement_${id} C${id}`);
    const delta = await page.evaluate(() => { const list = (JSON.parse(localStorage.getItem('virtual-concert-movements')!) as { movements: { samples: { position: number[] }[] }[] }).movements; const { samples } = list.at(-1)!; return samples.at(-1)!.position.map((value, i) => Math.abs(value - samples[0].position[i])); });
    expect(delta[0]).toBeGreaterThan(0.1); expect(delta[1]).toBeGreaterThan(0.1);
    await page.keyboard.press('Escape');
  }
  await page.screenshot({ path: 'test-results/mouvements-neuf.png' });
});
