import { it, expect } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { renderStageAsset } from '../../packages/stage-kit/src/renderStageAsset';
import { createPreset } from '../../packages/stage-kit/src/domain/decors/decorDocument';
import { createConcertAssetDocument } from '../../packages/stage-kit/src/assetComposition';
import { createConcertEnvironmentAsset } from '../../packages/stage-kit/src/concertEnvironmentAsset';
import { renderConcertEnvironmentAsset } from '../../packages/stage-kit/src/renderConcertEnvironmentAsset';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';

it('expose les surfaces vidéo explicites sans chercher les maillages par leur nom ni ajouter une captation', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const asset = createConcertAssetDocument(createPreset('festival'), {
    name: 'Concert', thumbnail: 'concert.png', scope: 'stage', performers: false, audience: false,
  });
  const rendered = renderStageAsset(scene, asset, { lighting: false });
  try {
    expect(rendered.displays).toHaveLength(3);
    for (const { object, display } of rendered.displays) {
      expect(display.id).toBe(object.id);
      expect(rendered.meshes).toContain(display.mesh);
      expect(display.mesh.metadata?.category).toBe('video-surface');
    }
    expect(scene.customRenderTargets).toHaveLength(0);
    const references = rendered.displays.map(item => item.display.mesh);
    rendered.dispose();
    expect(references.every(mesh => mesh.isDisposed())).toBe(true);
  } finally { rendered.dispose(); scene.dispose(); engine.dispose(); }
});

it('charge les caméras du projet, partage les captations entre écrans et libère seulement ses propres ressources', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const hostCamera = new FreeCamera('player-camera', Vector3.Zero(), scene); scene.activeCamera = hostCamera;
  const hostLight = new HemisphericLight('host-fill', Vector3.Up(), scene);
  const hostMesh = MeshBuilder.CreateBox('host-object', {}, scene); hostLight.excludedMeshes = [hostMesh];
  void scene.defaultMaterial;
  const initial = { meshes: scene.meshes.length, materials: scene.materials.length, textures: scene.textures.length,
    lights: scene.lights.length, transforms: scene.transformNodes.length };
  const asset = createConcertEnvironmentAsset(createConcertAssetDocument(createPreset('festival'), {
    name: 'Concert', thumbnail: 'concert.png', scope: 'stage', performers: false, audience: false,
  }));
  const concert = renderConcertEnvironmentAsset(scene, asset, { captureMeshes: () => scene.meshes });
  try {
    expect(concert.rigs.size).toBe(9); expect(scene.cameras).toHaveLength(10);
    expect(scene.activeCamera).toBe(hostCamera);
    expect(concert.meshes.every(mesh => hostLight.excludedMeshes.includes(mesh))).toBe(true);
    expect(scene.lights.filter(light => light !== hostLight).every(light => light.includedOnlyMeshes === concert.meshes)).toBe(true);
    expect(concert.feedCount()).toBe(3); expect(scene.customRenderTargets).toHaveLength(3);
    for (const item of concert.displays) {
      const mat = item.display.mesh.material as StandardMaterial;
      expect(mat.emissiveColor.asArray()).toEqual([0, 0, 0]);
      expect(mat.diffuseColor.asArray()).toEqual([0, 0, 0]);
      expect(mat.emissiveTexture).toBeTruthy();
    }
    for (const id of [1, 2, 3]) {
      expect(concert.getFeed(id)?.renderList?.every(mesh => !['video-surface', 'camera-helper'].includes(mesh.metadata?.category))).toBe(true);
    }
    concert.setRouting([2, 2, 2]);
    expect(concert.feedCount()).toBe(1); expect(scene.customRenderTargets).toHaveLength(1);
    expect(concert.displays.every(item => item.display.mesh.material === concert.displays[0].display.mesh.material)).toBe(true);
    expect(concert.getFeed(1)).toBeUndefined();
    expect(() => concert.setRouting([2, 99, 2])).toThrow();
    expect(concert.getAsset().routing).toEqual([2, 2, 2]);
    concert.setRouting([null, null, null]); expect(concert.feedCount()).toBe(0);
    expect(scene.customRenderTargets).toHaveLength(0);
    const extraScreen = createConcertAssetDocument(createPreset('compact'), {
      name: 'Écran ajouté', thumbnail: 'screen.png', scope: 'selected', selectedId: 'screen-0',
    });
    const extra = renderStageAsset(scene, extraScreen, { lighting: false });
    const initialExtraMaterial = extra.displays[0].display.mesh.material;
    concert.setRouting([1, 2, 3]);
    const detach = concert.attachDisplays(extra.displays);
    expect(concert.feedCount()).toBe(3);
    expect(extra.displays[0].display.mesh.material).toBe(concert.displays[0].display.mesh.material);
    detach(); detach();
    expect(extra.displays[0].display.mesh.material).toBe(initialExtraMaterial);
    extra.dispose();
    concert.dispose(); concert.dispose();
    expect(scene.cameras).toEqual([hostCamera]); expect(scene.activeCamera).toBe(hostCamera);
    expect(hostLight.excludedMeshes).toHaveLength(1); expect(hostLight.excludedMeshes[0]).toBe(hostMesh);
    expect({ meshes: scene.meshes.length, materials: scene.materials.length, textures: scene.textures.length,
      lights: scene.lights.length, transforms: scene.transformNodes.length }).toEqual(initial);
  } finally { concert.dispose(); scene.dispose(); engine.dispose(); }
});
