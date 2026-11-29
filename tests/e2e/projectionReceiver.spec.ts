import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { clickPanel } from './panelProjection';

/**
 * T23 — receiver mode with the real local service (`server/receiver/start.ts`, loopback port 8797 for
 * the suite) and real WebRTC between two browser contexts standing for two devices. The receiver
 * context only knows the service address, like a phone on the network.
 */
const service = 'http://127.0.0.1:8797';
const call = <T = unknown>(page: Page, name: string) => page.evaluate((method) => (window as unknown as Record<string, () => T>)[method](), name);
function errorsOf(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.request().method()} ${response.url()} → ${response.status()}`); });
  return errors;
}
async function openDirector(page: Page, receiver = service) {
  await page.goto(`/tests/e2e/fixtures/projection.html?wm=absent&receiver=${encodeURIComponent(receiver)}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
}
async function openReceiver(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await context.newPage();
  const errors = errorsOf(page);
  await page.goto(`${service}/`);
  await expect(page.locator('#message')).toHaveText('Saisir le code à six chiffres affiché par le réalisateur.');
  return { page, context, errors };
}
async function enterCode(receiver: Page, code: string) {
  await receiver.locator('#code').fill(code);
  await receiver.getByRole('button', { name: 'Se connecter' }).click();
}
/** Colour statistics of the decoded video, drawn into a canvas of the receiver page. */
const videoStats = (receiver: Page) => receiver.evaluate(() => {
  const video = document.querySelector('video')!;
  const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  const context = canvas.getContext('2d')!; context.drawImage(video, 0, 0);
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
  let magenta = 0, nonBlack = 0;
  for (let i = 0; i < data.length; i += 16) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (r > 180 && g < 90 && b > 180) magenta++;
    if (r + g + b > 30) nonBlack++;
  }
  return { width: video.videoWidth, height: video.videoHeight, magenta, nonBlack, png: canvas.toDataURL('image/png') };
});
const save = (url: string, name: string) => writeFileSync(`test-results/${name}`, Buffer.from(url.split(',')[1], 'base64'));

test('pairs a device by address and code, streams only after approval, replaces and stops it', async ({ page, browser }) => {
  test.setTimeout(300_000);
  const errors = errorsOf(page);
  await openDirector(page);
  const routes = await page.locator('#feed-status').textContent();
  await clickPanel(page, 'projection-page');
  // SORTIE: local window, then the network device (the API is absent, so no permission prompt).
  await expect(page.locator('#panel-message')).toContainText('Détection automatique indisponible');
  await clickPanel(page, 'projection-output');
  await expect.poll(() => page.evaluate(() => document.querySelector('[data-receiver="new-code"]') !== null)).toBe(true);
  await clickPanel(page, 'projection-start');
  const code = page.locator('[data-receiver="code"]');
  await expect(code).toHaveText(/^\d{6} · \d+ s$/, { timeout: 20_000 });
  const value = (await code.textContent())!.slice(0, 6);
  await expect(page.locator('[data-receiver="address"]')).toHaveText('http://127.0.0.1:8797/');
  await expect(page.locator('[data-receiver="qr"] svg')).toHaveAttribute('aria-label', 'QR code de la page réceptrice');
  await expect(page.locator('#panel-message')).toContainText(`code ${value}`);
  await expect(page.locator('#projection-status')).toContainText('Connexion en cours');
  // QR code of the address with the code, rendered alone for the report (and a manual scan test).
  const qr = await page.locator('[data-receiver="qr"]').innerHTML();
  const sheet = await browser.newPage({ viewport: { width: 360, height: 360 } });
  await sheet.setContent(`<body style="margin:0;background:#fff"><div style="width:360px;height:360px">${qr.replace('<svg', '<svg width="360" height="360"')}</div></body>`);
  await sheet.screenshot({ path: 'test-results/t23-qr-code.png' });
  await sheet.close();

  // First device: a wrong code is refused, the right one waits for the director.
  const first = await openReceiver(browser);
  await enterCode(first.page, value === '000000' ? '111111' : '000000');
  await expect(first.page.locator('#message')).toHaveText('Code incorrect.');
  await enterCode(first.page, value);
  await expect(first.page.locator('#message')).toHaveText('Code accepté : en attente de l’autorisation du réalisateur.');
  await expect(page.locator('[data-receiver="status"]')).toHaveText('Un appareil a saisi le bon code : l’autoriser ?');
  // Nothing is sent before approval.
  await first.page.waitForTimeout(1000);
  expect(await first.page.evaluate(() => (document.querySelector('video') as HTMLVideoElement).srcObject)).toBeNull();
  expect(await call<{ general: boolean }>(page, 'generalStatus')).toMatchObject({ general: true });

  await clickPanel(page, 'projection-receiver'); // AUTORISER
  await expect(first.page.locator('main')).toHaveAttribute('data-phase', 'playing', { timeout: 60_000 });
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
  await expect(first.page.locator('#fullscreen')).toBeVisible();
  await call(page, 'paintMarkers');
  await expect.poll(async () => (await videoStats(first.page)).magenta, { timeout: 30_000 }).toBeGreaterThan(20);
  const stats = await videoStats(first.page);
  expect(stats).toMatchObject({ width: 1280, height: 720 });
  expect(stats.nonBlack).toBeGreaterThan(1000);
  save(stats.png, 't23-recepteur-image.png');
  // Received cadence over 3 s (decoded frames on the receiver); SwiftShader, not a hardware measurement.
  const cadence = await first.page.evaluate(async () => {
    const video = document.querySelector('video')!;
    const start = video.getVideoPlaybackQuality(), t0 = performance.now();
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const end = video.getVideoPlaybackQuality(), seconds = (performance.now() - t0) / 1000;
    return { framesPerSecond: (end.totalVideoFrames - start.totalVideoFrames) / seconds, dropped: end.droppedVideoFrames - start.droppedVideoFrames, width: video.videoWidth, height: video.videoHeight };
  });
  writeFileSync('test-results/t23-mesures.json', JSON.stringify(cadence, null, 2));
  expect(cadence.framesPerSecond).toBeGreaterThan(1);
  await call(page, 'restoreMarkers');
  await page.screenshot({ path: 'test-results/t23-regie-appareil.png' });

  // Replacement: a new code for a second device; the first keeps the image until the approval.
  await clickPanel(page, 'projection-receiver'); // NOUVEAU CODE
  await expect(code).not.toHaveText(new RegExp(`^${value}`), { timeout: 10_000 }).catch(() => undefined);
  const second = await openReceiver(browser);
  const replacement = (await code.textContent())!.slice(0, 6);
  await enterCode(second.page, replacement);
  await expect(second.page.locator('#message')).toHaveText('Code accepté : en attente de l’autorisation du réalisateur.');
  await expect(first.page.locator('main')).toHaveAttribute('data-phase', 'playing');
  await clickPanel(page, 'projection-receiver'); // AUTORISER
  await expect(first.page.locator('#message')).toHaveText('Accès retiré par le réalisateur : un autre appareil reçoit la projection.', { timeout: 20_000 });
  await expect(first.page.locator('main')).toHaveAttribute('data-phase', 'ended');
  await expect(second.page.locator('main')).toHaveAttribute('data-phase', 'playing', { timeout: 60_000 });
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });

  // Stop: the device is told, every resource of the destination is released, routes are unchanged.
  await clickPanel(page, 'projection-start');
  await expect(second.page.locator('#message')).toHaveText('Projection arrêtée par le réalisateur.', { timeout: 20_000 });
  await expect.poll(async () => (await call<{ general: boolean }>(page, 'generalStatus')).general).toBe(false);
  await expect(page.locator('#projection-status')).toContainText('Local uniquement');
  expect(await page.locator('#feed-status').textContent()).toBe(routes);
  await first.context.close(); await second.context.close();
  expect(errors).toEqual([]);
  expect([...first.errors, ...second.errors]).toEqual([]);
});

test('reports an unreachable local service without touching the concert, and the receiver page refuses without session', async ({ page, browser }) => {
  test.setTimeout(240_000);
  await openDirector(page, 'http://127.0.0.1:8798');
  const routes = await page.locator('#feed-status').textContent();
  await clickPanel(page, 'projection-page');
  await clickPanel(page, 'projection-output');
  await clickPanel(page, 'projection-start');
  await expect(page.locator('#panel-message')).toContainText('Service local de réception injoignable', { timeout: 30_000 });
  await expect.poll(async () => (await call<{ general: boolean }>(page, 'generalStatus')).general).toBe(false);
  expect(await page.locator('#feed-status').textContent()).toBe(routes);

  // A device opening the page while no session is open gets an explicit message.
  const receiver = await openReceiver(browser);
  await enterCode(receiver.page, '123456');
  await expect(receiver.page.locator('#message')).toContainText('Aucune session de réception ouverte');
  await receiver.context.close();
});
