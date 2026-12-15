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
      const shared = preview.texture;
      expect(destination.texture).toBe(shared);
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
      expect(seen).toEqual([shared, null]);
      expect(preview.texture).toBeNull();
      expect(view.allocations()).toEqual({ created: 1, released: 1, live: 0, profile: null });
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

describe('projection profile rebuild and recovery (T24)', () => {
  /** Feeds whose readiness is decided by the test; sizes record each allocation. */
  function controlled(scene: Scene) {
    const pending: Array<{ size: { width: number; height: number }; resolve(): void; reject(error: Error): void }> = [];
    const view = createGeneralView(scene, pose, (target, camera, size, include) => {
      const feed = createCameraFeed(target, camera, size, include); void feed.ready.catch(() => undefined);
      const ready = new Promise<void>((resolve, reject) => pending.push({ size: size!, resolve, reject }));
      void ready.catch(() => undefined);
      return { ...feed, ready };
    });
    return { view, pending };
  }
  const sizes = (scene: Scene) => scene.customRenderTargets.map((target) => target.getSize());

  it('rebuilds the single pass at the new profile (break before make) and leases follow it', async () => {
    const { scene, close } = setup();
    try {
      const { view, pending } = controlled(scene);
      const preview = view.retain('projection-preview', projectionProfiles.standard, signal());
      pending[0].resolve(); await preview.ready;
      const seen: unknown[] = []; view.subscribe((texture) => seen.push(texture));
      const result = view.reconfigure(projectionProfiles.reduced, signal());
      // Never two general passes: the capture budget is not exceeded during the change.
      expect(sizes(scene)).toEqual([{ width: 640, height: 360 }]);
      expect(view.counters().scenePasses).toBe(1);
      pending[1].resolve();
      await expect(result).resolves.toEqual({ ok: true });
      expect(preview.texture).toBe(scene.customRenderTargets[0]);
      expect(seen).toEqual([null, scene.customRenderTargets[0]]);
      expect(view.allocations()).toEqual({ created: 2, released: 1, live: 1, profile: projectionProfiles.reduced });
      expect(() => view.retain('other', projectionProfiles.standard, signal())).toThrow('Un seul profil');
      await expect(view.reconfigure(projectionProfiles.reduced, signal())).resolves.toEqual({ ok: true });
      expect(view.allocations().created).toBe(2);
      preview.dispose();
      expect(view.allocations()).toMatchObject({ live: 0, profile: null });
      // Without consumer, nothing is rebuilt: the next lease uses its own profile.
      await expect(view.reconfigure(projectionProfiles.standard, signal())).resolves.toEqual({ ok: true });
      expect(scene.customRenderTargets).toHaveLength(0);
      view.dispose();
    } finally { close(); }
  });

  it('restores the previous profile after a failed or cancelled rebuild', async () => {
    const { scene, close } = setup();
    try {
      const { view, pending } = controlled(scene);
      const lease = view.retain('projection-destination-1', projectionProfiles.standard, signal());
      pending[0].resolve(); await lease.ready;
      const failed = view.reconfigure(projectionProfiles.reduced, signal());
      pending[1].reject(new Error('Shader refusé.'));
      await vi.waitFor(() => expect(pending).toHaveLength(3));
      expect(pending[2].size).toEqual({ width: 1280, height: 720 });
      pending[2].resolve();
      await expect(failed).resolves.toEqual({ ok: false, reason: 'Shader refusé.', restored: true });
      expect(sizes(scene)).toEqual([{ width: 1280, height: 720 }]);

      const abort = new AbortController();
      const cancelled = view.reconfigure(projectionProfiles.reduced, abort.signal);
      abort.abort();
      await vi.waitFor(() => expect(pending).toHaveLength(5));
      pending[4].resolve();
      await expect(cancelled).resolves.toEqual({ ok: false, reason: 'Changement de profil annulé.', restored: true });
      expect(view.allocations()).toEqual({ created: 5, released: 4, live: 1, profile: projectionProfiles.standard });
      lease.dispose(); view.dispose();
    } finally { close(); }
  });

  it('reports an unrestored image when the previous profile fails too, leaving no pass behind', async () => {
    const { scene, close } = setup();
    try {
      const { view, pending } = controlled(scene);
      const lease = view.retain('projection-preview', projectionProfiles.standard, signal());
      pending[0].resolve(); await lease.ready;
      const result = view.reconfigure(projectionProfiles.reduced, signal());
      pending[1].reject(new Error('Mémoire graphique insuffisante.'));
      await vi.waitFor(() => expect(pending).toHaveLength(3));
      pending[2].reject(new Error('Contexte perdu.'));
      await expect(result).resolves.toEqual({ ok: false, reason: 'Mémoire graphique insuffisante.', restored: false });
      expect(scene.customRenderTargets).toHaveLength(0);
      expect(view.allocations()).toMatchObject({ created: 3, released: 3, live: 0 });
      lease.dispose(); view.dispose();
    } finally { close(); }
  });

  it('waits for two rendered frames of a ready general image before reporting a valid image again', async () => {
    const { scene, close } = setup();
    try {
      const view = createGeneralView(scene, pose);
      const lease = view.retain('projection-preview', projectionProfiles.reduced, signal());
      const texture = scene.customRenderTargets[0];
      const ready = vi.spyOn(texture, 'isReadyForRendering').mockReturnValue(false);
      const observers = scene.onAfterRenderObservable.observers.length;
      let valid = false;
      void view.nextImage(signal()).then(() => { valid = true; });
      const frame = async () => { scene.onAfterRenderObservable.notifyObservers(scene); await Promise.resolve(); };
      await frame(); await frame();
      expect(valid).toBe(false);
      ready.mockReturnValue(true);
      await frame();
      expect(valid).toBe(false);
      await frame();
      expect(valid).toBe(true);
      expect(scene.onAfterRenderObservable.observers.filter((o) => !o._willBeUnregistered)).toHaveLength(observers);
      const abort = new AbortController();
      const waiting = view.nextImage(abort.signal);
      abort.abort();
      await expect(waiting).rejects.toThrow('annulée');
      lease.dispose(); view.dispose();
      await expect(view.nextImage(signal())).rejects.toThrow('arrêtée');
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
