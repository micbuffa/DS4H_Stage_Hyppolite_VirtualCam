/** Regenerate real thumbnails through the editor, with its shared Babylon renderer. */
/* global process, Buffer, console, document, crypto */
import {chromium} from 'playwright';
import {writeFile,mkdir,readFile} from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(),target=path.join(root,'public/assets/stages');
const browser=await chromium.launch({headless:true,executablePath:process.env.AYA_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await mkdir(target,{recursive:true});
const definitions=[
 {id:'runway',name:'Horizon · passerelle croisée',preset:'runway',kit:'neon',color:'#66e6eb'},
 {id:'arena',name:'Orbit · scène à 360°',preset:'arena',color:'#fc9f58'},
 {id:'crescent',name:'Luna · jardin de lumière',preset:'crescent',kit:'garden',color:'#8de5ad'},
 {id:'diamond',name:'Prisme · concert néon',preset:'diamond',kit:'neon',color:'#b895ff'},
 {id:'cyberpulse',name:'Portail Cyberpulse',kit:'neon',scope:'assembly'},
 {id:'garden',name:'Salon végétal',kit:'garden',scope:'assembly'},
 {id:'gala',name:'Entrée de gala',kit:'gala',scope:'assembly'},
 {id:'audience-arc',name:'Public · demi-cercle',scope:'audience'},
];
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000}});
 await page.goto((process.env.AYA_EDITOR_URL??'http://127.0.0.1:5187')+'/decors.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#decor-status')?.textContent?.includes('Prêt'),undefined,{timeout:60000});
 for(const definition of definitions){
  const doc=await page.evaluate(async(definition)=>{
   const {createPreset}=await import('/packages/stage-kit/src/domain/decors/decorDocument.ts');
   const {createCreativeKit}=await import('/packages/stage-kit/src/domain/decors/creativeKits.ts');
   const {insertConcertAsset}=await import('/packages/stage-kit/src/assetComposition.ts');
   let doc=createPreset(definition.preset??'festival');
   if(definition.scope==='assembly')doc.objects=[];
   if(definition.kit)doc=insertConcertAsset(doc,createCreativeKit(definition.kit),()=>crypto.randomUUID(),[0,0,10]);
   doc.audience={layout:'semicircle',count:80,radius:18,spacing:1.6,color:'#526f87'};
   if(definition.preset){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;const c=canvas.getContext('2d');
    c.fillStyle='#0c1526';c.fillRect(0,0,512,256);c.strokeStyle=definition.color;c.lineWidth=3;
    for(let i=0;i<9;i++){c.beginPath();for(let x=0;x<=512;x+=4){const y=170+i*5+Math.sin(x/50+i*.5)*22;c.lineTo(x,y);}c.stroke();}
    c.fillStyle=definition.color;c.font='bold 62px sans-serif';c.textAlign='center';c.fillText(definition.name.split(' · ')[0].toUpperCase(),256,118);
    c.fillStyle='#d3e2f5';c.font='15px sans-serif';c.fillText('AYA  /  WAM JAM PARTY',256,148);
    doc.textures=[{id:'show-title',name:'Visuel '+definition.name.split(' · ')[0],dataUrl:canvas.toDataURL('image/jpeg',.9),width:512,height:256}];
    for(const o of doc.objects)if(o.kind==='screen'||o.kind==='cylinder_screen')o.textureId='show-title';
   }
   return doc;
  },definition);
  await page.locator('#import').setInputFiles({name:'catalogue.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  await page.waitForFunction(()=>document.querySelector('#decor-status')?.textContent?.includes('Projet importé'));
  await page.locator('#export-scope').selectOption(definition.scope??'stage');await page.locator('#stage-name').fill(definition.name);
  const pending=page.waitForEvent('download');await page.locator('#export-stage').click();
  const download=await pending,filename=path.join(target,definition.id+'.json');await download.saveAs(filename);
  const asset=JSON.parse(await readFile(filename,'utf8'));await writeFile(path.join(target,definition.id+'.png'),Buffer.from(asset.thumbnail.split(',')[1],'base64'));
  if(definition.id==='diamond'&&process.env.AYA_EDITOR_CAPTURE)await page.screenshot({path:process.env.AYA_EDITOR_CAPTURE});
  console.log(definition.id,asset.kind,asset.content.objects.length);
 }
}finally{await browser.close();}
