import { describe, expect, it, vi } from 'vitest';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CameraRegistry } from '../../../src/domain/cameras/cameraRegistry';
import { createCameraPresets } from '../../../src/domain/cameras/cameraPresets';
import { generalFraming, projectionPose, projectionPosition } from '../../../src/domain/projection/projectionFraming';
import { projectionProfiles } from '../../../src/domain/rendering/projectionBudget';
import { createCaptureCameras } from '../../../src/infrastructure/babylon/cameras/createCaptureCameras';
import { createCameraFeed } from '../../../src/infrastructure/babylon/rendering/createCameraFeed';
import { createGeneralView } from '../../../src/infrastructure/babylon/rendering/createGeneralView';
import { createProjectionPreview } from '../../../src/infrastructure/babylon/ui/createProjectionPreview';

const pose = projectionPose(generalFraming());
const signal = () => new AbortController().signal;
const count = (scene: Scene) => ({
  cameras: scene.cameras.length, meshes: scene.meshes.length, textures: scene.textures.length, targets: scene.customRenderTargets.length,
  before: scene.onBeforeRenderObservable.observers.filter((o) => !o._willBeUnregistered).length,
  targetsObservers: scene.onBeforeRenderTargetsRenderObservable.observers.filter((o) => !o._willBeUnregistered).length,
});
function setup() {
  const engine = new NullEngine(); const scene = new Scene(engine);
  new FreeCamera('observer', new Vector3(0, 10, -30), scene);
  return { engine, scene, close: () => { scene.dispose(); engine.dispose(); } };
}

describe('general projection view (NullEngine: assembly and lifecycle only, no pixels)', () => {
  it('adds an unnumbered camera without rig, inputs or registry entry, and no pass before a consumer', () => {
    const { scene, close } = setup();
    try {
      const registry = new CameraRegistry(createCameraPresets()); const rigs = createCaptureCameras(scene, registry);
      const snapshot = registry.snapshot(), meshes = scene.meshes.length, observer = scene.activeCamera;
      const view = createGeneralView(scene, pose);
      expect(view.camera.name).toBe('projection-camera');
      expect([...rigs.rigs.values()].some((rig) => rig.camera === view.camera)).toBe(false);
      expect(Object.keys(view.camera.inputs.attached)).toHaveLength(0);
      expect(view.camera.layerMask).toBe(1);
      expect(view.camera.fovMode).toBe(Camera.FOVMODE_VERTICAL_FIXED);
      expect(scene.meshes.length).toBe(meshes);
      expect(scene.activeCamera).toBe(observer);
      expect(view.texture()).toBeNull();
      expect(view.counters().scenePasses).toBe(0);
      expect(registry.snapshot()).toEqual(snapshot);
      view.dispose(); rigs.dispose();
    } finally { close(); }
  });

  it('applies the validated pose: position, target direction, FOV and clipping', () => {
    const { scene, close } = setup();
    try {
      const framing = generalFraming();
      const view = createGeneralView(scene, pose);
      expect(view.camera.position.asArray().map((v) => +v.toFixed(9))).toEqual(projectionPosition(framing).map((v) => +v.toFixed(9)));
      const forward = view.camera.getDirection(Vector3.Forward());
      const expected = Vector3.FromArray(framing.target).subtract(view.camera.position).normalize();
      expect(Vector3.Dot(forward, expected)).toBeCloseTo(1, 9);
      expect(view.camera.getDirection(Vector3.Right()).y).toBeCloseTo(0, 9);
      expect(view.camera.fov).toBeCloseTo(Math.PI / 3, 12);
      expect([view.camera.minZ, view.camera.maxZ]).toEqual([pose.near, pose.far]);
      expect(() => view.setPose({ ...pose, fovDegrees: Number.NaN })).toThrow('non finie');
      view.dispose();
      expect(() => view.setPose(pose)).toThrow('arrêtée');
    } finally { close(); }
  });

  it('films concert meshes and video surfaces only, through one RTT shared by every lease', () => {
    const { scene, close } = setup();
    try {
      const names = ['concert', 'video-surface', 'panel', 'camera-helper', 'preview-surface'].map((category) => {
        const mesh = CreateBox(category, {}, scene); mesh.metadata = { category }; return mesh.name;
      });
      const view = createGeneralView(scene, pose);
      const seen: unknown[] = []; view.subscribe((texture) => seen.push(texture));
      const preview = view.retain('projection-preview', projectionProfiles.standard, signal());
      const destination = view.retain('projection-destination-1', projectionProfiles.standard, signal());
      expect(destination.texture).toBe(preview.texture);
      expect(scene.customRenderTargets).toEqual([preview.texture]);
      expect(preview.texture?.getSize()).toEqual({ width: 1280, height: 720 });
      const target = scene.customRenderTargets[0];
      expect(target.renderList?.map((mesh) => mesh.name)).toEqual(names.slice(0, 2));
      expect(target.forceLayerMaskCheck).toBe(true);
      expect(view.counters()).toEqual({ scenePasses: 1, copies: 0, presentationDraws: 0, captures: 0, encoders: 0, tracks: 0 });
      expect(() => view.retain('projection-preview', projectionProfiles.standard, signal())).toThrow('dupliqué');
      expect(() => view.retain('other', projectionProfiles.reduced, signal())).toThrow('Un seul profil');
      preview.dispose(); preview.dispose();
      expect(scene.customRenderTargets).toHaveLength(1);
      destination.dispose();
      expect(scene.customRenderTargets).toHaveLength(0);
      expect(view.texture()).toBeNull();
      expect(seen).toEqual([preview.texture, null]);
      view.dispose();
    } finally { close(); }
  });

  it('keeps the general pass after every capture target, even when a capture re-registers later', () => {
    const { scene, close } = setup();
    try {
      const capture = createCameraFeed(scene, new FreeCamera('capture-camera-1', Vector3.Zero(), scene), { width: 512, height: 288 });
      void capture.ready.catch(() => undefined);
      const view = createGeneralView(scene, pose);
      const lease = view.retain('projection-preview', projectionProfiles.standard, signal());
      capture.setRenderingEnabled(false); capture.setRenderingEnabled(true);
      expect(scene.customRenderTargets).toEqual([lease.texture, capture.texture]);
      scene.onBeforeRenderTargetsRenderObservable.notifyObservers(scene);
      expect(scene.customRenderTargets).toEqual([capture.texture, lease.texture]);
      lease.dispose(); capture.dispose(); view.dispose();
    } finally { close(); }
  });

  it('rejects and releases an aborted lease, and recreates the image for a later consumer', async () => {
    const { scene, close } = setup();
    try {
      let created = 0;
      const pending: Array<{ resolve(): void }> = [];
      const view = createGeneralView(scene, pose, (scene, camera, size, include) => {
        created++;
        const feed = createCameraFeed(scene, camera, size, include); void feed.ready.catch(() => undefined);
        const ready = new Promise<void>((resolve) => pending.push({ resolve }));
        return { ...feed, ready };
      });
      const abort = new AbortController();
      const lease = view.retain('projection-preview', projectionProfiles.standard, abort.signal);
      abort.abort();
      await expect(lease.ready).rejects.toThrow('annulée');
      expect(scene.customRenderTargets).toHaveLength(0);
      const next = view.retain('projection-preview', projectionProfiles.reduced, signal());
      expect(created).toBe(2);
      expect(next.texture?.getSize()).toEqual({ width: 640, height: 360 });
      pending.at(-1)!.resolve();
      await expect(next.ready).resolves.toBeUndefined();
      const late = new AbortController(); late.abort();
      await expect(view.retain('late', projectionProfiles.reduced, late.signal).ready).rejects.toThrow('annulée');
      next.dispose(); view.dispose();
    } finally { close(); }
  });

  it('releases every resource once on dispose and on scene disposal', () => {
    const { engine, scene, close } = setup();
    try {
      const baseline = count(scene);
      const view = createGeneralView(scene, pose);
      view.retain('projection-preview', projectionProfiles.standard, signal());
      view.dispose(); view.dispose();
      expect(count(scene)).toEqual(baseline);
      const second = new Scene(engine);
      const other = createGeneralView(second, pose);
      other.retain('projection-preview', projectionProfiles.standard, signal());
      second.dispose();
      expect(other.texture()).toBeNull();
      expect(() => other.retain('x', projectionProfiles.standard, signal())).toThrow('arrêtée');
    } finally { close(); }
  });
});

describe('presentation frames of the general view', () => {
  it('shares one throttled GPU copy between readers, counts it and stops with the last reader', async () => {
    const { scene, close } = setup();
    try {
      let now = 0;
      const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
      const view = createGeneralView(scene, pose);
      const lease = view.retain('projection-destination-1', projectionProfiles.reduced, signal());
      const texture = scene.customRenderTargets[0];
      vi.spyOn(texture, 'isReadyForRendering').mockReturnValue(true);
      const read = vi.spyOn(texture, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(4)));
      const a = vi.fn(), b = vi.fn();
      const stopA = view.readFrames(a, 30), stopB = view.readFrames(b, 30);
      expect(view.counters()).toMatchObject({ scenePasses: 1, copies: 1, presentationDraws: 2 });
      const frame = async (ms: number) => { now = ms; scene.onAfterRenderObservable.notifyObservers(scene); await Promise.resolve(); await Promise.resolve(); };
      for (let i = 0; i <= 60; i++) await frame(i * 1000 / 60);
      // One second at 60 Hz with a 30 Hz profile: one copy every other frame, shared by both readers.
      expect(read.mock.calls.length).toBeGreaterThanOrEqual(30);
      expect(read.mock.calls.length).toBeLessThanOrEqual(31);
      expect(a.mock.calls.length).toBe(read.mock.calls.length);
      expect(b.mock.calls[0][0]).toMatchObject({ width: 640, height: 360, sequence: 1 });
      expect(read.mock.calls[0][2]).toBeInstanceOf(Uint8Array);
      expect(view.presentationStats()).toMatchObject({ readers: 2, framesCopied: read.mock.calls.length });
      expect(() => view.readFrames(vi.fn(), 0)).toThrow('Cadence');
      stopA(); stopB();
      const calls = read.mock.calls.length;
      await frame(2000);
      expect(read.mock.calls.length).toBe(calls);
      expect(view.counters()).toMatchObject({ copies: 0, presentationDraws: 0 });
      lease.dispose(); view.dispose(); clock.mockRestore();
    } finally { close(); }
  });
});

describe('dedicated projection preview', () => {
  it('stays out of every feed, shows only the given texture and cleans once', () => {
    const { scene, close } = setup();
    try {
      const parent = new TransformNode('panel', scene);
      const baseline = count(scene);
      const draw = vi.fn();
      const preview = createProjectionPreview(scene, parent, (scene) => ({ texture: RawTexture.CreateRGBATexture(new Uint8Array([0, 0, 0, 255]), 1, 1, scene), draw }));
      expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({ lines: ['Aperçu général désactivé', 'Local uniquement'] }));
      const label = ['Vue générale · FOV 60°', 'Local uniquement'].join('\n');
      preview.setStatus(label); preview.setStatus(label);
      expect(draw).toHaveBeenCalledTimes(3);
      const own = scene.meshes.filter((mesh) => mesh.name.startsWith('projection-preview'));
      expect(own.length).toBeGreaterThan(0);
      for (const mesh of own) {
        expect(mesh.layerMask).toBe(2);
        expect(['panel', 'preview-surface']).toContain((mesh.metadata as { category: string }).category);
      }
      expect(preview.shown()).toBeNull();
      const view = createGeneralView(scene, pose);
      const lease = view.retain('projection-preview', projectionProfiles.standard, signal());
      preview.show(lease.texture);
      expect((preview.surface.material as StandardMaterial).emissiveTexture).toBe(lease.texture);
      expect(scene.customRenderTargets[0].renderList?.some((mesh) => mesh.name.startsWith('projection-preview'))).toBe(false);
      preview.show(null); expect(preview.shown()).toBeNull();
      lease.dispose(); view.dispose();
      preview.dispose(); preview.dispose();
      expect(count(scene)).toEqual(baseline);
    } finally { close(); }
  });
});
