import {test,expect} from '@playwright/test';
import {createPreset,newObject} from '../../packages/stage-kit/src/domain/decors/decorDocument';
import {clickPanel,chooseEffect} from './panelProjection';
import type {} from './fixtures/concertDiagnostics';
import type {} from './fixtures/vr-runtime';

async function diagnostics(page:import('@playwright/test').Page,vr=false){
 await page.route('**/index.html',async route=>{
  const response=await route.fetch(),html=(await response.text()).replace('/src/main.ts','/tests/e2e/fixtures/'+(vr?'concertVR.ts':'concertDiagnostics.ts'));
  await route.fulfill({response,body:html});
 });
}
async function openConcert(page:import('@playwright/test').Page,cylinder=false){
 await page.goto('/decors.html');
 await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
 const document=createPreset('compact');document.objects[0].position=[1,6,15.5];
 document.audience={layout:'rows',count:0,radius:18,spacing:1.6,color:'#445b78'};
 if(cylinder){const object=newObject('cylinder_screen','cylinder');object.position=[-10,5,10];object.videoChannel=1;document.objects.push(object);}
 await page.locator('#import').setInputFiles({name:'concert.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(document))});
 await expect(page.locator('#decor-status')).toContainText('Projet importé');
 await page.locator('#open-director').click();
 await expect(page).toHaveURL(/index\.html$/,{timeout:90000});
 await expect(page.locator('#status')).toContainText('Prêt',{timeout:120000});
 await page.locator('#show-help').click();
 await page.locator('#feed-quality').selectOption('reduced');
 await expect(page.locator('#quality-status')).toContainText('Qualité vidéo appliquée',{timeout:30000});
 await page.mouse.click(10,10);
 await expect(page.locator('#help-text')).not.toBeVisible();
}

test('décor Aya, vraie image caméra, atelier intégré, conservation des caméras et rechargement',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await diagnostics(page);await openConcert(page);
 const initial=await page.evaluate(()=>window.__concertTest.state());
 expect(initial.displays).toHaveLength(1);expect(initial.displays[0].sourceId).toBe(1);
 expect(initial.displays[0].position[0]).toBeCloseTo(1);expect(initial.cameras).toHaveLength(9);
 expect((await page.evaluate(()=>window.__concertTest.pixels())).nonBlack).toBeGreaterThan(50);
 await clickPanel(page,'camera-2');await clickPanel(page,'broadcast');
 await expect(page.locator('#route-1')).toHaveText('Écran 1 ← C2',{timeout:30000});
 await expect.poll(()=>page.evaluate(()=>window.__concertTest.state().displays[0].texture),{timeout:20000}).toContain('capture-camera-2');
 const before=await page.evaluate(()=>window.__concertTest.state());
 await page.screenshot({path:info.outputPath('regie-sur-le-decor.png')});
 await page.locator('#edit-concert').click();
 const editor=page.frameLocator('#concert-editor-modal iframe');
 await expect(editor.locator('#decor-status')).toContainText('Décor de la régie chargé',{timeout:90000});
 await editor.locator('#objects').selectOption('screen-0');
 await editor.locator('#position0').fill('11');await editor.locator('#position0').dispatchEvent('change');
 await editor.locator('[data-add="plant"]').click();
 await editor.locator('#open-director').click();
 await expect(page.locator('#concert-editor-modal')).not.toBeVisible();
 await expect(page.locator('#selected-camera')).toContainText('C2');
 await expect(page.locator('#route-1')).toHaveText('Écran 1 ← C2');
 const after=await page.evaluate(()=>window.__concertTest.state());
 expect(after.displays[0].position[0]).toBeCloseTo(11);expect(after.displays[0].texture).toContain('capture-camera-2');
 expect(after.feeds).toEqual(before.feeds);expect(after.cameras).toEqual(before.cameras);
 await page.locator('#concert-file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"format":"inconnu"}')});
 await expect(page.locator('#concert-workspace-status')).toHaveAttribute('data-state','error');
 expect((await page.evaluate(()=>window.__concertTest.state())).displays[0].position[0]).toBeCloseTo(11);
 await page.reload();await expect(page.locator('#status')).toContainText('Prêt',{timeout:120000});
 expect((await page.evaluate(()=>window.__concertTest.state())).displays[0].position[0]).toBeCloseTo(11);
 await page.screenshot({path:info.outputPath('concert-recharge.png')});expect(errors).toEqual([]);
});

test('la même scène et ses flux sont visibles en VR avec deux yeux et retour sans perte',async({page},info)=>{
 test.setTimeout(300000);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await diagnostics(page,true);await openConcert(page);
 const before=await page.evaluate(()=>window.__concertTest.state());
 await page.locator('#enter-vr').click();
 await expect(page.locator('#director-app')).toHaveAttribute('data-vr','active',{timeout:30000});
 await expect.poll(()=>page.evaluate(()=>window.__vrTest.views),{timeout:30000}).toBe(2);
 const frames=await page.evaluate(()=>window.__vrTest.frames);
 const draws=await page.evaluate(()=>window.__vrTest.draws);
 await expect.poll(()=>page.evaluate(()=>window.__vrTest.frames),{timeout:30000}).toBeGreaterThan(frames+3);
 await expect.poll(()=>page.evaluate(()=>window.__vrTest.draws),{timeout:30000}).toBeGreaterThan(draws+3);
 const active=await page.evaluate(()=>window.__concertTest.state());
 expect(active.view).toBe('WebXRCamera');expect(active.displays[0].texture).toContain('capture-camera-1');expect(active.feeds).toEqual(before.feeds);
 expect(await page.evaluate(()=>window.__vrTest.panelVisible())).toBe(false);
 await page.screenshot({path:info.outputPath('concert-camera-en-vr.png')});
 await page.evaluate(()=>window.__vrTest.session!.end());
 await expect(page.locator('#director-app')).toHaveAttribute('data-vr','ready');
 expect((await page.evaluate(()=>window.__concertTest.state())).view).toBe('ArcRotateCamera');
 expect(errors).toEqual([]);
});

test('écran plat et cylindrique, chacun sa touche au pupitre, reçoivent le fondu sans captation récursive',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await diagnostics(page);await openConcert(page,true);
 const initial=await page.evaluate(()=>window.__concertTest.state());
 expect(initial.displays).toHaveLength(2);expect(initial.displays.map(display=>display.sourceId)).toEqual([1,2]);
 await expect(page.locator('#feed-status')).toHaveText('Écran 1 ← C1 · Écran 2 ← C1');
 expect(initial.capturedVideo).toBe(0);
 await page.evaluate(()=>window.__concertTest.watchTransitions());
 await clickPanel(page,'camera-3');await chooseEffect(page,'Fondu enchaîné');
 for(let i=0;i<6;i++)await clickPanel(page,'duration-plus');
 await page.keyboard.press('Escape');await clickPanel(page,'all');await clickPanel(page,'broadcast');
 await expect(page.locator('#feed-status')).toHaveText('Écran 1 ← C3 · Écran 2 ← C3',{timeout:45000});
 const measured=await page.evaluate(()=>({frames:window.__concertTest.transitionFrames,shared:window.__concertTest.sharedTransitionFrames,feeds:window.__concertTest.peakFeeds}));
 expect(measured.frames).toBeGreaterThan(0);expect(measured.feeds).toBeLessThanOrEqual(4);
 const final=await page.evaluate(()=>window.__concertTest.state());
 expect(final.displays.every(display=>display.texture?.includes('capture-camera-3'))).toBe(true);expect(final.capturedVideo).toBe(0);
 await page.screenshot({path:info.outputPath('ecrans-plat-et-cylindrique.png')});expect(errors).toEqual([]);
});
