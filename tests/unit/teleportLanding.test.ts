import { describe, expect, it, vi } from 'vitest';
import { canTeleportTo } from '../../src/domain/navigation/teleportLanding';
import type { ClearanceProbe } from '../../src/domain/navigation/teleportLanding';

describe('destination de téléportation', () => {
  it('accepte une marche et un plateau libres, quelle que soit leur altitude', () => {
    for (const y of [0, .375, .75, 1.125, 1.5, 6]) expect(canTeleportTo({ x: 2, y, z: 5 }, 1, 1.65, () => false)).toBe(true);
  });
  it.each([0, -.5, -1, .5, NaN])('refuse une surface verticale, inversée ou trop inclinée (%s)', normal => {
    const probe = vi.fn<ClearanceProbe>(() => false);
    expect(canTeleportTo({ x: 0, y: 1.5, z: 2 }, normal, 1.65, probe)).toBe(false);
    expect(probe).not.toHaveBeenCalled();
  });
  it('refuse une destination sous un volume solide ou trop proche d’un obstacle', () => {
    expect(canTeleportTo({ x: 0, y: 0, z: 2 }, 1, 1.65, (_x, _y, _z, _dx, dy) => dy === 1)).toBe(false);
    expect(canTeleportTo({ x: 0, y: 0, z: 2 }, 1, 1.65, (_x, _y, _z, dx) => dx > .9)).toBe(false);
  });
  it('utilise la hauteur réelle et tolère les positions assises', () => {
    const probe = vi.fn<ClearanceProbe>(() => false);
    expect(canTeleportTo({ x: 0, y: 1.5, z: 2 }, 1, .9, probe)).toBe(true);
    expect(probe.mock.calls[0][6]).toBeCloseTo(1.02);
  });
  it.each([0, -1, NaN, Infinity, 4])('refuse une hauteur absente ou invalide (%s)', height => {
    expect(canTeleportTo({ x: 0, y: 0, z: 0 }, 1, height, () => false)).toBe(false);
  });
  it('refuse des coordonnées non finies', () => {
    expect(canTeleportTo({ x: NaN, y: 0, z: 0 }, 1, 1.65, () => false)).toBe(false);
  });
});
