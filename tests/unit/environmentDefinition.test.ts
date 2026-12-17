import {describe,it,expect} from 'vitest';
import {defaultEnvironment,environmentOf,validateEnvironment,environmentPalette,qualityBudget} from '../../packages/stage-kit/src/domain/decors/environmentDefinition';
import {createPreset,parseDocument,serializeDocument} from '../../src/domain/decors/decorDocument';
describe('ambiances de concert portables',()=>{
  it('donne un réglage de jour lisible aux anciens documents sans ambiance',()=>{
    expect(environmentOf()).toEqual(defaultEnvironment);expect(environmentOf().mode).toBe('day');
    const copy=environmentOf();copy.brightness=2;expect(defaultEnvironment.brightness).toBe(1.1);
  });
  it.each(['day','sunset','night'] as const)('conserve le mode %s dans un export et sa relecture',mode=>{
    const doc=createPreset('festival');doc.environment={...defaultEnvironment,mode,ground:'garden'};
    expect(parseDocument(serializeDocument(doc)).environment).toEqual(doc.environment);
    expect(environmentPalette(mode).hemisphere).toBeGreaterThanOrEqual(.7);
  });
  it.each([{mode:'unknown'},{brightness:0},{brightness:3},{brightness:NaN},{ground:'script'},{quality:'ultra'}])('refuse un réglage invalide %j',patch=>{
    expect(()=>validateEnvironment({...defaultEnvironment,...patch})).toThrow();
  });
  it('réduit le budget géométrique et le halo dans le profil économique',()=>{
    expect(qualityBudget('performance').grass).toBeLessThan(qualityBudget('balanced').grass);
    expect(qualityBudget('performance').glow).toBe(false);
  });
});
