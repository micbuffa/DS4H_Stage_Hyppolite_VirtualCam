import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import type {} from './fixtures/assetDiagnostics';
import {parseDocument,createPreset,newObject} from '../../src/domain/decors/decorDocument';
import {createProjectDocument,parseProjectDocument} from '../../packages/stage-kit/src/projectDocument';
import {defaultLight} from '../../packages/stage-kit/src/domain/decors/lightDefinition';
import type {} from './fixtures/concertDiagnostics';
import {clickPanel} from './panelProjection';
import type {} from './fixtures/vr-runtime';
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

test('compteurs réels : géométrie, public instancié, lumières et taille du JSON',async({page},info)=>{
 await page.goto('/decors.html');await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
 const metric=(name:string)=>page.locator('[data-scene-stat="'+name+'"]');
 await expect.poll(async()=>Number(await metric('triangles').getAttribute('data-value'))).toBeGreaterThan(0);
 await expect(metric('lights')).toHaveAttribute('data-value','5');
 const initialTriangles=Number(await metric('triangles').getAttribute('data-value'));
 await page.locator('#audience-count').fill('0');await page.locator('#audience-count').dispatchEvent('change');
 await expect.poll(async()=>Number(await metric('triangles').getAttribute('data-value'))).toBeLessThan(initialTriangles-500);
 await page.locator('#objects').selectOption('lamp-0');await page.locator('#intensity').evaluate(element=>{(element as HTMLInputElement).value='0';});await page.locator('#intensity').dispatchEvent('change');
 await expect(metric('lights')).toHaveAttribute('data-value','4');
 const download=page.waitForEvent('download');await page.locator('#export').click();const document=parseDocument(await readFile((await(await download).path())!,'utf8'));
 await expect(metric('dataBytes')).toHaveAttribute('data-value',String(Buffer.byteLength(JSON.stringify(document),'utf8')));
 await page.screenshot({path:info.outputPath('compteurs-du-decor.png')});
});

test('projet complet nommé : trois escaliers, quatre écrans, texture, public et lumières après rechargement',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/decors.html');await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
 const document=createPreset('festival');document.objects.push(newObject('screen','extra-screen'));
 for(let i=0;i<3;i++){const stairs=newObject('stairs','stairs-'+i);stairs.position=[(i-1)*4,0,1];document.objects.push(stairs);}
 document.audience={layout:'semicircle',count:24,radius:20,spacing:1.6,color:'#445b78'};
 document.environment={mode:'night',ground:'garden',quality:'performance',brightness:1.2};
 document.objects.find(object=>object.kind==='lamp')!.light={...defaultLight,type:'point',range:18};
 const image=await page.evaluate(()=>{const canvas=window.document.createElement('canvas');canvas.width=2;canvas.height=2;const context=canvas.getContext('2d')!;context.fillStyle='#ff6600';context.fillRect(0,0,2,2);return canvas.toDataURL();});
 document.textures=[{id:'floor-image',name:'Texture démo',dataUrl:image,width:2,height:2}];document.floorTextureId='floor-image';
 const project=createProjectDocument(document,'Répétition complète');
 await page.locator('.project-panel summary').click();
 await page.locator('#load-project-file').setInputFiles({name:'repetition.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 await expect(page.locator('#project-name')).toHaveValue(project.name);await expect(page.locator('#objects option')).toHaveCount(10);
 await page.locator('#save').click();await expect(page.locator('#action-notice')).toContainText('Projet enregistré');await page.locator('#action-notice').getByRole('button',{name:'Fermer',exact:true}).click();
 const capture=async()=>{const download=page.waitForEvent('download');await page.locator('#download-project').click();return parseProjectDocument(await readFile((await(await download).path())!,'utf8'));};
 expect((await capture()).document).toEqual(document);
 await page.locator('#preset').selectOption('compact');await page.reload();await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
 await page.locator('.project-panel summary').click();await page.locator('#project-list').selectOption('répétition complète');await page.locator('#load-project').click();
 await expect(page.locator('#objects option')).toHaveCount(10);expect((await capture()).document).toEqual(document);
 await page.locator('#load-project-file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"format":"aya-concert-project","version":99}')});
 await expect(page.locator('#project-status')).toContainText('invalide');await expect(page.locator('#objects option')).toHaveCount(10);
 await page.screenshot({path:info.outputPath('projet-complet-restaure.png')});expect(errors).toEqual([]);
 const exported=project;const viewer=await page.context().newPage();await viewer.goto('/stage-viewer.html');
 await viewer.locator('#file').setInputFiles({name:'repetition.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
 await expect(viewer.locator('#status')).toContainText('Répétition complète',{timeout:90000});await viewer.close();
 const director=await page.context().newPage();await director.goto('/index.html');await expect(director.locator('#status')).toContainText('Prêt',{timeout:90000});
 await director.locator('#concert-file').setInputFiles({name:'repetition.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
 await expect(director.locator('#concert-workspace-status')).toContainText('Répétition complète');await expect(director.locator('#concert-screen-count')).toHaveText('4');await director.close();
});

test('saisir un décor en VR, se téléporter avec, le poser et conserver sa transformation',async({page},info)=>{
 test.setTimeout(300000);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/decors.html*',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('/src/decors.ts','/tests/e2e/fixtures/vr-emulator.ts')});});
 const frames=async(count=3)=>{const before=await page.evaluate(()=>window.__vrTest.frames);await expect.poll(()=>page.evaluate(()=>window.__vrTest.frames),{timeout:30000}).toBeGreaterThan(before+count);};
 await page.goto('/decors.html');await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
 await page.locator('#quality-profile').selectOption('performance');await page.locator('#preset').selectOption('compact');
 await page.locator('[data-add="screen"]').click();const id=await page.locator('#objects').inputValue();
 for(const [axis,value]of [[0,'0'],[1,'1.55'],[2,'-24']] as const){await page.locator('#position'+axis).fill(value);await page.locator('#position'+axis).dispatchEvent('change');}
 await page.locator('#enter-vr').click();await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','active',{timeout:30000});await frames(5);
 expect((await page.evaluate(id=>window.__vrTest.decorPose(id),id))!.grabbable).toBe(true);
 await page.evaluate(()=>window.__vrTest.device.controllers.left!.updateButtonValue('trigger',1));await frames();
 await page.evaluate(()=>window.__vrTest.device.controllers.left!.position.x=.7);
 await expect.poll(()=>page.evaluate(id=>window.__vrTest.decorPose(id)!.position[0],id),{timeout:30000}).toBeGreaterThan(.6);
 const held=await page.evaluate(id=>({pose:window.__vrTest.decorPose(id)!,head:window.__vrTest.navigation().head}),id);
 await page.evaluate(()=>{
  const test=window.__vrTest,head=test.navigation().head,hand=test.device.controllers.right!;
  hand.position.set(test.device.position.x,test.device.position.y-.1,test.device.position.z-.3);
  const dx=6-head[0],dy=-(head[1]-.1),dz=-(-26-(head[2]+.3)),length=Math.hypot(dx,dy,dz),qx=dy/length,qy=-dx/length,qw=1-dz/length,norm=Math.hypot(qx,qy,qw);
  hand.quaternion.set(qx/norm,qy/norm,0,qw/norm);
 });await frames();
 await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,-1));
 await expect.poll(()=>page.evaluate(()=>window.__vrTest.navigation().visible),{timeout:20000}).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.__vrTest.navigation().color[1]),{timeout:20000}).toBeGreaterThan(.9);
 await page.evaluate(()=>window.__vrTest.device.controllers.right!.updateAxes('thumbstick',0,0));await frames(5);
 const carried=await page.evaluate(id=>({pose:window.__vrTest.decorPose(id)!,head:window.__vrTest.navigation().head}),id);
 expect(carried.head[0]).toBeGreaterThan(3);
 expect(carried.pose.position[0]-held.pose.position[0]).toBeCloseTo(carried.head[0]-held.head[0],1);
 expect(carried.pose.position[2]-held.pose.position[2]).toBeCloseTo(carried.head[2]-held.head[2],1);
 await page.evaluate(()=>window.__vrTest.device.controllers.left!.updateButtonValue('trigger',0));await frames();
 const dropped=await page.evaluate(id=>window.__vrTest.decorPose(id)!,id);
 await page.screenshot({path:info.outputPath('decor-porte-en-vr.png')});
 await page.evaluate(()=>window.__vrTest.session!.end());await expect(page.locator('#decor-app')).toHaveAttribute('data-vr','ready');
 expect(Number(await page.locator('#position0').inputValue())).toBeCloseTo(dropped.position[0],1);
 await page.locator('#undo').click();await expect(page.locator('#position0')).toHaveValue('0');
 await page.locator('#redo').click();expect(Number(await page.locator('#position0').inputValue())).toBeCloseTo(dropped.position[0],1);
 const download=page.waitForEvent('download');await page.locator('#export').click();const path=await(await download).path();
 const document=parseDocument(await readFile(path!,'utf8'));expect(document.objects.find(object=>object.id===id)!.position[0]).toBeCloseTo(dropped.position[0],1);
 expect(errors).toEqual([]);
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
