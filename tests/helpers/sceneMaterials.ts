import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';

/**
 * Materials owned by the application, without the scene's own fallback.
 * BabylonJS 8.56 lazily creates `scene.defaultMaterial` as soon as a material
 * change marks sub-meshes dirty (`SubMesh.getMaterial`). The scene owns it and
 * releases it in `scene.dispose()`, so it is not a module leak.
 */
export function ownedMaterials(scene: Scene): Material[] {
  const fallback = scene.defaultMaterial;
  return scene.materials.filter((material) => material !== fallback);
}
