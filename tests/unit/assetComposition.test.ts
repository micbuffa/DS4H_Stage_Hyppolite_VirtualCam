import {describe,it,expect} from 'vitest';
import {createPreset} from '../../packages/stage-kit/src/domain/decors/decorDocument';
import {createConcertAssetDocument,insertConcertAsset} from '../../packages/stage-kit/src/assetComposition';
import {parseStageAsset,serializeStageAsset} from '../../packages/stage-kit/src/stageAsset';
describe('modèles réutilisables',()=>{
 it('isole un décor sans exporter la stage ni les autres objets',()=>{
  const document=createPreset('festival');const asset=createConcertAssetDocument(document,{scope:'selected',selectedId:document.objects[0].id,name:'Écran',thumbnail:'thumb.png'});
  expect(asset.kind).toBe('decor');expect(asset.include).toEqual({stage:false,performers:false,audience:false});expect(asset.content.objects).toHaveLength(1);
  expect(parseStageAsset(serializeStageAsset(asset))).toEqual(asset);
 });
 it('réinstancie un assemblage en conservant positions relatives et paramètres',()=>{
  const document=createPreset('compact');document.objects[0].rotation=[0,.7,0];document.objects[0].scale=[2,1,1];
  const asset=createConcertAssetDocument(document,{scope:'assembly',name:'Kit',thumbnail:'thumb.png'});let id=0;
  const a=insertConcertAsset(createPreset('compact'),asset,()=>`copy-${++id}`,[5,0,10]);
  expect(a.objects.slice(-4).map(o=>o.id)).toEqual(['copy-1','copy-2','copy-3','copy-4']);
  expect(a.objects.at(-4)?.rotation).toEqual([0,.7,0]);expect(a.objects.at(-4)?.scale).toEqual([2,1,1]);
  expect(a.objects.at(-4)?.position[0]).toBe(document.objects[0].position[0]+5);
  expect(document.objects[0].id).toBe('screen-0');
 });
 it('refuse une sélection vide et un assemblage dépassant les limites',()=>{
  expect(()=>createConcertAssetDocument(createPreset('compact'),{scope:'selected',name:'Vide',thumbnail:'thumb.png'})).toThrow();
  const d=createPreset('compact'),a=createConcertAssetDocument(d,{scope:'lights',name:'RGB',thumbnail:'thumb.png'});
  d.objects=Array.from({length:99},(_,i)=>({...d.objects[0],id:`old-${i}`}));let id=0;
  expect(()=>insertConcertAsset(d,a,()=>`new-${id++}`)).toThrow();expect(d.objects).toHaveLength(99);
 });
});
