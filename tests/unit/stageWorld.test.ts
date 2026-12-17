import {describe,it,expect} from 'vitest';
import {createPreset} from '../../src/domain/decors/decorDocument';
import {createConcertAssetDocument} from '../../packages/stage-kit/src/assetComposition';
import {validateStageWorld,parseStageWorld} from '../../packages/stage-kit/src/stageWorld';
const asset=createConcertAssetDocument(createPreset('arena'),{name:'Orbit',thumbnail:'thumb.png',scope:'stage'});
const world={format:'aya-wam-world',version:1,name:'Mon concert',models:[{asset,position:[3,-1.5,7],rotation:[0,0,0,1],scale:.5}]};
describe('sauvegarde autonome WAM',()=>{
 it('conserve contenu, disposition et taille sans dépendre d’un fichier catalogue',()=>{
  expect(parseStageWorld(JSON.stringify(world))).toEqual(world);
  const copy=validateStageWorld(world);copy.models[0].asset.content.objects.length=0;expect(world.models[0].asset.content.objects.length).toBeGreaterThan(0);
 });
 it.each([{scale:0},{rotation:[0,0,0,0]},{position:[NaN,0,0]}])('refuse une pose corrompue %j',patch=>{
  expect(()=>validateStageWorld({...world,models:[{...world.models[0],...patch}]})).toThrow();
 });
 it('refuse une version inconnue et plus de 24 modèles',()=>{
  expect(()=>validateStageWorld({...world,version:3})).toThrow();
  expect(()=>validateStageWorld({...world,models:Array(25).fill(world.models[0])})).toThrow();
 });
});
