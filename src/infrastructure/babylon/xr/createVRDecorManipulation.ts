import {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {UprightDecorDragBehavior} from './UprightDecorDragBehavior';
import type {DecorObject} from '../../../domain/decors/decorDocument';

type DragBehavior=Pick<UprightDecorDragBehavior,'attach'|'detach'|'allowMultiPointer'|'dragDeltaRatio'|'zDragFactor'|'rotateDraggedObject'|'rotateWithMotionController'|'faceCameraOnDragStart'|'detachCameraControls'|'draggableMeshes'|'onDragStartObservable'|'onDragEndObservable'|'currentDraggingPointerId'|'shiftTarget'|'turn'>;
interface Model{id:string;root:TransformNode}
interface Entry{id:string;root:Mesh;behavior:DragBehavior;attached:boolean;near:Map<AbstractMesh,boolean>}
interface Callbacks{select(id:string):void;commit(id:string,value:Pick<DecorObject,'position'|'rotation'|'scale'>):void;navigationChanged():void}

/** Use Babylon's XR drag behavior only while immersed; locomotion stays with the existing XR experience. */
export function createVRDecorManipulation(callbacks:Callbacks,makeBehavior:()=>DragBehavior=()=>new UprightDecorDragBehavior()){
 const entries=new Map<string,Entry>();let active=false,held:Entry|undefined,disposed=false,suppressUntil=0;
 const finish=(entry:Entry)=>{
  if(held!==entry)return;held=undefined;suppressUntil=performance.now()+150;
  const root=entry.root;
  try{
   if(!root.isDisposed())callbacks.commit(entry.id,{position:root.position.asArray() as DecorObject['position'],
    rotation:(root.rotationQuaternion?.toEulerAngles()??root.rotation).asArray() as DecorObject['rotation'],scale:root.scaling.asArray() as DecorObject['scale']});
  }finally{callbacks.navigationChanged();}
 };
 const detach=(entry:Entry)=>{
  if(!entry.attached)return;entry.attached=false;entry.behavior.detach();
  for(const [mesh,near]of entry.near)if(!mesh.isDisposed())mesh.isNearGrabbable=near;
 };
 const attach=(entry:Entry)=>{if(!entry.attached&&!entry.root.isDisposed()){entry.behavior.attach(entry.root);entry.attached=true;}};
 const remove=(entry:Entry)=>{
  if(held===entry){held=undefined;callbacks.navigationChanged();}
  detach(entry);entry.behavior.onDragStartObservable.clear();entry.behavior.onDragEndObservable.clear();entries.delete(entry.id);
 };
 return {
  sync(models:readonly Model[]){
   if(disposed)return;
   for(const entry of entries.values())if(!models.some(model=>model.id===entry.id&&model.root===entry.root))remove(entry);
   for(const model of models){
    if(entries.has(model.id)||!(model.root instanceof Mesh))continue;
    const root=model.root,behavior=makeBehavior();
    behavior.allowMultiPointer=false;behavior.dragDeltaRatio=1;behavior.zDragFactor=0;
    behavior.rotateDraggedObject=false;behavior.rotateWithMotionController=false;behavior.faceCameraOnDragStart=false;behavior.detachCameraControls=false;
    behavior.draggableMeshes=root.getChildMeshes().filter(mesh=>mesh.isPickable&&!mesh.metadata?.xrNavigationHelper);
    const entry:Entry={id:model.id,root,behavior,attached:false,near:new Map([root,...root.getChildMeshes()].map(mesh=>[mesh,mesh.isNearGrabbable]))};
    behavior.onDragStartObservable.add(()=>{
     if(!active||disposed)return;
     if(held&&held!==entry){const previous=held;finish(previous);detach(previous);attach(previous);}
     held=entry;
     callbacks.select(entry.id);callbacks.navigationChanged();
    });
    behavior.onDragEndObservable.add(()=>finish(entry));entries.set(model.id,entry);if(active)attach(entry);
   }
  },
  setActive(value:boolean){
   if(disposed||active===value)return;
   if(!value&&held)finish(held);active=value;
   for(const entry of entries.values())if(active)attach(entry);else detach(entry);
  },
  heldRoot:()=>held?.root,
  interaction:()=>held,
  isActive:()=>active,
  release(){if(held){const entry=held;finish(entry);detach(entry);if(active)attach(entry);}},
  suppressTap:()=>!!held||performance.now()<suppressUntil,
  dispose(){if(disposed)return;disposed=true;held=undefined;for(const entry of entries.values())remove(entry);},
 };
}
