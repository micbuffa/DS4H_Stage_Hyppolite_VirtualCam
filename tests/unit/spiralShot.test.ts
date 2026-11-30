import { describe, expect, it, vi } from 'vitest';
import { createSpiralPath, spiralDirectionDegrees, spiralPhases, spiralPose } from '../../src/domain/cameras/spiralShot';
import { createCameraPresets } from '../../src/domain/cameras/cameraPresets';
import { createConcertTravelObstacles } from '../../src/domain/concert/travelObstacles';
import { createTravelPass } from '../../src/application/commands/createTravelPass';
import { captureTravelPlan } from '../../src/domain/direction/captureTravelPlan';
import { planTransition, transitionFrame } from '../../src/domain/direction/transitionPlan';
import { transitionSettings } from '../../src/domain/direction/transitionDefinition';
import type { ScreenId } from '../../src/domain/direction/screenRouting';
import type { TravelPose } from '../../src/domain/cameras/travelPath';

const cameras = createCameraPresets(), obstacles = createConcertTravelObstacles();
const c4 = createSpiralPath(cameras[3], obstacles);
const singer = [0, 1.5, 6.2];
const azimuth = (pose: TravelPose) => Math.atan2(pose.position[0] - singer[0], singer[2] - pose.position[2]) * 180 / Math.PI;
/** Image-plane coordinates of a world point: |x|, |y| ≤ 1 inside a 16:9 frame. */
function project(pose: TravelPose, point: readonly number[]) {
  const [qx, qy, qz, w] = pose.rotation, x = -qx, y = -qy, z = -qz;
  const v = point.map((value, i) => value - pose.position[i]);
  const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
  const local = [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]];
  const tangent = Math.tan(pose.fovDegrees * Math.PI / 360);
  return { x: local[0] / (local[2] * tangent * 16 / 9), y: local[1] / (local[2] * tangent), depth: local[2] };
}

describe('aerial spiral movement', () => {
  it.each(cameras.map((camera) => [camera.id, camera] as const))('reaches C%i exactly, clear of every declared structure', (_id, camera) => {
    const path = createSpiralPath(camera, obstacles);
    expect(spiralPose(path.to, 1)).toEqual({ position: camera.pose.position, rotation: camera.pose.rotation, fovDegrees: camera.fovDegrees, near: camera.near, far: camera.far });
    const before = spiralPose(path.to, 1 - 1e-5);
    before.position.forEach((value, i) => expect(value).toBeCloseTo(camera.pose.position[i], 4));
    expect(before.fovDegrees).toBeCloseTo(camera.fovDegrees, 4);
  });

  it('makes one full descending turn, holds a wide shot, then pushes in', () => {
    let turned = 0, previous = spiralPose(c4.to, 0), height = previous.position[1];
    expect(previous.position[1]).toBeGreaterThan(15);
    for (let i = 1; i <= 200; i++) {
      const pose = spiralPose(c4.to, spiralPhases.turnEnd * i / 200);
      let step = azimuth(pose) - azimuth(previous);
      if (step > 180) step -= 360; if (step < -180) step += 360;
      expect(step).toBeLessThanOrEqual(1e-6);
      expect(pose.position[1]).toBeLessThanOrEqual(height + 1e-9);
      turned += step; height = pose.position[1]; previous = pose;
    }
    expect(turned).toBeCloseTo(spiralDirectionDegrees, 4);
    const start = spiralPose(c4.to, spiralPhases.turnEnd), end = spiralPose(c4.to, spiralPhases.holdEnd);
    expect(Math.hypot(...start.position.map((value, i) => value - end.position[i]))).toBeLessThan(1.2);
    const distance = (pose: TravelPose) => Math.hypot(...pose.position.map((value, i) => value - singer[i]));
    expect(distance(spiralPose(c4.to, 1))).toBeLessThan(distance(end) / 2);
  });

  it('keeps the singer inside the frame from the aerial view to the wide shot', () => {
    for (let i = 0; i <= 100; i++) {
      const point = project(spiralPose(c4.to, spiralPhases.holdEnd * i / 100), [0, 2.6, 6.2]);
      expect(point.depth).toBeGreaterThan(0);
      expect(Math.abs(point.x)).toBeLessThan(0.5);
      expect(Math.abs(point.y)).toBeLessThan(0.85);
    }
  });

  it('is continuous in position, aim and field of view at every instant', () => {
    let previous = spiralPose(c4.to, 0);
    for (let i = 1; i <= 2000; i++) {
      const pose = spiralPose(c4.to, i / 2000);
      expect(Math.hypot(...pose.position.map((value, axis) => value - previous.position[axis]))).toBeLessThan(0.6);
      expect(Math.abs(pose.fovDegrees - previous.fovDegrees)).toBeLessThan(0.2);
      expect(Math.abs(pose.rotation.reduce((sum, value, axis) => sum + value * previous.rotation[axis], 0))).toBeGreaterThan(0.9995);
      previous = pose;
    }
  });

  it('refuses a blocked movement before acquisition, and invalid progress', () => {
    expect(() => createSpiralPath(cameras[3], [{ id: 'w', label: 'mur de test', min: [-2, 0, -4], max: [2, 8, -3.5] }])).toThrow('Spirale bloquée : mur de test');
    expect(() => spiralPose(c4.to, Number.NaN)).toThrow('non finie');
  });
});

describe('spiral passage', () => {
  it('has its own duration range and one viewpoint shared by simultaneous targets', () => {
    expect(transitionSettings({ mode: 'drone-spiral', order: 'staggered' })).toMatchObject({ durationMs: 8500, order: 'simultaneous' });
    expect(transitionSettings({ mode: 'drone-spiral', durationMs: 100 }).durationMs).toBe(4000);
    expect(transitionSettings({ mode: 'drone-spiral', durationMs: 90_000 }).durationMs).toBe(10_000);
    const plan = captureTravelPlan(planTransition({ 1: 1, 2: 2, 3: 3 }, 4, [1, 2, 3], { mode: 'drone-spiral' }), cameras, obstacles);
    expect(plan.maxActiveSources).toBe(5);
    expect(plan.totalMs).toBe(8500);
    expect(new Set(plan.travel!.map((leg) => leg.path)).size).toBe(1);
  });

  it('also plays on screens already showing B, unlike the other passages', () => {
    const routes = { 1: 4, 2: 4, 3: 1 } as const;
    expect(planTransition(routes, 4, [1, 2], { mode: 'drone-spiral' }).steps.map((step) => step.screen)).toEqual([1, 2]);
    expect(planTransition(routes, 4, [1, 2], { mode: 'dissolve' }).steps).toEqual([]);
  });

  it('gives a new pose to every rendered frame without waiting for a presentation, and reports a GPU error', async () => {
    const f = pass(), session = await f.prepare();
    await session.render(transitionFrame(f.plan, 0));
    const presentations = f.presentations();
    for (let i = 1; i <= 60; i++) await session.render(transitionFrame(f.plan, i * 1000 / 60));
    expect(f.poses).toHaveLength(60);
    expect(f.presentations()).toBe(presentations);
    f.failDraw(new Error('Erreur GPU simulée.'));
    await session.render(transitionFrame(f.plan, 1100)); await Promise.resolve(); await Promise.resolve();
    await expect(session.render(transitionFrame(f.plan, 1200))).rejects.toThrow('Erreur GPU simulée.');
    session.rollback(); expect([...f.textures.values()]).toEqual(['A1', 'A2', 'A3']);
  });

  function pass(routes = { 1: 1, 2: 2, 3: 3 } as const, targets = [1, 2, 3]) {
    let presentations = 0, drawError: Error | undefined;
    const plan = captureTravelPlan(planTransition(routes, 4, targets, { mode: 'drone-spiral' }), cameras, obstacles);
    const textures = new Map<ScreenId, string>([[1, 'A1'], [2, 'A2'], [3, 'A3']]);
    const poses: TravelPose[] = [];
    const temporary = { texture: 'TEMP', ready: Promise.resolve(), consumer: { owner: 't', source: 'temporary' as const, use: 'travel' as const, rendering: true },
      setPose: (pose: TravelPose) => { poses.push(pose); }, waitForFrame: async () => { if (drawError) throw drawError; }, setRenderingEnabled: vi.fn(), dispose: vi.fn() };
    const travel = createTravelPass({ sources: { retain: vi.fn(), retainTemporary: vi.fn(() => temporary) },
      surfaces: new Map([...textures.keys()].map((id) => [id, { getTexture: () => textures.get(id)!, setTexture: (texture: string | null) => { textures.set(id, texture!); } }])),
      waitForPresentation: () => { presentations++; return { ready: Promise.resolve(), dispose: vi.fn() }; } });
    const pairs = new Map(plan.steps.map((step) => [step.screen, { from: textures.get(step.screen)!, to: 'B' }]));
    return { plan, textures, poses, temporary, presentations: () => presentations, failDraw: (error: Error) => { drawError = error; }, prepare: () => travel.prepare(plan, pairs, new AbortController().signal) };
  }

  it('shows the same temporary image on all targets, then B on all, with a single reserved source', async () => {
    const f = pass(), session = await f.prepare();
    await session.render(transitionFrame(f.plan, 0));
    expect([...f.textures.values()]).toEqual(['TEMP', 'TEMP', 'TEMP']);
    await session.render(transitionFrame(f.plan, 4000));
    expect(f.poses.at(-1)).toEqual(spiralPose(c4.to, 4000 / 8500));
    await session.render(transitionFrame(f.plan, 8500));
    expect(f.poses.at(-1)).toEqual(c4.to);
    expect([...f.textures.values()]).toEqual(['B', 'B', 'B']);
    await session.commit(); session.complete();
    expect(f.temporary.dispose).toHaveBeenCalledOnce();
  });

  it('keeps screens outside the targets and restores every image when cancelled', async () => {
    const f = pass({ 1: 1, 2: 2, 3: 3 }, [1, 3]), session = await f.prepare();
    await session.render(transitionFrame(f.plan, 3000));
    expect([...f.textures.values()]).toEqual(['TEMP', 'A2', 'TEMP']);
    session.rollback();
    expect([...f.textures.values()]).toEqual(['A1', 'A2', 'A3']);
    expect(f.temporary.dispose).toHaveBeenCalledOnce();
  });
});
