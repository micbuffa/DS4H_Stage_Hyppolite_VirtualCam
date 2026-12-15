import { test, expect } from '@playwright/test';
import type {} from './fixtures/vr-emulator';

async function emulate(page: import('@playwright/test').Page) {
  await page.route('**/decors.html*', async route => {
    const response = await route.fetch();
    const html = (await response.text()).replace('/src/decors.ts', '/tests/e2e/fixtures/vr-emulator.ts');
    await route.fulfill({ response, body: html });
  });
}

async function xrFrames(page: import('@playwright/test').Page, count=2) {
  const before=await page.evaluate(()=>window.__vrTest.frames);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.frames),{timeout:20000}).toBeGreaterThanOrEqual(before+count);
}
async function aimAt(page: import('@playwright/test').Page, point: [number,number,number]) {
  await page.evaluate(([x,y,z])=>{
    const test=window.__vrTest,head=test.navigation().head,hand=test.device.controllers.right!;
    hand.position.set(test.device.position.x,test.device.position.y-.1,test.device.position.z-.3);
    const dx=x-head[0],dy=y-(head[1]-.1),dz=-(z-(head[2]+.3));
    const length=Math.hypot(dx,dy,dz),qx=dy/length,qy=-dx/length,qw=1-dz/length;
    const norm=Math.hypot(qx,qy,qw);
    hand.quaternion.set(qx/norm,qy/norm,0,qw/norm);
  },point);
  await xrFrames(page);
}
async function panelButton(page: import('@playwright/test').Page) {
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateButtonValue('a-button',1));
  await xrFrames(page);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateButtonValue('a-button',0));
  await xrFrames(page);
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

test('joystick : monter les quatre marches, accéder au plateau et refuser une arrivée dans un obstacle', async ({page},info) => {
  test.setTimeout(360000);
  const errors:string[]=[];page.on('pageerror',error=>{errors.push(error.message);console.error('VR_PAGE_ERROR',error.message);});
  await emulate(page);await page.goto('/decors.html');
  await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
  await page.locator('#quality-profile').selectOption('performance');
  // An extra low ceiling on the approach must not turn its roof into a destination.
  await page.locator('[data-add="screen"]').click();
  for(const [axis,value] of [[0,'4'],[1,'1.2'],[2,'-4']] as const){
    await page.locator('#position'+axis).fill(value);await page.locator('#position'+axis).dispatchEvent('change');
  }
  await page.locator('#enter-vr').click();
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','active',{timeout:30000});
  // Wait for the native camera's initial reference-space compensation before aiming.
  await xrFrames(page,4);
  for(const [index,height] of [.375,.75,1.125,1.5].entries()){
    const z=2.25+index*.5;
    await aimAt(page,[0,height+.004,z]);
    await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,-1));
    await expect.poll(()=>page.evaluate(()=>window.__vrTest.navigation().visible),{timeout:20000}).toBe(true);
    await expect.poll(()=>page.evaluate(()=>window.__vrTest.navigation().target[1]),{timeout:20000}).toBeCloseTo(height+.014,2);
    expect((await page.evaluate(()=>window.__vrTest.navigation().color))[1]).toBeGreaterThan(.9);
    await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,0));
    await xrFrames(page);
    const state=await page.evaluate(()=>window.__vrTest.navigation());
    console.log('STAIR_LANDING',index+1,JSON.stringify(state));
    expect(state.head[1]-state.height).toBeCloseTo(height+.014,2);
  }
  await aimAt(page,[2,1.504,5.5]);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,-1));await xrFrames(page);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.navigation().target[2]),{timeout:20000}).toBeCloseTo(5.5,1);
  expect((await page.evaluate(()=>window.__vrTest.navigation().color))[1]).toBeGreaterThan(.9);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,0));await xrFrames(page);
  const onStage=await page.evaluate(()=>window.__vrTest.navigation());
  expect(onStage.head[0]).toBeCloseTo(2,1);
  expect(onStage.head[2]).toBeCloseTo(5.5,1);
  expect(onStage.head[1]-onStage.height).toBeCloseTo(1.514,2);
  await page.screenshot({path:info.outputPath('sur-le-plateau-vr.png')});
  // Try the space under the low screen: the standing body would intersect the screen.
  await aimAt(page,[4,0,-4]);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,-1));await xrFrames(page);
  await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,0));await xrFrames(page);
  const after=await page.evaluate(()=>window.__vrTest.navigation());
  expect(after.head[0]).toBeCloseTo(onStage.head[0],1);expect(after.head[2]).toBeCloseTo(onStage.head[2],1);
  await page.evaluate(()=>window.__vrTest.session!.end());
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','ready');
  expect(errors).toEqual([]);
});

test('destinations occupées : musicien, public et écran cylindrique ne permettent pas une téléportation',async({page})=>{
  test.setTimeout(240000);
  await emulate(page);await page.goto('/decors.html');
  await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
  await page.locator('#quality-profile').selectOption('performance');
  await page.locator('[data-add="cylinder_screen"]').click();
  for(const [axis,value] of [[0,'5'],[1,'2'],[2,'-23']] as const){
    await page.locator('#position'+axis).fill(value);await page.locator('#position'+axis).dispatchEvent('change');
  }
  await page.locator('#enter-vr').click();
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','active',{timeout:30000});
  await xrFrames(page,4);
  const before=await page.evaluate(()=>window.__vrTest.navigation());
  for(const point of [[0,1.504,6.2],[.8,0,-3],[5,0,-23]] as [number,number,number][]){
    await aimAt(page,point);
    await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,-1));await xrFrames(page);
    await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,0));await xrFrames(page);
    const state=await page.evaluate(()=>window.__vrTest.navigation());
    expect(state.head[0]).toBeCloseTo(before.head[0],1);expect(state.head[1]).toBeCloseTo(before.head[1],1);expect(state.head[2]).toBeCloseTo(before.head[2],1);
  }
  await page.evaluate(()=>window.__vrTest.session!.end());
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','ready');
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
  expect(await page.evaluate(()=>window.__vrTest.panelVisible())).toBe(false);
  await panelButton(page);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.panelVisible())).toBe(true);
  await panelButton(page);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.panelVisible())).toBe(false);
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
  await panelButton(page);
  await expect.poll(()=>page.evaluate(()=>window.__vrTest.panelVisible())).toBe(true);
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
  expect(await page.evaluate(()=>window.__vrTest.panelVisible())).toBe(false);
  await page.evaluate(()=>window.__vrTest.session!.end());
  await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','ready');
  expect(errors).toEqual([]);
});
