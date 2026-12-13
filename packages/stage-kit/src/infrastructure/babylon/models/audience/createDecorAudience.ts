import '@babylonjs/core/Meshes/instancedMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { createModelGroup } from '../modelGroup';
import { createAudiencePositions,defaultAudience } from '../../../../domain/decors/audienceDefinition';
import type { AudienceDefinition } from '../../../../domain/decors/audienceDefinition';
import type { StageDefinition } from '../../../../domain/concert/concertLayout';
export function createDecorAudience(scene: Scene,definition:AudienceDefinition=defaultAudience,stage?:StageDefinition) {
  const group=createModelGroup(scene,'decor-audience');
  const shirt=group.material('shirt',definition.color), skin=group.material('skin','#bd977c');
  const body=CreateBox('audience-body',{width:0.48,height:1,depth:0.3},scene);
  const head=CreateSphere('audience-head',{diameter:0.35,segments:6},scene);
  body.material=shirt;head.material=skin;body.isVisible=false;head.isVisible=false;
  body.parent=group.root;head.parent=group.root;body.isPickable=false;head.isPickable=false;
  createAudiencePositions(definition,stage).forEach(({x,z,rotation},i)=>{
    const b=body.createInstance('public-'+i);b.parent=group.root;b.position.set(x,0.85,z);b.rotation.y=rotation;b.isPickable=false;
    const h=head.createInstance('public-head-'+i);h.parent=group.root;h.position.set(x,1.55,z);h.isPickable=false;
  });
  return group;
}
