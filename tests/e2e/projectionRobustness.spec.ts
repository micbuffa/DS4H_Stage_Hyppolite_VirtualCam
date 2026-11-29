import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { clickPanel } from './panelProjection';
import type { ProjectionMeasuresReport } from '../../src/infrastructure/babylon/engine/createBabylonRuntime';
import type { EncodingStats } from '../../src/infrastructure/network/projection/createPeerSender';

/**
 * T24 — robustness of the projection cycle in a real browser: profile change with an explicit
 * interruption, real WebGL context loss and restoration (WEBGL_lose_context), simulated hidden régie tab,
 * measures and release of every resource. SwiftShader: no hardware performance is inferred.
 */
const service = 'http://127.0.0.1:8797';
const call = <T = unknown>(page: Page, name: string, ...args: unknown[]) =>
  page.evaluate(([method, values]) => (window as unknown as Record<string, (...input: unknown[]) => T>)[method as string](...(values as unknown[])), [name, args] as const);
const measures = (page: Page) => call<ProjectionMeasuresReport>(page, 'projectionMeasures');
function errorsOf(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  return errors;
}
async function open(page: Page, query: string) {
  await page.goto(`/tests/e2e/fixtures/projection.html${query}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  await clickPanel(page, 'projection-page');
  await expect(page.locator('#panel-message')).toContainText('Détection automatique indisponible');
}
const clickProfile = (page: Page) => page.locator('[data-projection-profile]').evaluate((button: HTMLButtonElement) => button.click());
/** Size of the image drawn in the public window, and whether it shows something. */
const publicImage = (popup: Page) => popup.evaluate(() => {
  const canvas = document.querySelector('canvas')!, data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
  let nonBlack = 0;
  for (let i = 0; i < data.length; i += 64) if (data[i] + data[i + 1] + data[i + 2] > 30) nonBlack++;
  return { nonBlack, wait: (document.getElementById('wait') as HTMLElement).hidden ? null : document.getElementById('wait')!.textContent };
});

test('changes the profile and survives a GPU context loss and a hidden tab, then releases everything', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = errorsOf(page);
  await open(page, '?wm=absent');
  const routes = await page.locator('#feed-status').textContent();
  await expect(page.locator('[data-projection-profile]')).toHaveAttribute('aria-label', 'Profil de projection : standard 1280 × 720');
  const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
  await expect(popup.locator('#wait')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
  const started = await measures(page);
  expect(started).toMatchObject({ profile: { name: 'standard', width: 1280, height: 720 }, preparation: { count: 1 }, counters: { scenePasses: 1, copies: 1 }, allocations: { live: 1 } });
  expect(started.preparation.lastMs).toBeGreaterThan(0);

  // Reduced profile: the single pass is rebuilt, the public window keeps showing the image, the change is visible.
  await clickProfile(page);
  await expect(page.locator('[data-projection-profile]')).toHaveAttribute('aria-label', 'Profil de projection : réduit 640 × 360', { timeout: 30_000 });
  await expect(page.locator('#projection-status')).toContainText('réduit 640×360');
  await expect(page.locator('#projection-status')).toContainText('En projection');
  await expect.poll(async () => (await call<{ size: { width: number } | null }>(page, 'generalStatus')).size?.width).toBe(640);
  await expect.poll(async () => (await publicImage(popup)).wait).toBeNull();
  const reduced = await measures(page);
  expect(reduced).toMatchObject({ profile: { name: 'reduced' }, profileChange: { count: 1 }, failedProfileChanges: 0, counters: { scenePasses: 1 }, allocations: { live: 1, created: started.allocations.created + 1 } });
  await expect.poll(async () => (await measures(page)).presentation.copiesPerSecond ?? 0, { timeout: 20_000 }).toBeGreaterThan(0);
  // The concert screens' quality is not a projection setting.
  expect(await page.locator('#feed-quality').inputValue()).toBe('standard');

  // Real WebGL context loss: explicit interruption on the régie and in the public window, then a valid image again.
  await call(page, 'loseContext');
  await expect(page.locator('#projection-status')).toContainText('Contexte graphique perdu : image de projection interrompue', { timeout: 20_000 });
  await expect.poll(async () => (await publicImage(popup)).wait).toBe('Projection interrompue');
  await expect(page.locator('[data-projection-profile]')).toHaveAttribute('aria-label', 'Profil de projection : réduit 640 × 360');
  await call(page, 'restoreContext');
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 60_000 });
  await expect.poll(async () => (await publicImage(popup)).wait, { timeout: 30_000 }).toBeNull();
  await expect.poll(async () => (await publicImage(popup)).nonBlack, { timeout: 30_000 }).toBeGreaterThan(100);
  writeFileSync('test-results/t24-fenetre-apres-contexte.png', Buffer.from((await popup.evaluate(() => document.querySelector('canvas')!.toDataURL('image/png'))).split(',')[1], 'base64'));

  // Hidden régie tab (simulated): interrupted, then resumed without catching up.
  await call(page, 'setHidden', true);
  await expect(page.locator('#projection-status')).toContainText('Onglet de régie masqué');
  await expect.poll(async () => (await publicImage(popup)).wait).toBe('Projection interrompue');
  await call(page, 'setHidden', false);
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
  const recovered = await measures(page);
  // Three resumptions after a valid image: profile change, GPU restoration, visible tab.
  expect(recovered.recovery.count).toBe(3);
  expect(recovered.interruptions).toBeGreaterThanOrEqual(3);
  writeFileSync('test-results/t24-mesures-fenetre.json', JSON.stringify({ started, reduced, recovered }, null, 2));
  await page.screenshot({ path: 'test-results/t24-regie-profil-reduit.png' });

  // Back to standard, then stop: no projection pass nor copy left; routes untouched.
  await clickProfile(page);
  await expect(page.locator('[data-projection-profile]')).toHaveAttribute('aria-label', 'Profil de projection : standard 1280 × 720', { timeout: 30_000 });
  await expect.poll(async () => (await call<{ size: { width: number } | null }>(page, 'generalStatus')).size?.width).toBe(1280);
  await Promise.all([popup.waitForEvent('close'), clickPanel(page, 'projection-start')]);
  await expect(page.locator('#projection-status')).toContainText('Local uniquement');
  await expect.poll(async () => (await measures(page)).counters).toMatchObject({ copies: 0, presentationDraws: 0, tracks: 0, encoders: 0 });
  expect(await page.locator('#feed-status').textContent()).toBe(routes);
  expect(errors.filter((error) => !/context|contexte|WebGL/i.test(error))).toEqual([]);
});

test('repeats projection cycles and profile changes without leaking passes, copies or windows', async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, '?wm=absent');
  const before = await measures(page);
  for (let cycle = 0; cycle < 5; cycle++) {
    const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
    await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
    if (cycle % 2 === 0) {
      await clickProfile(page);
      await expect(page.locator('[data-projection-profile]')).not.toHaveText('Profil…', { timeout: 30_000 });
      await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
    }
    await Promise.all([popup.waitForEvent('close'), clickPanel(page, 'projection-start')]);
    await expect(page.locator('#projection-status')).toContainText('Local uniquement');
  }
  const after = await measures(page);
  expect(after.preparation.count).toBe(before.preparation.count + 5);
  expect(after.profileChange.count).toBe(3);
  expect(after.failedPreparations + after.failedProfileChanges).toBe(0);
  expect(after.counters).toMatchObject({ copies: 0, presentationDraws: 0 });
  // Only the dedicated preview may still hold the general image.
  expect(after.allocations.live).toBeLessThanOrEqual(1);
  expect(after.allocations.created - after.allocations.released).toBe(after.allocations.live);
  writeFileSync('test-results/t24-cycles.json', JSON.stringify({ before, after }, null, 2));
});

async function openReceiver(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await context.newPage();
  await page.goto(`${service}/`);
  return { page, context };
}

test('tells the receiver about a paused image and resumes it without new pairing, at the profile resolution', async ({ page, browser }) => {
  test.setTimeout(300_000);
  const errors = errorsOf(page);
  await open(page, `?wm=absent&receiver=${encodeURIComponent(service)}`);
  await clickPanel(page, 'projection-output');
  await expect.poll(() => page.evaluate(() => document.querySelector('[data-receiver="new-code"]') !== null)).toBe(true);
  await clickPanel(page, 'projection-start');
  const code = page.locator('[data-receiver="code"]');
  await expect(code).toHaveText(/^\d{6} · \d+ s$/, { timeout: 20_000 });
  const device = await openReceiver(browser);
  await device.page.locator('#code').fill((await code.textContent())!.slice(0, 6));
  await device.page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('[data-receiver="status"]')).toHaveText('Un appareil a saisi le bon code : l’autoriser ?', { timeout: 20_000 });
  await clickPanel(page, 'projection-receiver'); // AUTORISER
  await expect(device.page.locator('main')).toHaveAttribute('data-phase', 'playing', { timeout: 60_000 });
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
  await expect(device.page.locator('.note')).toContainText('sans son');
  await expect.poll(async () => (await call<EncodingStats | null>(page, 'encodingStats'))?.framesEncoded ?? 0, { timeout: 30_000 }).toBeGreaterThan(0);
  const encoding = await call<EncodingStats>(page, 'encodingStats');
  expect(encoding).toMatchObject({ width: 1280, height: 720 });
  const sent = await measures(page);
  expect(sent.counters).toMatchObject({ tracks: 1, encoders: 1, captures: 1 });

  // GPU loss: the device hides the frozen video and explains; nothing is paired again afterwards.
  await call(page, 'loseContext');
  await expect(device.page.locator('main')).toHaveAttribute('data-phase', 'paused', { timeout: 20_000 });
  await expect(device.page.locator('#message')).toHaveText('Image momentanément interrompue par la régie : elle reprendra automatiquement.');
  await expect(device.page.locator('#video')).toBeHidden();
  await call(page, 'restoreContext');
  await expect(device.page.locator('main')).toHaveAttribute('data-phase', 'playing', { timeout: 60_000 });
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
  expect((await call<{ capture: { links: number } }>(page, 'projectionMeasures')).capture.links).toBe(1);

  // Reduced profile: the device really receives 640 × 360 (no silent upscale nor reduction).
  await clickProfile(page);
  await expect(page.locator('[data-projection-profile]')).toHaveAttribute('aria-label', 'Profil de projection : réduit 640 × 360', { timeout: 30_000 });
  await expect(device.page.locator('main')).toHaveAttribute('data-phase', 'playing', { timeout: 60_000 });
  await expect.poll(() => device.page.evaluate(() => (document.querySelector('video') as HTMLVideoElement).videoWidth), { timeout: 60_000 }).toBe(640);
  await expect.poll(async () => (await call<EncodingStats>(page, 'encodingStats')).width, { timeout: 30_000 }).toBe(640);
  const reduced = await call<EncodingStats>(page, 'encodingStats');
  writeFileSync('test-results/t24-mesures-recepteur.json', JSON.stringify({ standard: encoding, reduced, measures: await measures(page) }, null, 2));
  await device.page.screenshot({ path: 'test-results/t24-recepteur-reduit.png' });

  await clickPanel(page, 'projection-start');
  await expect(device.page.locator('#message')).toHaveText('Projection arrêtée par le réalisateur.', { timeout: 20_000 });
  await expect.poll(async () => (await measures(page)).counters).toMatchObject({ tracks: 0, encoders: 0, captures: 0 });
  await device.context.close();
  expect(errors.filter((error) => !/context|contexte|WebGL/i.test(error))).toEqual([]);
});
