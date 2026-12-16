import type { StageAsset } from '../../../packages/stage-kit/src';
import type { DecorDocument, DecorObject } from '../../domain/decors/decorDocument';
import type { DecorVR } from './decorVR';
import type {SceneStatistics} from '../../domain/decors/sceneStatistics';
export type DecorTool = 'move' | 'rotate' | 'scale' | 'none';
export interface DecorRenderer {
  vr: DecorVR;
  sync(document: DecorDocument): void;
  select(id: string | undefined, tool: DecorTool): void;
  resetView(): void;
  captureThumbnail(asset: StageAsset): Promise<string>;
  ready: Promise<void>;
  dispose(): void;
}
export interface DecorCallbacks {
  statistics?(value:SceneStatistics):void;
  select(id: string | undefined): void;
  transform(id: string, value: Pick<DecorObject, 'position' | 'rotation' | 'scale'>): void;
}
