import { XRDevice, metaQuest3 } from 'iwer';
import { EngineStore } from '@babylonjs/core/Engines/engineStore';
import type { WebXRCamera } from '@babylonjs/core/XR/webXRCamera';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';

// Test entry point only: the production atelier never installs an emulator.
const device = new XRDevice(metaQuest3, { stereoEnabled: true, ipd: .064 });
device.installRuntime({ forceInstall: true, polyfillLayers: false });
device.position.set(0, 1.65, 0);
device.controllers.right!.position.set(0, 1.55, -.3);
device.controllers.right!.quaternion.set(0, 0, 0, 1);
device.controllers.left!.position.set(-.3, 1.4, -.4);
const diagnostics = { device, sessions: 0, frames: 0, views: 0, draws: 0, physicalHeight: 1.65, session: undefined as XRSession | undefined,
  decorPose(id:string){
    const root=EngineStore.Instances.flatMap(engine=>engine.scenes).find(scene=>scene.getMeshByName('vr-navigation-floor'))?.getMeshByName(id);
    return root?{position:root.position.asArray(),rotation:(root.rotationQuaternion?.toEulerAngles()??root.rotation).asArray(),grabbable:root.isNearGrabbable,highlight:root.getChildMeshes().some(mesh=>mesh.showBoundingBox)}:undefined;
  },
  navigation() {
    const scene=EngineStore.Instances.flatMap(engine=>engine.scenes).find(s=>s.getMeshByName('vr-navigation-floor'));
    const camera=scene?.activeCamera as WebXRCamera | undefined;
    const target=scene?.getMeshByName('teleportationTarget');
    const material=scene?.getMaterialByName('vr-landing-indicator') as StandardMaterial | undefined;
    return { head:[camera?.position.x??0,camera?.position.y??0,camera?.position.z??0] as [number,number,number],height:diagnostics.physicalHeight,
      target:[target?.position.x??0,target?.position.y??0,target?.position.z??0] as [number,number,number],visible:target?.isVisible??false,
      color:[material?.emissiveColor.r??0,material?.emissiveColor.g??0,material?.emissiveColor.b??0] as [number,number,number] };
  },
  panelVisible() {
    return EngineStore.Instances.flatMap(engine=>engine.scenes).find(s=>s.getMeshByName('vr-navigation-floor'))
      ?.getMeshByName('vr-atelier-controls')?.isEnabled() ?? false;
  },
};
declare global { interface Window { __vrTest: typeof diagnostics } }
window.__vrTest = diagnostics;
const draw = WebGL2RenderingContext.prototype.drawElements;
WebGL2RenderingContext.prototype.drawElements = function (...args) {
  if (diagnostics.session && this.canvas instanceof HTMLCanvasElement && ['decor-canvas','renderCanvas'].includes(this.canvas.id)) diagnostics.draws++;
  return draw.apply(this, args);
};
const request = navigator.xr!.requestSession.bind(navigator.xr);
navigator.xr!.requestSession = async (mode, options) => {
  if (new URLSearchParams(location.search).has('deny-vr')) throw new DOMException('refus de test', 'NotAllowedError');
  const session = await request(mode, options); diagnostics.session = session; diagnostics.sessions++;
  const track: XRFrameRequestCallback = (_time, frame) => {
    const pose = frame.getViewerPose(reference);
    diagnostics.frames++; diagnostics.views = pose?.views.length ?? 0;
    diagnostics.physicalHeight = pose?.transform.position.y ?? diagnostics.physicalHeight;
    if (diagnostics.session) session.requestAnimationFrame(track);
  };
  const reference = await session.requestReferenceSpace('local-floor');
  session.addEventListener('end', () => { diagnostics.session = undefined; }, { once: true });
  session.requestAnimationFrame(track);
  return session;
};
