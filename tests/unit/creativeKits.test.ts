import {describe,it,expect} from 'vitest';
import {creativeKits,createCreativeKit} from '../../packages/stage-kit/src/domain/decors/creativeKits';
import {createPreset} from '../../src/domain/decors/decorDocument';
import {insertConcertAsset} from '../../packages/stage-kit/src/assetComposition';

describe('kits thématiques',()=>{
 it.each(Object.keys(creativeKits) as (keyof typeof creativeKits)[])('%s se pose deux fois sans collision d’identifiants ni perte des positions relatives',kind=>{
  const asset=createCreativeKit(kind),original=structuredClone(asset);
  let id=0;const nextId=()=>`copy-${++id}`;
  const once=insertConcertAsset(createPreset('festival'),asset,nextId,[10,0,20]);
  const twice=insertConcertAsset(once,asset,nextId,[-10,0,20]);
  expect(new Set(twice.objects.map(o=>o.id)).size).toBe(twice.objects.length);
  const a=once.objects.slice(-asset.content.objects.length),b=twice.objects.slice(-asset.content.objects.length);
  expect(a.map(o=>o.position[0]-20)).toEqual(b.map(o=>o.position[0]));
  expect(asset).toEqual(original);expect(asset.include.stage).toBe(false);
 });
});
