import { describe, expect, it } from 'vitest';
import { isPanelSlider, panelSliders, sliderFaceOffset, sliderFraction, sliderFractionAt, sliderTrack, sliderValue } from '../../src/domain/direction/panelSlider';
import { panelButtons } from '../../src/domain/direction/panelLayout';

describe('panel sliders (FOV, ZOOM)', () => {
  it('maps the track to whole values, ZOOM growing to the right as the FOV narrows', () => {
    expect(isPanelSlider('fov-slider')).toBe(true); expect(isPanelSlider('projection-zoom')).toBe(true); expect(isPanelSlider('aim')).toBe(false);
    expect([sliderValue('fov-slider', 0), sliderValue('fov-slider', 0.5), sliderValue('fov-slider', 1)]).toEqual([20, 55, 90]);
    expect([sliderValue('projection-zoom', 0), sliderValue('projection-zoom', 1)]).toEqual([panelSliders['projection-zoom'].max, panelSliders['projection-zoom'].min]);
    expect(sliderValue('fov-slider', -3)).toBe(20); expect(sliderValue('fov-slider', 7)).toBe(90);
    for (const id of ['fov-slider', 'projection-zoom'] as const) for (const value of [20, 34, 61, 90]) expect(sliderValue(id, sliderFraction(id, value))).toBe(value);
  });

  it('converts a point of the face to the track and back', () => {
    expect(sliderFractionAt(0)).toBe(0); expect(sliderFractionAt(1)).toBe(1);
    expect(sliderFractionAt(sliderTrack.start)).toBe(0); expect(sliderFractionAt(sliderTrack.end)).toBe(1);
    expect(sliderFractionAt((sliderTrack.start + sliderTrack.end) / 2)).toBeCloseTo(0.5, 12);
    for (const fraction of [0, 0.25, 0.8, 1]) expect(sliderFractionAt(sliderFaceOffset(fraction, 5.8) / 5.8 + 0.5)).toBeCloseTo(fraction, 12);
    expect(() => sliderFractionAt(Number.NaN)).toThrow('Position du curseur non finie.');
  });

  it('gives each slider a wide key inside the panel', () => {
    const fov = panelButtons.find((button) => button.id === 'fov-slider')!, zoom = panelButtons.find((button) => button.id === 'projection-zoom')!;
    expect(fov.width).toBeGreaterThan(6); expect(zoom.width).toBeGreaterThan(3.9);
    // FOV is the last row of the editing keys, under AIDES and PAUSE, above the message; nothing overlaps it.
    const pause = panelButtons.find((button) => button.id === 'pause')!;
    expect(fov.y).toBeLessThan(pause.y); expect(fov.y - fov.height / 2).toBeGreaterThan(-2.645);
    const editing = panelButtons.filter((button) => ['all', 'broadcast', 'move', 'rotate', 'aim', 'reset', 'aids', 'pause'].includes(button.id));
    for (const button of editing) expect(Math.abs(button.y - fov.y)).toBeGreaterThanOrEqual((button.height + fov.height) / 2);
  });
});

