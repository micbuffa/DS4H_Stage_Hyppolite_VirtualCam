import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { createCameraPreview } from '../../../src/infrastructure/babylon/ui/createCameraPreview';
import { isFilmable } from '../../../src/domain/rendering/cameraFeed';
import { ownedMaterials } from '../../helpers/sceneMaterials';

// NullEngine: lifecycle and wiring only, never a proof of what is drawn.
it('renders the chosen camera only while the window shows its area, never filmed, and cleans once', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const observer = new FreeCamera('observer', new Vector3(0, 2, -10), scene); scene.activeCamera = observer;
    const c1 = new FreeCamera('c1', Vector3.Zero(), scene), c5 = new FreeCamera('c5', Vector3.One(), scene);
    const baseline = { meshes: scene.meshes.length, textures: scene.textures.length, materials: ownedMaterials(scene).length };
    const preview = createCameraPreview(scene, observer, (id) => ({ 1: c1, 5: c5 } as Record<number, FreeCamera>)[id]);
    const surface = scene.getMeshByName('camera-preview-surface')!;
    expect(isFilmable(surface.metadata)).toBe(false); expect(surface.parent).toBe(observer); expect(surface.renderingGroupId).toBe(2);
    expect(scene.customRenderTargets).not.toContain(preview.texture);
    preview.setCamera(5);
    expect(preview.visible()).toBe(false); expect(scene.customRenderTargets).not.toContain(preview.texture);
    preview.track(() => ({ left: 100, top: 50, width: 320, height: 180 }));
    expect(preview.visible()).toBe(true); expect(scene.customRenderTargets).toContain(preview.texture);
    expect(preview.texture.activeCamera).toBe(c5);
    preview.setCamera(7);
    expect(preview.visible()).toBe(false); expect(scene.customRenderTargets).not.toContain(preview.texture);
    preview.setCamera(1); expect(preview.texture.activeCamera).toBe(c1);
    preview.track(null); expect(preview.visible()).toBe(false);
    preview.dispose(); preview.dispose();
    expect(scene.customRenderTargets).not.toContain(preview.texture);
    expect({ meshes: scene.meshes.length, textures: scene.textures.length, materials: ownedMaterials(scene).length }).toEqual(baseline);
  } finally { scene.dispose(); engine.dispose(); }
});
