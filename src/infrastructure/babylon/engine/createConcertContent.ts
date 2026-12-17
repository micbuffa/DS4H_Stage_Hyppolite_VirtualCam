import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { StageAsset } from '../../../../packages/stage-kit/src/stageAsset';
import { getStageLayout } from '../../../../packages/stage-kit/src/domain/decors/stagePresets';
import { createStage } from '../models/stage/createStage';
import { createBand } from '../models/musicians/createBand';
import { createAudience } from '../models/audience/createAudience';
import { createDecorAudience } from '../models/audience/createDecorAudience';
import { createDecorObject } from '../models/decors/createDecorObject';
import { mergeStaticDecor } from '../models/decors/mergeStaticDecor';
import { createSurfaceTexture } from '../../../../packages/stage-kit/src/infrastructure/babylon/models/decors/surfaceTexture';
import { stageLayout } from '../../../domain/concert/concertLayout';
import type { AudienceOptions } from '../../../domain/concert/audienceLayout';
import { concertGeometryObstacles } from './concertGeometryObstacles';

/** Ownership of the concert geometry; cameras, routes and feeds survive its replacement. */
export function createConcertContent(scene:Scene,audienceOptions:AudienceOptions,source?:StageAsset) {
  const owned:{dispose():void}[]=[];
  const dispose=()=>{owned.splice(0).reverse().forEach(item=>item.dispose());};
  try{
    const document=source?.content,layout=document?getStageLayout(document.preset):stageLayout;
    const stage=createStage(scene,layout,{ground:!source});owned.push(stage);
    const band=createBand(scene,layout);owned.push(band);
    const audience=source?createDecorAudience(scene,{...(document?.audience??{layout:'rows',count:60,radius:18,spacing:1.6,color:'#445b78'}),...(!source.include.audience?{count:0}:{})},layout):createAudience(scene,audienceOptions);
    owned.push(audience);
    const objects=document?.objects.map(object=>{
      const model=createDecorObject(scene,object,document.textures);owned.push(model);return {object,model};
    })??[];
    const obstacles=document?concertGeometryObstacles([stage.root,...objects.map(item=>item.model.root)]):[];
    if(document){
      stage.deckMaterial.diffuseColor=Color3.FromHexString(document.floor==='wood'?'#8e6747':'#3a424e');
      createSurfaceTexture(scene,stage.deckMaterial,id=>document.textures?.find(texture=>texture.id===id),texture=>stage.ownTexture(texture))(document.floorTextureId,[4,3]);
      mergeStaticDecor(stage.root);band.musicians.forEach(musician=>mergeStaticDecor(musician.root));
      band.root.setEnabled(source!.include.performers);
    }
    return {stage,band,audience,objects,source,dispose,obstacles,
      roots:[stage.root,band.root,audience.root,...objects.map(item=>item.model.root)],
      displays:objects.flatMap(({object,model})=>model.display?[{object,display:model.display}]:[])};
  }catch(error){dispose();throw error;}
}
