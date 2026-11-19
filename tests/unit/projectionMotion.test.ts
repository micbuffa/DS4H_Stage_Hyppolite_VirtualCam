import { describe, expect, it } from 'vitest';
import { createMotion, isMoving, motionTiming, nudgeGoal, startPath, stepMotion, stopMotion } from '../../src/domain/projection/projectionMotion';
import type { MotionContext, ProjectionMotion } from '../../src/domain/projection/projectionMotion';
import { generalFraming, interpolateFraming, projectionMotionLimits, projectionPosition, shortestAzimuthDelta } from '../../src/domain/projection/projectionFraming';
import type { ProjectionFraming } from '../../src/domain/projection/projectionFraming';
import type { TravelObstacle } from '../../src/domain/cameras/travelCollision';

const base: ProjectionFraming = { target: [0, 5, 0], azimuthDegrees: 0, elevationDegrees: 20, radius: 12, fovDegrees: 60 };
const context: MotionContext = { obstacles: [], slow: false };

function run(motion: ProjectionMotion, seconds: number, fps: number, ctx: MotionContext = context) {
  const samples: { t: number; motion: ProjectionMotion }[] = [];
  let m = motion, t = 0;
  const dt = 1 / fps;
  while (t < seconds - 1e-9) { m = stepMotion(m, dt, ctx).motion; t += dt; samples.push({ t, motion: m }); }
  return { motion: m, samples };
}
const at = (samples: { t: number; motion: ProjectionMotion }[], time: number) => samples.reduce((best, s) => Math.abs(s.t - time) < Math.abs(best.t - time) ? s : best).motion.current;

describe('goal commands', () => {
  it('clamps the goal to the projection limits and rejects non-finite input', () => {
    const motion = createMotion(base);
    expect(nudgeGoal(motion, { fov: -100 }).goal.fovDegrees).toBe(20);
    expect(nudgeGoal(motion, { fov: 100 }).goal.fovDegrees).toBe(90);
    expect(nudgeGoal(motion, { elevation: 200 }).goal.elevationDegrees).toBe(80);
    expect(nudgeGoal(motion, { right: 500 }).goal.target[0]).toBe(22);
    expect(nudgeGoal(motion, { azimuth: 400 }).goal.azimuthDegrees).toBe(40);
    expect(() => nudgeGoal(motion, { azimuth: Number.NaN })).toThrow('non finie');
  });

  it('moves the target on the horizontal plane relative to the camera orientation', () => {
    const front = nudgeGoal(createMotion(base), { right: 1, forward: 2 }).goal.target;
    expect(front).toEqual([1, 5, 2]);
    const side = nudgeGoal(createMotion({ ...base, azimuthDegrees: 90 }), { right: 1 }).goal.target;
    expect(side[0]).toBeCloseTo(0, 12); expect(side[1]).toBe(5); expect(side[2]).toBeCloseTo(1, 12);
  });

  it('does not move before time advances, and never catches up a long pause', () => {
    const moving = nudgeGoal(createMotion(base), { azimuth: 90 });
    expect(stepMotion(moving, 0, context).moved).toBe(false);
    const long = stepMotion(moving, 30, context).motion, short = stepMotion(moving, motionTiming.maxFrameSeconds, context).motion;
    expect(long.current).toEqual(short.current);
    expect(() => stepMotion(moving, -1, context)).toThrow('invalide');
    expect(() => stepMotion(moving, Number.NaN, context)).toThrow('invalide');
  });
});

describe('damped and bounded motion', () => {
  it('settles exactly on the goal, without overshoot', () => {
    const { motion, samples } = run(nudgeGoal(createMotion(base), { azimuth: 45, fov: -20, right: 3 }), 8, 60);
    expect(motion.current).toEqual(motion.goal);
    expect(isMoving(motion)).toBe(false);
    for (const { motion: m } of samples) {
      expect(m.current.azimuthDegrees).toBeLessThanOrEqual(45 + 1e-9);
      expect(m.current.fovDegrees).toBeGreaterThanOrEqual(40 - 1e-9);
      expect(m.current.target[0]).toBeLessThanOrEqual(3 + 1e-9);
    }
  });

  it('limits speed and acceleration on every channel', () => {
    const fps = 60, dt = 1 / fps;
    const { samples } = run(nudgeGoal(createMotion(base), { azimuth: 150, elevation: 40, fov: 25, right: 6, forward: 6 }), 10, fps);
    let previous = createMotion(base).current, previousSpeed = 0;
    for (const { motion } of samples) {
      const c = motion.current;
      const rotation = Math.abs(shortestAzimuthDelta(previous.azimuthDegrees, c.azimuthDegrees)) / dt;
      expect(rotation).toBeLessThanOrEqual(projectionMotionLimits.rotationDegreesPerSecond + 1e-6);
      expect(Math.abs(c.elevationDegrees - previous.elevationDegrees) / dt).toBeLessThanOrEqual(projectionMotionLimits.rotationDegreesPerSecond + 1e-6);
      expect(Math.abs(c.fovDegrees - previous.fovDegrees) / dt).toBeLessThanOrEqual(projectionMotionLimits.zoomDegreesPerSecond + 1e-6);
      expect(Math.hypot(c.target[0] - previous.target[0], c.target[2] - previous.target[2]) / dt).toBeLessThanOrEqual(projectionMotionLimits.targetMetersPerSecond + 1e-6);
      const acceleration = Math.abs(rotation - previousSpeed) / dt;
      expect(acceleration).toBeLessThanOrEqual(projectionMotionLimits.rotationDegreesPerSecond / motionTiming.accelerationSeconds * 1.05 + 1e-6);
      previous = c; previousSpeed = rotation;
    }
  });

  it('is independent of the frame rate', () => {
    const start = nudgeGoal(createMotion(base), { azimuth: 60, fov: -15, right: 2 });
    const runs = [24, 30, 60, 144].map((fps) => run(start, 3, fps).samples);
    for (const time of [0.25, 1, 2, 3]) {
      const reference = at(runs[2], time);
      for (const samples of runs) {
        const value = at(samples, time);
        // Sample times differ by at most half a frame at 24 fps: compare with that tolerance.
        expect(Math.abs(value.azimuthDegrees - reference.azimuthDegrees)).toBeLessThan(0.7);
        expect(Math.abs(value.fovDegrees - reference.fovDegrees)).toBeLessThan(0.35);
        expect(Math.abs(value.target[0] - reference.target[0])).toBeLessThan(0.05);
      }
    }
    // Once settled, every frame rate reaches exactly the same goal.
    for (const fps of [24, 30, 60, 144]) expect(run(start, 8, fps).motion.current).toEqual(start.goal);
  });

  it('uses 25 % of the speeds in slow mode', () => {
    const slow = { ...context, slow: true };
    const { samples } = run(nudgeGoal(createMotion(base), { azimuth: 90 }), 4, 60, slow);
    let peak = 0, previous = base.azimuthDegrees;
    for (const { motion } of samples) { peak = Math.max(peak, (motion.current.azimuthDegrees - previous) * 60); previous = motion.current.azimuthDegrees; }
    expect(peak).toBeLessThanOrEqual(30 * 0.25 + 1e-6);
    expect(peak).toBeGreaterThan(30 * 0.25 * 0.9);
  });

  it('keeps elevation, FOV and camera height within bounds whatever the input', () => {
    let motion = createMotion(base);
    for (let i = 0; i < 40; i++) {
      motion = nudgeGoal(motion, { elevation: i % 2 ? 90 : -90, fov: i % 3 ? 50 : -50 });
      motion = stepMotion(motion, 0.05, context).motion;
      expect(motion.current.elevationDegrees).toBeGreaterThanOrEqual(10);
      expect(motion.current.elevationDegrees).toBeLessThanOrEqual(80);
      expect(motion.current.fovDegrees).toBeGreaterThanOrEqual(20);
      expect(motion.current.fovDegrees).toBeLessThanOrEqual(90);
      expect(projectionPosition(motion.current)[1]).toBeGreaterThanOrEqual(0.5);
    }
  });
});

describe('obstacles, stop and validated returns', () => {
  const wall: TravelObstacle = { id: 'w', label: 'mur de test', min: [5, 0, -40], max: [5.4, 40, 40] };

  it('stops before an obstacle at the last safe framing, with no inertia', () => {
    const ctx = { obstacles: [wall], slow: false };
    let motion = nudgeGoal(createMotion({ ...base, radius: 10 }), { azimuth: 80 }), blocked: string | null = null;
    for (let i = 0; i < 600 && !blocked; i++) { const step = stepMotion(motion, 1 / 60, ctx); motion = step.motion; blocked = step.blocked; }
    expect(blocked).toBe('Mouvement arrêté avant mur de test.');
    expect(projectionPosition(motion.current)[0]).toBeLessThan(5 - 0.3);
    expect(motion.goal).toBe(motion.current);
    expect(isMoving(motion)).toBe(false);
    expect(stepMotion(motion, 1 / 60, ctx).moved).toBe(false);
  });

  it('stops immediately on interruption', () => {
    const moving = stepMotion(nudgeGoal(createMotion(base), { azimuth: 90 }), 0.2, context).motion;
    expect(isMoving(moving)).toBe(true);
    const stopped = stopMotion(moving);
    expect(stopped.current).toBe(moving.current);
    expect(isMoving(stopped)).toBe(false);
  });

  it('follows exactly the validated interpolation on a return, within the speed limits', () => {
    const general = generalFraming();
    const from = { ...general, azimuthDegrees: 120, fovDegrees: 35 };
    const started = startPath(createMotion(from), general, context);
    expect(started.refused).toBeNull();
    const duration = started.motion.path!.duration;
    expect(duration).toBeGreaterThanOrEqual(1.5 * 120 / 30);
    let motion = started.motion, t = 0, previous = from.azimuthDegrees;
    while (motion.path) {
      motion = stepMotion(motion, 1 / 60, context).motion; t = Math.min(duration, t + 1 / 60);
      const p = t / duration, expected = interpolateFraming(from, general, p * p * (3 - 2 * p));
      expect(motion.current.azimuthDegrees).toBeCloseTo(expected.azimuthDegrees, 6);
      expect(Math.abs(shortestAzimuthDelta(previous, motion.current.azimuthDegrees)) * 60).toBeLessThanOrEqual(30 + 1e-6);
      previous = motion.current.azimuthDegrees;
    }
    expect(motion.current).toEqual(general);
  });

  it('refuses a blocked return before moving, and a gesture interrupts a running return', () => {
    const post: TravelObstacle = { id: 'p', label: 'poteau', min: [-0.5, 0, -12.5], max: [0.5, 40, -11.5] };
    const from = { ...base, azimuthDegrees: -90 }, to = { ...base, azimuthDegrees: 90 };
    const refused = startPath(createMotion(from), to, { obstacles: [post], slow: false });
    expect(refused.refused).toBe('Mouvement arrêté avant poteau.');
    expect(refused.motion.current).toEqual(createMotion(from).current);
    const running = stepMotion(startPath(createMotion(from), to, context).motion, 0.5, context).motion;
    const nudged = nudgeGoal(running, { fov: -5 });
    expect(nudged.path).toBeNull();
    expect(nudged.goal.azimuthDegrees).toBeCloseTo(running.current.azimuthDegrees, 9);
  });
});
