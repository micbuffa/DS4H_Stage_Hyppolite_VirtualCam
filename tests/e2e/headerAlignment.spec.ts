import { expect, test } from '@playwright/test';

/** Header buttons (14 December 2026): one column, same width, edges and height, no offset. */
test('aligns the header buttons on the same edges, with equal sizes', async ({ page }) => {
  await page.goto('/'); await expect(page.getByRole('status')).toContainText('Prêt à explorer', { timeout: 60000 });
  const title = (await page.locator('header h1').boundingBox())!;
  const subtitle = (await page.getByText('Concert virtuel · Régie 3D',{exact:true}).boundingBox())!;
  const gallery = (await page.locator('#transition-gallery-open').boundingBox())!;
  const panel = (await page.locator('#director-panel-open').boundingBox())!;
  const editor = (await page.locator('#edit-concert').boundingBox())!;
  const importer = (await page.locator('.concert-import').boundingBox())!;
  const vr = (await page.locator('#enter-vr').boundingBox())!;
  await page.screenshot({ path: 'test-results/entete-alignement.png', clip: { x: 0, y: 0, width: 420, height: 280 } });
  for (const box of [subtitle, editor, importer, vr, gallery, panel]) expect(Math.abs(box.x - title.x)).toBeLessThan(1);
  for (const box of [editor, importer, vr]) expect(Math.abs(box.width - panel.width)).toBeLessThan(1);
  expect(Math.abs(gallery.width - panel.width)).toBeLessThan(1);
  expect(Math.abs(gallery.height - panel.height)).toBeLessThan(1);
  // Same spacing above the first button and between the two.
  expect(Math.abs((editor.y - (subtitle.y + subtitle.height)) - 12)).toBeLessThan(1.5);
  const controls = [editor, importer, vr, gallery, panel];
  for (let i=1;i<controls.length;i++) expect(Math.abs(controls[i].y - controls[i-1].y - controls[i-1].height - 8)).toBeLessThan(1);
  expect(Math.abs((panel.y - (gallery.y + gallery.height)) - 8)).toBeLessThan(1);
  // Icons and labels start at the same place in both buttons.
  const starts = await page.evaluate(() => ['#transition-gallery-open', '#director-panel-open'].map((selector) => {
    const button = document.querySelector(selector)!, [icon, label] = [...button.children] as HTMLElement[];
    return [icon.getBoundingClientRect().left, label.getBoundingClientRect().left];
  }));
  expect(Math.abs(starts[0][0] - starts[1][0])).toBeLessThan(1);
  expect(Math.abs(starts[0][1] - starts[1][1])).toBeLessThan(1);
});
