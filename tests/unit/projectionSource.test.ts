import { describe, expect, it } from 'vitest';
import {
  cameraProjectionPose, cameraSource, framingRefusal, generalSource, isProjectableCamera, parseProjectionSource, sameSource, sourceKey, sourceLabel,
} from '../../src/domain/projection/projectionSource';
import { createCameraPresets } from '../../src/domain/cameras/cameraPresets';
import { initialProjectionSession } from '../../src/domain/projection/projectionSession';
import type { ProjectionSession } from '../../src/domain/projection/projectionSession';
import { projectCameraItem, stopProjectionItem } from '../../src/application/presentation/projectionMenuModel';
import { scenePointingOf } from '../../src/infrastructure/babylon/interaction/attachSceneContextMenu';

describe('projection source', () => {
  it('names the general view and the cameras with stable keys', () => {
    expect(sourceKey(generalSource)).toBe('general');
    expect(sourceKey(cameraSource(4))).toBe('camera-4');
    expect(parseProjectionSource('general')).toEqual(generalSource);
    expect(parseProjectionSource('camera-12')).toEqual({ kind: 'camera', id: 12 });
    expect(sameSource(parseProjectionSource('camera-2'), cameraSource(2))).toBe(true);
    expect(sameSource(cameraSource(2), generalSource)).toBe(false);
    expect(sourceLabel(generalSource)).toBe('Vue générale');
    expect(sourceLabel(cameraSource(7))).toBe('C7');
  });

  it('never offers C1, and rejects screens and unknown values', () => {
    expect(isProjectableCamera(1)).toBe(false);
    expect([2, 9, 18].map(isProjectableCamera)).toEqual([true, true, true]);
    expect(() => cameraSource(1)).toThrow('C1 n’est pas proposée');
    expect(() => parseProjectionSource('camera-1')).toThrow('C1 n’est pas proposée');
    expect(() => cameraSource(19)).toThrow('Identifiant caméra invalide');
    for (const value of ['screen-1', '', 'C4', 'camera-', 'camera-123', 'projection']) expect(() => parseProjectionSource(value)).toThrow('Source de projection invalide');
  });

  it('explains why framing is refused only while a camera is projected', () => {
    expect(framingRefusal(generalSource)).toBeNull();
    expect(framingRefusal(cameraSource(4))).toContain('la projection montre C4');
  });

  it('shows exactly what the camera sees: same pose, field and planes', () => {
    for (const camera of createCameraPresets()) {
      const pose = cameraProjectionPose(camera);
      expect(pose.position).toEqual(camera.pose.position);
      expect(pose.rotation).toEqual(camera.pose.rotation);
      expect([pose.fovDegrees, pose.near, pose.far]).toEqual([camera.fovDegrees, camera.near, camera.far]);
    }
  });
});

describe('projection menu items', () => {
  const session = (phase: ProjectionSession['phase']): ProjectionSession => ({ ...initialProjectionSession, phase, destination: phase === 'inactive' ? null : 'local-window', revision: 1 });

  it('offers « Projeter Cn » for any camera but C1', () => {
    const idle = { session: initialProjectionSession, source: generalSource };
    expect(projectCameraItem(5, idle)).toEqual({ action: 'project', label: 'Projeter C5', disabled: false, target: cameraSource(5) });
    expect(projectCameraItem(1, idle)).toBeNull();
    // Already chosen but not projected yet: still one click to project it.
    expect(projectCameraItem(5, { session: initialProjectionSession, source: cameraSource(5) })?.action).toBe('project');
    expect(stopProjectionItem(initialProjectionSession)).toBeNull();
  });

  it('cuts to another camera during the projection, and shows the projected one as such', () => {
    const live = session('projecting');
    expect(projectCameraItem(3, { session: live, source: cameraSource(5) })?.label).toBe('Projeter C3');
    expect(projectCameraItem(5, { session: live, source: cameraSource(5) })).toEqual({ action: null, label: 'C5 projetée', disabled: true, target: null });
    expect(stopProjectionItem(live)).toEqual({ action: 'stop', label: 'Arrêter la projection', disabled: false, target: null });
    expect(stopProjectionItem(session('interrupted'))?.action).toBe('stop');
  });
});

describe('right-click target', () => {
  const hit = (metadata: unknown, kind = 'Mesh') => ({ mesh: { metadata, getClassName: () => kind }, point: [1, 0, -5] as const, normal: [0, 1, 0] as const });

  it('lists camera cases and looks through them to the first place; the panel hides everything', () => {
    const case8 = hit({ category: 'camera-helper', cameraId: 8 }), frustum = hit({ category: 'camera-helper', cameraId: 8 }, 'LinesMesh');
    expect(scenePointingOf([frustum, case8, case8, hit({ category: 'concert', theme: 'stage' })])).toEqual({ cameras: [{ id: 8 }], placeable: true, hit: { point: [1, 0, -5], normal: [0, 1, 0] } });
    expect(scenePointingOf([hit({ category: 'video-surface', screenId: 3 })])).toMatchObject({ cameras: [], placeable: true });
    expect(scenePointingOf([hit({ category: 'panel' }), case8])).toEqual({ cameras: [], placeable: false, hit: null });
    // Open sky: still placeable, along the pointing ray.
    expect(scenePointingOf([])).toEqual({ cameras: [], placeable: true, hit: null });
  });
});
