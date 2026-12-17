import {describe,expect,it} from 'vitest';
import {defaultLight,lightSettings,lightTypes} from '../../packages/stage-kit/src/domain/decors/lightDefinition';
import {createPreset,parseDocument,serializeDocument,validateDocument} from '../../src/domain/decors/decorDocument';
describe('éclairages portables',()=>{
 it('charge les anciens spots sans imposer une migration du JSON',()=>{
  const document=createPreset('compact');expect(document.objects.find(o=>o.kind==='lamp')?.light).toBeUndefined();
  expect(lightSettings()).toEqual(defaultLight);
 });
 for(const type of Object.keys(lightTypes) as (keyof typeof lightTypes)[])it('conserve les réglages de '+type+' à la sauvegarde',()=>{
  const document=createPreset('compact'),lamp=document.objects.find(o=>o.kind==='lamp')!;
  lamp.light={...defaultLight,type,angle:35,range:18,groundColor:'#123456'};lamp.color='#cc4455';lamp.intensity=1.7;lamp.scale=[2,2,2];
  expect(parseDocument(serializeDocument(document))).toEqual(document);
 });
 for(const patch of [{type:'unknown'},{range:0},{range:Infinity},{angle:151},{exponent:-1},{groundColor:'#xx0000'}])it('refuse un réglage invalide '+JSON.stringify(patch),()=>{
  expect(()=>lightSettings({...defaultLight,...patch} as typeof defaultLight)).toThrow();
 });
 it('refuse des réglages de lumière sur un écran',()=>{
  const document=createPreset('compact');document.objects[0].light={...defaultLight};expect(()=>validateDocument(document)).toThrow();
 });
});
