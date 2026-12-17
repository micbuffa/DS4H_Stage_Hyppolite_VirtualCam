import { captureStageThumbnail } from './captureStageThumbnail';
import '@babylonjs/core/Culling/ray';
import { mergeStaticDecor } from '../models/decors/mergeStaticDecor';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { GizmoManager } from '@babylonjs/core/Gizmos/gizmoManager';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import { createObserver } from '../cameras/createObserver';
import { createStage } from '../models/stage/createStage';
import { createBand } from '../models/musicians/createBand';
import { createDecorObject } from '../models/decors/createDecorObject';
import { createDecorAudience } from '../models/audience/createDecorAudience';
import { getStageLayout } from '../../../../packages/stage-kit/src/domain/decors/stagePresets';
import { createSurfaceTexture } from '../../../../packages/stage-kit/src/infrastructure/babylon/models/decors/surfaceTexture';
import type { DecorDocument, DecorObject } from '../../../domain/decors/decorDocument';
import type { DecorCallbacks, DecorRenderer, DecorTool } from '../../../application/ports/decorRenderer';
import { watchSceneReadiness } from './watchSceneReadiness';
import {createConcertEnvironment,qualityBudget} from '../../../../packages/stage-kit/src';
import { createDecorVR } from '../xr/createDecorVR';
import {createVRDecorManipulation} from '../xr/createVRDecorManipulation';
import {observeSceneStatistics} from './observeSceneStatistics';
import { decorLabel } from '../../../domain/decors/decorDocument';
import {bindVRDecorControls} from '../xr/bindVRDecorControls';
import {createDecorHover} from '../xr/createDecorHover';

export function createDecorRuntime(canvas: HTMLCanvasElement, callbacks: DecorCallbacks): DecorRenderer {
  const engine=new Engine(canvas,true,{stencil:true,preserveDrawingBuffer:true});
  engine.maxFPS=30;
  const scene=new Scene(engine);
  const statistics=observeSceneStatistics(scene,value=>callbacks.statistics?.(value));
  scene.skipPointerMovePicking=false;
  const hover=createDecorHover();
  let awakeUntil=performance.now()+2000;
  const wake=()=>{awakeUntil=performance.now()+1200;};
  const environment=createConcertEnvironment(scene);
  const camera=createObserver(scene);
  const resetView=()=>{camera.setTarget(new Vector3(0,4,7));camera.alpha=-Math.PI/2-0.16;camera.beta=1.23;camera.radius=46;};
  resetView();camera.attachControl(canvas,false);
  let stage:ReturnType<typeof createStage> | undefined;
  let band:ReturnType<typeof createBand> | undefined;
  let audience:ReturnType<typeof createDecorAudience>|undefined;
  let audienceKey='';
  let floorSurface:ReturnType<typeof createSurfaceTexture>|undefined;
  const objects=new Map<string,ReturnType<typeof createDecorObject>>();
  const kinds=new Map<string,string>();
  const manager=new GizmoManager(scene);manager.usePointerToAttachGizmos=false;
  manager.positionGizmoEnabled=true;manager.rotationGizmoEnabled=true;manager.scaleGizmoEnabled=true;
  const gizmos=[manager.gizmos.positionGizmo!,manager.gizmos.rotationGizmo!,manager.gizmos.scaleGizmo!];
  manager.gizmos.positionGizmo!.updateGizmoRotationToMatchAttachedMesh=false;
  let current:DecorDocument | undefined, selected:string | undefined, tool:DecorTool='move', dragging=false, immersive=false;
  const manipulation=createVRDecorManipulation({select:callbacks.select,commit:callbacks.transform,navigationChanged:()=>syncNavigation()});
  const enableTool=()=>{
    manager.positionGizmoEnabled=!immersive&&tool==='move';manager.rotationGizmoEnabled=!immersive&&tool==='rotate';manager.scaleGizmoEnabled=!immersive&&tool==='scale';
    manager.attachToNode(!immersive&&selected ? objects.get(selected)?.root ?? null : null);
  };
  const restore=()=>{
    dragging=false;
    const original=current?.objects.find(o=>o.id===selected);
    if(original)objects.get(original.id)?.update(original);
    manager.attachToNode(null);enableTool();if(!immersive)camera.attachControl(canvas,false);
  };
  for(const gizmo of gizmos) {
    gizmo.onDragStartObservable.add(()=>{dragging=true;camera.detachControl();});
    gizmo.onDragEndObservable.add(()=>{
      if(!dragging)return;
      dragging=false;camera.attachControl(canvas,false);
      const root=selected ? objects.get(selected)?.root : undefined;
      if(!root || !selected)return;
      const position=root.position.asArray() as DecorObject['position'];
      const rotation=(root.rotationQuaternion?.toEulerAngles() ?? root.rotation).asArray() as DecorObject['rotation'];
      const scale=root.scaling.asArray().map(n=>Math.max(0.1,Math.min(5,n))) as DecorObject['scale'];
      callbacks.transform(selected,{position,rotation,scale});
    });
  }
  scene.onPointerObservable.add(info=>{
    if(info.type===PointerEventTypes.POINTERMOVE)hover.point(info.pickInfo?.pickedMesh);
    if(info.type!==PointerEventTypes.POINTERTAP || dragging||manipulation?.suppressTap())return;
    if(info.pickInfo?.pickedMesh?.metadata?.vrUI)return;
    const id=info.pickInfo?.pickedMesh?.metadata?.decorId;
    callbacks.select(typeof id==='string' ? id : undefined);
  });
  const controller=new AbortController(), options={signal:controller.signal};
  window.addEventListener('blur',()=>{if(dragging)restore();},options);
  canvas.addEventListener('pointercancel',()=>{if(dragging)restore();},options);
  canvas.addEventListener('pointerleave',()=>hover.clear(),options);
  window.addEventListener('keydown',event=>{if(event.key==='Escape'){restore();callbacks.select(undefined);}},options);
  const resize=()=>{engine.setHardwareScalingLevel(1/Math.min(window.devicePixelRatio||1,qualityBudget(environment.settings.quality).pixelRatio));engine.resize();};
  window.addEventListener('resize',resize,options);
  const readiness=watchSceneReadiness(scene);
  const vr=createDecorVR(scene,camera,canvas,readiness.ready,active=>{
    immersive=active;
    hover.clear();
    manipulation?.setActive(active);
    // The XR compositor sets its own cadence; idle rendering and the desktop FPS cap must be disabled.
    engine.maxFPS=active?undefined:qualityBudget(environment.settings.quality).maxFPS;
    enableTool();wake();
  },{editable:true,bindInput:(input,selection)=>bindVRDecorControls(scene,input,selection,manipulation,hover.point)});
  const syncNavigation=()=>{
    const held=manipulation?.heldRoot();vr.carrying(!!held);
    vr.syncNavigation([...[stage,band,audience].flatMap(model=>model?[model.root]:[]),...Array.from(objects.values(),object=>object.root)].filter(root=>root!==held));
  };
  let firstFrame=false;
  void readiness.ready.then(()=>{firstFrame=true;wake();}).catch(()=>undefined);
  for(const event of ['pointerdown','pointermove','pointerup','wheel','input','change','keydown'])window.addEventListener(event,wake,{...options,capture:true,passive:true});
  engine.runRenderLoop(()=>{if(immersive || !firstFrame || dragging || performance.now()<awakeUntil || !scene.isReady())scene.render();});
  resize();
  let disposed=false;
  return {
    ready:readiness.ready,vr:vr.session,resetView(){wake();resetView();},
    captureThumbnail(asset) { return captureStageThumbnail(engine,asset); },
    sync(document) {
      wake();
      if(dragging)restore();
      environment.update(document.environment);engine.maxFPS=immersive?undefined:qualityBudget(environment.settings.quality).maxFPS;
      if(current?.environment?.quality!==document.environment?.quality)resize();
      if(!current || current.preset!==document.preset) {
        stage?.dispose();band?.dispose();
        const layout=getStageLayout(document.preset);
        stage=createStage(scene,layout);band=createBand(scene,layout);
        stage.root.getChildMeshes().filter(mesh=>mesh.name==='festival-ground').forEach(mesh=>mesh.dispose());
        mergeStaticDecor(stage.root);mergeStaticDecor(band.root);
        const material=stage.root.getChildMeshes().map(m=>m.material).find(m=>m instanceof StandardMaterial&&m.name==='stage-deck') as StandardMaterial|undefined;
        floorSurface=material?createSurfaceTexture(scene,material,id=>current?.textures?.find(t=>t.id===id),texture=>stage!.ownTexture(texture)):undefined;
        camera.setTarget(new Vector3(0,4,document.preset==='runway'?-1:10));camera.radius=document.preset==='runway'?62:46;
      }
      current=structuredClone(document);
      const nextAudienceKey=JSON.stringify([document.preset,document.audience]);
      if(nextAudienceKey!==audienceKey){audience?.dispose();audience=createDecorAudience(scene,document.audience,getStageLayout(document.preset));audienceKey=nextAudienceKey;}
      const deck=scene.getMaterialByName('stage-deck');
      if(deck instanceof StandardMaterial)deck.diffuseColor=Color3.FromHexString(document.floor==='wood'?'#8e6747':'#3a424e');
      floorSurface?.(document.floorTextureId,[4,3]);
      const ids=new Set(document.objects.map(o=>o.id));
      for(const [id,object] of objects)if(!ids.has(id)){object.dispose();objects.delete(id);kinds.delete(id);}
      for(const object of document.objects) {
        if(kinds.get(object.id)!==object.kind) {objects.get(object.id)?.dispose();objects.delete(object.id);}
        if(!objects.has(object.id)){objects.set(object.id,createDecorObject(scene,object,document.textures));kinds.set(object.id,object.kind);}
        else objects.get(object.id)!.update(object,document.textures);
      }
      current=structuredClone(document);
      manipulation!.sync(Array.from(objects,([id,object])=>({id,root:object.root})));
      hover.sync(Array.from(objects,([id,object])=>({id,root:object.root})));
      statistics.document(document);
      syncNavigation();
      if(selected&&!ids.has(selected))selected=undefined;
      enableTool();
    },
    select(id,newTool) {
      wake();if(dragging)restore();selected=id;tool=newTool;enableTool();
      const object=current?.objects.find(o=>o.id===id);vr.select(object?decorLabel(object):undefined);
      hover.select(id);
    },
    dispose() {
      if(disposed)return;disposed=true;controller.abort();readiness.dispose();
      hover.dispose();statistics.dispose();manipulation!.dispose();vr.session.dispose();engine.stopRenderLoop();manager.dispose();objects.forEach(o=>o.dispose());
      band?.dispose();stage?.dispose();audience?.dispose();environment.dispose();scene.dispose();engine.dispose();
    },
  };
}
