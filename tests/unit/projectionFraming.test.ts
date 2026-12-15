import { describe, expect, it } from 'vitest';
import {
  checkFramingPath, clampFraming, concertFramingEnvelope, generalFraming, interpolateFraming, normalizeAzimuth, projectionLimits,
  projectionMotionLimits, projectionPose, projectionPosition, shortestAzimuthDelta, validateFraming, validateMotionLimits, validateProjectionLimits,
} from '../../src/domain/projection/projectionFraming';
import type { ProjectionFraming } from '../../src/domain/projection/projectionFraming';
import { createConcertTravelObstacles } from '../../src/domain/concert/travelObstacles';
import { segmentHitsBox, segmentHitsObstacle } from '../../src/domain/cameras/travelCollision';
import type { TravelObstacle } from '../../src/domain/cameras/travelCollision';
import { assertCameraId } from '../../src/domain/cameras/cameraDefinition';

const framing = (overrides: Partial<ProjectionFraming> = {}): ProjectionFraming => ({
  target: [0, 5, 10], azimuthDegrees: 0, elevationDegrees: 20, radius: 20, fovDegrees: 60, ...overrides,
});
const obstacles = createConcertTravelObstacles();
const radians = (degrees: number) => degrees * Math.PI / 180;

/** Projects a world point into the normalised image plane of a pose (−1…1 means inside the frame). */
function imagePoint(f: ProjectionFraming, point: readonly number[], aspect = 16 / 9) {
  const position = projectionPosition(f);
  const elevation = radians(f.elevationDegrees), azimuth = radians(f.azimuthDegrees);
  const forward = [-Math.sin(azimuth) * Math.cos(elevation), -Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)];
  const right = [Math.cos(azimuth), 0, Math.sin(azimuth)];
  const up = [forward[1] * right[2] - forward[2] * right[1], forward[2] * right[0] - forward[0] * right[2], forward[0] * right[1] - forward[1] * right[0]].map((v) => -v);
  const relative = point.map((value, i) => value - position[i]);
  const dot = (a: number[]) => a.reduce((sum, value, i) => sum + value * relative[i], 0);
  const tan = Math.tan(radians(f.fovDegrees) / 2);
  return { x: dot(right) / (dot(forward) * tan * aspect), y: dot(up) / (dot(forward) * tan), depth: dot(forward) };
}

describe('projection framing contract', () => {
  it('keeps the general camera outside the numbered registry', () => {
    expect(() => assertCameraId(19)).toThrow();
    expect(() => assertCameraId(0)).toThrow();
    expect(Object.keys(generalFraming())).not.toContain('id');
  });

  it('declares the limits of section 5.5.2 and rejects inconsistent ones', () => {
    expect(projectionLimits.fovDegrees).toEqual({ min: 20, max: 90, initial: 60 });
    expect(projectionLimits.elevationDegrees.min).toBe(10);
    expect(projectionLimits.elevationDegrees.max).toBe(80);
    expect(projectionLimits.position.min[1]).toBe(0.5);
    expect(projectionMotionLimits).toEqual({ rotationDegreesPerSecond: 30, targetMetersPerSecond: 2, zoomDegreesPerSecond: 15, slowFactor: 0.25 });
    expect(() => validateProjectionLimits(projectionLimits)).not.toThrow();
    expect(() => validateProjectionLimits({ ...projectionLimits, fovDegrees: { min: 10, max: 90, initial: 60 } })).toThrow('Limites');
    expect(() => validateProjectionLimits({ ...projectionLimits, elevationDegrees: { min: 10, max: 95, initial: 20 } })).toThrow('Limites');
    expect(() => validateProjectionLimits({ ...projectionLimits, position: { min: [-40, 0, -40], max: [40, 35, 40] } })).toThrow('Limites');
    expect(() => validateMotionLimits({ ...projectionMotionLimits, slowFactor: 0 })).toThrow('Vitesses');
    expect(() => validateMotionLimits({ ...projectionMotionLimits, zoomDegreesPerSecond: Number.NaN })).toThrow('Vitesses');
  });

  it('rejects non-finite, incomplete or out-of-bounds framings with explicit messages', () => {
    expect(() => validateFraming(framing({ fovDegrees: Number.NaN }))).toThrow('non fini');
    expect(() => validateFraming(framing({ target: [0, 5] as unknown as ProjectionFraming['target'] }))).toThrow('incomplet');
    expect(() => validateFraming(framing({ fovDegrees: 19 }))).toThrow('Zoom hors limites');
    expect(() => validateFraming(framing({ fovDegrees: 91 }))).toThrow('Zoom hors limites');
    expect(() => validateFraming(framing({ elevationDegrees: 9 }))).toThrow('Élévation');
    expect(() => validateFraming(framing({ elevationDegrees: 81 }))).toThrow('Élévation');
    expect(() => validateFraming(framing({ radius: 1 }))).toThrow('Distance');
    expect(() => validateFraming(framing({ target: [0, 5, 30] }))).toThrow('enveloppe');
    expect(() => validateFraming(framing({ target: [0, 0, 10], elevationDegrees: 10, radius: 2.5, fovDegrees: 60 }))).toThrow('Distance');
  });

  it('refuses a camera below the minimum height', () => {
    const limits = { ...projectionLimits, radius: { min: 1, max: 45 } };
    // Target on the ground, 10° elevation, 2 m away: camera at 0.35 m.
    expect(() => validateFraming(framing({ target: [0, 0, 10], elevationDegrees: 10, radius: 2 }), limits)).toThrow('hauteur minimale');
  });

  it('copies and freezes the framing, with a continuous azimuth', () => {
    const input = { ...framing({ azimuthDegrees: 540 }), target: [1, 2, 3] as [number, number, number] };
    const valid = validateFraming(input);
    input.target[0] = 9;
    expect(valid.target).toEqual([1, 2, 3]);
    expect(valid.azimuthDegrees).toBe(180);
    expect(Object.isFrozen(valid) && Object.isFrozen(valid.target)).toBe(true);
    expect(normalizeAzimuth(-190)).toBe(170);
    expect(() => normalizeAzimuth(Number.POSITIVE_INFINITY)).toThrow();
  });

  it('clamps command input without altering the azimuth', () => {
    expect(clampFraming(framing({ fovDegrees: 120, elevationDegrees: 2, radius: 999, target: [-50, 20, 10], azimuthDegrees: 400 }))).toEqual({
      target: [-22, 12, 10], azimuthDegrees: 40, elevationDegrees: 10, radius: 45, fovDegrees: 90,
    });
    expect(() => clampFraming(framing({ radius: Number.NaN }))).toThrow('non fini');
  });

  it('orbits around the target without roll: the horizon stays level', () => {
    for (const azimuthDegrees of [0, 45, 90, 180, -135]) {
      const f = framing({ azimuthDegrees });
      const position = projectionPosition(f);
      expect(Math.hypot(...position.map((value, i) => value - f.target[i]))).toBeCloseTo(f.radius, 9);
      const [x, y, z, w] = projectionPose(f).rotation;
      // Local right axis of the quaternion: its vertical component is zero when there is no roll.
      const rightY = 2 * (x * y + w * z);
      expect(Math.abs(rightY)).toBeLessThan(1e-9);
    }
    expect(projectionPosition(framing())[2]).toBeLessThan(10);
    expect(projectionPosition(framing({ azimuthDegrees: 90 }))[0]).toBeGreaterThan(0);
  });

  it('interpolates azimuth through the shortest arc', () => {
    expect(shortestAzimuthDelta(170, -170)).toBe(20);
    expect(shortestAzimuthDelta(-170, 170)).toBe(-20);
    expect(shortestAzimuthDelta(0, 180)).toBe(180);
    const mid = interpolateFraming(framing({ azimuthDegrees: 170, fovDegrees: 40 }), framing({ azimuthDegrees: -170, fovDegrees: 80 }), 0.5);
    expect(Math.abs(mid.azimuthDegrees)).toBeCloseTo(180, 9);
    expect(mid.fovDegrees).toBe(60);
    expect(() => interpolateFraming(framing(), framing(), 1.5)).toThrow('Progression');
  });

  it('computes a general view containing the stage, roof and three screens in 16:9 with margin', () => {
    const envelope = concertFramingEnvelope();
    expect(envelope.min[0]).toBe(-21);
    expect(envelope.max[0]).toBe(21);
    const general = generalFraming();
    expect(general.azimuthDegrees).toBe(0);
    expect(general.fovDegrees).toBe(60);
    expect(general.elevationDegrees).toBe(20);
    let extreme = 0;
    for (const x of [envelope.min[0], envelope.max[0]]) for (const y of [envelope.min[1], envelope.max[1]]) for (const z of [envelope.min[2], envelope.max[2]]) {
      const point = imagePoint(general, [x, y, z]);
      expect(point.depth).toBeGreaterThan(0);
      expect(Math.abs(point.x)).toBeLessThanOrEqual(1 - 2 * projectionLimits.margin + 1e-9);
      expect(Math.abs(point.y)).toBeLessThanOrEqual(1 - 2 * projectionLimits.margin + 1e-9);
      extreme = Math.max(extreme, Math.abs(point.x), Math.abs(point.y));
    }
    // Tight fit: the framing is not arbitrarily far.
    expect(extreme).toBeCloseTo(1 - 2 * projectionLimits.margin, 6);
    expect(checkFramingPath(general, general, obstacles)).toEqual({ ok: true });
  });

  it('refuses a general view that cannot fit within the radius bounds', () => {
    expect(() => generalFraming(undefined, { ...projectionLimits, radius: { min: 4, max: 10 } })).toThrow('Distance');
    expect(() => generalFraming(undefined, projectionLimits, 0)).toThrow('Format');
  });

  it('accepts a free orbit around the concert and validates the real arc', () => {
    const general = generalFraming();
    expect(checkFramingPath(general, { ...general, azimuthDegrees: 60 }, obstacles)).toEqual({ ok: true });
    expect(checkFramingPath(general, { ...general, fovDegrees: 25 }, obstacles)).toEqual({ ok: true });
  });

  it('stops before a declared obstacle at the last safe framing, without jumping across', () => {
    const wall: TravelObstacle = { id: 'wall', label: 'mur de test', min: [5, 0, -20], max: [5.2, 30, 20] };
    const from = framing({ target: [0, 5, 0], radius: 10 }), to = { ...from, azimuthDegrees: 60 };
    const check = checkFramingPath(from, to, [wall]);
    expect(check.ok).toBe(false);
    if (check.ok) return;
    expect(check.reason).toBe('Mouvement arrêté avant mur de test.');
    expect(check.progress).toBeGreaterThan(0);
    expect(check.progress).toBeLessThan(1);
    expect(projectionPosition(check.safe)[0]).toBeLessThan(5 - projectionLimits.clearance);
    expect(checkFramingPath(from, check.safe, [wall])).toEqual({ ok: true });
  });

  it('detects an obstacle crossed by the arc even when both ends are clear', () => {
    // Both endpoints lie on the −X and +X sides; the 180° arc passes through a post in front of the target.
    const post: TravelObstacle = { id: 'post', label: 'poteau', min: [-0.5, 0, -10.5], max: [0.5, 30, -9.5] };
    const from = framing({ target: [0, 5, 0], radius: 10, elevationDegrees: 10, azimuthDegrees: -90 });
    const to = { ...from, azimuthDegrees: 90 };
    expect(segmentHitsBox(projectionPosition(from), projectionPosition(to), post, 0.3)).toBe(false);
    const check = checkFramingPath(from, to, [post]);
    expect(check.ok).toBe(false);
  });

  it('refuses a path that leaves the camera bounds and reports a blocked start', () => {
    // Both ends are inside the bounds; the shortest arc passes behind the stage, beyond z = 40.
    const from = framing({ target: [0, 5, 10], radius: 35, elevationDegrees: 20, azimuthDegrees: -135 });
    const check = checkFramingPath(from, { ...from, azimuthDegrees: 135 }, []);
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.reason).toBe('Caméra de projection hors limites.');
    // Camera at 1.5 m above the ground, inside the stage deck volume.
    const inside = framing({ target: [0, 0.8, 10], elevationDegrees: 10, radius: 4 });
    const blocked = checkFramingPath(inside, inside, obstacles);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.progress).toBe(0);
  });

  it('keeps the historical travel bounds for capture cameras', () => {
    const box: TravelObstacle = { id: 'b', label: 'b', min: [0, 0, 30], max: [1, 1, 31] };
    expect(() => segmentHitsObstacle([0, 1, 30], [0, 1, 32], box, 0)).toThrow('hors limites');
    expect(segmentHitsBox([0, 1, 29], [0, 1, 32], box, 0)).toBe(true);
    expect(() => segmentHitsBox([0, Number.NaN, 0], [0, 1, 0], box, 0)).toThrow('non fini');
  });
});
