import { createLocalStore } from '../../../packages/stage-kit/src/browser/localStore';
import { validateStageAsset } from '../../../packages/stage-kit/src/stageAsset';

/** One local concert shared by the editor and director on the same origin. */
export const concertWorkspace=createLocalStore('aya-director-concert',validateStageAsset);
export const currentConcertKey='current';
