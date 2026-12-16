import {expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {SpotLight} from '@babylonjs/core/Lights/spotLight';
import {PointLight} from '@babylonjs/core/Lights/pointLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {createDecorObject} from '../../src/infrastructure/babylon/models/decors/createDecorObject';
import {newObject} from '../../src/domain/decors/decorDocument';
import {defaultLight} from '../../packages/stage-kit/src/domain/decors/lightDefinition';
it('modifie une vraie lumière et libère les anciens types sans fuite',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),object=newObject('lamp','editable');
 const model=createDecorObject(scene,object),materials=scene.materials.length;
 try{
  const spot=scene.getLightByName('editable-light') as SpotLight;expect(spot).toBeInstanceOf(SpotLight);
  object.light={...defaultLight,angle:30,range:12,exponent:4};object.intensity=2.2;object.color='#00ff00';object.scale=[2,2,2];
  model.update(object);
  expect(scene.getLightByName('editable-light')).toBe(spot);expect(spot.angle).toBeCloseTo(Math.PI/6);expect(spot.exponent).toBe(4);expect(spot.range).toBe(12);expect(spot.intensity).toBe(2.2);expect(spot.diffuse.g).toBe(1);
  const cone=scene.getMeshByName('editable-beam')!;cone.computeWorldMatrix(true);
  const bounds=cone.getBoundingInfo().boundingBox;expect(bounds.maximumWorld.y-bounds.minimumWorld.y).toBeCloseTo(10);
  for(const [type,ctor]of [['point',PointLight],['directional',DirectionalLight],['hemispheric',HemisphericLight]] as const){
   object.light.type=type;model.update(object);
   expect(scene.getLightByName('editable-light')).toBeInstanceOf(ctor);expect(scene.lights).toHaveLength(1);expect(scene.materials).toHaveLength(materials);expect(cone.isEnabled()).toBe(false);
  }
  object.rotation=[0,0,Math.PI/2];model.update(object);
  const ambient=scene.getLightByName('editable-light') as HemisphericLight;expect(ambient.direction.x).toBeCloseTo(-1);
  model.root.setEnabled(false);expect(ambient.isEnabled()).toBe(false);model.root.setEnabled(true);
  object.light.type='spot';object.intensity=0;model.update(object);expect(cone.isEnabled()).toBe(false);
  model.dispose();model.dispose();expect(scene.lights).toHaveLength(0);expect(scene.materials).toHaveLength(0);
 }finally{model.dispose();scene.dispose();engine.dispose();}
});
