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
import { createBabylonRuntime } from '../../../src/infrastructure/babylon/engine/createBabylonRuntime';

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
const runtime = createBabylonRuntime(canvas, { count: 100, seed: 2026 });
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

Object.assign(window, {
  openedFeatures: () => [...opened],
  removeExternalScreen() { details.screens = [current]; details.dispatchEvent(new Event('screenschange')); },
  restoreExternalScreen() { details.screens = [current, external]; details.dispatchEvent(new Event('screenschange')); },
  projectionCamera() {
    const camera = scene.getCameraByName('projection-camera')!;
    return { position: camera.position.asArray(), fov: camera.fov * 180 / Math.PI };
  },
  captureCameras() { return scene.cameras.filter((entry) => entry.name.startsWith('capture-camera-')).map((entry) => [...entry.position.asArray(), ...(entry.absoluteRotation?.asArray() ?? [])]); },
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
runtime.whenReady().then(() => { document.body.dataset.ready = 'true'; }, (error: unknown) => { document.body.dataset.error = String(error); });
window.addEventListener('pagehide', () => runtime.dispose(), { once: true });
