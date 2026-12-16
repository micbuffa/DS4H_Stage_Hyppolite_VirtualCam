import { WebXRDefaultExperience } from '@babylonjs/core/XR/webXRDefaultExperience';
import { WebXRState } from '@babylonjs/core/XR/webXRTypes';
import '@babylonjs/core/XR/motionController/webXRGenericMotionController';
import '@babylonjs/core/XR/motionController/webXROculusTouchMotionController';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import type { Scene } from '@babylonjs/core/scene';
import { createVRSession } from '../../../application/commands/createVRSession';
import { createVRPanel } from './createVRPanel';
import { createNavigationWorld } from './createNavigationWorld';
import { bindVRPanelButton } from './bindVRPanelButton';
import type {WebXRInput} from '@babylonjs/core/XR/webXRInput';
import type {WebXRControllerPointerSelection} from '@babylonjs/core/XR/features/WebXRControllerPointerSelection';

export function createDecorVR(scene: Scene, camera: ArcRotateCamera, canvas: HTMLCanvasElement,
  sceneReady: Promise<void>, setImmersive: (active: boolean) => void, options:{title?:string;returnLabel?:string;editable?:boolean;bindInput?:(input:WebXRInput,selection:WebXRControllerPointerSelection)=>()=>void}={}) {
  let experience: WebXRDefaultExperience | undefined, disposed = false;
  let entering: Promise<void> | undefined;
  let ended = () => {};
  let unbindPanelButton = () => {};
  let unbindEditing = () => {};
  const navigation = createNavigationWorld(scene);
  const targetMaterial = new StandardMaterial('vr-landing-indicator', scene);
  targetMaterial.disableLighting = true; targetMaterial.emissiveColor.set(.25, 1, .45);
  const start = new FreeCamera('vr-start', new Vector3(0, 1.65, -28), scene);
  start.minZ = .05; start.maxZ = 250;
  start.setTarget(new Vector3(0, 1.65, 10));
  const panel = createVRPanel(scene, () => { void session.exit(); },options);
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
        floorMeshes: [],
        teleportationOptions: { defaultTargetMeshOptions: { torusArrowMaterial: targetMaterial, disableAnimation: true } },
        inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true },
        pointerSelectionOptions: { enablePointerSelectionOnAllControllers: true },
        optionalFeatures: ['local-floor'],
      });
      if (disposed) { created.dispose(); return { available: false }; }
      experience = created;
      unbindEditing=options.bindInput?.(created.input,created.pointerSelection)??(()=>{});
      unbindPanelButton = bindVRPanelButton(created.input, () => {
        if (created.baseExperience.state === WebXRState.IN_XR) panel.mesh.setEnabled(!panel.mesh.isEnabled());
      });
      navigation.bind(experience.teleportation);
      panel.mesh.parent=experience.baseExperience.camera;
      experience.baseExperience.camera.minZ = .05;
      experience.baseExperience.camera.maxZ = 250;
      scene.collisionsEnabled = true;
      experience.baseExperience.camera.checkCollisions = true;
      experience.baseExperience.camera.ellipsoid.set(.18, .8, .18);
      experience.teleportation.rotationAngle = Math.PI / 6;
      // Babylon's one-metre backwards hop bypasses destination checks and keeps the old Y.
      experience.teleportation.backwardsMovementEnabled = false;
      experience.teleportation.onTargetMeshPositionUpdatedObservable.add(pick => {
        const valid = !!pick.pickedPoint && navigation.canLand(pick.pickedPoint, pick.getNormal(true)?.y ?? 0,
          experience!.baseExperience.camera.realWorldHeight);
        experience!.teleportation.skipNextTeleportation = !valid;
        targetMaterial.emissiveColor.set(valid ? .25 : 1, valid ? 1 : .15, valid ? .45 : .1);
        panel.navigation(valid);
      });
      experience.baseExperience.onStateChangedObservable.add(state => {
        if (state === WebXRState.NOT_IN_XR) { restore(); ended(); }
      });
      return { available: true };
    },
    enter() {
      if (!experience) return Promise.reject(new Error('Casque non prêt.'));
      start.position.set(0, 1.65, -28);start.setTarget(new Vector3(0, 1.65, 10));
      camera.detachControl(); scene.activeCamera = start; setImmersive(true);
      experience.teleportation.skipNextTeleportation = false; panel.navigation();
      // The concert stays unobstructed; Quest A opens the temporary help/return panel.
      panel.mesh.position.set(0, -.8, 2.5); panel.mesh.setEnabled(false);
      entering=experience.baseExperience.enterXRAsync('immersive-vr', 'local-floor', experience.renderTarget)
        .then(() => undefined).catch(error => { restore(); throw error; });
      return entering;
    },
    exit() { return experience?.baseExperience.exitXRAsync() ?? Promise.resolve(); },
    onEnded(listener) { ended = listener; return () => { ended = () => {}; }; },
    dispose() {
      disposed = true; unbindEditing(); unbindPanelButton(); panel.dispose(); navigation.dispose(); start.dispose();
      // Session termination restores the browser compositor before dropping native resources.
      const owned = experience; experience = undefined;
      if (owned) void (entering??Promise.resolve()).catch(()=>undefined)
        .then(()=>owned.baseExperience.exitXRAsync()).catch(()=>undefined).finally(()=>{owned.dispose();targetMaterial.dispose();});
      else targetMaterial.dispose();
    },
  });
  return { session, select: panel.select, syncNavigation: navigation.sync,
    carrying(active:boolean){
      // Default teleportation detaches pointer selection and releases every held object.
      // Its public selection-feature hook keeps Babylon's drag active while carrying.
      if(experience)experience.teleportation.setSelectionFeature(active?null:experience.pointerSelection);
    },
  };
}
