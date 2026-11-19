import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Scene } from '@babylonjs/core/scene';
import type { GeneralViewLease, GeneralViewPort } from '../../../application/ports/projection';
import type { TravelPose } from '../../../domain/cameras/travelPath';
import { degreesToRadians } from '../../../domain/cameras/cameraEditing';
import { isProjectable } from '../../../domain/rendering/cameraFeed';
import { validateProjectionCounters } from '../../../domain/rendering/projectionBudget';
import type { ProjectionProfile } from '../../../domain/rendering/projectionBudget';
import { concertLayer } from '../cameras/createCaptureCameras';
import { createCameraFeed } from './createCameraFeed';

export interface GeneralView extends GeneralViewPort<BaseTexture> {
  readonly camera: FreeCamera;
  /** Current shared image, or null while no consumer holds a lease. */
  texture(): BaseTexture | null;
  /** Notified when the shared image appears, is replaced or is released. */
  subscribe(listener: (texture: BaseTexture | null) => void): () => void;
  dispose(): void;
}

/**
 * Owner of the general projection camera and its single RTT. The camera is outside the C1…C9 registry,
 * has no rig, label or helper, and its pass is terminal: it films the concert and the three video
 * surfaces after every capture/effect target of the frame, and nothing reads it back into a screen.
 */
export function createGeneralView(scene: Scene, initial: TravelPose, createFeed = createCameraFeed): GeneralView {
  const camera = new FreeCamera('projection-camera', Vector3.Zero(), scene, false);
  camera.inputs.clear();
  camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
  camera.layerMask = concertLayer;
  camera.rotationQuaternion = Quaternion.Identity();
  let feed: ReturnType<typeof createCameraFeed> | null = null;
  let profile: ProjectionProfile | null = null;
  let disposed = false;
  const leases = new Set<string>();
  const listeners = new Set<(texture: BaseTexture | null) => void>();
  const notify = () => { for (const listener of [...listeners]) listener(feed?.texture ?? null); };

  const setPose = (pose: TravelPose) => {
    if (disposed) throw new Error('Vue générale arrêtée.');
    if (![...pose.position, ...pose.rotation, pose.fovDegrees, pose.near, pose.far].every(Number.isFinite)) throw new Error('Pose de projection non finie.');
    camera.position.set(...pose.position);
    camera.rotationQuaternion!.copyFromFloats(...pose.rotation);
    camera.fov = degreesToRadians(pose.fovDegrees); camera.minZ = pose.near; camera.maxZ = pose.far;
    camera.computeWorldMatrix();
  };
  setPose(initial);

  // Terminal ordering: captures may re-register later (setRenderingEnabled), so move the general
  // target last right before BabylonJS renders `customRenderTargets` in array order.
  const order = scene.onBeforeRenderTargetsRenderObservable.add(() => {
    if (!feed) return;
    const targets = scene.customRenderTargets, index = targets.indexOf(feed.texture);
    if (index !== -1 && index !== targets.length - 1) { targets.splice(index, 1); targets.push(feed.texture); }
  });

  const release = (owner: string) => {
    if (!leases.delete(owner) || leases.size || !feed) return;
    const current = feed;
    feed = null; profile = null;
    current.dispose();
    notify();
  };

  const view: GeneralView = {
    camera,
    texture: () => feed?.texture ?? null,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    setPose,
    retain(owner: string, requested: ProjectionProfile, signal: AbortSignal): GeneralViewLease<BaseTexture> {
      if (disposed) throw new Error('Vue générale arrêtée.');
      if (!owner || leases.has(owner)) throw new Error('Consommateur de projection invalide ou dupliqué.');
      if (profile && (profile.width !== requested.width || profile.height !== requested.height)) throw new Error('Un seul profil de projection à la fois.');
      if (!feed) {
        feed = createFeed(scene, camera, { width: requested.width, height: requested.height }, isProjectable);
        profile = requested;
        void feed.ready.catch(() => undefined);
        notify();
      }
      leases.add(owner);
      const current = feed;
      let released = false;
      const dispose = () => { if (released) return; released = true; signal.removeEventListener('abort', dispose); release(owner); };
      signal.addEventListener('abort', dispose, { once: true });
      const ready = new Promise<void>((resolve, reject) => {
        const aborted = () => reject(new Error('Préparation de la vue générale annulée.'));
        if (signal.aborted) { aborted(); dispose(); return; }
        signal.addEventListener('abort', aborted, { once: true });
        current.ready.then(() => { signal.removeEventListener('abort', aborted); if (released) aborted(); else resolve(); },
          (error: unknown) => { signal.removeEventListener('abort', aborted); reject(error instanceof Error ? error : new Error('Vue générale indisponible.')); });
      });
      void ready.catch(() => undefined);
      return { owner, ready, texture: current.texture, dispose };
    },
    counters() {
      const counters = { scenePasses: feed && scene.customRenderTargets.includes(feed.texture) ? 1 : 0, copies: 0, presentationDraws: 0, captures: 0, encoders: 0, tracks: 0 };
      validateProjectionCounters(counters);
      return counters;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      scene.onBeforeRenderTargetsRenderObservable.remove(order);
      scene.onDisposeObservable.remove(stopped);
      leases.clear();
      const current = feed;
      feed = null; profile = null;
      current?.dispose();
      notify();
      listeners.clear();
      camera.dispose();
    },
  };
  const stopped = scene.onDisposeObservable.add(() => view.dispose());
  return view;
}
