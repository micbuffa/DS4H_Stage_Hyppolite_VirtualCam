import { expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CameraRegistry } from '../../../src/domain/cameras/cameraRegistry';
import { createCameraPresets } from '../../../src/domain/cameras/cameraPresets';
import { RoutingDirector } from '../../../src/application/commands/routingDirector';
import { createConcertScene } from '../../../src/infrastructure/babylon/engine/createObservationScene';
import { createCaptureCameras } from '../../../src/infrastructure/babylon/cameras/createCaptureCameras';
import { createCameraFeed } from '../../../src/infrastructure/babylon/rendering/createCameraFeed';
import { createRoutingRenderer } from '../../../src/infrastructure/babylon/rendering/createRoutingRenderer';
import { attachAddedScreens } from '../../../src/infrastructure/babylon/engine/attachAddedScreens';
import { createDirectorPanel } from '../../../src/infrastructure/babylon/ui/createDirectorPanel';
import { directorPanelModel } from '../../../src/application/presentation/directorPanelModel';
import { isFilmable, isProjectable } from '../../../src/domain/rendering/cameraFeed';
import { screenKeys } from '../../../src/domain/direction/panelLayout';
import { sourceFromDocument } from '../../../src/domain/concert/concertSource';
import { createPreset, newObject } from '../../../packages/stage-kit/src/domain/decors/decorDocument';
import { attachDecorScreens } from '../../../src/infrastructure/babylon/engine/attachDecorScreens';

/** BabylonJS announces a new mesh on the next turn of the event loop (SetImmediate), then a frame checks its mark. */
const frameLater = async (scene: { render(): void }) => { await new Promise((resolve) => setTimeout(resolve, 0)); scene.render(); };

/** NullEngine: wiring and ownership only, never the image shown on the added screen. */
function setup() {
  const engine = new NullEngine();
  const concert = createConcertScene(engine), { scene, screens } = concert;
  const registry = new CameraRegistry(createCameraPresets());
  const cameras = createCaptureCameras(scene, registry);
  const renderer = createRoutingRenderer(scene, screens, cameras, {
    createFeed: (scene, camera) => { const feed = createCameraFeed(scene, camera); void feed.ready.catch(() => undefined); return { ...feed, ready: Promise.resolve() }; },
    waitForPresentation: () => ({ ready: Promise.resolve(), dispose: () => undefined }),
  });
  const director = new RoutingDirector(registry, renderer);
  const announce = vi.fn();
  const added = attachAddedScreens({ scene, builtIn: screens.screens.map((screen) => screen.surface), renderer, director, announce });
  const dispose = () => { added.dispose(); director.dispose(); renderer.dispose(); cameras.dispose(); scene.dispose(); engine.dispose(); };
  return { engine, concert, scene, screens, registry, renderer, director, announce, added, dispose };
}

it('detects a mesh marked after its creation, wires it for broadcast and shows the image of screen 1', async () => {
  const f = setup();
  try {
    await f.director.initialize();
    expect(f.added.added()).toEqual([]);
    const original = new StandardMaterial('external-material', f.scene);
    const surface = CreatePlane('external-screen-surface', { width: 6.4, height: 3.6 }, f.scene);
    surface.material = original;
    const frame = CreateBox('external-screen-frame', { width: 6.9, height: 4.1, depth: 0.4 }, f.scene);
    frame.metadata = { category: 'concert' };
    await frameLater(f.scene);
    expect(f.added.added()).toEqual([]);
    // Other code tags its surface a little later: still detected.
    surface.metadata = { category: 'video-surface', screenName: 'Fond de scène' };
    await frameLater(f.scene);
    expect(f.added.added()).toEqual([4]);
    expect(f.director.snapshot().screens?.at(-1)).toEqual({ id: 4, name: 'Fond de scène' });
    expect(surface.metadata).toMatchObject({ category: 'video-surface', screenId: 4, screenName: 'Fond de scène' });
    expect(surface.material).not.toBe(original);
    expect(f.renderer.screens().map((screen) => screen.id)).toEqual([1, 2, 3, 4]);
    expect(f.announce).toHaveBeenCalledWith('Écran 4 ajouté : prêt pour la diffusion.');
    await vi.waitFor(() => expect(f.director.snapshot().routes).toEqual({ 1: 1, 2: 1, 3: 1, 4: 1 }));
    expect((surface.material as StandardMaterial).emissiveTexture).toBe(f.screens.screens[0].material.emissiveTexture);
    // Never filmed by a capture camera (no feedback loop), always visible in the general projection.
    expect(isFilmable(surface.metadata)).toBe(false); expect(isProjectable(surface.metadata)).toBe(true);
    expect(isFilmable(frame.metadata)).toBe(true);
    // Routed like the built-in screens.
    await f.director.assign(5, [4]);
    expect(f.director.snapshot().routes[4]).toBe(5);
    expect((surface.material as StandardMaterial).emissiveTexture?.name).toBe('feed-capture-camera-5');
    // The mesh leaves the scene: the screen is forgotten, its material released.
    const adoptedMaterial = surface.material as StandardMaterial;
    surface.dispose();
    expect(f.added.added()).toEqual([]);
    expect(f.director.snapshot().routes).toEqual({ 1: 1, 2: 1, 3: 1 });
    expect(f.renderer.screens().map((screen) => screen.id)).toEqual([1, 2, 3]);
    expect(f.scene.materials).not.toContain(adoptedMaterial);
    expect(f.renderer.stats().consumers).toEqual({ 1: 3 });
    expect(f.announce).toHaveBeenLastCalledWith('Écran 4 retiré.');
  } finally { f.dispose(); }
});

it('keeps the built-in screens, honours a free wanted number, refuses a seventh screen and releases on dispose', async () => {
  const f = setup();
  try {
    await f.director.initialize();
    await frameLater(f.scene);
    expect(f.director.screenIds()).toEqual([1, 2, 3]);
    const plane = (name: string) => { const mesh = CreatePlane(name, { width: 1.6, height: 0.9 }, f.scene); return mesh; };
    const nine = plane('nine'); nine.metadata = { category: 'video-surface', screenId: 9 };
    const taken = plane('taken'); taken.metadata = { category: 'video-surface', screenId: 2 };
    await frameLater(f.scene);
    expect(f.director.screenIds()).toEqual([1, 2, 3, 4, 9]);
    const original = new StandardMaterial('kept', f.scene), direct = plane('direct'); direct.material = original;
    expect(f.added.add(direct, 'Direct')).toBe(5);
    // Six screens: the built-in three, 4, 5 and 9. A seventh is refused with an explanation.
    expect(f.director.screenIds()).toEqual([1, 2, 3, 4, 5, 9]);
    expect(f.added.add(plane('seven'))).toBeNull();
    expect(f.announce).toHaveBeenLastCalledWith('6 écrans au plus. « seven » n’est pas branché.', true);
    expect(f.director.snapshot().screens?.find((screen) => screen.id === 5)?.name).toBe('Direct');
    f.added.dispose();
    expect(f.director.screenIds()).toEqual([1, 2, 3]);
    expect(direct.material).toBe(original);
  } finally { f.dispose(); }
});

it('rebuilds the ÉCRANS CIBLES keys of the 3D panel when screens come and go, and cleans every resource', () => {
  const engine = new NullEngine(); const { scene } = createConcertScene(engine);
  const baseline = { meshes: [...scene.meshes], textures: [...scene.textures], materials: [...scene.materials] };
  const panel = createDirectorPanel(scene, (scene) => ({ texture: RawTexture.CreateRGBATexture(new Uint8Array([30, 40, 50, 255]), 1, 1, scene), draw: () => undefined }));
  const cameras = new CameraRegistry(createCameraPresets()), editing = { mode: null, dragging: false, error: null };
  const render = (routes: Record<number, number | null>) => panel.render(directorPanelModel(cameras.snapshot(), { selectedId: 1, targets: [1], routes, pending: null, error: null }, editing, false, null));
  try {
    render({ 1: 1, 2: 1, 3: 1 });
    const size = panel.buttons.size;
    render({ 1: 1, 2: 1, 3: 1, 4: null, 5: null });
    expect(panel.buttons.size).toBe(size + 2);
    const keys = screenKeys([1, 2, 3, 4, 5]);
    for (const key of keys) {
      const mesh = panel.buttons.get(key.id)!;
      expect([mesh.position.x, mesh.position.y]).toEqual([key.x, key.y]);
      expect(mesh.metadata).toMatchObject({ category: 'panel', buttonId: key.id });
      expect(mesh.isEnabled()).toBe(true);
    }
    render({ 1: 1, 2: 1, 3: 1 });
    expect(panel.buttons.size).toBe(size);
    expect(panel.buttons.has('screen-4')).toBe(false);
    panel.dispose();
    expect(scene.meshes).toEqual(baseline.meshes); expect(scene.textures).toEqual(baseline.textures); expect(scene.materials).toEqual(baseline.materials);
  } finally { panel.dispose(); scene.dispose(); engine.dispose(); }
});

it('puts each video screen of a loaded decor on the panel with its own route, and follows decor changes', async () => {
  const f = setup();
  try {
    await f.director.initialize();
    const decor = attachDecorScreens({ builtIn: f.screens.screens, channels: () => f.concert.video.channels(), hasDecor: () => !!f.concert.source, renderer: f.renderer, director: f.director, addedScreens: f.added });
    const four = createPreset('compact');
    for (const i of [1, 2, 3]) { const screen = newObject('screen', `extra-${i}`); screen.position = [i * 5 - 10, 5, 22]; four.objects.push(screen); }
    f.concert.replaceSource(sourceFromDocument(four)); decor.sync();
    await frameLater(f.scene);
    expect(f.director.screenIds()).toEqual([1, 2, 3, 4]);
    expect(f.director.snapshot().screens?.map((screen) => screen.name)).toEqual(['Écran 1', 'Écran 2', 'Écran 3', 'Écran 4']);
    expect(f.renderer.screens().map((screen) => screen.id)).toEqual([1, 2, 3, 4]);
    const channels = f.concert.video.channels();
    expect(channels.map((entry) => entry.channel)).toEqual([1, 2, 3, 4]);
    // Decor screens 1 to 3 show the régie's screens of the same number; screen 4 has a material of its own.
    expect(channels[0].mesh.material).toBe(f.screens.screens[0].surface.material);
    expect(channels[2].mesh.material).toBe(f.screens.screens[2].surface.material);
    expect(f.screens.screens.map((screen) => screen.surface.material)).not.toContain(channels[3].mesh.material);
    expect(f.added.added()).toEqual([4]);
    await vi.waitFor(() => expect(f.director.snapshot().routes).toEqual({ 1: 1, 2: 1, 3: 1, 4: 1 }));
    // Independent routes: C5 on screen 4 only.
    await f.director.assign(5, [4]);
    expect(f.director.snapshot().routes).toEqual({ 1: 1, 2: 1, 3: 1, 4: 5 });
    expect((channels[3].mesh.material as StandardMaterial).emissiveTexture?.name).toBe('feed-capture-camera-5');
    expect((channels[0].mesh.material as StandardMaterial).emissiveTexture?.name).not.toBe('feed-capture-camera-5');
    // A decor with one screen: screens 2, 3 and 4 leave the panel.
    f.concert.replaceSource(sourceFromDocument(createPreset('compact'))); decor.sync();
    expect(f.director.screenIds()).toEqual([1]); expect(f.renderer.screens().map((screen) => screen.id)).toEqual([1]);
    expect(f.added.added()).toEqual([]);
    // Back to four screens: 2 and 3 return with the image of screen 1, 4 is adopted again.
    f.concert.replaceSource(sourceFromDocument(four)); decor.sync();
    expect(f.director.screenIds()).toEqual([1, 2, 3, 4]);
    await vi.waitFor(() => expect(f.director.snapshot().routes).toEqual({ 1: 1, 2: 1, 3: 1, 4: 1 }));
    // Another code's screen next to the decor still becomes the next screen.
    const surface = CreatePlane('external-screen-surface', { width: 6.4, height: 3.6 }, f.scene);
    surface.metadata = { category: 'video-surface' };
    await frameLater(f.scene);
    expect(f.added.added()).toEqual([4, 5]);
  } finally { f.dispose(); }
});
