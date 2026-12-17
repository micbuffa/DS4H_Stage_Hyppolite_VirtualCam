import type { RenderRuntime } from './renderRuntime';
import type { DecorVR } from './decorVR';
import type { StageAsset } from '../../../packages/stage-kit/src/stageAsset';
import type {RoutingTable} from '../../domain/direction/screenRouting';
import type { ConcertEnvironmentAsset } from '../../../packages/stage-kit/src/concertEnvironmentAsset';

export interface ConcertRuntime extends RenderRuntime {
  readonly vr:DecorVR;
  currentConcert():StageAsset|undefined;
  concertRouting():RoutingTable;
  subscribeConcert(listener:()=>void):()=>void;
  setConcert(source:StageAsset):StageAsset;
  setConcertEditing(active:boolean):void;
  exportConcert():Promise<ConcertEnvironmentAsset>;
}
