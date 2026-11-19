import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { projectionPreviewPlacement } from '../../../domain/direction/panelLayout';
import { createModelGroup } from '../models/modelGroup';
import { createPanelLabel } from './panelLabel';

/**
 * Dedicated preview of the general image in the régie. It samples the shared projection RTT directly:
 * no second scene pass and no copy. Layer 2 and the `preview-surface` category keep it out of every feed.
 */
export function createProjectionPreview(scene: Scene, parent: TransformNode, labels = createPanelLabel) {
  const group = createModelGroup(scene, 'projection-preview'); group.root.parent = parent;
  const { x, screenY, width } = projectionPreviewPlacement;
  const tag = (mesh: ReturnType<typeof CreatePlane>) => { mesh.layerMask = 2; mesh.isPickable = false; mesh.metadata = { category: 'preview-surface' }; };
  const board = CreateBox('projection-preview-case', { width: 4.3, height: 6.3, depth: 0.35 }, scene);
  board.parent = group.root; board.position.set(x, 0, 0); board.material = group.material('case', '#13232d'); tag(board);
  board.isPickable = true; board.metadata = { category: 'panel' };
  const material = group.material('video', '#000000'); material.disableLighting = true; material.diffuseColor = Color3.Black(); material.emissiveColor = Color3.Black();
  const blank = group.ownTexture(RawTexture.CreateRGBATexture(new Uint8Array([15, 23, 30, 255]), 1, 1, scene, false, false, Texture.NEAREST_SAMPLINGMODE));
  material.emissiveTexture = blank;
  const surface = CreatePlane('projection-preview-surface', { width, height: width * 9 / 16 }, scene);
  surface.parent = group.root; surface.position.set(x, screenY, -0.24); surface.material = material; tag(surface);
  // Pickable only for the projection gestures; its category keeps it out of panel picking and of every feed.
  surface.isPickable = true;
  const caption = (name: string, y: number, height: number) => {
    const mesh = CreatePlane(`projection-preview-${name}`, { width: 3.8, height }, scene);
    mesh.parent = group.root; mesh.position.set(x, y, -0.24); tag(mesh);
    const face = group.material(name, '#000000'); face.disableLighting = true; face.emissiveColor = Color3.Black(); face.diffuseColor = Color3.Black();
    const label = labels(scene, `projection-preview-${name}-text`, 512, Math.round(height / 3.8 * 512)); face.emissiveTexture = group.ownTexture(label.texture); mesh.material = face;
    return label;
  };
  const heading = caption('heading', 2.85, 0.4); heading.draw({ lines: ['PROJECTION · IMAGE PUBLIQUE'], background: '#13232d', color: '#ffd16a' });
  const status = caption('status', -0.1, 0.75);
  let previous = '';
  let disposed = false;
  const setStatus = (text: string) => {
    if (disposed || text === previous) return;
    previous = text;
    status.draw({ lines: text.split('\n'), background: '#13232d', color: '#ffd16a', maxCharacters: 29 });
  };
  setStatus('Aperçu général désactivé\nLocal uniquement');
  const dispose = () => { if (disposed) return; disposed = true; scene.onDisposeObservable.remove(stopped); material.emissiveTexture = null; group.dispose(); };
  const stopped = scene.onDisposeObservable.add(dispose);
  return {
    surface, material, root: group.root,
    /** Shows the shared general image, or the blank face when no image is available. */
    show(texture: BaseTexture | null) { if (!disposed) material.emissiveTexture = texture ?? blank; },
    shown: () => (material.emissiveTexture === blank ? null : material.emissiveTexture),
    setStatus,
    dispose,
  };
}
