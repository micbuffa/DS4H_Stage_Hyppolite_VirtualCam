import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { renderStageAsset, parseStageAsset } from '../packages/stage-kit/src';
import { MAX_ASSET_BYTES } from '../packages/stage-kit/src/domain/decors/textureDefinition';

const canvas=document.querySelector<HTMLCanvasElement>('#view')!;
const status=document.querySelector<HTMLElement>('#status')!;
const engine=new Engine(canvas,true,{preserveDrawingBuffer:true});engine.maxFPS=30;
const scene=new Scene(engine);scene.clearColor=new Color4(.035,.055,.09,1);
const camera=new ArcRotateCamera('preview',-Math.PI/2-.15,1.2,48,new Vector3(0,4,0),scene);
camera.attachControl(canvas,true);camera.wheelPrecision=12;
new HemisphericLight('preview-light',Vector3.Up(),scene).intensity=.9;
let stage:ReturnType<typeof renderStageAsset>|undefined;
async function load(text:string) {
  const asset=parseStageAsset(text);
  const next=renderStageAsset(scene,asset);stage?.dispose();stage=next;
  const bounds=stage.root.getHierarchyBoundingVectors(),span=bounds.max.subtract(bounds.min);
  camera.setTarget(bounds.min.add(bounds.max).scale(.5));
  const aspect=engine.getRenderWidth()/engine.getRenderHeight();
  camera.radius=Math.max(3,(Math.max(span.y/(2*Math.tan(camera.fov/2)),span.x/(2*Math.tan(camera.fov/2)*aspect))+span.z/2)*1.25);
  camera.lowerRadiusLimit=Math.max(.5,camera.radius/8);camera.upperRadiusLimit=camera.radius*4;
  await scene.whenReadyAsync();scene.render();
  status.textContent=asset.name+' · '+asset.content.objects.length+' décors · mètres, axe Y vertical';
}
document.querySelector<HTMLInputElement>('#file')!.addEventListener('change',event=>{
  const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;
  if(file.size>MAX_ASSET_BYTES){status.textContent='Fichier trop volumineux.';return;}
  void file.text().then(load).catch(e=>{status.textContent=String(e);});
});
const asset=new URLSearchParams(location.search).get('asset');
if(asset?.startsWith('/assets/stages/'))void fetch(asset).then(r=>{if(!r.ok)throw new Error('Stage introuvable.');return r.text();}).then(load).catch(e=>{status.textContent=String(e);});
engine.runRenderLoop(()=>scene.render());
window.addEventListener('resize',()=>engine.resize());
window.addEventListener('pagehide',()=>{stage?.dispose();scene.dispose();engine.dispose();},{once:true});
