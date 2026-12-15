import { describe, expect, it } from 'vitest';
import { clampOverlay, moveOverlay, overlayHalfSize, overlayTransform, panelOverlay, parseOverlayCenter } from '../../src/domain/direction/panelOverlay';
import { panelPlacement } from '../../src/domain/direction/panelLayout';

const wide = 16 / 9;

describe('director panel over the view', () => {
  it('keeps the panel proportions and its share of the view height, whatever the window', () => {
    expect(overlayHalfSize(wide).height).toBe(panelOverlay.heightShare);
    expect(overlayHalfSize(wide).width * wide / overlayHalfSize(wide).height).toBeCloseTo(panelPlacement.width / panelPlacement.height);
    expect(() => overlayHalfSize(0)).toThrow('Format de vue invalide');
  });

  it('starts bottom right, fully visible', () => {
    const { x, y } = clampOverlay(panelOverlay.center, wide), half = overlayHalfSize(wide);
    expect(x + half.width).toBeLessThanOrEqual(1);
    expect(y - half.height).toBeGreaterThanOrEqual(-1);
    expect(x).toBeGreaterThan(0); expect(y).toBeLessThan(0);
  });

  it('follows a drag in pixels and never leaves the view', () => {
    const start = { x: 0, y: 0 };
    expect(moveOverlay(start, 128, -72, 1280, 720)).toEqual({ x: 0.2, y: 0.2 });
    const far = moveOverlay(start, -5000, 5000, 1280, 720), half = overlayHalfSize(wide);
    expect(far.x).toBeCloseTo(-(1 - half.width - panelOverlay.margin));
    expect(far.y).toBeCloseTo(-(1 - half.height - panelOverlay.margin));
    // A view narrower than the panel keeps it centred.
    expect(clampOverlay({ x: 0.9, y: 0 }, 0.4).x).toBe(0);
    expect(moveOverlay(start, 10, 10, 0, 0, wide)).toEqual(start);
  });

  it('places the model in front of the observer so that it covers the chosen share of the view', () => {
    const fov = 0.8, { scale, position } = overlayTransform({ x: 0, y: 0 }, fov, wide);
    const visible = 2 * panelOverlay.distance * Math.tan(fov / 2);
    expect(panelPlacement.height * scale / visible).toBeCloseTo(panelOverlay.heightShare);
    expect(position).toEqual([0, 0, panelOverlay.distance]);
    const right = overlayTransform({ x: 0.5, y: -0.5 }, fov, wide).position;
    expect(right[0] / (right[2] * Math.tan(fov / 2) * wide)).toBeCloseTo(0.5);
    expect(right[1] / (right[2] * Math.tan(fov / 2))).toBeCloseTo(-0.5);
    expect(() => overlayTransform({ x: 0, y: 0 }, 0, wide)).toThrow('Champ de vision invalide');
  });

  it('reads a stored place, ignoring damaged values', () => {
    expect(parseOverlayCenter('{"x":0.1,"y":-0.2}')).toEqual({ x: 0.1, y: -0.2 });
    expect(parseOverlayCenter('{"x":"a","y":0}')).toBeNull();
    expect(parseOverlayCenter('pas du json')).toBeNull();
    expect(parseOverlayCenter(null)).toBeNull();
  });
});
