import { describe, expect, it } from 'vitest';
import { draggedValue, framingSliderRange, framingSlidersModel, hubAxis, sameOrbit } from '../../src/application/presentation/framingSlidersModel';
import { generalFraming, projectionLimits } from '../../src/domain/projection/projectionFraming';
import { initialProjectionSession } from '../../src/domain/projection/projectionSession';
import type { ProjectionSession } from '../../src/domain/projection/projectionSession';
import { cameraSource, generalSource } from '../../src/domain/projection/projectionSource';

const projecting: ProjectionSession = { ...initialProjectionSession, phase: 'projecting', destination: 'local-window' };

describe('projection circle (ORBITE and HAUTEUR sliders)', () => {
  it('is shown only while the projection is launched', () => {
    const framing = generalFraming();
    expect(framingSlidersModel({ session: initialProjectionSession, source: generalSource, framing }).visible).toBe(false);
    expect(framingSlidersModel({ session: { ...initialProjectionSession, preview: true }, source: generalSource, framing }).visible).toBe(false);
    expect(framingSlidersModel({ session: projecting, source: generalSource, framing })).toMatchObject({ visible: true, enabled: true, reason: '' });
  });

  it('shows the goal of the general camera: one turn for ORBITE, the elevation bounds for HAUTEUR', () => {
    const model = framingSlidersModel({ session: projecting, source: generalSource, framing: generalFraming(), goalAzimuthDegrees: -179.6, goalElevationDegrees: 44.6 });
    expect(model.orbit).toEqual({ min: -180, max: 180, value: -180 });
    expect(model.height).toEqual({ min: projectionLimits.elevationDegrees.min, max: projectionLimits.elevationDegrees.max, value: 45 });
    expect(framingSliderRange('height')).toEqual({ min: 10, max: 80 });
    // Without a goal, the current framing.
    expect(framingSlidersModel({ session: projecting, source: generalSource, framing: generalFraming() }).height.value).toBe(Math.round(generalFraming().elevationDegrees));
  });

  it('is disabled, with the reason as tooltip, while a camera is projected', () => {
    const model = framingSlidersModel({ session: projecting, source: cameraSource(5), framing: generalFraming() });
    expect(model).toMatchObject({ visible: true, enabled: false });
    expect(model.reason).toContain('la projection montre C5');
  });

  it('gives a drag started at the crossing to the slider of the first clear movement', () => {
    expect(hubAxis(1, 1)).toBeNull();
    expect(hubAxis(6, 2)).toBe('orbit');
    expect(hubAxis(-2, -6)).toBe('height');
    // 116 px of track for one turn: 29 px is a quarter turn; bounded and whole.
    expect(draggedValue({ min: -180, max: 180 }, 0, 29, 116)).toBe(90);
    expect(draggedValue({ min: -180, max: 180 }, 170, 40, 116)).toBe(180);
    expect(draggedValue({ min: 10, max: 80 }, 20, 10, 116)).toBe(26);
    expect(draggedValue({ min: 10, max: 80 }, 20, -50, 116)).toBe(10);
  });

  it('treats −180° and 180° as the same ORBITE position', () => {
    expect(sameOrbit(-180, 180)).toBe(true);
    expect(sameOrbit(10, 10.4)).toBe(true);
    expect(sameOrbit(10, 12)).toBe(false);
  });
});
