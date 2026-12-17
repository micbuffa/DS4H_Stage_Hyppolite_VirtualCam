import { describe, expect, it } from 'vitest';
import { createPreset, createStageAssetDocument, parseStageAsset, serializeStageAsset, validateStageAsset } from '../../packages/stage-kit/src';

const thumbnail='data:image/png;base64,aGVsbG8=';
describe('stage portable',()=>{
  it('conserve les décors transformés et les choix d’export',()=>{
    const doc=createPreset('festival');doc.objects[0].position=[8,4,12];doc.objects[0].rotation=[0,.5,0];
    const asset=createStageAssetDocument(doc,thumbnail,'Ma stage',{performers:false,audience:true});
    expect(parseStageAsset(serializeStageAsset(asset))).toEqual(asset);
    doc.objects[0].position[0]=99;
    expect(asset.content.objects[0].position[0]).toBe(8);
  });
  it.each([2,null,undefined])('refuse la version %s',version=>{
    expect(()=>validateStageAsset({...createStageAssetDocument(createPreset('compact'),thumbnail),version})).toThrow();
  });
  it.each(['javascript:alert(1)','https://example.com/image.png','data:text/html;base64,YQ=='])('refuse les imagettes non locales %s',value=>{
    expect(()=>createStageAssetDocument(createPreset('compact'),value)).toThrow();
  });
  it('refuse les documents trop volumineux et les valeurs non finies',()=>{
    expect(()=>parseStageAsset(' '.repeat(2200001))).toThrow();
    const doc=createPreset('compact');doc.objects[0].scale[0]=NaN;
    expect(()=>createStageAssetDocument(doc,thumbnail)).toThrow();
  });
});
