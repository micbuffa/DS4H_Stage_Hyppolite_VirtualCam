import {describe,expect,it} from 'vitest';
import {createPreset,newObject,validateDocument} from '../../packages/stage-kit/src/domain/decors/decorDocument';
import type {StageAsset} from '../../packages/stage-kit/src/stageAsset';
import {videoChannel} from '../../packages/stage-kit/src/domain/decors/videoChannel';
import {combineConcertSource,parseConcertSource,sourceFromDocument} from '../../src/domain/concert/concertSource';

describe('concert partagé entre atelier et réalisateur',()=>{
 it('conserve les dimensions et résout les trois sorties sans modifier le document d’origine',()=>{
  const document=createPreset('festival');document.objects[0].scale=[2,.5,1];
  const asset=sourceFromDocument(document);
  expect(asset.content.objects.filter(o=>o.kind==='screen').map(o=>o.videoChannel)).toEqual([1,2,3]);
  expect(asset.content.objects[0].scale).toEqual([2,.5,1]);expect(document.objects[0].videoChannel).toBeUndefined();
  expect(parseConcertSource(JSON.stringify(asset))).toEqual(asset);
  expect(parseConcertSource(JSON.stringify(document)).content.objects[0].position).toEqual(document.objects[0].position);
 });
 it('garde une affectation existante quand un écran précédent est supprimé',()=>{
  const source=sourceFromDocument(createPreset('festival'));
  source.content.objects=source.content.objects.filter(o=>o.id!=='screen-0');
  expect(combineConcertSource(undefined,source,()=>'' ).content.objects.find(o=>o.id==='screen-1')?.videoChannel).toBe(2);
 });
 it('ajoute un élément isolé sans remplacer le plateau, les objets ou leurs identifiants',()=>{
  const base=sourceFromDocument(createPreset('runway')),content=createPreset('compact');
  content.objects=[newObject('plant','original')];
  const single:StageAsset={...sourceFromDocument(content),kind:'decor',include:{stage:false,performers:false,audience:false}};
  const result=combineConcertSource(base,single,()=>'new-plant');
  expect(result.content.preset).toBe('runway');expect(result.content.objects.at(-1)?.id).toBe('new-plant');
  expect(result.content.objects.slice(0,-1).map(o=>o.id)).toEqual(base.content.objects.map(o=>o.id));
  expect(single.content.objects[0].id).toBe('original');
 });
 it('remplace le décor complet et conserve les options sans musiciens ni public',()=>{
  const next=sourceFromDocument(createPreset('arena'),'Orbit',{performers:false,audience:false});
  const result=combineConcertSource(sourceFromDocument(createPreset('festival')),next,()=>'unused');
  expect(result.content.preset).toBe('arena');expect(result.include).toEqual(next.include);
 });
 it('partage les sorties au-delà de trois écrans et accepte une surface statique',()=>{
  const object=newObject('cylinder_screen','c');
  expect([0,1,2,3,4].map(index=>videoChannel(object,index))).toEqual([1,2,3,1,2]);
  object.videoChannel=0;expect(videoChannel(object,4)).toBe(0);
  object.videoChannel=2;expect(videoChannel(object,0)).toBe(2);
  expect(()=>videoChannel(newObject('plant','p'),0)).toThrow();expect(()=>videoChannel(object,-1)).toThrow();
 });
 it.each([4,-1,1.5,'1',NaN])('refuse un canal invalide %s',channel=>{
  const doc=createPreset('festival');Object.assign(doc.objects[0],{videoChannel:channel});
  expect(()=>validateDocument(doc)).toThrow('Canal');
 });
 it('réserve la diffusion aux surfaces écran',()=>{
  const doc=createPreset('compact');Object.assign(doc.objects.at(-1)!,{videoChannel:1});expect(()=>validateDocument(doc)).toThrow('Canal');
  expect(()=>parseConcertSource('{"format":"autre"}')).toThrow();
 });
});
