import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {SceneStatistics} from '../../../domain/decors/sceneStatistics';
import type {DecorDocument} from '../../../domain/decors/decorDocument';

/** Count enabled geometry across the decor, including instances, rather than only the current frustum. */
export function measureSceneStatistics(scene:Scene,dataBytes=0):SceneStatistics {
 const meshes=scene.meshes.filter(mesh=>mesh.isEnabled()&&mesh.isVisible&&mesh.visibility>0&&mesh.getTotalVertices()>0&&
  !mesh.metadata?.xrNavigationHelper&&!mesh.metadata?.vrUI&&!['camera-helper','navigation-helper'].includes(mesh.metadata?.category));
 const triangles=meshes.reduce((total,mesh)=>{
  if(mesh.getClassName()==='LinesMesh')return total;
  const copies=mesh instanceof Mesh&&mesh.hasThinInstances?mesh.thinInstanceCount:1;
  return total+Math.floor((mesh.getTotalIndices()||mesh.getTotalVertices())/3)*copies;
 },0);
 return {triangles,meshes:meshes.length,lights:scene.lights.filter(light=>light.isEnabled()&&light.intensity>0).length,textures:scene.textures.length,dataBytes};
}
export function observeSceneStatistics(scene:Scene,report:(value:SceneStatistics)=>void){
 let bytes=0,last=-Infinity,timer:ReturnType<typeof setTimeout>|undefined,disposed=false;
 const observer=scene.onAfterRenderObservable.add(()=>{
  const now=performance.now();if(disposed||now-last<250)return;last=now;report(measureSceneStatistics(scene,bytes));
 });
 return {
  document(document:DecorDocument){
   if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{if(!disposed)bytes=new TextEncoder().encode(JSON.stringify(document)).byteLength;},180);
  },
  dispose(){if(disposed)return;disposed=true;if(timer!==undefined)clearTimeout(timer);scene.onAfterRenderObservable.remove(observer);},
 };
}
