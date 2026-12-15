import { describe, expect, it, vi } from 'vitest';
import { CameraRegistry } from '../../src/domain/cameras/cameraRegistry';
import { createCameraPresets } from '../../src/domain/cameras/cameraPresets';
import { assertCameraId, isDefaultCamera, maxCameraCount } from '../../src/domain/cameras/cameraDefinition';
import { addedCamera, cameraSpace, placementDistance, placementOffset, placementPosition } from '../../src/domain/cameras/cameraPlacement';
import { CameraCatalog } from '../../src/application/commands/cameraCatalog';
import { sceneMenu } from '../../src/application/presentation/sceneMenuModel';
import { initialProjectionSession } from '../../src/domain/projection/projectionSession';
import { cameraSource, generalSource } from '../../src/domain/projection/projectionSource';
import { cameraLabel } from '../../src/infrastructure/babylon/ui/cameraLabel';

const registry = () => new CameraRegistry(createCameraPresets());

describe('camera numbering', () => {
  it('accepts camera numbers up to the maximum', () => {
    expect(maxCameraCount).toBe(18);
    expect([1, 9].map(isDefaultCamera)).toEqual([true, true]);
    expect([10, 18, 0].map(isDefaultCamera)).toEqual([false, false, false]);
    expect(() => assertCameraId(18)).not.toThrow();
    expect(() => assertCameraId(19)).toThrow('choisir 1 à 18');
  });

  it('draws « C10 »…« C18 » labels, and keeps the historic « C1 »…« C9 » layout', () => {
    const lit = (bytes: Uint8Array) => { let count = 0; for (let i = 0; i < bytes.length; i += 4) if (bytes[i] === 112) count++; return count; };
    expect(lit(cameraLabel(10, false))).toBeGreaterThan(lit(cameraLabel(1, false)));
    expect(cameraLabel(12, true)).toHaveLength(128 * 64 * 4);
    expect(() => cameraLabel(100, false)).toThrow();
  });
});

describe('camera placement', () => {
  const ray = { origin: [0, 10, -30] as const, direction: [0, -1, 1] as const };
  it('stands in front of the clicked surface, turned towards the observer', () => {
    // Ground: eye height above the clicked point.
    expect(placementPosition(ray, { point: [4, 0, -10], normal: [0, 1, 0] })).toEqual([4, placementOffset, -10]);
    // A normal pointing away from the observer is turned back towards it.
    expect(placementPosition(ray, { point: [0, 8, 15], normal: [0, 0, 1] })).toEqual([0, 8, 15 - placementOffset]);
  });

  it('places along the ray in the open sky, and always inside the camera space', () => {
    const [x, y, z] = placementPosition({ origin: [0, 5, -20], direction: [0, 0, 2] });
    expect([x, y, z]).toEqual([0, 5, -20 + placementDistance]);
    expect(placementPosition(ray, { point: [80, -3, 60], normal: [0, 1, 0] })).toEqual([cameraSpace.max[0], cameraSpace.min[1], cameraSpace.max[2]]);
    expect(() => placementPosition({ origin: [0, 0, 0], direction: [0, 0, 0] })).toThrow('Emplacement de caméra invalide');
  });

  it('gives an added camera a neutral level orientation and standard optics', () => {
    expect(addedCamera(12, [1, 2, 3])).toEqual({ id: 12, name: 'Caméra 12', pose: { position: [1, 2, 3], rotation: [0, 0, 0, 1] }, fovDegrees: 50, near: 0.1, far: 200 });
  });
});

describe('camera registry: added cameras', () => {
  it('adds C10, selects it, reuses freed numbers and stops at the maximum', () => {
    const cameras = registry(), listener = vi.fn();
    cameras.subscribe(listener);
    expect(cameras.addCamera([0, 3, -5])).toMatchObject({ id: 10, name: 'Caméra 10' });
    expect(cameras.snapshot()).toMatchObject({ selectedId: 10 });
    expect(cameras.snapshot().cameras.map((camera) => camera.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    cameras.addCamera([0, 3, -6]);
    cameras.removeCamera(10);
    expect(cameras.addCamera([0, 3, -7]).id).toBe(10);
    while (cameras.nextFreeId() !== null) cameras.addCamera([0, 3, -8]);
    expect(cameras.snapshot().cameras).toHaveLength(18);
    expect(() => cameras.addCamera([0, 3, -9])).toThrow('18 caméras au maximum.');
  });

  it('removes any camera, C1…C9 included, and gives the smallest free number back', () => {
    const cameras = registry();
    cameras.removeCamera(4);
    expect(cameras.has(4)).toBe(false);
    expect(cameras.addCamera([0, 3, -5]).id).toBe(4);
    expect(() => cameras.removeCamera(11)).toThrow('inexistante');
    expect(() => cameras.select(11)).toThrow('inexistante');
  });

  it('hands the selection to the smallest other number before removing the selected camera, and keeps one camera', () => {
    const cameras = registry(), seen: number[][] = [];
    cameras.select(1);
    cameras.subscribe((snapshot) => seen.push([snapshot.selectedId, snapshot.cameras.length]));
    seen.length = 0;
    cameras.removeCamera(1);
    // Selection moves while C1 still exists, then C1 disappears.
    expect(seen).toEqual([[2, 9], [2, 8]]);
    for (const id of [2, 3, 4, 5, 6, 7, 8]) cameras.removeCamera(id);
    expect(cameras.snapshot().selectedId).toBe(9);
    expect(() => cameras.removeCamera(9)).toThrow('Garder au moins une caméra.');
  });

  it('gives one camera by number, as a copy, or nothing', () => {
    const cameras = registry();
    expect(cameras.camera(3)).toEqual(cameras.snapshot().cameras.find((camera) => camera.id === 3));
    expect(cameras.camera(12)).toBeNull();
    cameras.removeCamera(3);
    expect(cameras.camera(3)).toBeNull();
  });

  it('resets an added camera to its starting view', () => {
    const cameras = registry();
    const start = cameras.addCamera([2, 4, -5]);
    cameras.updatePose(10, { position: [5, 5, 5], rotation: [0, 0, 0, 1] });
    cameras.resetSelected();
    expect(cameras.snapshot().cameras.find((camera) => camera.id === 10)).toEqual(start);
  });
});

describe('camera catalog', () => {
  const setup = (screens: Record<number, number[]> = {}, busy: Record<number, string> = {}) => {
    const cameras = registry(), onRemoved = vi.fn();
    const catalog = new CameraCatalog({ cameras, screensShowing: (id) => screens[id] ?? [], busy: (id) => busy[id] ?? null, onRemoved });
    return { cameras, catalog, onRemoved };
  };
  it('adds a camera at a place and reports the maximum', () => {
    const { cameras, catalog } = setup();
    expect(catalog.add([0, 3, -5])).toEqual({ ok: true, id: 10 });
    while (cameras.nextFreeId() !== null) catalog.add([0, 3, -5]);
    expect(catalog.additionRefusal()).toBe('18 caméras au maximum.');
    expect(catalog.add([0, 3, -5])).toEqual({ ok: false, reason: '18 caméras au maximum.' });
  });

  it('removes any camera, and refuses cameras on air, cameras in use and the last one', () => {
    const { cameras, catalog, onRemoved } = setup({ 1: [1, 2, 3] }, { 5: 'C5 est en passage.' });
    expect(catalog.removalRefusal(1)).toBe('C1 est à l’antenne.');
    expect(catalog.remove(5)).toEqual({ ok: false, reason: 'C5 est en passage.' });
    expect(catalog.removalRefusal(15)).toBe('Caméra C15 inexistante.');
    expect(catalog.remove(4)).toEqual({ ok: true, id: 4 });
    expect(onRemoved).toHaveBeenCalledWith(4);
    const lone = setup();
    for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) lone.catalog.remove(id);
    expect(lone.catalog.removalRefusal(9)).toBe('Garder au moins une caméra.');
    expect(cameras.has(4)).toBe(false);
  });
});

describe('scene menu model', () => {
  const state = { session: initialProjectionSession, source: generalSource, additionRefusal: null, removalRefusal: () => null };
  it('offers to add a camera anywhere, without any title', () => {
    expect(sceneMenu({ cameras: [], placeable: true }, state)).toEqual({
      items: [{ action: 'add-camera', label: 'Ajouter une caméra ici', hint: null, disabled: false, target: null, cameraId: null }],
    });
  });

  it('offers to project then remove every camera under the pointer, never to project C1', () => {
    const menu = sceneMenu({ cameras: [{ id: 10 }, { id: 1 }], placeable: true }, state);
    expect(menu.items.map(({ action, label, disabled, cameraId }) => ({ action, label, disabled, cameraId }))).toEqual([
      { action: 'project', label: 'Projeter C10', disabled: false, cameraId: 10 },
      { action: 'remove-camera', label: 'Supprimer C10', disabled: false, cameraId: 10 },
      { action: 'remove-camera', label: 'Supprimer C1', disabled: false, cameraId: 1 },
      { action: 'add-camera', label: 'Ajouter une caméra ici', disabled: false, cameraId: null },
    ]);
    expect(menu.items[0].target).toEqual(cameraSource(10));
  });

  it('greys out refused commands, keeps their short reason, and offers to stop a projection', () => {
    const live = { ...initialProjectionSession, phase: 'projecting' as const, destination: 'local-window' as const, revision: 1 };
    const menu = sceneMenu({ cameras: [{ id: 11 }], placeable: true }, { session: live, source: cameraSource(11), additionRefusal: '18 caméras au maximum.', removalRefusal: () => 'C11 est projetée.' });
    expect(menu.items.map(({ action, label, disabled, hint }) => ({ action, label, disabled, hint }))).toEqual([
      { action: null, label: 'C11 projetée', disabled: true, hint: null },
      { action: 'remove-camera', label: 'Supprimer C11', disabled: true, hint: 'C11 est projetée.' },
      { action: 'add-camera', label: 'Ajouter une caméra ici', disabled: true, hint: '18 caméras au maximum.' },
      { action: 'stop', label: 'Arrêter la projection', disabled: false, hint: null },
    ]);
    // Behind the 3D panel: nothing to offer.
    expect(sceneMenu({ cameras: [], placeable: false }, state).items).toEqual([]);
  });
});
