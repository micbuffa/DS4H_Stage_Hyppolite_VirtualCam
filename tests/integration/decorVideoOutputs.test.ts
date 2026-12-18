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

/** NullEngine: material ownership only (17 December 2026, each video screen of the decor is its own panel screen). */
describe('écrans du décor branchés sur les écrans du pupitre',()=>{
 it('prête à chaque écran vidéo le matériau de son propre écran, transitions comprises, sans ajouter de RTT',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
   const first=new StandardMaterial('programme-1',scene),second=new StandardMaterial('programme-2',scene),third=new StandardMaterial('programme-3',scene);
   const texture=RawTexture.CreateRGBATexture(new Uint8Array([255,0,0,255]),1,1,scene);first.emissiveTexture=texture;
   const values=new Map<ScreenId,Material>([[1,first],[2,second],[3,third]]);
   const outputs=createDecorVideoOutputs(scene,new Map([...values.keys()].map(id=>[id,()=>values.get(id)!])));
   // The cylinder keeps an old shared channel (1): it is still a video screen, numbered after the flat one.
   const flat=newObject('screen','flat'),cylinder=newObject('cylinder_screen','cylinder');cylinder.videoChannel=1;
   const a=createDecorObject(scene,flat),b=createDecorObject(scene,cylinder),original=a.display!.mesh.material;
   const position=a.root.position.clone(),scale=a.root.scaling.clone();
   outputs.sync([{object:flat,display:a.display!},{object:cylinder,display:b.display!}]);
   expect(outputs.channels().map(entry=>[entry.id,entry.channel])).toEqual([['flat',1],['cylinder',2]]);
   expect(a.display!.mesh.material).toBe(first);expect(b.display!.mesh.material).toBe(second);
   expect(scene.customRenderTargets).toHaveLength(0);expect(a.display!.overlays.every(mesh=>!mesh.isEnabled())).toBe(true);
   expect(isFilmable(a.display!.mesh.metadata)).toBe(false);expect(isFilmable(b.display!.mesh.metadata)).toBe(false);
   // A transition on screen 1 reaches decor screen 1 only.
   const shader=new ShaderMaterial('transition',scene,{vertexSource:'',fragmentSource:''},{attributes:['position','uv'],uniforms:['worldViewProjection']});
   values.set(1,shader);scene.onBeforeRenderObservable.notifyObservers(scene);
   expect(a.display!.mesh.material).toBe(shader);expect(b.display!.mesh.material).toBe(second);
   values.set(1,first);scene.onBeforeRenderObservable.notifyObservers(scene);
   expect(a.display!.mesh.material).toBe(first);
   expect(a.root.position.equals(position)).toBe(true);expect(a.root.scaling.equals(scale)).toBe(true);
   // Video screens 4 and beyond have no borrowed source: their material is left to the panel binding.
   const extra=[3,4].map(i=>newObject('screen','extra-'+i)),models=extra.map(object=>createDecorObject(scene,object));
   const own=models[1].display!.mesh.material;
   outputs.sync([{object:flat,display:a.display!},{object:cylinder,display:b.display!},...extra.map((object,i)=>({object,display:models[i].display!}))]);
   expect(outputs.channels().map(entry=>entry.channel)).toEqual([1,2,3,4]);
   expect(models[0].display!.mesh.material).toBe(third);expect(models[1].display!.mesh.material).toBe(own);
   expect(models[1].display!.overlays.every(mesh=>!mesh.isEnabled())).toBe(true);
   expect(outputs.channels()[3].mesh).toBe(models[1].display!.mesh);
   // Colour/texture only: the decor look comes back and the following screens move up.
   flat.videoChannel=0;outputs.sync([{object:flat,display:a.display!},{object:cylinder,display:b.display!}]);
   expect(outputs.channels().map(entry=>entry.channel)).toEqual([0,1]);
   expect(a.display!.mesh.material).toBe(original);expect(a.display!.overlays.every(mesh=>mesh.isEnabled())).toBe(true);
   expect(b.display!.mesh.material).toBe(first);
   outputs.dispose();outputs.dispose();
   expect(scene.materials).toContain(first);expect(scene.textures).toContain(texture);
   a.dispose();b.dispose();models.forEach(model=>model.dispose());expect(scene.materials).toContain(second);
  }finally{scene.dispose();engine.dispose();}
 });
});
