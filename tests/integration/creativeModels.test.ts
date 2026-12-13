import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {stagePresets} from '../../packages/stage-kit/src/domain/decors/stagePresets';
import {createPreset} from '../../src/domain/decors/decorDocument';
import {createConcertAssetDocument} from '../../packages/stage-kit/src/assetComposition';
import {renderStageAsset} from '../../packages/stage-kit/src/renderStageAsset';
describe('formes et exports modulaires',()=>{
 it.each(Object.keys(stagePresets) as (keyof typeof stagePresets)[])('construit et libère la stage %s',preset=>{
  const engine=new NullEngine(),scene=new Scene(engine);const doc=createPreset(preset);
  const stage=renderStageAsset(scene,createConcertAssetDocument(doc,{name:preset,thumbnail:'thumb.png',scope:'stage'}));
  const bounds=stage.root.getHierarchyBoundingVectors();expect(bounds.min.asArray().every(Number.isFinite)).toBe(true);expect(bounds.min.y).toBeGreaterThanOrEqual(-.01);
  if(preset==='runway')expect(bounds.min.z).toBeLessThan(-25);
  stage.dispose();expect(scene.meshes).toHaveLength(0);expect(scene.transformNodes).toHaveLength(0);scene.dispose();engine.dispose();
 });
 it('ne construit ni plateau, ni musiciens pour un écran isolé',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),doc=createPreset('festival');
  const model=renderStageAsset(scene,createConcertAssetDocument(doc,{scope:'selected',selectedId:'screen-0',name:'Écran',thumbnail:'thumb.png'}));
  expect(model.root.getChildMeshes().every(mesh=>mesh.name.startsWith('screen-0'))).toBe(true);
  model.dispose();expect(scene.meshes).toHaveLength(0);scene.dispose();engine.dispose();
 });
});
