import { XRDevice, metaQuest3 } from 'iwer';

// Test entry point only: the production atelier never installs an emulator.
const device = new XRDevice(metaQuest3, { stereoEnabled: true, ipd: .064 });
device.installRuntime({ forceInstall: true, polyfillLayers: false });
device.position.set(0, 1.65, 0);
device.controllers.right!.position.set(0, 1.55, -.3);
device.controllers.right!.quaternion.set(0, 0, 0, 1);
device.controllers.left!.position.set(-.3, 1.4, -.4);
const diagnostics = { device, sessions: 0, frames: 0, views: 0, draws: 0, session: undefined as XRSession | undefined };
declare global { interface Window { __vrTest: typeof diagnostics } }
window.__vrTest = diagnostics;
const draw = WebGL2RenderingContext.prototype.drawElements;
WebGL2RenderingContext.prototype.drawElements = function (...args) {
  if (diagnostics.session && this.canvas instanceof HTMLCanvasElement && this.canvas.id === 'decor-canvas') diagnostics.draws++;
  return draw.apply(this, args);
};
const request = navigator.xr!.requestSession.bind(navigator.xr);
navigator.xr!.requestSession = async (mode, options) => {
  if (new URLSearchParams(location.search).has('deny-vr')) throw new DOMException('refus de test', 'NotAllowedError');
  const session = await request(mode, options); diagnostics.session = session; diagnostics.sessions++;
  const track: XRFrameRequestCallback = (_time, frame) => {
    diagnostics.frames++; diagnostics.views = frame.getViewerPose(reference)?.views.length ?? 0;
    if (diagnostics.session) session.requestAnimationFrame(track);
  };
  const reference = await session.requestReferenceSpace('local-floor');
  session.addEventListener('end', () => { diagnostics.session = undefined; }, { once: true });
  session.requestAnimationFrame(track);
  return session;
};
await import('../../../src/decors');
