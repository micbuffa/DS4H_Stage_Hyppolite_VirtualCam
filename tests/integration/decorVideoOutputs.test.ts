import {describe,expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture';
import type {Material} from '@babylonjs/core/Materials/material';
import type {ScreenId} from '../../src/domain/direction/screenRouting';
import {newObject} from '../../packages/stage-kit/src/domain/decors/decorDocument';
import {createDecorObject} from '../../packages/stage-kit/src/infrastructure/babylon/models/decors/createDecorObject';
import {createDecorVideoOutputs} from '../../src/infrastructure/babylon/rendering/createDecorVideoOutputs';
import {isFilmable} from '../../src/domain/rendering/cameraFeed';

describe('sorties vidéo du réalisateur sur les décors',()=>{
 it('partage matériaux et shaders avec les écrans plats et cylindriques, sans ajouter de RTT',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
   const first=new StandardMaterial('programme-1',scene),second=new StandardMaterial('programme-2',scene);
   const texture=RawTexture.CreateRGBATexture(new Uint8Array([255,0,0,255]),1,1,scene);first.emissiveTexture=texture;
   const values=new Map<ScreenId,Material>([[1,first],[2,second],[3,first]]);
   const outputs=createDecorVideoOutputs(scene,new Map([...values.keys()].map(id=>[id,()=>values.get(id)!])));
   const flat=newObject('screen','flat'),cylinder=newObject('cylinder_screen','cylinder');cylinder.videoChannel=1;
   const a=createDecorObject(scene,flat),b=createDecorObject(scene,cylinder),original=a.display!.mesh.material;
   const position=a.root.position.clone(),scale=a.root.scaling.clone();
   outputs.sync([{object:flat,display:a.display!},{object:cylinder,display:b.display!}]);
   expect(a.display!.mesh.material).toBe(first);expect(b.display!.mesh.material).toBe(first);
   expect(scene.customRenderTargets).toHaveLength(0);expect(a.display!.overlays.every(mesh=>!mesh.isEnabled())).toBe(true);
   expect(isFilmable(a.display!.mesh.metadata)).toBe(false);expect(isFilmable(b.display!.mesh.metadata)).toBe(false);
   const shader=new ShaderMaterial('transition',scene,{vertexSource:'',fragmentSource:''},{attributes:['position','uv'],uniforms:['worldViewProjection']});
   values.set(1,shader);scene.onBeforeRenderObservable.notifyObservers(scene);
   expect(a.display!.mesh.material).toBe(shader);expect(b.display!.mesh.material).toBe(shader);
   values.set(1,second);scene.onBeforeRenderObservable.notifyObservers(scene);
   expect(a.display!.mesh.material).toBe(second);expect(b.display!.mesh.material).toBe(second);
   expect(a.root.position.equals(position)).toBe(true);expect(a.root.scaling.equals(scale)).toBe(true);
   flat.videoChannel=0;outputs.sync([{object:flat,display:a.display!}]);
   expect(a.display!.mesh.material).toBe(original);expect(a.display!.overlays.every(mesh=>mesh.isEnabled())).toBe(true);
   outputs.dispose();outputs.dispose();
   expect(scene.materials).toContain(first);expect(scene.textures).toContain(texture);
   a.dispose();b.dispose();expect(scene.materials).toContain(second);
  }finally{scene.dispose();engine.dispose();}
 });
});
