import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { createPreset, createStageAssetDocument, renderStageAsset } from '../../packages/stage-kit/src';
import { ownedMaterials } from '../helpers/sceneMaterials';

describe('chargement stage dans un monde hôte',()=>{
  it.each(['festival','compact'] as const)('construit %s sans importer le sol et nettoie ses ressources',preset=>{
    const engine=new NullEngine(),scene=new Scene(engine);
    const host=CreateBox('host-ground',{},scene);
    // The scene's lazily created default material is excluded on both sides.
    const baseline={meshes:scene.meshes.length,materials:ownedMaterials(scene).length,nodes:scene.transformNodes.length};
    const asset=createStageAssetDocument(createPreset(preset),'thumb.png');
    const model=renderStageAsset(scene,asset);
    expect(scene.getMeshByName('festival-ground')).toBeNull();
    expect(scene.meshes.some(mesh=>mesh.name.startsWith('barrier-'))).toBe(false);
    expect(model.meshes.length).toBeGreaterThan(10);
    expect(model.root.getHierarchyBoundingVectors().min.y).toBeGreaterThanOrEqual(-.01);
    model.dispose();model.dispose();
    expect(host.isDisposed()).toBe(false);
    expect(scene.meshes.length).toBe(baseline.meshes);
    expect(ownedMaterials(scene).length).toBe(baseline.materials);
    expect(scene.transformNodes.length).toBe(baseline.nodes);
    scene.dispose();engine.dispose();
  });
  it('permet deux stages et une suppression indépendante',()=>{
    const engine=new NullEngine(),scene=new Scene(engine);
    const asset=createStageAssetDocument(createPreset('compact'),'thumb.png','Compact',{performers:false,audience:false});
    const first=renderStageAsset(scene,asset),second=renderStageAsset(scene,asset);
    first.dispose();expect(second.meshes.every(mesh=>!mesh.isDisposed())).toBe(true);
    expect(second.root.getChildMeshes().some(mesh=>mesh.name.includes('public-'))).toBe(false);
    second.dispose();scene.dispose();engine.dispose();
  });
});
