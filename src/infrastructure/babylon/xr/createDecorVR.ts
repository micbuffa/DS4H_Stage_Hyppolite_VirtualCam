import { WebXRDefaultExperience } from '@babylonjs/core/XR/webXRDefaultExperience';
import { WebXRState } from '@babylonjs/core/XR/webXRTypes';
import '@babylonjs/core/XR/motionController/webXRGenericMotionController';
import '@babylonjs/core/XR/motionController/webXROculusTouchMotionController';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import type { Scene } from '@babylonjs/core/scene';
import { createVRSession } from '../../../application/commands/createVRSession';
import { createVRPanel } from './createVRPanel';

export function createDecorVR(scene: Scene, camera: ArcRotateCamera, canvas: HTMLCanvasElement,
  sceneReady: Promise<void>, setImmersive: (active: boolean) => void) {
  let experience: WebXRDefaultExperience | undefined, disposed = false;
  let entering: Promise<void> | undefined;
  let ended = () => {};
  // Explicit floor is also available when the chosen landscape has no visible ground.
  const floor = CreateGround('vr-navigation-floor', { width: 86, height: 86 }, scene);
  floor.isVisible = false; floor.isPickable = false;
  const start = new FreeCamera('vr-start', new Vector3(0, 1.65, -28), scene);
  start.minZ = .05; start.maxZ = 250;
  start.setTarget(new Vector3(0, 1.65, 10));
  const panel = createVRPanel(scene, () => { void session.exit(); });
  const restore = () => {
    panel.mesh.setEnabled(false); scene.activeCamera = camera;
    if (!disposed) { camera.attachControl(canvas, false); setImmersive(false); }
  };
  const session = createVRSession({
    async prepare() {
      if (!window.isSecureContext) return { available: false, message: 'La VR demande HTTPS ou localhost relié au PC par USB.' };
      if (!navigator.xr || !await navigator.xr.isSessionSupported('immersive-vr')) {
        return { available: false, message: 'Pour la VR, ouvrez cet atelier dans Meta Quest Browser ou activez un émulateur WebXR puis rechargez.' };
      }
      await sceneReady;
      if (disposed) return { available: false };
      const created = await WebXRDefaultExperience.CreateAsync(scene, {
        disableDefaultUI: true, disableNearInteraction: true, disableHandTracking: true,
        floorMeshes: [floor],
        inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true },
        pointerSelectionOptions: { enablePointerSelectionOnAllControllers: true },
        optionalFeatures: ['local-floor'],
      });
      if (disposed) { created.dispose(); return { available: false }; }
      experience = created;
      panel.mesh.parent=experience.baseExperience.camera;
      experience.baseExperience.camera.minZ = .05;
      experience.baseExperience.camera.maxZ = 250;
      experience.teleportation.rotationAngle = Math.PI / 6;
      experience.baseExperience.onStateChangedObservable.add(state => {
        if (state === WebXRState.NOT_IN_XR) { restore(); ended(); }
      });
      return { available: true };
    },
    enter() {
      if (!experience) return Promise.reject(new Error('Casque non prêt.'));
      start.position.set(0, 1.65, -28);start.setTarget(new Vector3(0, 1.65, 10));
      camera.detachControl(); scene.activeCamera = start; setImmersive(true);
      // Keep the return control available after teleporting, below the main concert view.
      panel.mesh.position.set(0, -.8, 2.5); panel.mesh.setEnabled(true);
      entering=experience.baseExperience.enterXRAsync('immersive-vr', 'local-floor', experience.renderTarget)
        .then(() => undefined).catch(error => { restore(); throw error; });
      return entering;
    },
    exit() { return experience?.baseExperience.exitXRAsync() ?? Promise.resolve(); },
    onEnded(listener) { ended = listener; return () => { ended = () => {}; }; },
    dispose() {
      disposed = true; panel.dispose(); floor.dispose(); start.dispose();
      // Session termination restores the browser compositor before dropping native resources.
      const owned = experience; experience = undefined;
      if (owned) void (entering??Promise.resolve()).catch(()=>undefined)
        .then(()=>owned.baseExperience.exitXRAsync()).catch(()=>undefined).finally(()=>owned.dispose());
    },
  });
  return { session, select: panel.select };
}
