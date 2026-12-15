import {describe,expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color4} from '@babylonjs/core/Maths/math.color';
import {createConcertScene} from '../../src/infrastructure/babylon/engine/createObservationScene';
import {sourceFromDocument} from '../../src/domain/concert/concertSource';
import {createPreset} from '../../packages/stage-kit/src/domain/decors/decorDocument';
import {createBand} from '../../packages/stage-kit/src/infrastructure/babylon/models/musicians/createBand';
import {getStageLayout} from '../../packages/stage-kit/src/domain/decors/stagePresets';
import {mergeStaticDecor} from '../../packages/stage-kit/src/infrastructure/babylon/models/decors/mergeStaticDecor';
import {CameraRegistry} from '../../src/domain/cameras/cameraRegistry';
import {createCameraPresets} from '../../src/domain/cameras/cameraPresets';
import {createCaptureCameras} from '../../src/infrastructure/babylon/cameras/createCaptureCameras';
import {createCameraFeed} from '../../src/infrastructure/babylon/rendering/createCameraFeed';
import type {StageAsset} from '../../packages/stage-kit/src/stageAsset';

describe('fusion du monde de concert',()=>{
 it('remplace les décors sans remplacer les caméras ni les trois sorties',()=>{
  const engine=new NullEngine(),first=createPreset('festival');first.audience={layout:'semicircle',count:3,radius:18,spacing:1.6,color:'#445b78'};
  const concert=createConcertScene(engine,{count:0,seed:1},sourceFromDocument(first));
  const registry=new CameraRegistry(createCameraPresets()),cameras=createCaptureCameras(concert.scene,registry);
  try{
   const outputs=concert.screens,rig=cameras.rigs.get(2)!,oldRoot=concert.stage.root,pose=rig.root.position.clone();
   const before=registry.snapshot();
   expect(concert.audience.spectators).toHaveLength(3);expect(concert.screens.root.isEnabled()).toBe(false);
   const physical=concert.roots.flatMap(root=>root.getChildMeshes()).filter(mesh=>mesh.metadata?.decorId&&mesh.metadata.category==='video-surface');
   expect(physical).toHaveLength(3);expect(physical[0].material).toBe(outputs.screens[0].surface.material);
   const next=sourceFromDocument(createPreset('arena'),'Orbit',{performers:false,audience:false});
   concert.replaceSource(next);
   expect(oldRoot.isDisposed()).toBe(true);expect(concert.source?.content.preset).toBe('arena');
   expect(concert.screens).toBe(outputs);expect(cameras.rigs.get(2)).toBe(rig);expect(rig.root.position.equals(pose)).toBe(true);
   expect(registry.snapshot()).toEqual(before);expect(concert.band.root.isEnabled()).toBe(false);expect(concert.audience.spectators).toHaveLength(0);
   const root=concert.stage.root;
   expect(()=>concert.replaceSource({format:'invalid'} as unknown as StageAsset)).toThrow();
   expect(concert.stage.root).toBe(root);expect(root.isDisposed()).toBe(false);
  }finally{cameras.dispose();concert.dispose();concert.scene.dispose();engine.dispose();}
 });
 it('fusionne les pièces dans le repère du musicien et conserve ses futurs mouvements',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),band=createBand(scene,getStageLayout('festival'));
  try{
   const root=band.musicians[1].root,origin=root.getAbsolutePosition().clone();
   const vertexBounds=()=>{
    const min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
    for(const mesh of root.getChildMeshes()){
     const positions=mesh.getVerticesData('position')??[];mesh.computeWorldMatrix(true);
     for(let i=0;i<positions.length;i+=3){
      const point=Vector3.TransformCoordinates(Vector3.FromArray(positions,i),mesh.getWorldMatrix());min.minimizeInPlace(point);max.maximizeInPlace(point);
     }
    }
    return {min,max};
   };
   root.computeWorldMatrix(true);const before=vertexBounds();
   const count=root.getChildMeshes().length;mergeStaticDecor(root);
   const after=vertexBounds();
   expect(root.getChildMeshes().length).toBeLessThan(count);
   expect(Vector3.Distance(before.min,after.min)).toBeLessThan(1e-4);expect(Vector3.Distance(before.max,after.max)).toBeLessThan(1e-4);
   root.position.x+=2;root.computeWorldMatrix(true);const moved=vertexBounds();
   expect(moved.min.x-before.min.x).toBeCloseTo(2,4);expect(root.position.y).toBeCloseTo(origin.y,4);
  }finally{band.dispose();scene.dispose();engine.dispose();}
 });
 it('actualise le fond des captations après un changement d’ambiance',()=>{
  const engine=new NullEngine(),concert=createConcertScene(engine,{count:0,seed:1});
  const feed=createCameraFeed(concert.scene,concert.observer);void feed.ready.catch(()=>undefined);
  try{
   concert.scene.clearColor=new Color4(.1,.2,.3,1);concert.scene.onBeforeRenderObservable.notifyObservers(concert.scene);
   expect(feed.texture.clearColor.asArray()).toEqual([.1,.2,.3,1]);
  }finally{feed.dispose();concert.scene.dispose();engine.dispose();}
 });
});
