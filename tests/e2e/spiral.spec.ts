import { expect, test } from '@playwright/test';
import { harness } from './transitionHarness';

async function open(page: import('@playwright/test').Page) {
  await page.goto('/tests/e2e/fixtures/transitions.html?concert&preview');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
  const h = harness(page); await h.call('cut', 2, [2]); await h.call('cut', 3, [3]); await h.call('select', 4); await h.call('activatePreview'); return h;
}

test('films the aerial spiral on the monitor, ends exactly on B and leaves the direct unchanged', async ({ page }) => {
  test.setTimeout(240000); const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message));
  const h = await open(page), original = await h.call('liveHashes'), cameras = await h.call('cameras'), b = await h.call('samples');
  expect(await h.call('startPreviewTest', 'drone-spiral')).toMatchObject({ phase: 'testing', temporary: true, destination: 4 });
  expect((await h.call('status')).stats).toMatchObject({ active: 5, allocated: 5 });
  const hashes = new Set<string>();
  for (const progress of [0.001, 0.02, 0.04, 0.06, 0.09, 0.12, 0.16, 0.23, 0.5, 0.75, 0.85, 0.95]) {
    await h.call('advancePreview', progress); hashes.add((await h.call('samples')).hash);
    await page.locator('canvas').screenshot({ path: `test-results/spirale-${String(Math.round(progress * 1000)).padStart(4, '0')}.png` });
  }
  expect(hashes.size).toBe(12); expect(hashes.has(b.hash)).toBe(false);
  expect(await h.call('liveHashes')).toEqual(original);
  await h.call('advancePreview', 1); expect((await h.call('samples')).hash).toBe(b.hash);
  const end = await h.call('status'); expect(end.maxActive).toBe(5);
  expect(end.renderTargets.some((target) => target.name === 'feed-travel-camera')).toBe(false);
  expect(await h.call('cameras')).toEqual(cameras); expect(errors).toEqual([]);
});

test('broadcasts one shared spiral on the three screens, and cancels back to the three sources', async ({ page }) => {
  test.setTimeout(240000); const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message));
  const h = await open(page); await h.call('disablePreview'); const original = await h.call('liveHashes');
  await h.call('start', 'drone-spiral', 'left', [1, 2, 3]); await h.call('advance', 0.5);
  const middle = await h.call('liveHashes');
  expect(new Set(middle).size).toBe(1); expect(middle[0]).not.toBe(original[0]);
  expect((await h.call('status')).stats.active).toBe(5);
  await h.call('cancel'); expect(await h.call('liveHashes')).toEqual(original);
  await h.call('start', 'drone-spiral', 'left', [1, 2, 3]); await h.call('advance', 1);
  expect(await h.call('status')).toMatchObject({ routes: { 1: 4, 2: 4, 3: 4 }, stats: { active: 1 } });
  // It also plays when B is already on air, then gives the same live image back.
  await h.call('start', 'drone-spiral', 'left', [1, 2, 3]); await h.call('advance', 0.5);
  const b = (await h.call('status')).renderTargets.length; expect(b).toBe(2);
  await h.call('advance', 1); expect(await h.call('status')).toMatchObject({ phase: 'completed', routes: { 1: 4, 2: 4, 3: 4 }, stats: { active: 1 } });
  expect(errors).toEqual([]);
});
