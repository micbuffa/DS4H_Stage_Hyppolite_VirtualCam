import {describe,it,expect} from 'vitest';
import {validateDocument,createPreset} from '../../src/domain/decors/decorDocument';
const texture={id:'poster',name:'Affiche',dataUrl:'data:image/png;base64,aGVsbG8=',width:512,height:512};
describe('textures portables',()=>{
 it('conserve les images embarquées et les références indépendantes',()=>{
  const doc=createPreset('festival');doc.textures=[texture];doc.objects[0].textureId='poster';doc.objects[0].textureRepeat=[2,3];doc.floorTextureId='poster';
  const copy=validateDocument(doc);copy.textures![0].name='Autre';expect(doc.textures[0].name).toBe('Affiche');expect(copy.objects[1].textureId).toBeUndefined();
 });
 it.each([{dataUrl:'https://example.com/image.jpg'},{width:4096},{id:'../bad'},{dataUrl:'data:text/html;base64,YQ==' }])('refuse une texture dangereuse ou hors budget %j',patch=>{
  const doc=createPreset('compact');doc.textures=[{...texture,...patch}];expect(()=>validateDocument(doc)).toThrow();
 });
 it('refuse les références cassées et les répétitions invalides',()=>{
  const doc=createPreset('compact');doc.objects[0].textureId='missing';expect(()=>validateDocument(doc)).toThrow();
  doc.textures=[{...texture,id:'missing'}];doc.objects[0].textureRepeat=[0,1];expect(()=>validateDocument(doc)).toThrow();
 });
});
