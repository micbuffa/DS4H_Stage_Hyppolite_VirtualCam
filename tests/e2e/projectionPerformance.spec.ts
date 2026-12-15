import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { clickPanel } from './panelProjection';
import type { ProjectionMeasuresReport } from '../../src/infrastructure/babylon/engine/createBabylonRuntime';
import type { EncodingStats } from '../../src/infrastructure/network/projection/createPeerSender';

/**
 * T25 — projection performance and end-to-end latency (section 9). To run alone, preferably on the real GPU:
 *   CONCERT_BENCHMARK=1 CONCERT_GPU=hardware PLAYWRIGHT_CHROMIUM_CHANNEL=chrome npx playwright test projectionPerformance --workers=1
 * Protocol: three distinct sources, 10 s warm-up then 60 s of measure per case; latency = time between the
 * common visual event (screen 1 turns magenta in the scene) and its detection in the output, both read on
 * the same machine clock (performance.timeOrigin + now, skew to Date.now subtracted for each context).
 * Detection polls at the display rate: resolution of about one frame (≈ 16.7 ms).
 */
const service = 'http://127.0.0.1:8797';
const warmup = Number(process.env.CONCERT_WARMUP_S ?? 10), seconds = Number(process.env.CONCERT_MEASURE_S ?? 60), events = Number(process.env.CONCERT_LATENCY_EVENTS ?? 10);
const call = <T = unknown>(page: Page, name: string, ...args: unknown[]) =>
  page.evaluate(([method, values]) => (window as unknown as Record<string, (...input: unknown[]) => T>)[method as string](...(values as unknown[])), [name, args] as const);
interface Frames { averageMs: number; fps: number; p95Ms: number; samples: number; gpu: string; targets: { name: string; width: number; height: number }[]; renderWidth: number; renderHeight: number }
interface Point { u: number; v: number }

/** Waits in the public window until the marker is (or is no longer) visible at the given point. */
const watchWindow = (popup: Page, point: Point, visible: boolean) => popup.evaluate(([p, wanted]) => new Promise<number>((resolve) => {
  const canvas = document.querySelector('canvas')!, context = canvas.getContext('2d', { willReadFrequently: true })!;
  const check = () => {
    const { width, height } = canvas, scale = Math.min(width / 16, height / 9), bw = 16 * scale, bh = 9 * scale;
    const x = Math.round((width - bw) / 2 + p.u * bw), y = Math.round((height - bh) / 2 + p.v * bh);
    const data = context.getImageData(x - 3, y - 3, 7, 7).data;
    let magenta = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 180 && data[i + 1] < 90 && data[i + 2] > 180) magenta++;
    if ((magenta >= 10) === wanted) resolve(performance.timeOrigin + performance.now()); else requestAnimationFrame(check);
  };
  check();
}), [point, visible] as const);

/** Same detection on the receiver page, at every decoded video frame. */
const watchVideo = (device: Page, point: Point, visible: boolean) => device.evaluate(([p, wanted]) => new Promise<number>((resolve) => {
  const video = document.querySelector('video')!, canvas = document.createElement('canvas');
  canvas.width = 320; canvas.height = 180;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const check = () => {
    context.drawImage(video, 0, 0, 320, 180);
    const data = context.getImageData(Math.round(p.u * 320) - 2, Math.round(p.v * 180) - 2, 5, 5).data;
    let magenta = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 180 && data[i + 1] < 90 && data[i + 2] > 180) magenta++;
    if ((magenta >= 6) === wanted) resolve(performance.timeOrigin + performance.now()); else video.requestVideoFrameCallback(check);
  };
  video.requestVideoFrameCallback(check);
}), [point, visible] as const);

const stats = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return { samples: values.length, meanMs: values.reduce((sum, value) => sum + value, 0) / values.length, p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1], minMs: sorted[0], maxMs: sorted.at(-1)! };
};

async function latency(regie: Page, output: Page, watch: (page: Page, point: Point, visible: boolean) => Promise<number>) {
  const point = await call<Point>(regie, 'latencyPoint');
  const regieSkew = await call<number>(regie, 'clockSkew'), outputSkew = await output.evaluate(() => performance.timeOrigin + performance.now() - Date.now());
  const values: number[] = [];
  for (let i = 0; i < events; i++) {
    const seen = watch(output, point, true);
    await regie.waitForTimeout(50);
    const shown = await call<number>(regie, 'setLatencyMarker', true);
    values.push((await seen - outputSkew) - (shown - regieSkew));
    const gone = watch(output, point, false);
    await call(regie, 'setLatencyMarker', false);
    await gone;
    await regie.waitForTimeout(300 + 400 * Math.random());
  }
  return { ...stats(values), values, clockSkewMs: { regie: regieSkew, output: outputSkew } };
}

const routeThreeSources = async (page: Page) => {
  for (const [screens, camera] of [[[], 'camera-2'], [['screen-1', 'screen-2'], 'camera-5'], [['screen-2', 'screen-3'], 'camera-9']] as const) {
    for (const screen of screens) await clickPanel(page, screen);
    await clickPanel(page, camera);
    await clickPanel(page, 'broadcast');
    await expect(page.locator('#panel-message')).not.toContainText('Préparation', { timeout: 30_000 });
  }
  await expect(page.locator('#feed-status')).toHaveText('Écran 1 ← C2 · Écran 2 ← C5 · Écran 3 ← C9');
};
const clickProfile = (page: Page) => page.locator('[data-projection-profile]').evaluate((button: HTMLButtonElement) => button.click());
const profile = async (page: Page, name: 'standard' | 'reduced') => {
  if ((await call<ProjectionMeasuresReport>(page, 'projectionMeasures')).profile.name !== name) await clickProfile(page);
  await expect.poll(async () => (await call<ProjectionMeasuresReport>(page, 'projectionMeasures')).profile.name, { timeout: 30_000 }).toBe(name);
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
};

test('measures the régie with and without projection, and the end-to-end latency of each output', async ({ page, browser }) => {
  test.skip(!process.env.CONCERT_BENCHMARK, 'Recette de performance à lancer seule.');
  test.setTimeout(1_800_000);
  const report: Record<string, unknown> = { browser: browser.version(), warmupSeconds: warmup, measureSeconds: seconds, latencyEvents: events };
  const save = () => writeFileSync('test-results/t25-performance-projection.json', JSON.stringify(report, null, 2));
  await page.goto(`/tests/e2e/fixtures/projection.html?wm=absent&receiver=${encodeURIComponent(service)}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  await page.bringToFront();
  await routeThreeSources(page);
  const measure = async () => {
    await page.waitForTimeout(warmup * 1000);
    const frames = await call<Frames>(page, 'measureFrames', seconds);
    return { frames, projection: await call<ProjectionMeasuresReport>(page, 'projectionMeasures') };
  };

  report.withoutProjection = await measure(); save();

  // External-screen path: same clean window as the local window (Window Management only places it).
  await clickPanel(page, 'projection-page');
  const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 60_000 });
  for (const name of ['standard', 'reduced'] as const) {
    await profile(page, name);
    report[`window-${name}`] = { ...(await measure()), latency: await latency(page, popup, watchWindow) };
    save();
  }
  await profile(page, 'standard');
  await Promise.all([popup.waitForEvent('close'), clickPanel(page, 'projection-start')]);

  // WebRTC receiver in a separate browser context (a second device on the same machine).
  await clickPanel(page, 'projection-output');
  await clickPanel(page, 'projection-start');
  const code = page.locator('[data-receiver="code"]');
  await expect(code).toHaveText(/^\d{6} · \d+ s$/, { timeout: 20_000 });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const device = await context.newPage();
  await device.goto(`${service}/`);
  await device.locator('#code').fill((await code.textContent())!.slice(0, 6));
  await device.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('[data-receiver="status"]')).toHaveText('Un appareil a saisi le bon code : l’autoriser ?', { timeout: 20_000 });
  await clickPanel(page, 'projection-receiver');
  await expect(device.locator('main')).toHaveAttribute('data-phase', 'playing', { timeout: 60_000 });
  for (const name of ['standard', 'reduced'] as const) {
    await profile(page, name);
    await page.waitForTimeout(warmup * 1000);
    const received = device.evaluate(async (duration) => {
      const video = document.querySelector('video')!, start = video.getVideoPlaybackQuality(), t0 = performance.now();
      await new Promise((resolve) => setTimeout(resolve, duration * 1000));
      const end = video.getVideoPlaybackQuality(), elapsed = (performance.now() - t0) / 1000;
      return { framesPerSecond: (end.totalVideoFrames - start.totalVideoFrames) / elapsed, dropped: end.droppedVideoFrames - start.droppedVideoFrames, width: video.videoWidth, height: video.videoHeight };
    }, seconds);
    const encodingBefore = await call<EncodingStats>(page, 'encodingStats');
    const frames = await call<Frames>(page, 'measureFrames', seconds);
    const encodingAfter = await call<EncodingStats>(page, 'encodingStats');
    report[`receiver-${name}`] = {
      frames, received: await received, encoding: encodingAfter,
      encodedPerSecond: ((encodingAfter.framesEncoded ?? 0) - (encodingBefore.framesEncoded ?? 0)) / seconds,
      encodeMsPerFrame: ((encodingAfter.totalEncodeTimeMs ?? 0) - (encodingBefore.totalEncodeTimeMs ?? 0)) / Math.max(1, (encodingAfter.framesEncoded ?? 0) - (encodingBefore.framesEncoded ?? 0)),
      projection: await call<ProjectionMeasuresReport>(page, 'projectionMeasures'),
      latency: await latency(page, device, watchVideo),
    };
    save();
  }
  await clickPanel(page, 'projection-start');
  await expect(device.locator('#message')).toHaveText('Projection arrêtée par le réalisateur.', { timeout: 20_000 });
  await context.close();
  console.log(JSON.stringify(report, null, 2));
});
