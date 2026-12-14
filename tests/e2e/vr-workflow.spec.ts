import { test, expect } from '@playwright/test';
import type {} from './fixtures/vr-emulator';

async function emulate(page: import('@playwright/test').Page) {
  await page.route('**/decors.html*', async route => {
    const response = await route.fetch();
    const html = (await response.text()).replace('/src/decors.ts', '/tests/e2e/fixtures/vr-emulator.ts');
    await route.fulfill({ response, body: html });
  });
}
test('VR absente : un état explicite et un atelier toujours utilisable', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'xr', { value: undefined, configurable: true }));
  await page.goto('/decors.html');
  await expect(page.locator('#decor-status')).toContainText('Prêt', { timeout: 90000 });
  await expect(page.locator('#enter-vr')).toBeEnabled();
  await expect(page.locator('#vr-status')).toContainText('Meta Quest Browser');
  await page.locator('#enter-vr').click();
  await expect(page.locator('#vr-help')).toBeVisible();
  await expect(page.locator('#vr-help')).toContainText('Sur cet ordinateur');
  await page.getByRole('button',{name:'Continuer sur ordinateur'}).click();
  await expect(page.locator('#vr-help')).not.toBeVisible();
  await page.locator('[data-add="plant"]').click();
  await expect(page.locator('#selection-name')).toHaveText('Végétation');
});

test('une autorisation refusée rétablit le bureau et permet de réessayer', async ({page}) => {
  await emulate(page); await page.goto('/decors.html?deny-vr=1');
  await expect(page.locator('#enter-vr')).toBeEnabled({ timeout: 90000 });
  await page.locator('#enter-vr').click();
  await expect(page.locator('#vr-status')).toContainText('refusée');
  await expect(page.locator('#enter-vr')).toBeEnabled();
  await page.locator('[data-environment="sunset"]').click();
  await expect(page.locator('#decor-app')).toHaveAttribute('data-environment', 'sunset');
});

test('entrer dans le décor courant, afficher les deux yeux, sélectionner et revenir sans perte', async ({page},info) => {
  test.setTimeout(240000);
  const errors: string[] = [];page.on('pageerror', error => {errors.push(error.message);console.error('VR_PAGE_ERROR',error.message);});
  await emulate(page);await page.goto('/decors.html');
  await expect(page.locator('#decor-status')).toContainText('Prêt', { timeout: 90000 });
  await page.locator('#quality-profile').selectOption('performance');
  await page.locator('#preset').selectOption('compact');
  await page.locator('[data-environment="sunset"]').click();
  await page.locator('[data-add="screen"]').click();
  const added = await page.locator('#objects').inputValue();
  for (const [axis,value] of [[0,'0'],[1,'1.55'],[2,'-24']] as const) {
    await page.locator('#position'+axis).fill(value);await page.locator('#position'+axis).dispatchEvent('change');
  }
  const other = await page.locator('#objects option').first().getAttribute('value');
  await page.locator('#objects').selectOption(other!);
  const before = await page.locator('#objects option').count();
  await expect(page.locator('#enter-vr')).toBeEnabled();
  await page.locator('#enter-vr').click();
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','active', {timeout:30000});
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.views)).toBe(2);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.frames)).toBeGreaterThan(5);
  await page.waitForTimeout(2600); // Past the atelier's idle timeout: rendering must remain live.
  const draws = await page.evaluate(()=>window.__vrTest.draws);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.draws)).toBeGreaterThan(draws+10);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateButtonValue('trigger',1));
  const frames = await page.evaluate(()=>window.__vrTest.frames);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.frames)).toBeGreaterThan(frames+2);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateButtonValue('trigger',0));
  await expect(page.locator('#objects')).toHaveValue(added);
  // Move the emulated headset aside: the nearby screen no longer hides the concert in the capture.
  await page.evaluate(()=>window.__vrTest.device.position.x=5);
  const moved = await page.evaluate(()=>window.__vrTest.frames);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.frames)).toBeGreaterThan(moved+2);
  await page.screenshot({path:info.outputPath('atelier-vr-stereo.png')});
  // Use the spatial return button with the controller after moving the headset.
  await page.evaluate(()=>{
    const hand=window.__vrTest.device.controllers.right!;
    hand.position.set(5,1.55,-.3);
    const pitch=-Math.atan2(.95,2.2);hand.quaternion.set(Math.sin(pitch/2),0,0,Math.cos(pitch/2));
  });
  const aimed=await page.evaluate(()=>window.__vrTest.frames);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.frames)).toBeGreaterThan(aimed+2);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateButtonValue('trigger',1));
  const held=await page.evaluate(()=>window.__vrTest.frames);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.frames)).toBeGreaterThan(held+2);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateButtonValue('trigger',0));
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','ready');
  await expect(page.locator('#preset')).toHaveValue('compact');
  await expect(page.locator('#decor-app')).toHaveAttribute('data-environment','sunset');
  await expect(page.locator('#objects option')).toHaveCount(before);
  await expect(page.locator('#objects')).toHaveValue(added);
  await page.screenshot({path:info.outputPath('atelier-retour-vr.png')});
  await page.locator('#enter-vr').click();
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','active');
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.sessions)).toBe(2);
  await page.evaluate(()=>window.__vrTest.session!.end());
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','ready');
  expect(errors).toEqual([]);
});
