import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { clickPanel } from './panelProjection';

const call = <T = unknown>(page: Page, name: string) => page.evaluate((method) => (window as unknown as Record<string, () => T>)[method](), name);
function errorsOf(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  return errors;
}
async function open(page: Page, query = '') {
  await page.goto(`/tests/e2e/fixtures/projection.html${query}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
}
/** Samples the public canvas: centre colour, letterbox colour and count of strongly magenta pixels. */
const inspect = (popup: Page) => popup.evaluate(() => {
  const canvas = document.querySelector('canvas')!, context = canvas.getContext('2d')!;
  const { width, height } = canvas, data = context.getImageData(0, 0, width, height).data;
  const at = (x: number, y: number) => [...data.slice((Math.floor(y) * width + Math.floor(x)) * 4, (Math.floor(y) * width + Math.floor(x)) * 4 + 4)];
  let magenta = 0, nonBlack = 0;
  for (let y = 0; y < height; y += 4) for (let x = 0; x < width; x += 4) {
    const [r, g, b] = at(x, y);
    if (r > 200 && g < 60 && b > 200) magenta++;
    if (r + g + b > 30) nonBlack++;
  }
  return { width, height, centre: at(width / 2, height / 2), top: at(width / 2, 2), magenta, nonBlack, controls: document.body.querySelectorAll('canvas, #wait, button').length, children: document.body.children.length, title: document.title };
});
const save = async (popup: Page, name: string) => {
  const url = await popup.evaluate(() => document.querySelector('canvas')!.toDataURL('image/png'));
  writeFileSync(`test-results/${name}`, Buffer.from(url.split(',')[1], 'base64'));
};

test('projects the clean general image to a local window, letterboxed, and reports its closure', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = errorsOf(page);
  await open(page, '?wm=absent');
  const routes = await page.locator('#feed-status').textContent();
  const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
  await expect(popup).toHaveTitle('Projection — image publique');
  await expect(popup.locator('#wait')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#projection-status')).toContainText('En projection');
  expect(await call<string[]>(page, 'openedFeatures')).toEqual(['popup=yes,width=960,height=540']);

  // Only the image: no régie, no aids; the screen surfaces of the concert are visible in it.
  await call(page, 'paintMarkers');
  await expect.poll(async () => (await inspect(popup)).magenta, { timeout: 20_000 }).toBeGreaterThan(50);
  const wide = await inspect(popup);
  expect(wide).toMatchObject({ controls: 3, children: 3, title: 'Projection — image publique' });
  expect(wide.nonBlack).toBeGreaterThan(1000);
  await call(page, 'restoreMarkers');
  await save(popup, 't22-fenetre-locale.png');

  // A square window keeps the full 16:9 framing with black bands, never stretched.
  await popup.setViewportSize({ width: 800, height: 800 });
  await expect.poll(async () => { const state = await inspect(popup); return state.width === 800 && state.height === 800 && state.top.slice(0, 3).every((value) => value === 0); }, { timeout: 20_000 }).toBe(true);
  expect((await inspect(popup)).centre.slice(0, 3).some((value) => value > 10)).toBe(true);
  await save(popup, 't22-fenetre-carree.png');

  await popup.close();
  await expect(page.locator('#projection-status')).toContainText('Fenêtre de projection fermée.', { timeout: 20_000 });
  await expect.poll(async () => (await call<{ general: boolean }>(page, 'generalStatus')).general).toBe(false);
  expect(await page.locator('#feed-status').textContent()).toBe(routes);
  expect(errors).toEqual([]);
});

test('detects a screen exposed by the system on request, opens on it and follows removal, fullscreen and stop', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = errorsOf(page);
  await open(page, '?wm=prompt');
  const routes = await page.locator('#feed-status').textContent();
  await page.waitForTimeout(500);
  // No prompt at load; SORTIE requests the permission, then selects the detected screen.
  await clickPanel(page, 'projection-page');
  await expect(page.locator('#panel-message')).toContainText('Autorisation nécessaire pour détecter les écrans');
  await clickPanel(page, 'projection-output');
  await expect(page.locator('#panel-message')).not.toContainText('Autorisation nécessaire', { timeout: 20_000 });
  const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
  await expect(popup.locator('#wait')).toBeHidden({ timeout: 30_000 });
  expect((await call<string[]>(page, 'openedFeatures')).at(-1)).toBe('popup=yes,left=1280,top=0,width=1920,height=1080');
  // The régie preview shows the public framing while projecting, without opening APERÇU PROJECTION.
  await expect(page.locator('#projection-status')).toHaveText(/^Vue générale · FOV 60° · En projection$/);
  await expect.poll(async () => (await call<{ previewShows: boolean }>(page, 'generalStatus')).previewShows).toBe(true);
  await page.locator('canvas').screenshot({ path: 'test-results/t22-regie-en-projection.png' });

  await popup.getByRole('button', { name: 'Afficher en plein écran' }).click();
  const fullscreen = await popup.evaluate(() => new Promise<boolean>((resolve) => { if (document.fullscreenElement) resolve(true); else { document.addEventListener('fullscreenchange', () => resolve(!!document.fullscreenElement), { once: true }); setTimeout(() => resolve(!!document.fullscreenElement), 3000); } }));
  if (fullscreen) {
    await expect(popup.getByRole('button', { name: 'Afficher en plein écran' })).toBeHidden();
    await popup.evaluate(() => document.exitFullscreen());
    await expect(page.locator('#projection-status')).toContainText('Plein écran quitté', { timeout: 20_000 });
    await expect(popup.getByRole('button', { name: 'Afficher en plein écran' })).toBeVisible();
  } else {
    test.info().annotations.push({ type: 'limite', description: 'Plein écran refusé par ce navigateur de test : sortie du plein écran non exercée.' });
  }

  await call(page, 'removeExternalScreen');
  await expect(page.locator('#projection-status')).toContainText('Écran externe retiré', { timeout: 20_000 });
  await expect(popup.locator('#wait')).toHaveText('Projection interrompue');
  await call(page, 'restoreExternalScreen');
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 20_000 });
  await expect(popup.locator('#wait')).toBeHidden();

  await clickPanel(page, 'projection-start');
  await expect.poll(() => popup.isClosed(), { timeout: 20_000 }).toBe(true);
  await expect(page.locator('#projection-status')).toContainText('Local uniquement');
  expect(await page.locator('#feed-status').textContent()).toBe(routes);
  expect(errors).toEqual([]);
});

for (const [query, expected] of [
  ['?wm=none', 'Aucun écran externe disponible'],
  ['?wm=denied', 'Détection automatique indisponible'],
  ['?wm=absent', 'Détection automatique indisponible'],
] as const) {
  test(`shows « ${expected} » for ${query} and keeps the local window available`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = errorsOf(page);
    await open(page, query);
    await clickPanel(page, 'projection-page');
    await clickPanel(page, 'projection-output');
    await expect(page.locator('#panel-message')).toContainText(expected, { timeout: 20_000 });
    await expect(page.locator('#panel-message')).not.toContainText(/bluetooth/i);
    // Since T23, SORTIE also cycles to APPAREIL RÉSEAU (no screen detected): once more back to FENÊTRE LOCALE.
    await clickPanel(page, 'projection-output');
    const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
    await expect(popup.locator('#wait')).toBeHidden({ timeout: 30_000 });
    expect((await call<string[]>(page, 'openedFeatures')).at(-1)).toBe('popup=yes,width=960,height=540');
    await clickPanel(page, 'projection-start');
    await expect.poll(() => popup.isClosed(), { timeout: 20_000 }).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('reports a window blocked by the browser without changing the concert', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = errorsOf(page);
  await open(page, '?wm=absent&blocked');
  const routes = await page.locator('#feed-status').textContent();
  await clickPanel(page, 'projection-start');
  await expect(page.locator('#projection-status')).toContainText('Fenêtre de projection bloquée par le navigateur', { timeout: 20_000 });
  await expect.poll(async () => (await call<{ general: boolean }>(page, 'generalStatus')).general).toBe(false);
  expect(await page.locator('#feed-status').textContent()).toBe(routes);
  expect(errors).toEqual([]);
});
