import type { RenderRuntime } from './renderRuntime';
import type { DecorVR } from './decorVR';
import type { StageAsset } from '../../../packages/stage-kit/src/stageAsset';

export interface ConcertRuntime extends RenderRuntime {
  readonly vr:DecorVR;
  currentConcert():StageAsset|undefined;
  setConcert(source:StageAsset):StageAsset;
  setConcertEditing(active:boolean):void;
}
