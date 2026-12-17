import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import type { CameraDefinition, CameraId } from '../../../domain/cameras/cameraDefinition';
import type { CameraRegistry } from '../../../domain/cameras/cameraRegistry';
import { degreesToRadians } from '../../../domain/cameras/cameraEditing';
import { frustumSegments } from '../../../domain/cameras/frustumSegments';
import { createModelGroup } from '../models/modelGroup';
import { cameraLabel } from '../ui/cameraLabel';

export const concertLayer = 1;
export const cameraHelperLayer = 2;

import { createPortableCaptureRig, disposePortableCaptureRig } from '../../../../packages/stage-kit/src/infrastructure/babylon/cameras/createPortableCaptureRig';
import type { CaptureRig } from '../../../../packages/stage-kit/src/infrastructure/babylon/cameras/createPortableCaptureRig';
export type { CaptureRig } from '../../../../packages/stage-kit/src/infrastructure/babylon/cameras/createPortableCaptureRig';

/**
 * Owner of the capture cameras' rigs (camera, case and « Cn » label). Since 14 December 2026 the rigs follow the
 * registry: a camera added with a right click gets its rig, a removed one has its rig and label released. The
 * `rigs` map is shared with the renderer, which looks cameras up when it creates a feed.
 */
export function createCaptureCameras(scene: Scene, registry: CameraRegistry) {
  const group = createModelGroup(scene, 'capture-cameras');
  const shell = group.material('shell', '#477685');
  const selectedShell = group.material('selected', '#dc9b33', true);
  const lensMaterial = group.material('lens', '#10232f');
  const handleMaterial = group.material('handle', '#a8b7c2');
  const rigs = new Map<CameraId, CaptureRig>();

  const createRig = (definition: CameraDefinition): CaptureRig => createPortableCaptureRig(scene, group.root, definition,
    { shell, lens: lensMaterial, handle: handleMaterial }, { concert: concertLayer, helper: cameraHelperLayer });
  const releaseRig = disposePortableCaptureRig;

  let frustum: LinesMesh | undefined;
  const unsubscribe = registry.subscribe((snapshot) => {
    // The frustum may hang from a rig about to be released.
    frustum?.dispose(); frustum = undefined;
    const present = new Set(snapshot.cameras.map((definition) => definition.id));
    for (const [id, rig] of rigs) if (!present.has(id)) { rigs.delete(id); releaseRig(rig); }
    for (const definition of snapshot.cameras) {
      let rig = rigs.get(definition.id);
      if (!rig) { rig = createRig(definition); rigs.set(definition.id, rig); }
      rig.root.position.set(...definition.pose.position);
      rig.root.rotationQuaternion = Quaternion.FromArray(definition.pose.rotation);
      rig.root.computeWorldMatrix(true);
      rig.camera.fov = degreesToRadians(definition.fovDegrees);
      rig.camera.minZ = definition.near;
      rig.camera.maxZ = definition.far;
      rig.label.position.copyFrom(rig.root.position).addInPlaceFromFloats(0, 0.95, 0);
      const selected = definition.id === snapshot.selectedId;
      rig.body.material = selected ? selectedShell : shell;
      if (selected !== rig.selected) rig.texture.update(cameraLabel(definition.id, selected));
      rig.selected = selected;
    }
    const selected = snapshot.cameras.find((definition) => definition.id === snapshot.selectedId)!;
    frustum = CreateLineSystem('camera-selection-frustum', {
      lines: frustumSegments(selected.fovDegrees, selected.near).map((line) => line.map((point) => Vector3.FromArray(point))),
    }, scene);
    frustum.parent = rigs.get(snapshot.selectedId)!.root;
    frustum.color = Color3.FromHexString('#f2b64c');
    frustum.layerMask = cameraHelperLayer;
    frustum.isPickable = false;
    frustum.metadata = { category: 'camera-helper', cameraId: snapshot.selectedId };
    frustum.setEnabled(snapshot.aidsVisible);
  });
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    unsubscribe();
    scene.onDisposeObservable.remove(onDispose);
    for (const rig of rigs.values()) releaseRig(rig);
    group.dispose();
  };
  const onDispose = scene.onDisposeObservable.add(dispose);
  return { root: group.root, rigs, dispose };
}
