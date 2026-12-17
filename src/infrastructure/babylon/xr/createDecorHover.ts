import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';

/** Hover is a preview, independent of committed selection and document history. */
export function createDecorHover(){
 let models:readonly {id:string;root:TransformNode}[]=[],hover:string|undefined,selected:string|undefined;
 const render=()=>{for(const model of models)for(const mesh of model.root.getChildMeshes())mesh.showBoundingBox=mesh.isPickable&&(model.id===hover||model.id===selected);};
 return {
  sync(value:typeof models){for(const model of models)if(!value.some(next=>next.root===model.root))for(const mesh of model.root.getChildMeshes())mesh.showBoundingBox=false;models=value;if(!models.some(model=>model.id===hover))hover=undefined;render();},
  point(mesh:AbstractMesh|null|undefined){const id=mesh?.metadata?.decorId;const next=typeof id==='string'?id:undefined;if(next!==hover){hover=next;render();}},
  select(id:string|undefined){selected=id;render();},
  clear(){hover=undefined;render();},
  dispose(){hover=undefined;selected=undefined;render();models=[];},
 };
}
