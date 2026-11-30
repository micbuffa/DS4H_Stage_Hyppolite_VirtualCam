import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { chooseEffect, clickPanel } from './panelProjection';
import { transitionCatalog } from '../../src/domain/direction/transitionCatalog';
import type { ProjectionMeasuresReport } from '../../src/infrastructure/babylon/engine/createBabylonRuntime';

/**
 * T25 — long series of the final acceptance: at least 100 varied transitions (cancellations and refused
 * concurrent commands included) with the preview monitor and the projection alternately active, then 20
 * projection/stop cycles over alternating destinations (external screen, local window, network device).
 * Resources must return to their level after warm-up: materials, textures, cameras, targets, observers,
 * general image allocations, copies, tracks and sessions.
 */
const service = 'http://127.0.0.1:8797';
const call = <T = unknown>(page: Page, name: string, ...args: unknown[]) =>
  page.evaluate(([method, values]) => (window as unknown as Record<string, (...input: unknown[]) => T>)[method as string](...(values as unknown[])), [name, args] as const);
type Counts = Record<string, number>;
/**
 * Resource counts once settled: a gallery still (temporary render target) may be in flight, and BabylonJS
 * releases the disposed target's draw wrappers one frame later through onEndFrame. Two equal reads 500 ms apart.
 */
async function counts(page: Page) {
  let previous = await call<Counts>(page, 'resourceCounts');
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(500);
    const next = await call<Counts>(page, 'resourceCounts');
    if (JSON.stringify(withoutShaders(next)) === JSON.stringify(withoutShaders(previous))) return next;
    previous = next;
  }
  return previous;
}
/** Compiled shaders are a cache that grows with the first use of each effect: reported, not compared. */
const withoutShaders = (value: Counts) => Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'effects'));
const measures = (page: Page) => call<ProjectionMeasuresReport>(page, 'projectionMeasures');
function errorsOf(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  return errors;
}
const idle = /Prêt à diffuser C\d|est déjà sur|Transition annulée/;
const route = async (page: Page) => Number((await page.locator('#route-1').textContent())!.replace(/^.*C(\d)$/, '$1'));

/** Presses SORTIE until the wanted output is selected (read on the HTML companion button). */
async function selectOutput(page: Page, wanted: string) {
  const selected = async () => ((await page.locator('[data-projection-output="next"]').textContent()) ?? '').toUpperCase();
  for (let i = 0; i < 4 && !(await selected()).includes(wanted); i++) {
    await clickPanel(page, 'projection-output');
    await expect.poll(async () => (await selected()).includes('DÉTECTION')).toBe(false);
  }
  expect(await selected()).toContain(wanted);
}
async function setProjection(page: Page, on: boolean, output: 'external' | 'local') {
  const active = /En projection|Connexion en cours|interrompue/.test((await page.locator('#projection-status').textContent()) ?? '');
  if (active === on) return;
  if (!on) {
    await clickPanel(page, 'projection-start');
    await expect(page.locator('#projection-status')).not.toContainText('En projection', { timeout: 30_000 });
    return;
  }
  // SORTIE alternates between the detected external screen and the local window (Window Management granted).
  await selectOutput(page, output === 'external' ? 'ÉCRAN' : 'FENÊTRE LOCALE');
  await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
  await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 60_000 });
}

test('runs one hundred varied transitions with preview and projection, without leaking resources', async ({ page }) => {
  test.setTimeout(3_600_000);
  const errors = errorsOf(page);
  await page.goto('/tests/e2e/fixtures/projection.html?wm=granted');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  await clickPanel(page, 'transition-page');
  const outcomes = { completed: 0, cancelled: 0, refusedWhileBusy: 0, errors: 0, effects: new Set<string>(), projectionStarts: { external: 0, local: 0 }, previewToggles: 0, errorMessages: [] as string[] };
  let baseline: Counts | null = null, warm: ProjectionMeasuresReport | null = null;
  let current = await route(page), preview = false;
  const cameras = [2, 3, 4, 5, 6, 7, 8, 9, 1];
  const total = 110;
  for (let i = 0; i < total; i++) {
    // Warm-up: the first 10 passages compile each effect once; the leak baseline is taken afterwards.
    if (i === 10) { baseline = await counts(page); warm = await measures(page); }
    // Camera first, then the effect attached to it from the gallery (every effect in turn).
    const camera = cameras.find((entry) => entry !== current && (entry + i) % 3 !== 0) ?? cameras.find((entry) => entry !== current)!;
    cameras.push(cameras.shift()!);
    await clickPanel(page, `camera-${camera}`);
    await chooseEffect(page, transitionCatalog[i % transitionCatalog.length].name);
    outcomes.effects.add(((await page.locator('#transition-status').textContent()) ?? '').replace(/^Effet choisi : /, '').split(' · ')[0]);
    if (i % 20 === 10) {
      const destination = Math.floor(i / 20) % 2 === 0 ? 'local' : 'external';
      await setProjection(page, true, destination); outcomes.projectionStarts[destination]++;
    }
    if (i % 20 === 0 && i > 0) await setProjection(page, false, 'local');
    if (i % 25 === 3) { await clickPanel(page, 'preview-toggle'); preview = !preview; outcomes.previewToggles++; }
    await clickPanel(page, 'broadcast');
    if (i % 15 === 7) { await clickPanel(page, 'broadcast'); outcomes.refusedWhileBusy++; }
    if (i % 10 === 5) await clickPanel(page, 'cancel-transition');
    await expect.poll(async () => {
      const message = await page.locator('#panel-message');
      return (await message.getAttribute('data-state')) === 'error' || idle.test((await message.textContent()) ?? '');
    }, { timeout: 90_000 }).toBe(true);
    if ((await page.locator('#panel-message').getAttribute('data-state')) === 'error') { outcomes.errors++; outcomes.errorMessages.push(`${i} C${current}→C${camera}: ${await page.locator('#panel-message').textContent()} | ${await page.locator('#transition-status').textContent()}`); }
    const now = await route(page);
    expect([current, camera]).toContain(now);
    if (now === camera) outcomes.completed++; else outcomes.cancelled++;
    current = now;
  }
  await setProjection(page, false, 'local');
  if (preview) await clickPanel(page, 'preview-toggle');
  await page.waitForTimeout(1000);
  const after = await counts(page), final = await measures(page);
  const report = { outcomes: { ...outcomes, effects: [...outcomes.effects] }, baseline, after, warm, final };
  writeFileSync('test-results/t25-longue-serie.json', JSON.stringify(report, null, 2));
  expect(outcomes.completed + outcomes.cancelled).toBe(total);
  // At least 100 attempted transitions; deliberate cancellations (every 10th) and refused ones are part of the series.
  expect(total).toBeGreaterThanOrEqual(100);
  expect(outcomes.completed).toBeGreaterThanOrEqual(90);
  // Each of the 11 ANNULER is either effective (route unchanged) or explicitly refused once the short passage
  // has already ended ("Aucune transition en cours."): timing decides which, never silence.
  const lateCancels = outcomes.errorMessages.filter((message) => message.includes('Aucune transition en cours.')).length;
  expect(outcomes.cancelled).toBeGreaterThan(0);
  expect(outcomes.cancelled + lateCancels).toBeGreaterThanOrEqual(11);
  expect(outcomes.effects.size).toBeGreaterThanOrEqual(8);
  // Same resources as after warm-up: nothing accumulates over the series.
  expect(withoutShaders(after)).toEqual(withoutShaders(baseline!));
  expect(final.counters).toMatchObject({ copies: 0, presentationDraws: 0, tracks: 0, encoders: 0 });
  expect(final.allocations.live).toBe(0);
  expect(final.failedPreparations).toBe(0);
  expect(errors).toEqual([]);
});

async function pairDevice(page: Page, browser: Browser) {
  const code = page.locator('[data-receiver="code"]');
  await expect(code).toHaveText(/^\d{6} · \d+ s$/, { timeout: 20_000 });
  const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const device = await context.newPage();
  await device.goto(`${service}/`);
  await device.locator('#code').fill((await code.textContent())!.slice(0, 6));
  await device.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('[data-receiver="status"]')).toHaveText('Un appareil a saisi le bon code : l’autoriser ?', { timeout: 20_000 });
  await clickPanel(page, 'projection-receiver');
  await expect(device.locator('main')).toHaveAttribute('data-phase', 'playing', { timeout: 60_000 });
  return { context, device };
}

test('runs twenty projection cycles over alternating destinations and returns to the idle level', async ({ page, browser }) => {
  test.setTimeout(3_600_000);
  const errors = errorsOf(page);
  await page.goto(`/tests/e2e/fixtures/projection.html?wm=granted&receiver=${encodeURIComponent(service)}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 120_000 });
  await clickPanel(page, 'projection-page');
  const before = await counts(page);
  const order = ['ÉCRAN', 'FENÊTRE LOCALE', 'APPAREIL RÉSEAU'] as const;
  const done: Record<string, number> = {};
  for (let cycle = 0; cycle < 20; cycle++) {
    const wanted = order[cycle % 3];
    await selectOutput(page, wanted);
    if (wanted === 'APPAREIL RÉSEAU') {
      await clickPanel(page, 'projection-start');
      const { context, device } = await pairDevice(page, browser);
      await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 30_000 });
      if (cycle % 2 === 0) { await page.locator('[data-projection-profile]').evaluate((button: HTMLButtonElement) => button.click()); await expect(device.locator('main')).toHaveAttribute('data-phase', 'playing', { timeout: 60_000 }); }
      await clickPanel(page, 'projection-start');
      await expect(device.locator('main')).toHaveAttribute('data-phase', 'ended', { timeout: 20_000 });
      await context.close();
    } else {
      const [popup] = await Promise.all([page.waitForEvent('popup'), clickPanel(page, 'projection-start')]);
      await expect(page.locator('#projection-status')).toContainText('En projection', { timeout: 60_000 });
      await Promise.all([popup.waitForEvent('close'), clickPanel(page, 'projection-start')]);
    }
    await expect(page.locator('#projection-status')).toContainText('Local uniquement');
    done[wanted] = (done[wanted] ?? 0) + 1;
  }
  await page.waitForTimeout(1000);
  const after = await counts(page), final = await measures(page);
  writeFileSync('test-results/t25-cycles-projection.json', JSON.stringify({ done, before, after, final }, null, 2));
  expect(final.preparation.count).toBe(20);
  expect(final.failedPreparations).toBe(0);
  expect(final.allocations).toMatchObject({ live: 0 });
  expect(final.allocations.created).toBe(final.allocations.released);
  expect(final.counters).toMatchObject({ scenePasses: 0, copies: 0, presentationDraws: 0, captures: 0, tracks: 0, encoders: 0 });
  expect(final.capture).toMatchObject({ links: 0 });
  expect(withoutShaders(after)).toEqual(withoutShaders(before));
  expect(errors).toEqual([]);
});
