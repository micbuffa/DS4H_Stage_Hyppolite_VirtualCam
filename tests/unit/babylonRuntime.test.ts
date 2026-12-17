vi.mock('../../src/infrastructure/babylon/ui/attachFeedQuality', () => ({ attachFeedQuality: () => vi.fn() }));
vi.mock('../../src/infrastructure/babylon/engine/attachConcertShow', () => ({ attachConcertShow: () => ({ clock: undefined, dispose: vi.fn() }) }));
import { beforeEach, expect, it, vi } from 'vitest';

const { addedScreens, cameraPreview, engine, scene, disposeVr, disposeConcert, detachProjectionControls, detachProjectionMenu, detachPanelOverlay, detachHelpDismiss, detachScreens, detachKeyboard, detachCameraControls, disposeCameras, disposeFeed, generalView, projectionPreview } = vi.hoisted(() => ({
  cameraPreview: { setCamera: vi.fn(), track: vi.fn(), visible: () => false, dispose: vi.fn() },
  addedScreens: { dispose: vi.fn() },
  disposeVr:vi.fn(),disposeConcert:vi.fn(),
  detachProjectionControls: vi.fn(),
  detachProjectionMenu: vi.fn(),
  detachPanelOverlay: vi.fn(),
  detachHelpDismiss: vi.fn(),
  detachScreens: vi.fn(),
  generalView: { setPose: vi.fn(), retain: vi.fn(), counters: vi.fn(), texture: () => null, subscribe: () => () => undefined, dispose: vi.fn() },
  projectionPreview: { show: vi.fn(), setStatus: vi.fn(), dispose: vi.fn(), root: { setEnabled: vi.fn() } },
  detachKeyboard: vi.fn(),
  detachCameraControls: vi.fn(),
  disposeCameras: vi.fn(),
  disposeFeed: vi.fn(),
  engine: {
    webGLVersion: 2,
    runRenderLoop: vi.fn(), stopRenderLoop: vi.fn(),
    setHardwareScalingLevel: vi.fn(), resize: vi.fn(), dispose: vi.fn(),
    onContextLostObservable: { add: vi.fn(() => ({})), remove: vi.fn() },
    onContextRestoredObservable: { add: vi.fn(() => ({})), remove: vi.fn() },
  },
  scene: {
    activeCamera: { attachControl: vi.fn(), detachControl: vi.fn() },
    render: vi.fn(), dispose: vi.fn(),
    onBeforeRenderObservable: { add: vi.fn(() => ({})), remove: vi.fn() },
  },
}));
vi.mock('../../src/infrastructure/babylon/interaction/attachObserverKeyboard', () => ({ attachObserverKeyboard: () => detachKeyboard }));
vi.mock('../../src/infrastructure/babylon/engine/watchSceneReadiness', () => ({ watchSceneReadiness: () => ({ ready: Promise.resolve(), dispose: vi.fn() }) }));
vi.mock('../../src/infrastructure/babylon/cameras/createCaptureCameras', () => ({ createCaptureCameras: () => ({ dispose: disposeCameras, rigs: new Map([[1, { camera: {} }]]) }) }));
vi.mock('../../src/infrastructure/babylon/interaction/attachCameraControls', () => ({ attachCameraControls: () => detachCameraControls }));
vi.mock('../../src/infrastructure/babylon/rendering/createRoutingRenderer', () => ({ createRoutingRenderer: () => ({ createTransitionDriver: () => undefined, prepare: vi.fn().mockResolvedValue({ commit: async () => undefined, complete: vi.fn(), rollback: vi.fn() }), dispose: disposeFeed }) }));
vi.mock('../../src/infrastructure/babylon/ui/attachRoutingControls', () => ({ attachRoutingControls: () => vi.fn() }));
vi.mock('../../src/infrastructure/babylon/interaction/createCameraGizmos', () => ({ createCameraGizmos: () => ({ dispose: vi.fn() }) }));
vi.mock('../../src/infrastructure/babylon/ui/attachEditingControls', () => ({ attachEditingControls: () => vi.fn() }));
vi.mock('../../src/infrastructure/babylon/ui/createDirectorPanel', () => ({ createDirectorPanel: () => ({ render: vi.fn(), dispose: vi.fn() }) }));
vi.mock('../../src/infrastructure/babylon/ui/createPreviewMonitor', () => ({ createPreviewMonitor: () => ({ root: { setEnabled: vi.fn() }, show: vi.fn(), present: async () => undefined, prepare: vi.fn(), setStatus: vi.fn(), dispose: vi.fn() }) }));
vi.mock('../../src/infrastructure/babylon/rendering/createGeneralView', () => ({ createGeneralView: () => generalView }));
vi.mock('../../src/infrastructure/babylon/ui/createProjectionPreview', () => ({ createProjectionPreview: () => projectionPreview }));
vi.mock('../../src/infrastructure/babylon/interaction/attachProjectionControls', () => ({ attachProjectionControls: () => detachProjectionControls }));
vi.mock('../../src/infrastructure/browser/projection/attachProjectionButtons', () => ({ attachProjectionButtons: () => vi.fn() }));
vi.mock('../../src/infrastructure/babylon/interaction/attachSceneContextMenu', () => ({ attachSceneContextMenu: () => detachProjectionMenu }));
vi.mock('../../src/infrastructure/babylon/interaction/attachPanelOverlay', () => ({ attachPanelOverlay: () => detachPanelOverlay }));
vi.mock('../../src/infrastructure/browser/attachHelpDismiss', () => ({ attachHelpDismiss: () => detachHelpDismiss }));
vi.mock('../../src/infrastructure/browser/projection/createDisplayPort', () => ({ createDisplayPort: () => ({ capabilities: async () => ({ windowManagement: 'unsupported', externalScreens: null, fullscreen: false }), requestPermission: vi.fn(), screens: async () => [], placement: () => null, screenIds: () => [], onScreensChange: () => detachScreens }) }));
vi.mock('../../src/infrastructure/browser/projection/createWindowDestination', () => ({ createWindowDestination: (kind: string) => ({ kind, open: vi.fn() }) }));
vi.mock('../../src/infrastructure/babylon/ui/panelReadout', () => ({ panelReadout: vi.fn() }));
vi.mock('../../src/infrastructure/babylon/ui/createCameraPreview', () => ({ createCameraPreview: () => cameraPreview }));
vi.mock('../../src/infrastructure/babylon/engine/attachAddedScreens', () => ({ attachAddedScreens: () => addedScreens }));
vi.mock('../../src/infrastructure/babylon/interaction/attachPanelPicking', () => ({ attachPanelPicking: () => vi.fn() }));
vi.mock('@babylonjs/core/Engines/engine', () => ({ Engine: class { constructor() { return engine; } } }));
vi.mock('../../src/infrastructure/babylon/engine/createObservationScene', () => ({ createConcertScene: () => ({ scene,observer:scene.activeCamera,roots:[],dispose:disposeConcert,screens: { screens: [{ definition: { id: 1 } }] } }) }));
vi.mock('../../src/infrastructure/babylon/xr/createDecorVR',()=>({createDecorVR:()=>({session:{dispose:disposeVr},syncNavigation:vi.fn()})}));
import { createBabylonRuntime } from '../../src/infrastructure/babylon/engine/createBabylonRuntime';

beforeEach(() => { vi.clearAllMocks(); engine.webGLVersion = 2; });

it('stops the same render callback, detaches controls and disposes owned resources once', async () => {
  const ownerDocument = { getElementById: () => null, hidden: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  const runtime = createBabylonRuntime({ ownerDocument } as unknown as HTMLCanvasElement);
  runtime.start();
  runtime.start();
  const render = engine.runRenderLoop.mock.calls[0][0] as () => void;
  render();
  expect(scene.render).toHaveBeenCalledOnce();
  await runtime.whenReady();
  runtime.setConcertEditing(true);render();expect(scene.render).toHaveBeenCalledOnce();
  runtime.setConcertEditing(false);render();expect(scene.render).toHaveBeenCalledTimes(2);
  runtime.resize(1.5);
  expect(engine.setHardwareScalingLevel).toHaveBeenCalledWith(1 / 1.5);
  expect(engine.resize).toHaveBeenCalledOnce();
  runtime.dispose();
  runtime.dispose();
  runtime.start();
  runtime.resize(1);
  expect(engine.runRenderLoop).toHaveBeenCalledOnce();
  expect(engine.stopRenderLoop).toHaveBeenCalledExactlyOnceWith(render);
  expect(detachKeyboard).toHaveBeenCalledOnce();
  expect(detachCameraControls).toHaveBeenCalledOnce();
  expect(disposeCameras).toHaveBeenCalledOnce();
  expect(disposeVr).toHaveBeenCalledOnce();expect(disposeConcert).toHaveBeenCalledOnce();
  expect(disposeFeed).toHaveBeenCalledOnce();
  expect(generalView.dispose).toHaveBeenCalledOnce();
  expect(cameraPreview.dispose).toHaveBeenCalledOnce();
  expect(addedScreens.dispose).toHaveBeenCalledOnce();
  expect(detachProjectionControls).toHaveBeenCalledOnce();
  expect(detachProjectionMenu).toHaveBeenCalledOnce();
  expect(detachPanelOverlay).toHaveBeenCalledOnce();
  expect(detachHelpDismiss).toHaveBeenCalledOnce();
  expect(detachScreens).toHaveBeenCalledOnce();
  expect(scene.onBeforeRenderObservable.remove).toHaveBeenCalledOnce();
  expect(projectionPreview.dispose).toHaveBeenCalledOnce();
  // The two side boards are hidden in the application.
  expect(projectionPreview.root.setEnabled).toHaveBeenCalledExactlyOnceWith(false);
  expect(generalView.setPose).toHaveBeenCalledOnce();
  expect(scene.activeCamera.detachControl).toHaveBeenCalledOnce();
  expect(scene.dispose).toHaveBeenCalledOnce();
  expect(engine.dispose).toHaveBeenCalledOnce();
  expect(engine.resize).toHaveBeenCalledOnce();
  // T24: GPU context and tab visibility observers are released with the runtime.
  expect(engine.onContextLostObservable.remove).toHaveBeenCalledOnce();
  expect(engine.onContextRestoredObservable.remove).toHaveBeenCalledOnce();
  expect(ownerDocument.removeEventListener).toHaveBeenCalledExactlyOnceWith('visibilitychange', ownerDocument.addEventListener.mock.calls.find((call) => call[0] === 'visibilitychange')?.[1]);
});

it('rejects WebGL1 and releases the allocated engine', () => {
  engine.webGLVersion = 1;
  expect(() => createBabylonRuntime({ ownerDocument: { getElementById: () => null } } as unknown as HTMLCanvasElement)).toThrow('WebGL2');
  expect(engine.dispose).toHaveBeenCalledOnce();
});
