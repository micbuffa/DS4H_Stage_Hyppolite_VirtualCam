import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Scene } from '@babylonjs/core/scene';
import type { ScreenId } from '../../../../domain/direction/screenRouting';
import type { ScreenSurface } from './createScreens';

/**
 * Turns a video surface made by other code into a concert screen (16 December 2026): an unlit material of its own
 * shows the routed image, like the built-in screens, whatever material the mesh had. `release` gives the original
 * material back when the screen is forgotten while its mesh still exists.
 */
export function adoptScreenSurface(scene: Scene, mesh: AbstractMesh, id: ScreenId, name: string): ScreenSurface & { release(): void } {
  const original = mesh.material;
  const material = new StandardMaterial(`screen-${id}-added-video`, scene);
  material.disableLighting = true;
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.emissiveColor = Color3.Black(); // Added to the emissive texture, as on the built-in screens.
  mesh.material = material;
  mesh.metadata = { ...(typeof mesh.metadata === 'object' && mesh.metadata !== null ? mesh.metadata : {}), category: 'video-surface', screenId: id, screenName: name };
  let released = false;
  return {
    definition: { id, name }, surface: mesh, material,
    release() {
      if (released) return;
      released = true;
      if (!mesh.isDisposed() && mesh.material === material) mesh.material = original;
      material.dispose(false, false);
    },
  };
}
