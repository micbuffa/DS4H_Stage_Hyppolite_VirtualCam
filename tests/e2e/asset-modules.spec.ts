import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import type {} from './fixtures/assetDiagnostics';
import {parseDocument} from '../../src/domain/decors/decorDocument';
import type {} from './fixtures/concertDiagnostics';
import {clickPanel} from './panelProjection';
test('quatre lumières réelles, curseurs en direct, annulation et export rechargeable',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/decors.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('/src/decors.ts','/tests/e2e/fixtures/assetDiagnostics.ts')});});
 await page.goto('/decors.html');await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
 await page.locator('#objects').selectOption('lamp-0');
 const lamp=()=>page.evaluate(()=>window.__assetTest.lights()?.find(light=>light.name==='lamp-0-light'));
 const count=(await page.evaluate(()=>window.__assetTest.lights()))!.length;
 expect((await lamp())!.type).toBe('SpotLight');
 for(const value of ['20','40']){await page.locator('#light-angle').evaluate((element,value)=>{(element as HTMLInputElement).value=value;},value);await page.locator('#light-angle').dispatchEvent('input');}
 await page.locator('#light-angle').dispatchEvent('change');expect((await lamp())!.angle).toBeCloseTo(40*Math.PI/180);
 await page.locator('#undo').click();await expect(page.locator('#light-angle')).toHaveValue('60');
 await page.locator('#redo').click();await expect(page.locator('#light-angle')).toHaveValue('40');
 for(const [type,expected]of [['point','PointLight'],['directional','DirectionalLight'],['hemispheric','HemisphericLight']] as const){
  await page.locator('#light-type').selectOption(type);expect((await lamp())!.type).toBe(expected);expect((await page.evaluate(()=>window.__assetTest.lights()))!.length).toBe(count);
 }
 await expect(page.locator('#light-angle-control')).not.toBeVisible();await expect(page.locator('#light-ground-control')).toBeVisible();
 await page.locator('#light-type').selectOption('spot');
 await page.locator('#intensity').evaluate(element=>{(element as HTMLInputElement).value='1.7';});await page.locator('#intensity').dispatchEvent('input');await page.locator('#intensity').dispatchEvent('change');
 await page.locator('#color').fill('#44bbff');await page.locator('#color').dispatchEvent('change');
 expect((await lamp())!.color).toBe('#44bbff');expect((await lamp())!.intensity).toBe(1.7);
 const download=page.waitForEvent('download');await page.locator('#export').click();const path=await(await download).path();
 const document=parseDocument(await readFile(path!,'utf8'));expect(document.objects.find(object=>object.id==='lamp-0')?.light?.angle).toBe(40);
 await page.locator('#light-type').scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('lumiere-reglable.png')});
 await page.reload();await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
 await page.locator('#import').setInputFiles(path!);await page.locator('#objects').selectOption('lamp-0');
 await expect(page.locator('#light-angle')).toHaveValue('40');expect((await lamp())!.intensity).toBe(1.7);expect(errors).toEqual([]);
});

test('ajouter, supprimer et affecter les écrans dans la régie sans perdre les caméras',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('/src/main.ts','/tests/e2e/fixtures/concertDiagnostics.ts')});});
 await page.goto('/decors.html');await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
 await page.locator('#preset').selectOption('compact');await page.locator('#open-director').click();
 await expect(page.locator('#status')).toContainText('Prêt',{timeout:90000});
 await page.locator('#concert-screens summary').click();await expect(page.locator('#concert-screen-count')).toHaveText('1');
 await clickPanel(page,'camera-2');await clickPanel(page,'broadcast');await expect(page.locator('#route-1')).toHaveText('Écran 1 ← C2');
 const before=await page.evaluate(()=>window.__concertTest.state());
 await page.locator('#concert-screen-list select').selectOption('2');
 await expect.poll(()=>page.evaluate(()=>window.__concertTest.state().displays[0].sourceId)).toBe(2);
 await expect(page.locator('#concert-screen-list')).toContainText('Sortie 2 · C1');
 const edit=async()=>{await page.locator('#edit-concert').click();const frame=page.frameLocator('#concert-editor-modal iframe');await expect(frame.locator('#decor-status')).toContainText('Décor de la régie chargé',{timeout:90000});return frame;};
 let frame=await edit();await frame.locator('[data-add="screen"]').click();await frame.locator('[data-add="cylinder_screen"]').click();await frame.locator('#open-director').click();
 await expect(page.locator('#concert-screen-count')).toHaveText('3');await expect(page.locator('#concert-screen-list')).toContainText('Cylindrique');
 await page.screenshot({path:info.outputPath('ecrans-suivis-dans-la-regie.png')});
 frame=await edit();await frame.locator('#objects').selectOption('screen-0');await frame.locator('#delete').click();await frame.locator('#open-director').click();
 await expect(page.locator('#concert-screen-count')).toHaveText('2');
 const ids=await page.locator('#concert-screen-list li').evaluateAll(elements=>elements.map(element=>(element as HTMLElement).dataset.screenId!));
 frame=await edit();for(const id of ids){await frame.locator('#objects').selectOption(id);await frame.locator('#delete').click();}await frame.locator('#open-director').click();
 await expect(page.locator('#concert-screen-count')).toHaveText('0');await expect(page.locator('#concert-screen-status')).toContainText('Aucun écran');
 const after=await page.evaluate(()=>window.__concertTest.state());expect(after.cameras).toEqual(before.cameras);expect(after.feeds).toEqual(before.feeds);expect(after.displays).toHaveLength(0);
 await page.reload();await expect(page.locator('#status')).toContainText('Prêt',{timeout:90000});await expect(page.locator('#concert-screen-count')).toHaveText('0');
 await page.screenshot({path:info.outputPath('regie-suivi-ecrans.png')});expect(errors).toEqual([]);
});
