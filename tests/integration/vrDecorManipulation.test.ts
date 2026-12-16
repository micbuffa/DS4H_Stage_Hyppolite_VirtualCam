import {expect,it,vi} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Observable} from '@babylonjs/core/Misc/observable';
import {createVRDecorManipulation} from '../../src/infrastructure/babylon/xr/createVRDecorManipulation';
it('active la manipulation seulement en immersion, valide une pose et libère les comportements',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),root=new Mesh('decor',scene);
 const behavior={currentDraggingPointerId:1,shiftTarget:vi.fn(),turn:vi.fn(),attach:vi.fn((mesh:Mesh)=>{mesh.isNearGrabbable=true;}),detach:vi.fn(),allowMultiPointer:true,dragDeltaRatio:.2,zDragFactor:3,rotateDraggedObject:true,rotateWithMotionController:true,faceCameraOnDragStart:true,detachCameraControls:true,draggableMeshes:null as AbstractMesh[]|null,
  onDragStartObservable:new Observable<{position:Vector3}>(),onDragEndObservable:new Observable<unknown>(),onPositionChangedObservable:new Observable<{position:Vector3}>()};
 const callbacks={select:vi.fn(),commit:vi.fn(),navigationChanged:vi.fn()},make=vi.fn(()=>behavior);
 const owner=createVRDecorManipulation(callbacks,make);
 try{
  owner.sync([{id:'decor',root}]);expect(behavior.attach).not.toHaveBeenCalled();
  owner.setActive(true);owner.setActive(true);expect(behavior.attach).toHaveBeenCalledTimes(1);expect(behavior.zDragFactor).toBe(0);
  behavior.onDragStartObservable.notifyObservers({position:Vector3.Zero()});expect(owner.heldRoot()).toBe(root);expect(callbacks.select).toHaveBeenCalledWith('decor');
  root.position.set(3,2,1);behavior.onDragEndObservable.notifyObservers({});
  expect(callbacks.commit).toHaveBeenCalledExactlyOnceWith('decor',{position:[3,2,1],rotation:[0,0,0],scale:[1,1,1]});expect(owner.heldRoot()).toBeUndefined();
  owner.sync([{id:'decor',root}]);expect(make).toHaveBeenCalledTimes(1);
  owner.setActive(false);expect(behavior.detach).toHaveBeenCalledTimes(1);expect(root.isNearGrabbable).toBe(false);
  owner.setActive(true);behavior.onDragStartObservable.notifyObservers({position:Vector3.Zero()});root.position.x=4;
  owner.setActive(false);expect(callbacks.commit).toHaveBeenCalledTimes(2);
  owner.setActive(true);behavior.onDragStartObservable.notifyObservers({position:Vector3.Zero()});owner.release();
  expect(callbacks.commit).toHaveBeenCalledTimes(3);expect(owner.heldRoot()).toBeUndefined();
  behavior.onDragEndObservable.notifyObservers({});expect(callbacks.commit).toHaveBeenCalledTimes(3);
  owner.dispose();owner.dispose();expect(behavior.detach).toHaveBeenCalledTimes(4);expect(behavior.onDragStartObservable.hasObservers()).toBe(false);
 }finally{owner.dispose();scene.dispose();engine.dispose();}
});
