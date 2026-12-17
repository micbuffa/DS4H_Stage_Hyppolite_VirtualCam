import {expect,it} from 'vitest';
import {createProjectDocument,parseProjectDocument,serializeProjectDocument,projectToStageAsset,validateProjectDocument} from '../../packages/stage-kit/src/projectDocument';
import {createPreset,newObject} from '../../src/domain/decors/decorDocument';
import {defaultLight} from '../../packages/stage-kit/src/domain/decors/lightDefinition';
it('recharge une configuration complète nommée sans perdre les placements, le public ou les lumières',()=>{
 const document=createPreset('festival');document.objects.push(newObject('screen','screen-extra'));
 for(let i=0;i<3;i++){const stairs=newObject('stairs','stairs-'+i);stairs.position=[i*4,0,3];document.objects.push(stairs);}
 document.audience={layout:'semicircle',count:24,radius:20,spacing:1.6,color:'#445b78'};document.objects.find(object=>object.kind==='lamp')!.light={...defaultLight,type:'point'};
 const project=createProjectDocument(document,'Répétition','2026-12-16T10:00:00.000Z');
 const loaded=parseProjectDocument(serializeProjectDocument(project));expect(loaded).toEqual(project);
 expect(loaded.document.objects.filter(object=>object.kind==='screen')).toHaveLength(4);expect(loaded.document.objects.filter(object=>object.kind==='stairs')).toHaveLength(3);
 loaded.document.objects[0].position[0]=99;expect(document.objects[0].position[0]).not.toBe(99);
 const asset=projectToStageAsset(project);expect(asset.include).toEqual({stage:true,performers:true,audience:true});expect(asset.content.audience?.count).toBe(24);
});
it('accepte les anciens fichiers atelier dans le chargeur de projets',()=>{
 const document=createPreset('compact');expect(parseProjectDocument(JSON.stringify(document)).document).toEqual(document);
});
it('refuse un projet corrompu ou des métadonnées invalides',()=>{
 const project=createProjectDocument(createPreset('compact'),'Projet');
 for(const patch of [{version:2},{name:''},{savedAt:'invalid'},{document:{}}])expect(()=>validateProjectDocument({...project,...patch})).toThrow();
});
