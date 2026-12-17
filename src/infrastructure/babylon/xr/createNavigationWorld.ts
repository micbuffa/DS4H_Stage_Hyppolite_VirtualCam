import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Ray } from '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Collisions/collisionCoordinator';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { WebXRMotionControllerTeleportation } from '@babylonjs/core/XR/features/WebXRControllerTeleportation';
import { navigationRole } from '../../../../packages/stage-kit/src/infrastructure/babylon/models/navigation';
import { canTeleportTo, TELEPORT_BODY_RADIUS } from '../../../domain/navigation/teleportLanding';

type TeleportFloors = Pick<WebXRMotionControllerTeleportation, 'addFloorMesh' | 'removeFloorMesh' | 'addBlockerMesh' | 'removeBlockerMesh'>;

/** Top faces only; parenting keeps moved, rotated and rescaled stairs in sync. */
function createTopSurface(source: AbstractMesh, scene: Scene): Mesh {
  const positions = source.getVerticesData('position') ?? [], normals = source.getVerticesData('normal') ?? [];
  const original = source.getIndices() ?? [], indices: number[] = [];
  for (let i = 0; i < original.length; i += 3) {
    const a = original[i], b = original[i + 1], c = original[i + 2];
    if ((normals[a * 3 + 1] + normals[b * 3 + 1] + normals[c * 3 + 1]) / 3 > .7) indices.push(a, b, c);
  }
  const surface = new Mesh('vr-surface-' + source.uniqueId, scene), data = new VertexData();
  data.positions = Array.from(positions, (value, i) => value + (i % 3 === 1 ? .004 : 0));
  data.indices = indices; data.normals = normals; data.applyToMesh(surface);
  surface.parent = source; surface.visibility = 0; surface.isPickable = false;
  surface.metadata = { xrNavigationHelper: true };
  return surface;
}

export function createNavigationWorld(scene: Scene) {
  const floor = CreateGround('vr-navigation-floor', { width: 86, height: 86 }, scene);
  floor.visibility = 0; floor.isPickable = false; floor.metadata = { xrNavigationHelper: true };
  const registered = new Map<AbstractMesh, { surface?: Mesh; collisions: boolean }>();
  const solids = new Set<AbstractMesh>();
  let candidates: AbstractMesh[] = [];
  let teleport: TeleportFloors | undefined, disposed = false;
  const ray = new Ray(Vector3.Zero(), Vector3.Up(), 1);
  const blocked = (x: number, y: number, z: number, dx: number, dy: number, dz: number, length: number) => {
    ray.origin.set(x, y, z); ray.direction.set(dx, dy, dz); ray.length = length;
    if (dy === 1) {
      // A short ray entirely inside a tall cabinet has no intersection. Also test its exit face.
      ray.length = 250;
      for (const mesh of candidates) {
        const hit = ray.intersectsMesh(mesh, false);
        if (!hit.hit) continue;
        if (hit.distance <= length) return true;
        // Raw outward normal, without PickingInfo's optional view-facing flip.
        hit.ray = null;
        if (mesh.getBoundingInfo().boundingBox.intersectsPoint(ray.origin) && (hit.getNormal(true)?.y ?? 0) > .001) return true;
      }
      return false;
    }
    return candidates.some(mesh => ray.intersectsMesh(mesh, true).hit);
  };
  const remove = (mesh: AbstractMesh) => {
    const entry = registered.get(mesh); if (!entry) return;
    if (entry.surface) { teleport?.removeFloorMesh(entry.surface); entry.surface.dispose(); }
    teleport?.removeBlockerMesh(mesh); solids.delete(mesh);
    if (!mesh.isDisposed()) mesh.checkCollisions = entry.collisions;
    registered.delete(mesh);
  };
  return {
    get floors(): AbstractMesh[] { return [floor, ...Array.from(registered.values()).flatMap(entry => entry.surface ? [entry.surface] : [])]; },
    bind(target: TeleportFloors) {
      teleport = target; target.addFloorMesh(floor);
      for (const [mesh, entry] of registered) { target.addBlockerMesh(mesh); if (entry.surface) target.addFloorMesh(entry.surface); }
    },
    sync(roots: readonly TransformNode[]) {
      if (disposed) return;
      const next = new Set(roots.flatMap(root => root.getChildMeshes()).filter(mesh => !mesh.isDisposed() && navigationRole(mesh)));
      for (const mesh of registered.keys()) if (!next.has(mesh)) remove(mesh);
      for (const mesh of next) {
        mesh.computeWorldMatrix(true);
        if (registered.has(mesh)) { registered.get(mesh)!.surface?.computeWorldMatrix(true); continue; }
        const surface = navigationRole(mesh) === 'walkable' ? createTopSurface(mesh, scene) : undefined;
        registered.set(mesh, { surface, collisions: mesh.checkCollisions }); mesh.checkCollisions = true;
        solids.add(mesh); teleport?.addBlockerMesh(mesh); if (surface) teleport?.addFloorMesh(surface);
        surface?.computeWorldMatrix(true);
      }
    },
    canLand(point: Vector3, normalY: number, height: number) {
      // One broad-phase pass per destination, rather than scanning the entire crowd for every ray.
      candidates = Array.from(solids).filter(mesh => {
        if (!mesh.isEnabled() || mesh.isDisposed()) return false;
        mesh.computeWorldMatrix();
        const { minimumWorld: min, maximumWorld: max } = mesh.getBoundingInfo().boundingBox;
        return min.x <= point.x + TELEPORT_BODY_RADIUS && max.x >= point.x - TELEPORT_BODY_RADIUS &&
          min.z <= point.z + TELEPORT_BODY_RADIUS && max.z >= point.z - TELEPORT_BODY_RADIUS &&
          min.y <= point.y + height + .18 && max.y >= point.y + .06;
      });
      return canTeleportTo(point, normalY, height, blocked);
    },
    dispose() {
      if (disposed) return; disposed = true;
      for (const mesh of registered.keys()) remove(mesh);
      teleport?.removeFloorMesh(floor); floor.dispose(); teleport = undefined;
    },
  };
}
