import { expect, test } from '@playwright/test';

test('hides the readiness badge from view but keeps it announced', async ({ page }) => {
  await page.goto('/');
  const status = page.getByRole('status');
  await expect(status).toContainText('Prêt à explorer', { timeout: 60_000 });
  const box = await status.boundingBox();
  expect(box!.width * box!.height).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'test-results/sans-etiquette-etat.png' });
  // An error is still shown.
  await page.evaluate(() => { const element = document.getElementById('status')!; element.dataset.state = 'error'; element.textContent = 'WebGL2 est requis.'; });
  expect((await status.boundingBox())!.width).toBeGreaterThan(50);
});
