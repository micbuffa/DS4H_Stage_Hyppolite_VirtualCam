import { Scene } from '@babylonjs/core/scene';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { createObserver } from '../cameras/createObserver';
import { audienceDefaults } from '../../../domain/concert/audienceLayout';
import { createScreens } from '../models/screens/createScreens';
import { stageLayout, screenLayout, validateConcertLayout } from '../../../domain/concert/concertLayout';
import { createConcertContent } from './createConcertContent';
import { createDecorVideoOutputs } from '../rendering/createDecorVideoOutputs';
import { createConcertEnvironment } from '../../../../packages/stage-kit/src/infrastructure/babylon/environment/createConcertEnvironment';
import { validateStageAsset } from '../../../../packages/stage-kit/src/stageAsset';
import type { StageAsset } from '../../../../packages/stage-kit/src/stageAsset';

export function createConcertScene(engine: AbstractEngine, audienceOptions = audienceDefaults, initial?:StageAsset) {
  const scene = new Scene(engine);
  try {
    scene.clearColor = new Color4(0.063, 0.094, 0.137, 1);
    const observer = createObserver(scene);
    const light = new HemisphericLight('ambient', Vector3.Up(), scene);
    light.intensity = 0.8;
    validateConcertLayout(stageLayout, screenLayout);
    const screens = createScreens(scene, screenLayout);
    let content=createConcertContent(scene,audienceOptions,initial?validateStageAsset(initial):undefined);
    const video=createDecorVideoOutputs(scene,new Map(screens.screens.map(screen=>[screen.definition.id,()=>screen.surface.material])));
    let environment:ReturnType<typeof createConcertEnvironment>|undefined,disposed=false;
    const apply=()=>{
      screens.root.setEnabled(!content.source);
      video.sync(content.displays);
      light.setEnabled(!content.source);
      if(content.source){environment??=createConcertEnvironment(scene);environment.update(content.source.content.environment);}
    };
    apply();
    const dispose=()=>{
      if(disposed)return;disposed=true;scene.onDisposeObservable.remove(end);
      video.dispose();content.dispose();screens.dispose();environment?.dispose();light.dispose();
    };
    const end=scene.onDisposeObservable.add(dispose);
    return {scene,observer,screens,video,
      get stage(){return content.stage;},get band(){return content.band;},get audience(){return content.audience;},
      get source(){return content.source;},get roots(){return content.roots;},get obstacles(){return content.obstacles;},
      replaceSource(value:StageAsset){
        if(disposed)throw new Error('Le concert est fermé.');
        const next=createConcertContent(scene,audienceOptions,validateStageAsset(value)),previous=content;
        content=next;
        try{apply();}catch(error){content=previous;next.dispose();apply();throw error;}
        previous.dispose();
      },dispose};
  } catch (error) {
    scene.dispose();
    throw error;
  }
}

/** Base scene for standalone geometry/camera recipes, without live-feed wiring. */
export function createObservationScene(engine: AbstractEngine): Scene {
  return createConcertScene(engine).scene;
}
