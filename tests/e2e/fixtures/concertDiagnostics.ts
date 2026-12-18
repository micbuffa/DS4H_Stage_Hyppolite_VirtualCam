import {EngineStore} from '@babylonjs/core/Engines/engineStore';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';

/** Test-only observations; no application state or diagnostic global enters the delivered build. */
const diagnostics={
 transitionFrames:0,sharedTransitionFrames:0,peakFeeds:0,
 watchTransitions(){
  const scene=EngineStore.Instances.flatMap(engine=>engine.scenes).find(value=>value.getCameraByName('capture-camera-1'))!;
  scene.onAfterRenderObservable.add(()=>{
   const displays=scene.meshes.filter(mesh=>mesh.metadata?.category==='video-surface'&&mesh.metadata?.decorId);
   diagnostics.peakFeeds=Math.max(diagnostics.peakFeeds,scene.customRenderTargets.length);
   if(displays.some(mesh=>mesh.material?.getClassName()==='ShaderMaterial')){
    diagnostics.transitionFrames++;
    if(displays.every(mesh=>mesh.material===displays[0].material))diagnostics.sharedTransitionFrames++;
   }
  });
 },
 state(){
  const scene=EngineStore.Instances.flatMap(engine=>engine.scenes).find(value=>value.getMeshByName('vr-navigation-floor')&&value.getCameraByName('capture-camera-1'));
  const controls=scene?.meshes.filter(mesh=>mesh.metadata?.category==='video-surface'&&!mesh.metadata?.decorId)??[];
  return {
   displays:(scene?.meshes.filter(mesh=>mesh.metadata?.category==='video-surface'&&mesh.metadata?.decorId)??[]).map(mesh=>{
    mesh.computeWorldMatrix(true);
    return {id:mesh.metadata.decorId,position:mesh.absolutePosition.asArray(),material:mesh.material?.name,
     texture:(mesh.material as StandardMaterial|null)?.emissiveTexture?.name,sourceId:mesh.metadata.screenId??controls.find(control=>control.material===mesh.material)?.metadata.screenId};
   }),
   feeds:(scene?.customRenderTargets??[]).map(texture=>({name:texture.name,id:texture.uniqueId})),
   cameras:(scene?.cameras.filter(camera=>camera.name.startsWith('capture-camera-'))??[]).map(camera=>({name:camera.name,position:camera.globalPosition.asArray()})),
   view:scene?.activeCamera?.getClassName(),
   capturedVideo:(scene?.customRenderTargets??[]).reduce((count,texture)=>count+(texture.renderList??[]).filter(mesh=>mesh.metadata?.category==='video-surface').length,0),
  };
 },
 async pixels(){
  const scene=EngineStore.Instances.flatMap(engine=>engine.scenes).find(value=>value.getCameraByName('capture-camera-1'));
  const texture=scene?.customRenderTargets.find(target=>target.name.startsWith('feed-capture-camera-'));
  const values=await texture?.readPixels() as Uint8Array|undefined;
  let hash=0,nonBlack=0;
  for(let i=0;i<(values?.length??0);i+=16){const value=values![i]+values![i+1]+values![i+2];hash=(Math.imul(hash,31)+value)>>>0;if(value>0)nonBlack++;}
  return {hash,nonBlack,length:values?.length??0};
 },
};
declare global{interface Window{__concertTest:typeof diagnostics}}
window.__concertTest=diagnostics;
await import('../../../src/main');
