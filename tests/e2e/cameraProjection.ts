import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import { observerView } from '../../src/domain/cameras/observerView';
import { createCameraPresets } from '../../src/domain/cameras/cameraPresets';

export function cameraLabelPosition(id: number) {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 4 });
  const scene = new Scene(engine);
  try {
    const observer = new ArcRotateCamera('observer', observerView.alpha, observerView.beta, observerView.radius, Vector3.FromArray(observerView.target), scene);
    const definition = createCameraPresets().find((camera) => camera.id === id)!;
    const position = Vector3.FromArray(definition.pose.position).addInPlaceFromFloats(0, 0.95, 0);
    const pixel = Vector3.Project(position, Matrix.Identity(), observer.getViewMatrix().multiply(observer.getProjectionMatrix()), observer.viewport.toGlobal(1280, 720));
    return { x: pixel.x, y: pixel.y };
  } finally { scene.dispose(); engine.dispose(); }
}

/** Screen point (1280 × 720) of a world point seen from the starting observer view. */
export function worldPosition(x: number, y: number, z: number) {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 4 });
  const scene = new Scene(engine);
  try {
    const observer = new ArcRotateCamera('observer', observerView.alpha, observerView.beta, observerView.radius, Vector3.FromArray(observerView.target), scene);
    const pixel = Vector3.Project(new Vector3(x, y, z), Matrix.Identity(), observer.getViewMatrix().multiply(observer.getProjectionMatrix()), observer.viewport.toGlobal(1280, 720));
    return { x: pixel.x, y: pixel.y };
  } finally { scene.dispose(); engine.dispose(); }
}

/** Project a point on the visible X handle, rather than depending on toolbar pixel heights. */
export function decorHandlePosition(position: number[], width: number, height: number) {
  const engine=new NullEngine({renderWidth:width,renderHeight:height,textureSize:512,deterministicLockstep:false,lockstepMaxSteps:4});
  const scene=new Scene(engine);
  try {
    const observer=new ArcRotateCamera('decor-observer',observerView.alpha,observerView.beta,observerView.radius,Vector3.FromArray(observerView.target),scene);
    observer.setTarget(new Vector3(0,4,7));observer.alpha=-Math.PI/2-.16;observer.beta=1.23;observer.radius=46;
    observer.setTarget(new Vector3(0,4,10));observer.radius=46;
    const target=Vector3.FromArray(position).addInPlaceFromFloats(2,0,0);
    const point=Vector3.Project(target,Matrix.Identity(),observer.getViewMatrix().multiply(observer.getProjectionMatrix()),observer.viewport.toGlobal(width,height));
    return {x:point.x,y:point.y};
  }finally{scene.dispose();engine.dispose();}
}
