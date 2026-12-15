/** One minimal, portable model for validating the next WAM host. Never edits the WAM repository. */
/* global process, Buffer, console */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const root=process.cwd(),target=path.join(root,'public/assets/stages');
const id='aya-stage-simple',name='Scène simple · intégration WAM';
const filename=path.join(target,id+'.json');
const previous=await readFile(filename,'utf8').catch(error=>{if(error.code!=='ENOENT')throw error;});
if(previous&&JSON.parse(previous).name!==name)throw new Error('Un autre modèle occupe ce nom de fichier.');
const base=(process.env.AYA_EDITOR_URL??'http://127.0.0.1:5184').replace(/\/$/,'');
const browser=await chromium.launch({headless:true,
 executablePath:process.env.AYA_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe',
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(base+'/decors.html',{waitUntil:'domcontentloaded'});
 await page.locator('#decor-status').filter({hasText:'Prêt'}).waitFor({timeout:90000});
 const content=await page.evaluate(async()=>{
  const {createPreset}=await import('/packages/stage-kit/src/domain/decors/decorDocument.ts');
  const doc=createPreset('compact');doc.objects=[];doc.floor='wood';return doc;
 });
 await page.locator('#import').setInputFiles({name:'scene-simple.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(content))});
 await page.locator('#decor-status').filter({hasText:'Projet importé'}).waitFor();
 await page.locator('#export-scope').selectOption('stage');
 await page.locator('#stage-name').fill(name);
 await page.locator('#include-performers').uncheck();await page.locator('#include-audience').uncheck();
 const pending=page.waitForEvent('download',{timeout:90000});await page.locator('#export-stage').click();
 const downloaded=await pending,text=await readFile(await downloaded.path(),'utf8'),asset=JSON.parse(text);
 assert.equal(asset.format,'wam-stage');assert.equal(asset.version,2);assert.equal(asset.kind,'stage');
 assert.deepEqual(asset.include,{stage:true,performers:false,audience:false});
 assert.equal(asset.content.objects.length,0);assert.equal(asset.content.preset,'compact');
 assert.match(asset.thumbnail,/^data:image\/png;base64,/);
 const thumbnail=Buffer.from(asset.thumbnail.split(',')[1],'base64');
 assert.equal(thumbnail.readUInt32BE(16),640);assert.equal(thumbnail.readUInt32BE(20),360);
 await mkdir(target,{recursive:true});
 await writeFile(filename,text);await writeFile(path.join(target,id+'.png'),thumbnail);
 await page.goto(base+'/stage-viewer.html?asset=/assets/stages/'+id+'.json',{waitUntil:'domcontentloaded'});
 await page.locator('#status').filter({hasText:name}).waitFor({timeout:90000});
 await mkdir(path.join(root,'test-results'),{recursive:true});
 await page.screenshot({path:path.join(root,'test-results',id+'-viewer.png')});
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({model:filename,version:asset.version,kind:asset.kind,include:asset.include,
  addedDecors:asset.content.objects.length,thumbnail:[640,360],viewer:page.url(),status:await page.locator('#status').textContent(),errors}));
}finally{await browser.close();}
