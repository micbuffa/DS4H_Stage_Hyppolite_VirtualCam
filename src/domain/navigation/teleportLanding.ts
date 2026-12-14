export interface LandingPoint { x: number; y: number; z: number }
export type ClearanceProbe = (x: number, y: number, z: number, dx: number, dy: number, dz: number, length: number) => boolean;
export const TELEPORT_BODY_RADIUS = .18;

/** Reject walls, undersides, and destinations occupied by solid scenery. No engine dependency. */
export function canTeleportTo(point: LandingPoint, normalY: number, height: number, blocked: ClearanceProbe): boolean {
  if (![point.x, point.y, point.z, normalY, height].every(Number.isFinite) ||
      normalY < Math.cos(Math.PI / 6) || height < .3 || height > 3) return false;
  const bottom = point.y + .06, clearance = height + .12;
  if (blocked(point.x, bottom, point.z, 0, 1, 0, clearance)) return false;
  // Sample a narrow standing volume: small enough to land in the middle of a stair tread.
  for (let i = 0; i < 8; i++) {
    const dx = Math.cos(i * Math.PI / 4), dz = Math.sin(i * Math.PI / 4);
    if (blocked(point.x + dx * TELEPORT_BODY_RADIUS, bottom, point.z + dz * TELEPORT_BODY_RADIUS, 0, 1, 0, clearance)) return false;
    for (const fraction of [.15, .55, 1]) {
      if (blocked(point.x, bottom + height * fraction, point.z, dx, 0, dz, TELEPORT_BODY_RADIUS)) return false;
    }
  }
  return true;
}
