import {Ray} from '@babylonjs/core/Culling/ray';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import type {WebXRInput} from '@babylonjs/core/XR/webXRInput';
import type {WebXRInputSource} from '@babylonjs/core/XR/webXRInputSource';
import type {WebXRControllerPointerSelection} from '@babylonjs/core/XR/features/WebXRControllerPointerSelection';
import type {createVRDecorManipulation} from './createVRDecorManipulation';

/** Reserve only the holding hand's stick. Other controllers keep native navigation. */
export function bindVRDecorControls(scene:Scene,input:WebXRInput,selection:WebXRControllerPointerSelection,owner:ReturnType<typeof createVRDecorManipulation>,hover:(mesh:ReturnType<WebXRControllerPointerSelection['getMeshUnderPointer']>)=>void){
 const bindings=new Map<WebXRInputSource,()=>void>(),ray=new Ray(Vector3.Zero(),Vector3.Forward());
 let previousRoot:unknown,previousYaw:number|undefined,lastSource:WebXRInputSource|null=null;
 const holdingSource=()=>{const held=owner.interaction();return held?selection.getXRControllerByPointerId(held.behavior.currentDraggingPointerId):null;};
 const attach=(source:WebXRInputSource)=>{
  if(bindings.has(source))return;
  let removeAxis=()=>{};
  const bind=()=>{
   removeAxis();const stick=source.motionController?.getComponentOfType('thumbstick');if(!stick)return;
   const observer=stick.onAxisValueChangedObservable.add((_axes,state)=>{if(holdingSource()===source)state.skipNextObservers=true;},-1,true);
   removeAxis=()=>{stick.onAxisValueChangedObservable.remove(observer);};
  };
  const init=source.onMotionControllerInitObservable.add(bind);bind();
  bindings.set(source,()=>{removeAxis();source.onMotionControllerInitObservable.remove(init);});
 };
 const removed=input.onControllerRemovedObservable.add(source=>{
  if(holdingSource()===source||lastSource===source)owner.release();bindings.get(source)?.();bindings.delete(source);
 });
 const added=input.onControllerAddedObservable.add(attach);input.controllers.forEach(attach);
 const frame=scene.onBeforeRenderObservable.add(()=>{
  if(!owner.isActive())return;
  hover(input.controllers.map(source=>selection.getMeshUnderPointer(source.uniqueId)).find(mesh=>mesh?.metadata?.decorId)??null);
  const held=owner.interaction(),source=holdingSource();
  lastSource=source;
  if(!held||!source){previousRoot=undefined;previousYaw=undefined;return;}
  if(previousRoot!==held.root){previousRoot=held.root;previousYaw=undefined;}
  source.getWorldPointerRayToRef(ray);
  const axis=source.motionController?.getComponentOfType('thumbstick')?.axes.y??0;
  if(Math.abs(axis)>.25){
   const distance=Vector3.Dot(held.root.absolutePosition.subtract(ray.origin),ray.direction);
   const step=-axis*2*Math.min(scene.getEngine().getDeltaTime()/1000,.05);
   const delta=Math.max(.6,Math.min(60,distance+step))-distance;
   held.behavior.shiftTarget(ray.direction.scale(delta));
  }
  const grip=source.motionController?.getComponentOfType('squeeze')?.pressed??false;
  const yaw=Math.hypot(ray.direction.x,ray.direction.z)>.05?Math.atan2(ray.direction.x,ray.direction.z):undefined;
  if(grip&&yaw!==undefined&&previousYaw!==undefined)held.behavior.turn(Math.atan2(Math.sin(yaw-previousYaw),Math.cos(yaw-previousYaw)));
  previousYaw=grip?yaw:undefined;
 });
 return ()=>{scene.onBeforeRenderObservable.remove(frame);input.onControllerAddedObservable.remove(added);input.onControllerRemovedObservable.remove(removed);for(const remove of bindings.values())remove();bindings.clear();};
}
