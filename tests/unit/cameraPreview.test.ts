import { describe, expect, it, vi } from 'vitest';
import { lookAtRotation } from '../../src/domain/cameras/cameraDefinition';
import type { CameraPose, Position3 } from '../../src/domain/cameras/cameraDefinition';
import { navigationFor, orbitPivot, orbitPose, panPose, pivotDistance, rotateVector, stageCentre, travellingPose, viewAxes, viewNavigationLimits, wheelPose } from '../../src/domain/cameras/viewNavigation';
import { previewSurfacePlacement } from '../../src/domain/rendering/previewSurface';
import { cameraPreviewModel } from '../../src/application/presentation/cameraPreviewModel';
import type { CameraPreviewState } from '../../src/application/presentation/cameraPreviewModel';
import { CameraEditor } from '../../src/application/commands/cameraEditor';
import { CameraRegistry } from '../../src/domain/cameras/cameraRegistry';
import { createCameraPresets } from '../../src/domain/cameras/cameraPresets';
import { generalSource, cameraSource } from '../../src/domain/projection/projectionSource';
import type { ProjectionSession } from '../../src/domain/projection/projectionSession';

const sub = (a: Position3, b: Position3) => a.map((value, index) => value - b[index]);
const length = (v: number[]) => Math.hypot(...v);
const dot = (a: Position3, b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Camera 10 m in front of the stage centre, looking at it. */
const facing = (): CameraPose => { const position: Position3 = [0, 3, 0]; return { position, rotation: lookAtRotation(position, stageCentre) }; };

describe('Blender-like navigation through a camera view', () => {
  it('chooses the gesture from the modifier held at the start of the drag', () => {
    expect(navigationFor({ shiftKey: false, ctrlKey: false })).toBe('orbit');
    expect(navigationFor({ shiftKey: true, ctrlKey: false })).toBe('pan');
    expect(navigationFor({ shiftKey: false, ctrlKey: true })).toBe('travel');
    expect(navigationFor({ shiftKey: true, ctrlKey: true })).toBe('travel');
    expect(navigationFor({ shiftKey: false, ctrlKey: false, metaKey: true })).toBe('travel');
  });

  it('reads the camera axes from its quaternion', () => {
    const axes = viewAxes(facing().rotation);
    [axes.forward, axes.right, axes.up].forEach((axis, index) => [[0, 0, 1], [1, 0, 0], [0, 1, 0]][index].forEach((value, i) => expect(axis[i]).toBeCloseTo(value, 9)));
    const turned = rotateVector(lookAtRotation([0, 0, 0], [1, 0, 0]), [0, 0, 1]);
    expect(turned[0]).toBeCloseTo(1, 9); expect(turned[2]).toBeCloseTo(0, 9);
  });

  it('puts the pivot on the stage centre seen along the line of sight, within limits', () => {
    expect(pivotDistance(facing())).toBeCloseTo(10, 9);
    orbitPivot(facing()).forEach((value, index) => expect(value).toBeCloseTo(stageCentre[index], 9));
    const away = { position: [0, 3, 0] as Position3, rotation: lookAtRotation([0, 3, 0], [0, 3, -5]) };
    expect(pivotDistance(away)).toBe(viewNavigationLimits.defaultPivot);
    const close = { position: [0, 3, 9.5] as Position3, rotation: facing().rotation };
    expect(pivotDistance(close)).toBe(viewNavigationLimits.minPivot);
  });

  it('orbits around the pivot at the same distance, still looking at it; right drag goes round to the left', () => {
    const start = facing(), pivot = orbitPivot(start);
    const pose = orbitPose(start, pivot, 100, 0);
    expect(length(sub(pose.position, pivot))).toBeCloseTo(10, 9);
    expect(dot(viewAxes(start.rotation).right, sub(pose.position, start.position))).toBeLessThan(-1);
    const forward = viewAxes(pose.rotation).forward, towards = sub(pivot, pose.position).map((value) => value / 10);
    forward.forEach((value, index) => expect(value).toBeCloseTo(towards[index], 9));
    // Dragging down shows the scene from higher up, never over the pivot.
    expect(orbitPose(start, pivot, 0, 60).position[1]).toBeGreaterThan(start.position[1] + 1);
    const top = orbitPose(start, pivot, 0, 10_000);
    expect(Math.asin((top.position[1] - pivot[1]) / 10) * 180 / Math.PI).toBeCloseTo(viewNavigationLimits.maxElevationDegrees, 6);
  });

  it('pans in the image plane so that the scene follows the pointer, without turning', () => {
    const start = facing();
    const pose = panPose(start, 100, -50, 60, 400);
    const metres = 2 * 10 * Math.tan(Math.PI / 6) / 400;
    expect(pose.position[0]).toBeCloseTo(-100 * metres, 9);
    expect(pose.position[1]).toBeCloseTo(3 - 50 * metres, 9);
    expect(pose.position[2]).toBeCloseTo(0, 9);
    expect(pose.rotation).toEqual(start.rotation);
    expect(() => panPose(start, 1, 1, 60, 0)).toThrow('Geste de navigation non fini.');
  });

  it('travels along the line of sight: drag up and wheel away move forward', () => {
    const start = facing();
    expect(travellingPose(start, -100).position[2]).toBeCloseTo(100 * 10 * viewNavigationLimits.travelPerPixel, 9);
    expect(travellingPose(start, 40).position[2]).toBeLessThan(0);
    expect(wheelPose(start, -100).position[2]).toBeCloseTo(1, 9);
    expect(wheelPose(start, 300).position[2]).toBeCloseTo(-3, 9);
    expect(wheelPose({ position: [0, 3, 9.9], rotation: start.rotation }, -100).position[2]).toBeCloseTo(9.9 + viewNavigationLimits.minWheelMeters, 9);
    expect(wheelPose(start, 120).rotation).toEqual(start.rotation);
    expect(() => wheelPose(start, Number.NaN)).toThrow('Geste de navigation non fini.');
  });
});

describe('preview surface in front of the observer', () => {
  it('covers exactly the HTML video area', () => {
    const canvas = { left: 0, top: 0, width: 1280, height: 720 }, fov = 0.8, half = Math.tan(0.4);
    const full = previewSurfacePlacement(canvas, canvas, fov)!;
    expect(full.position).toEqual([0, 0, 1]); expect(full.width).toBeCloseTo(2 * half * 16 / 9, 9); expect(full.height).toBeCloseTo(2 * half, 9);
    const corner = previewSurfacePlacement({ left: 960, top: 0, width: 320, height: 180 }, canvas, fov)!;
    expect(corner.position[0]).toBeCloseTo(0.75 * half * 16 / 9, 9); expect(corner.position[1]).toBeCloseTo(0.75 * half, 9);
    expect(corner.width).toBeCloseTo(full.width / 4, 9);
    expect(previewSurfacePlacement({ left: 0, top: 0, width: 0, height: 10 }, canvas, fov)).toBeNull();
    expect(previewSurfacePlacement(canvas, { ...canvas, width: 0 }, fov)).toBeNull();
  });
});

describe('camera preview window model', () => {
  const idle = { phase: 'idle' } as unknown as ProjectionSession;
  const state = (patch: Partial<CameraPreviewState> = {}): CameraPreviewState => ({
    cameraId: 5, cameraIds: [1, 2, 5, 12], routes: { 1: 1, 2: 5, 3: 5 }, projection: { session: idle, source: generalSource },
    broadcast: { enabled: true, reason: '' }, locked: false, error: null, ...patch,
  });

  it('says where the camera is seen, or that it is off air', () => {
    expect(cameraPreviewModel(state())).toMatchObject({ title: 'Aperçu C5', status: 'À l’antenne · écrans 2, 3', live: true });
    expect(cameraPreviewModel(state({ routes: { 1: 1, 2: 5, 3: 1 } })).status).toBe('À l’antenne · écran 2');
    expect(cameraPreviewModel(state({ cameraId: 12 }))).toMatchObject({ status: 'Hors antenne', live: false });
    expect(cameraPreviewModel(state()).options.map((option) => option.label)).toEqual(['C1', 'C2', 'C5', 'C12']);
  });

  it('projects like the right-click menu: never C1, « Projetée » when it already is', () => {
    const model = cameraPreviewModel(state({ cameraId: 12 }));
    expect(model.project).toMatchObject({ label: 'Projeter', disabled: false, item: { action: 'project', target: cameraSource(12) } });
    expect(cameraPreviewModel(state({ cameraId: 1 })).project).toMatchObject({ disabled: true, reason: 'C1 n’est pas proposée pour la projection.', item: null });
    expect(cameraPreviewModel(state({ projection: null })).project).toMatchObject({ disabled: true, reason: 'Projection indisponible.' });
    const projecting = { phase: 'projecting', destination: 'local-window' } as unknown as ProjectionSession;
    const shown = cameraPreviewModel(state({ cameraId: 12, projection: { session: projecting, source: cameraSource(12) } }));
    expect(shown).toMatchObject({ status: 'À l’antenne · projetée', live: true, project: { label: 'Projetée', disabled: true, item: null } });
  });

  it('gives DIFFUSER the panel reason and reports locks and errors', () => {
    expect(cameraPreviewModel(state({ broadcast: { enabled: false, reason: 'Choisir au moins un écran.' } })).broadcast).toEqual({ label: 'Diffuser', disabled: true, reason: 'Choisir au moins un écran.' });
    expect(cameraPreviewModel(state({ locked: true })).message).toBe('C5 participe à un passage : navigation suspendue.');
    expect(cameraPreviewModel(state({ error: 'Pose non finie ou incomplète.' }))).toMatchObject({ message: 'Pose non finie ou incomplète.', error: true });
  });
});

describe('navigation transaction of the camera editor', () => {
  it('starts without a tool, previews bounded poses, finishes or cancels back to the start', () => {
    const registry = new CameraRegistry(createCameraPresets()), navigation = { suspend: vi.fn(), resume: vi.fn() };
    const editor = new CameraEditor(registry, navigation);
    try {
      const start = editor.selected();
      editor.beginNavigation();
      expect(editor.snapshot()).toMatchObject({ mode: null, dragging: true }); expect(navigation.suspend).toHaveBeenCalledOnce();
      editor.preview(wheelPose(start.pose, -100));
      expect(editor.selected().pose.position).not.toEqual(start.pose.position);
      editor.cancel();
      expect(editor.selected()).toEqual(start); expect(navigation.resume).toHaveBeenCalledOnce();
      editor.beginNavigation(); editor.preview({ position: [100, 100, 100], rotation: start.pose.rotation }); editor.finish();
      expect(editor.selected().pose.position).toEqual([35, 25, 25]);
      expect(editor.snapshot().dragging).toBe(false);
    } finally { editor.dispose(); }
  });

  it('is refused on a camera locked by a passage', () => {
    const registry = new CameraRegistry(createCameraPresets());
    const editor = new CameraEditor(registry, { suspend: vi.fn(), resume: vi.fn() }, () => true);
    try { expect(() => editor.beginNavigation()).toThrow('Caméra participante verrouillée pendant le passage.'); expect(editor.snapshot().dragging).toBe(false); }
    finally { editor.dispose(); }
  });
});
