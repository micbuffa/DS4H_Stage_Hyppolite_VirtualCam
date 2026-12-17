import {describe,it,expect} from 'vitest';
import {createAudiencePositions,defaultAudience,validateAudience} from '../../packages/stage-kit/src/domain/decors/audienceDefinition';
import {getStageLayout} from '../../packages/stage-kit/src/domain/decors/stagePresets';
describe('implantation du public',()=>{
 it.each(['rows','semicircle','scattered'] as const)('place exactement 120 personnes en %s de façon reproductible',layout=>{
  const config={...defaultAudience,layout,count:120};const first=createAudiencePositions(config);
  expect(first).toHaveLength(120);expect(new Set(first.map(p=>`${p.x},${p.z}`)).size).toBe(120);
  expect(createAudiencePositions(config)).toEqual(first);
  expect(first.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.z<17)).toBe(true);
 });
 it('répartit symétriquement un demi-cercle peu rempli',()=>{
  const positions=createAudiencePositions({...defaultAudience,layout:'semicircle',count:12,radius:20});
  expect(positions.reduce((sum,p)=>sum+p.x,0)).toBeCloseTo(0);expect(positions[0].x).toBeLessThan(-15);expect(positions.at(-1)!.x).toBeGreaterThan(15);
 });
 it('laisse l’avancée en croix libre',()=>{
  const positions=createAudiencePositions({...defaultAudience,count:240},getStageLayout('runway'));
  expect(positions.some(p=>Math.abs(p.x)<3&&p.z>-21&&p.z<4)).toBe(false);
 });
 it('accepte zéro personne et refuse les bornes invalides',()=>{
  expect(createAudiencePositions({...defaultAudience,count:0})).toEqual([]);
  for(const patch of[{count:241},{count:-1},{radius:0},{spacing:0},{layout:'random'}])expect(()=>validateAudience({...defaultAudience,...patch})).toThrow();
 });
});
