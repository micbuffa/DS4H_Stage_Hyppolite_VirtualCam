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
  await page.screenshot({ path: 'test-results/entete-alignement.png', clip: { x: 0, y: 0, width: 420, height: 440 } });
  for (const box of [subtitle, editor, gallery, panel]) expect(Math.abs(box.x - title.x)).toBeLessThan(1);
  expect(Math.abs(gallery.width - panel.width)).toBeLessThan(1);
  expect(Math.abs(gallery.height - panel.height)).toBeLessThan(1);
  // 17 December 2026: Atelier, Importer and VR share one row of the column, equal widths, 6 px apart.
  for (const box of [importer, vr]) { expect(Math.abs(box.y - editor.y)).toBeLessThan(1); expect(Math.abs(box.width - editor.width)).toBeLessThan(1); expect(Math.abs(box.height - editor.height)).toBeLessThan(1); }
  expect(Math.abs(importer.x - (editor.x + editor.width) - 6)).toBeLessThan(1);
  expect(Math.abs(vr.x - (importer.x + importer.width) - 6)).toBeLessThan(1);
  expect(Math.abs((vr.x + vr.width) - (panel.x + panel.width))).toBeLessThan(1);
  // No visible state sentence under the buttons; the file chooser is not shown.
  await expect(page.locator('#vr-status')).toHaveCSS('position', 'absolute');
  await expect(page.locator('#concert-file')).toHaveCSS('opacity', '0');
  // 17 December 2026: two groups, DÉCOR then RÉGIE, each under its short title; every control has the column
  // width and the same height; 8 px inside a group, 14 px between the groups.
  const decorTitle = (await page.locator('#decor-group-title').boundingBox())!;
  const regieTitle = (await page.locator('#regie-group-title').boundingBox())!;
  const screens = (await page.locator('#concert-screens').boundingBox())!;
  expect(Math.abs((decorTitle.y - (subtitle.y + subtitle.height)) - 12)).toBeLessThan(1.5);
  expect(Math.abs(editor.y - (decorTitle.y + decorTitle.height) - 8)).toBeLessThan(1);
  expect(Math.abs(screens.x - title.x)).toBeLessThan(1);
  expect(Math.abs(screens.width - panel.width)).toBeLessThan(1);
  for (const box of [editor, screens, gallery]) expect(Math.abs(box.height - panel.height)).toBeLessThan(1);
  expect(Math.abs(screens.y - (editor.y + editor.height) - 8)).toBeLessThan(1.5);
  expect(Math.abs(regieTitle.y - (screens.y + screens.height) - 14)).toBeLessThan(1.5);
  expect(Math.abs(gallery.y - (regieTitle.y + regieTitle.height) - 8)).toBeLessThan(1);
  expect(Math.abs((panel.y - (gallery.y + gallery.height)) - 8)).toBeLessThan(1);
  // Icons and labels start at the same place in both buttons.
  const starts = await page.evaluate(() => ['#transition-gallery-open', '#director-panel-open'].map((selector) => {
    const button = document.querySelector(selector)!, [icon, label] = [...button.children] as HTMLElement[];
    return [icon.getBoundingClientRect().left, label.getBoundingClientRect().left];
  }));
  expect(Math.abs(starts[0][0] - starts[1][0])).toBeLessThan(1);
  expect(Math.abs(starts[0][1] - starts[1][1])).toBeLessThan(1);
});
