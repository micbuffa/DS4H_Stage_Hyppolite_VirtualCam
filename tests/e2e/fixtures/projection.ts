import { EngineStore } from '@babylonjs/core/Engines/engineStore';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Viewport } from '@babylonjs/core/Maths/math.viewport';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import type { Material } from '@babylonjs/core/Materials/material';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createBabylonRuntime } from '../../../src/infrastructure/babylon/engine/createBabylonRuntime';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import type { ProjectionDiagnostics } from '../../../src/infrastructure/babylon/engine/createBabylonRuntime';

// Test-only simulation of the Window Management API (?wm=prompt|granted|denied|none|absent) and of a
// blocked window (?blocked). It replaces browser capabilities, never the application code paths.
const params = new URLSearchParams(location.search);
const wm = params.get('wm');
const managed = window as unknown as Record<string, unknown>;
type Screen = { label: string; isPrimary: boolean; availLeft: number; availTop: number; availWidth: number; availHeight: number };
const current: Screen = { label: 'Intégré', isPrimary: true, availLeft: 0, availTop: 0, availWidth: 1280, availHeight: 720 };
const external: Screen = { label: 'Écran test', isPrimary: false, availLeft: 1280, availTop: 0, availWidth: 1920, availHeight: 1080 };
const details = Object.assign(new EventTarget(), { screens: wm === 'none' ? [current] : [current, external], currentScreen: current });
if (wm === 'absent') delete managed.getScreenDetails;
else if (wm) {
  let state = wm === 'none' ? 'granted' : wm;
  managed.getScreenDetails = async () => {
    if (state === 'denied') throw new DOMException('Refus simulé.', 'NotAllowedError');
    state = 'granted';
    return details;
  };
  const query = navigator.permissions.query.bind(navigator.permissions);
  navigator.permissions.query = (async (descriptor: PermissionDescriptor) => descriptor.name === ('window-management' as PermissionName) ? { state } : query(descriptor)) as typeof navigator.permissions.query;
}
const opened: string[] = [];
const nativeOpen = window.open.bind(window);
window.open = (url?: string | URL, target?: string, features?: string) => { opened.push(features ?? ''); return params.has('blocked') ? null : nativeOpen(url, target, features); };

const canvas = document.querySelector('canvas')!;
// Receiver mode (T23): local service started by Playwright on a test port (?receiver=…).
const receiverService = params.get('receiver');
let diagnostics: ProjectionDiagnostics | null = null;
const runtime = createBabylonRuntime(canvas, { count: 100, seed: 2026 }, { sideBoards: true, ...(receiverService ? { receiverService } : {}), onDiagnostics: (value) => { diagnostics = value; } });
// T24: real WebGL context loss and restoration (WEBGL_lose_context), and a simulated hidden tab
// (document.hidden overridden; the browser keeps rendering, only the application's reaction is tested).
const lose = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context') ?? null;
runtime.resize(Math.min(devicePixelRatio, 1.5));
runtime.start();
const scene = EngineStore.Instances.at(-1)!.scenes[0];
const general = () => scene.customRenderTargets.find((target) => target.name === 'feed-projection-camera') as RenderTargetTexture | undefined;
let outOfOrder = 0, checkedFrames = 0;
// Registered after the runtime: runs after its ordering observer, right before targets are drawn.
scene.onBeforeRenderTargetsRenderObservable.add(() => {
  const texture = general();
  if (!texture) return;
  checkedFrames++;
  if (scene.customRenderTargets.at(-1) !== texture) outOfOrder++;
});
const mesh = (name: string) => scene.getMeshByName(name) as AbstractMesh;
const markers = new Map<AbstractMesh, Material | null>();
const marker = (name: string, color: Color3) => {
  const material = new StandardMaterial(`marker-${name}`, scene);
  material.disableLighting = true; material.emissiveColor = color; material.diffuseColor = Color3.Black();
  return material;
};
const frames = (count: number) => new Promise<void>((resolve) => {
  let seen = 0;
  const observer = scene.onAfterRenderObservable.add(() => { if (++seen >= count) { scene.onAfterRenderObservable.remove(observer); resolve(); } });
});

// T25: common visual event for the end-to-end latency (screen 1 turns magenta) and frame-time measures.
let latencyMarker: { mesh: AbstractMesh; material: Material | null } | null = null;
const clock = () => performance.timeOrigin + performance.now();
const rigOrigin = (id: number) => scene.getCameraByName(`capture-camera-${id}`)!.parent!.computeWorldMatrix(true).getTranslation();
Object.assign(window, {
  rigPosition: (id: number) => rigOrigin(id).asArray(),
  rigAxis(id: number) {
    const engine = scene.getEngine(), camera = scene.activeCamera!, origin = rigOrigin(id);
    const scale = canvas.clientWidth / engine.getRenderWidth();
    return [origin, origin.add(new Vector3(1, 0, 0))].map((point) => {
      const projected = Vector3.Project(point, Matrix.Identity(), camera.getViewMatrix().multiply(camera.getProjectionMatrix()), camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
      return { x: projected.x * scale, y: projected.y * scale };
    });
  },
  /** Turns screen 1 magenta (or back); returns the absolute time of the change (same machine clock). */
  setLatencyMarker(on: boolean) {
    const target = mesh('screen-1-surface');
    if (on && !latencyMarker) { latencyMarker = { mesh: target, material: target.material }; target.material = marker('latency', new Color3(1, 0, 1)); }
    if (!on && latencyMarker) { target.material?.dispose(); target.material = latencyMarker.material; latencyMarker = null; }
    return clock();
  },
  /** Screen 1 centre in the general image, normalised (0…1, top-down). */
  latencyPoint() {
    const texture = general();
    if (!texture) throw new Error('Vue générale absente.');
    const camera = texture.activeCamera!, { width, height } = texture.getSize();
    const point = Vector3.Project(mesh('screen-1-surface').getBoundingInfo().boundingBox.centerWorld, Matrix.Identity(), camera.getViewMatrix().multiply(camera.getProjectionMatrix()), new Viewport(0, 0, width, height));
    return { u: point.x / width, v: point.y / height };
  },
  clockSkew: () => clock() - Date.now(),
  /** T25 diagnosis: average CPU time per BabylonJS phase over `count` frames (instrumentation counters). */
  async frameBreakdown(count: number) {
    const engine = scene.getEngine(), i = new SceneInstrumentation(scene);
    i.captureFrameTime = true; i.captureRenderTime = true; i.captureRenderTargetsRenderTime = true; i.captureActiveMeshesEvaluationTime = true;
    i.captureAnimationsTime = true; i.captureInterFrameTime = true; i.captureCameraRenderTime = true;
    const counters = { frame: i.frameTimeCounter, render: i.renderTimeCounter, renderTargets: i.renderTargetsRenderTimeCounter, activeMeshes: i.activeMeshesEvaluationTimeCounter, animations: i.animationsTimeCounter, interFrame: i.interFrameTimeCounter, cameraRender: i.cameraRenderTimeCounter, drawCalls: i.drawCallsCounter };
    const sums: Record<string, number> = {};
    let frames = 0;
    await new Promise<void>((resolve) => {
      const observer = engine.onEndFrameObservable.add(() => {
        for (const [key, counter] of Object.entries(counters)) sums[key] = (sums[key] ?? 0) + counter.current;
        if (++frames >= count) { engine.onEndFrameObservable.remove(observer); resolve(); }
      });
    });
    i.dispose();
    return {
      ...Object.fromEntries(Object.entries(sums).map(([key, value]) => [key, value / frames])),
      meshes: scene.meshes.length, activeMeshes: scene.getActiveMeshes().length, skeletons: scene.skeletons.length, animatables: scene.animatables.length,
      lights: scene.lights.length, shadowGenerators: scene.lights.filter((light) => light.getShadowGenerator()).length,
      beforeRenderObservers: scene.onBeforeRenderObservable.observers.length, targets: scene.customRenderTargets.map((target) => target.name),
    };
  },
  /** T25 leak check: BabylonJS resources and observers of the scene and engine. */
  resourceCounts() {
    const live = (observable: { observers: { _willBeUnregistered: boolean }[] }) => observable.observers.filter((entry) => !entry._willBeUnregistered).length;
    return {
      materials: scene.materials.length, textures: scene.textures.length, cameras: scene.cameras.length, meshes: scene.meshes.length,
      targets: scene.customRenderTargets.length, effects: Object.keys((scene.getEngine() as unknown as { _compiledEffects: object })._compiledEffects ?? {}).length,
      beforeRender: live(scene.onBeforeRenderObservable), afterRender: live(scene.onAfterRenderObservable),
      beforeTargets: live(scene.onBeforeRenderTargetsRenderObservable), endFrame: live(scene.getEngine().onEndFrameObservable),
    };
  },
  /** Régie frame times over `seconds`, like the T11 protocol (onEndFrame, tab visible). */
  async measureFrames(seconds: number) {
    const engine = scene.getEngine();
    const instrumentation = new SceneInstrumentation(scene);
    instrumentation.captureFrameTime = true; instrumentation.captureRenderTime = true;
    const frames: number[] = [];
    let previous = performance.now(), drawCalls = 0, cpuFrameMs = 0, cpuRenderMs = 0, maxTargets = 0, peakTargets: string[] = [];
    const start = previous;
    await new Promise<void>((resolve, reject) => {
      const frame = engine.onEndFrameObservable.add(() => {
        const now = performance.now();
        if (document.hidden) { engine.onEndFrameObservable.remove(frame); reject(new Error('Onglet masqué pendant la mesure.')); return; }
        frames.push(now - previous); previous = now;
        // Peak of simultaneous render passes: captures, effect compositions, monitor and general image.
        const active = scene.customRenderTargets;
        if (active.length > maxTargets) { maxTargets = active.length; peakTargets = active.map((target) => target.name); }
        drawCalls += instrumentation.drawCallsCounter.current; cpuFrameMs += instrumentation.frameTimeCounter.current; cpuRenderMs += instrumentation.renderTimeCounter.current;
        if (now - start >= seconds * 1000) { engine.onEndFrameObservable.remove(frame); resolve(); }
      });
    });
    instrumentation.dispose();
    const sorted = [...frames].sort((a, b) => a - b), averageMs = (previous - start) / frames.length;
    const context = canvas.getContext('webgl2')!, debug = context.getExtension('WEBGL_debug_renderer_info');
    return {
      averageMs, fps: 1000 / averageMs, p95Ms: sorted[Math.ceil(frames.length * 0.95) - 1], samples: frames.length,
      // CPU side of the frame (BabylonJS instrumentation): close to averageMs means CPU-bound.
      drawCalls: drawCalls / frames.length, cpuFrameMs: cpuFrameMs / frames.length, cpuRenderMs: cpuRenderMs / frames.length, meshes: scene.meshes.length,
      renderWidth: engine.getRenderWidth(), renderHeight: engine.getRenderHeight(), dpr: devicePixelRatio,
      targets: scene.customRenderTargets.map((target) => ({ name: target.name, ...target.getSize() })), maxTargets, peakTargets,
      gpu: debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : context.getParameter(context.RENDERER),
    };
  },
  projectionMeasures: () => diagnostics!.measures(),
  encodingStats: () => diagnostics!.encoding(),
  loseContext() { if (!lose) throw new Error('WEBGL_lose_context indisponible.'); lose.loseContext(); },
  restoreContext() { lose!.restoreContext(); },
  setHidden(hidden: boolean) {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => hidden ? 'hidden' : 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  },
  openedFeatures: () => [...opened],
  removeExternalScreen() { details.screens = [current]; details.dispatchEvent(new Event('screenschange')); },
  restoreExternalScreen() { details.screens = [current, external]; details.dispatchEvent(new Event('screenschange')); },
  projectionCamera() {
    const camera = scene.getCameraByName('projection-camera')!;
    return { position: camera.position.asArray(), fov: camera.fov * 180 / Math.PI };
  },
  /** World pose of a camera (projection or capture), to check the projection shows what a capture camera sees. */
  cameraPose(name: string) {
    const camera = scene.getCameraByName(name)!;
    camera.computeWorldMatrix();
    return { position: camera.globalPosition.asArray(), forward: camera.getForwardRay(1).direction.asArray(), fov: camera.fov * 180 / Math.PI };
  },
  captureCameras() { return scene.cameras.filter((entry) => entry.name.startsWith('capture-camera-')).map((entry) => [...entry.position.asArray(), ...(entry.absoluteRotation?.asArray() ?? [])]); },
  /** CSS position, in the observation view, of the centre of a mesh (right-click tests). */
  meshPoint(name: string) {
    const engine = scene.getEngine(), camera = scene.activeCamera!;
    const center = mesh(name).getBoundingInfo().boundingBox.centerWorld;
    const point = Vector3.Project(center, Matrix.Identity(), camera.getViewMatrix().multiply(camera.getProjectionMatrix()), camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
    const scale = canvas.clientWidth / engine.getRenderWidth();
    return { x: point.x * scale, y: point.y * scale };
  },
  /** CSS position, in the observation view, of a world point (right click on the ground). */
  worldPoint(x: number, y: number, z: number) {
    const engine = scene.getEngine(), camera = scene.activeCamera!;
    const point = Vector3.Project(new Vector3(x, y, z), Matrix.Identity(), camera.getViewMatrix().multiply(camera.getProjectionMatrix()), camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
    const scale = canvas.clientWidth / engine.getRenderWidth();
    return { x: point.x * scale, y: point.y * scale };
  },
  hasMesh: (name: string) => !!scene.getMeshByName(name),
  previewPoint() {
    const engine = scene.getEngine(), camera = scene.activeCamera!;
    const center = mesh('projection-preview-surface').getBoundingInfo().boundingBox.centerWorld;
    const point = Vector3.Project(center, Matrix.Identity(), camera.getViewMatrix().multiply(camera.getProjectionMatrix()), camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
    const scale = canvas.clientWidth / engine.getRenderWidth();
    return { x: point.x * scale, y: point.y * scale };
  },
  generalStatus() {
    const texture = general();
    const camera = texture?.activeCamera as Camera | undefined;
    const preview = mesh('projection-preview-surface');
    const categories = [...new Set((texture?.renderList ?? []).map((item) => (item.metadata as { category?: string } | null)?.category ?? 'none'))].sort();
    const projection = camera?.getProjectionMatrix(true);
    return {
      general: !!texture, last: !!texture && scene.customRenderTargets.at(-1) === texture,
      targets: scene.customRenderTargets.map((target) => target.name), categories,
      size: texture?.getSize() ?? null, aspect: projection ? projection.m[5] / projection.m[0] : null,
      previewShows: !!texture && (preview.material as StandardMaterial).emissiveTexture === texture,
      cameras: scene.cameras.map((entry) => entry.name), observer: scene.activeCamera?.position.asArray(),
      layerMask: camera?.layerMask ?? null, outOfOrder, checkedFrames,
    };
  },
  paintMarkers() {
    for (const [name, color] of [['screen-1-surface', new Color3(1, 0, 1)], ['screen-3-surface', new Color3(0, 1, 1)]] as const) {
      const target = mesh(name); markers.set(target, target.material); target.material = marker(name, color);
    }
    // Régie-like planes in the middle of the general frame: they must never be drawn in it.
    const camera = general()!.activeCamera!;
    const target = camera.getForwardRay(1).direction.scale(12).add(camera.globalPosition);
    for (const [category, offset] of [['panel', -2], ['camera-helper', 2]] as const) {
      const plane = CreatePlane(`excluded-${category}`, { width: 3, height: 2 }, scene);
      plane.position.copyFrom(target.add(new Vector3(offset, 0, 0))); plane.lookAt(camera.globalPosition); plane.rotate(Vector3.Up(), Math.PI);
      plane.metadata = { category }; plane.layerMask = category === 'panel' ? 2 : 1; plane.material = marker(category, new Color3(0, 1, 0));
      markers.set(plane, null);
    }
  },
  restoreMarkers() {
    for (const [target, material] of markers) { target.material?.dispose(); if (target.name.startsWith('excluded-')) target.dispose(); else target.material = material; }
    markers.clear();
  },
  async generalSamples() {
    const texture = general();
    if (!texture) throw new Error('Vue générale absente.');
    const { width, height } = texture.getSize();
    await frames(3);
    const pixels = await texture.readPixels();
    if (!pixels) throw new Error('Lecture GPU indisponible.');
    const bytes = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
    const camera = texture.activeCamera!;
    const transform = camera.getViewMatrix().multiply(camera.getProjectionMatrix());
    const at = (name: string) => {
      const center = mesh(name).getBoundingInfo().boundingBox.centerWorld;
      const point = Vector3.Project(center, Matrix.Identity(), transform, new Viewport(0, 0, width, height));
      const x = Math.round(point.x), y = Math.round(point.y);
      const inside = x >= 0 && x < width && y >= 0 && y < height && point.z > 0 && point.z < 1;
      const offset = ((height - 1 - y) * width + x) * 4;
      return { inside, x, y, color: inside ? [...bytes.slice(offset, offset + 4)] : null };
    };
    const image = document.createElement('canvas'); image.width = width; image.height = height;
    const context = image.getContext('2d')!; const data = context.createImageData(width, height);
    for (let row = 0; row < height; row++) data.data.set(bytes.subarray((height - 1 - row) * width * 4, (height - row) * width * 4), row * width * 4);
    context.putImageData(data, 0, 0);
    const optional = (name: string) => scene.getMeshByName(name) ? at(name) : null;
    return { screen1: at('screen-1-surface'), screen3: at('screen-3-surface'), panel: optional('excluded-panel'), helper: optional('excluded-camera-helper'), png: image.toDataURL('image/png') };
  },
});
// Screens added by other code (16 December 2026): the test plays that code, which only knows the metadata mark.
let addedRoot: TransformNode | null = null;
Object.assign(window, {
  addExternalConcertScreen(name?: string) {
    const root = new TransformNode('added-screen', scene); root.position.set(0, 14.6, 16);
    const frame = CreateBox('added-screen-frame', { width: 6.9, height: 4.1, depth: 0.45 }, scene);
    frame.parent = root; frame.metadata = { category: 'concert' }; frame.isPickable = false;
    const surface = CreatePlane('added-screen-surface', { width: 6.4, height: 3.6 }, scene);
    surface.parent = root; surface.position.z = -0.24; surface.isPickable = false;
    surface.metadata = { category: 'video-surface', ...(name ? { screenName: name } : {}) };
    addedRoot = root;
  },
  removeExternalConcertScreen() { addedRoot?.dispose(); addedRoot = null; },
  addedScreenTexture: () => ((scene.getMeshByName('added-screen-surface')?.material as StandardMaterial | undefined)?.emissiveTexture?.name ?? null),
});
runtime.whenReady().then(() => { document.body.dataset.ready = 'true'; }, (error: unknown) => { document.body.dataset.error = String(error); });
window.addEventListener('pagehide', () => runtime.dispose(), { once: true });
