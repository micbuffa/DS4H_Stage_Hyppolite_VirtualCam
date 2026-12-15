import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { TravelObstacle } from '../../../domain/cameras/travelCollision';
import { navigationRole } from '../../../../packages/stage-kit/src/infrastructure/babylon/models/navigation';

/** Snapshot before material merges: separate posts must not become one solid bounding box. */
export function concertGeometryObstacles(roots:readonly TransformNode[]):TravelObstacle[] {
  return roots.flatMap(root=>root.getChildMeshes()).filter(mesh=>navigationRole(mesh)&&!mesh.metadata?.xrNavigationHelper&&mesh.isEnabled()).map(mesh=>{
    mesh.computeWorldMatrix(true);
    const {minimumWorld:min,maximumWorld:max}=mesh.getBoundingInfo().boundingBox;
    return {id:'concert-'+mesh.uniqueId,label:mesh.metadata?.decorId??mesh.name,min:[min.x,min.y,min.z],max:[max.x,max.y,max.z]};
  });
}
