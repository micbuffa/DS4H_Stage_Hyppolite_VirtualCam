import {expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import '@babylonjs/core/Meshes/instancedMesh';
import {Scene} from '@babylonjs/core/scene';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder';
import {CreatePlane} from '@babylonjs/core/Meshes/Builders/planeBuilder';
import {PointLight} from '@babylonjs/core/Lights/pointLight';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {measureSceneStatistics} from '../../src/infrastructure/babylon/engine/observeSceneStatistics';
it('compte chaque instance visible, sans les sources cachées, proxies ou aides caméra',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const source=CreateBox('source',{},scene);source.isVisible=false;
  const a=source.createInstance('a'),b=source.createInstance('b');a.isVisible=true;b.isVisible=true;
  CreatePlane('screen',{},scene).metadata={category:'video-surface'};
  const hidden=CreateBox('proxy',{},scene);hidden.visibility=0;
  CreateBox('camera-helper',{},scene).metadata={category:'camera-helper'};
  const light=new PointLight('active',Vector3.Zero(),scene);light.intensity=2;
  const off=new PointLight('off',Vector3.Zero(),scene);off.intensity=0;
  expect(measureSceneStatistics(scene,123)).toMatchObject({triangles:26,meshes:3,lights:1,dataBytes:123});
  b.setEnabled(false);light.setEnabled(false);
  expect(measureSceneStatistics(scene)).toMatchObject({triangles:14,meshes:2,lights:0});
 }finally{scene.dispose();engine.dispose();}
});
