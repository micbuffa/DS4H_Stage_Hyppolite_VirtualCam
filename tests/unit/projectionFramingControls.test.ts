import { describe, expect, it, vi } from 'vitest';
import { routingFixture } from '../helpers/routingFixture';
import { CameraEditor } from '../../src/application/commands/cameraEditor';
import { DirectorPanel } from '../../src/application/commands/directorPanel';
import { ProjectionController } from '../../src/application/commands/projectionController';
import type { GeneralViewLease, GeneralViewPort, ProjectionClock } from '../../src/application/ports/projection';
import type { TravelPose } from '../../src/domain/cameras/travelPath';
import type { TravelObstacle } from '../../src/domain/cameras/travelCollision';
import { generalFraming, interpolateFraming, projectionPosition } from '../../src/domain/projection/projectionFraming';
import { projectionCommands, projectionSteps, runProjectionCommand } from '../../src/domain/projection/projectionCommands';
import { sliderFraction } from '../../src/domain/direction/panelSlider';
import { panelButtons, panelFramingCommands } from '../../src/domain/direction/panelLayout';

class View implements GeneralViewPort<string> {
  poses: TravelPose[] = [];
  retain(owner: string): GeneralViewLease<string> { return { owner, ready: Promise.resolve(), texture: 'general', dispose: () => undefined }; }
  setPose(pose: TravelPose) { this.poses.push(pose); }
  counters() { return { scenePasses: 0, copies: 0, presentationDraws: 0, captures: 0, encoders: 0, tracks: 0 }; }
  reconfigure() { return Promise.resolve({ ok: true as const }); }
  nextImage() { return Promise.resolve(); }
}
const clock: ProjectionClock = { now: () => 0, delay: (_ms, signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))) };
const create = (obstacles: readonly TravelObstacle[] = []) => { const view = new View(); return { view, controller: new ProjectionController({ view, destinations: [], clock, obstacles }) }; };
const play = (controller: ProjectionController<string>, from: number, seconds: number, fps = 60) => {
  let t = from;
  for (; t <= from + seconds * 1000; t += 1000 / fps) controller.tick(t);
  return t;
};

describe('framing commands of the controller', () => {
  it('moves smoothly towards a nudged goal and applies each pose to the view only', () => {
    const { controller, view } = create();
    const general = controller.snapshot().framing;
    controller.nudge({ azimuth: 15 });
    expect(controller.snapshot()).toMatchObject({ moving: true, framing: general });
    controller.tick(0); controller.tick(100);
    const early = controller.snapshot().framing.azimuthDegrees;
    expect(early).toBeGreaterThan(0); expect(early).toBeLessThan(15);
    play(controller, 100, 5);
    expect(controller.snapshot()).toMatchObject({ moving: false });
    expect(controller.snapshot().framing.azimuthDegrees).toBeCloseTo(15, 9);
    expect(view.poses.length).toBeGreaterThan(10);
    expect(view.poses.at(-1)!.position).toEqual(projectionPosition(controller.snapshot().framing));
  });

  it('does not catch up time while no frame was rendered after an interruption', () => {
    const { controller } = create();
    controller.tick(0);
    controller.nudge({ azimuth: 40 });
    controller.tick(50);
    controller.interrupt('Mouvement arrêté : onglet masqué.');
    const stopped = controller.snapshot();
    expect(stopped).toMatchObject({ moving: false, notice: 'Mouvement arrêté : onglet masqué.' });
    controller.tick(60_000);
    expect(controller.snapshot().framing).toBe(stopped.framing);
    controller.interrupt('ignored'); expect(controller.snapshot().notice).toBe('Mouvement arrêté : onglet masqué.');
  });

  it('restores the gesture start on Escape through a validated return, and keeps the goal on release', () => {
    const { controller } = create();
    controller.tick(0);
    const start = controller.snapshot().framing;
    controller.beginGesture();
    expect(controller.snapshot().gesture).toBe(true);
    controller.nudge({ azimuth: 10, fov: -10 });
    let t = play(controller, 0, 0.5);
    expect(controller.snapshot().framing).not.toEqual(start);
    expect(controller.cancelGesture()).toEqual({ ok: true });
    expect(controller.snapshot().gesture).toBe(false);
    t = play(controller, t, 5);
    expect(controller.snapshot().framing).toEqual(start);

    controller.beginGesture(); controller.nudge({ fov: -10 }); controller.endGesture();
    play(controller, t, 5);
    expect(controller.snapshot().framing.fovDegrees).toBeCloseTo(start.fovDegrees - 10, 9);
    expect(controller.cancelGesture()).toEqual({ ok: true });
  });

  it('keeps a blocked move at its last safe framing and refuses a blocked VUE GÉNÉRALE', () => {
    const general = generalFraming();
    const side = { ...general, azimuthDegrees: 90 }, close = { ...side, radius: general.radius / 2 };
    const [x, y, z] = projectionPosition(interpolateFraming(close, general, 0.5));
    const post: TravelObstacle = { id: 'p', label: 'poteau', min: [x - 0.5, y - 0.5, z - 0.5], max: [x + 0.5, y + 0.5, z + 0.5] };
    const view = new View();
    const controller = new ProjectionController({ view, destinations: [], clock, obstacles: [post], general });
    controller.frame(side); controller.frame(close);
    controller.beginGesture();
    controller.frame(general);
    // frame() validates its own path: the post blocks it before reaching the general view.
    expect(controller.snapshot().notice).toBe('Mouvement arrêté avant poteau.');
    const kept = controller.snapshot().framing;
    const result = controller.cancelGesture();
    expect(result.ok).toBe(true);
    expect(controller.returnToGeneral().ok).toBe(false);
    expect(controller.snapshot().framing).toBe(kept);
    expect(controller.snapshot().notice).toContain('Retour à la vue générale refusé');
  });

  it('reduces speeds in slow mode and reports it', () => {
    const normal = create().controller, slow = create().controller;
    slow.setSlow(true);
    expect(slow.snapshot().slow).toBe(true);
    for (const controller of [normal, slow]) { controller.tick(0); controller.nudge({ azimuth: 60 }); play(controller, 0, 1); }
    expect(slow.snapshot().framing.azimuthDegrees).toBeLessThan(normal.snapshot().framing.azimuthDegrees * 0.4);
    expect(slow.snapshot().framing.azimuthDegrees).toBeLessThanOrEqual(30 * 0.25 + 1e-6);
  });

  it('stops before a declared obstacle with a visible explanation', () => {
    const wall: TravelObstacle = { id: 'w', label: 'mur', min: [6, 0, -40], max: [6.5, 40, 40] };
    const { controller } = create([wall]);
    controller.tick(0);
    controller.nudge({ azimuth: 90 });
    play(controller, 0, 10);
    expect(controller.snapshot()).toMatchObject({ moving: false, notice: 'Mouvement arrêté avant mur.' });
    expect(projectionPosition(controller.snapshot().framing)[0]).toBeLessThan(6);
  });

  it('rejects a non-finite tick', () => {
    const { controller } = create();
    expect(() => controller.tick(Number.NaN)).toThrow('invalide');
  });
});

describe('shared discrete commands', () => {
  it('maps every button to one bounded step, VUE GÉNÉRALE and the speed toggle', () => {
    const actions = { nudge: vi.fn(), returnToGeneral: vi.fn(() => ({ ok: true })), setSlow: vi.fn(), snapshot: () => ({ slow: false }) };
    for (const command of projectionCommands) runProjectionCommand(actions, command);
    expect(actions.nudge).toHaveBeenCalledTimes(10);
    expect(actions.nudge).toHaveBeenCalledWith({ azimuth: -projectionSteps.orbitDegrees });
    expect(actions.nudge).toHaveBeenCalledWith({ fov: -projectionSteps.zoomDegrees });
    expect(actions.nudge).toHaveBeenCalledWith({ forward: projectionSteps.targetMeters });
    expect(actions.returnToGeneral).toHaveBeenCalledOnce();
    expect(actions.setSlow).toHaveBeenCalledWith(true);
    expect(() => runProjectionCommand(actions, 'jump' as never)).toThrow('inconnue');
  });
});

describe('PROJECTION page of the panel', () => {
  const fixture = () => {
    const f = routingFixture();
    const editor = new CameraEditor(f.cameras, { suspend: vi.fn(), resume: vi.fn() });
    const { controller, view } = create();
    const panel = new DirectorPanel(f.cameras, f.director, editor, { render: vi.fn() }, vi.fn(), undefined, undefined, controller);
    const state = (id: string) => panel.model().buttons.find((entry) => entry.id === id)!;
    return { ...f, controller, view, panel, state, dispose: () => { panel.dispose(); controller.dispose(); editor.dispose(); f.director.dispose(); } };
  };

  it('replaces the edit controls by the framing grid and keeps DIFFUSER, targets and VUE RÉGIE', async () => {
    const f = fixture();
    try {
      await f.director.initialize();
      // The key names the page shown below it.
      expect(f.state('projection-page')).toMatchObject({ label: 'ÉDITION', visible: true, enabled: true, selected: false });
      expect(f.state('projection-general').visible).toBe(false);
      await f.panel.activate('projection-page');
      expect(f.panel.model().projectionPage).toBe(true);
      expect(f.state('projection-page')).toMatchObject({ label: 'PROJECTION', selected: true });
      for (const command of panelFramingCommands) expect(f.state(`projection-${command}`).visible).toBe(true);
      // ORBITE and PLUS HAUT/BAS are the sliders of the projection circle, no longer keys of the panel.
      expect(f.panel.model().buttons.some((entry) => entry.id.startsWith('projection-orbit-'))).toBe(false);
      // ZOOM − / ZOOM + are one slider on the panel.
      expect(f.state('projection-zoom')).toMatchObject({ label: 'ZOOM', detail: 'FOV 60°', visible: true, enabled: true, slider: sliderFraction('projection-zoom', 60) });
      expect(f.panel.model().buttons.some((entry) => entry.id === 'projection-zoom-in' || entry.id === 'projection-zoom-out')).toBe(false);
      for (const id of ['move', 'rotate', 'fov-slider', 'aim']) expect(f.state(id).visible).toBe(false);
      for (const id of ['broadcast', 'all', 'screen-1', 'home', 'transition-page', 'camera-4']) expect(f.state(id).visible).toBe(true);
      expect(f.panel.model().message).toContain('Local uniquement');
      // The effect gallery (transition page) is HTML: it opens without leaving the PROJECTION page of the 3D panel.
      await f.panel.activate('transition-page');
      expect(f.panel.model()).toMatchObject({ projectionPage: true, transitionPage: true });
      expect(f.state('projection-page')).toMatchObject({ visible: true, onPanel: true });
      expect(f.state('duration-plus')).toMatchObject({ visible: true, onPanel: false });
    } finally { f.dispose(); }
  });

  it('drives the general camera only: routes, selection and C1…C9 poses are unchanged', async () => {
    const f = fixture();
    try {
      await f.director.initialize();
      const routes = f.director.snapshot().routes, cameras = f.cameras.snapshot();
      await f.panel.activate('projection-page');
      f.controller.orbitTo(generalFraming().azimuthDegrees + projectionSteps.orbitDegrees);
      f.panel.slide('projection-zoom', sliderFraction('projection-zoom', generalFraming().fovDegrees - projectionSteps.zoomDegrees));
      expect(f.state('projection-zoom').detail).toBe(`FOV ${generalFraming().fovDegrees - projectionSteps.zoomDegrees}°`);
      await f.panel.activate('projection-speed');
      expect(f.state('projection-speed')).toMatchObject({ label: 'VITESSE', detail: 'LENTE', selected: true });
      play(f.controller, 0, 30);
      const framing = f.controller.snapshot().framing, general = generalFraming();
      expect(framing.azimuthDegrees).toBeCloseTo(general.azimuthDegrees + projectionSteps.orbitDegrees, 6);
      expect(framing.fovDegrees).toBeCloseTo(general.fovDegrees - projectionSteps.zoomDegrees, 6);
      await f.panel.activate('projection-general');
      play(f.controller, 31_000, 30);
      expect(f.controller.snapshot().framing).toEqual(general);
      expect(f.director.snapshot().routes).toEqual(routes);
      expect(f.cameras.snapshot()).toEqual(cameras);
    } finally { f.dispose(); }
  });

  it('reminds that every framing move is visible live while projecting', async () => {
    const f = routingFixture();
    const editor = new CameraEditor(f.cameras, { suspend: vi.fn(), resume: vi.fn() });
    const handle = { kind: 'local-window' as const, firstFrame: () => Promise.resolve(), subscribe: () => () => undefined, close: vi.fn() };
    const controller = new ProjectionController({ view: new View(), destinations: [{ kind: 'local-window', open: () => Promise.resolve(handle) }], clock, obstacles: [] });
    const panel = new DirectorPanel(f.cameras, f.director, editor, { render: vi.fn() }, vi.fn(), undefined, undefined, controller);
    try {
      await panel.activate('projection-page');
      expect(await controller.project('local-window')).toEqual({ ok: true });
      expect(panel.model().message.split('\n')[0]).toBe('En projection · mouvements visibles en direct');
      controller.tick(0); controller.nudge({ azimuth: 5 }); controller.tick(16);
      expect(panel.model().message.split('\n')[0]).toBe('En projection · mouvements visibles en direct · cadrage en mouvement');
      controller.stop();
      expect(panel.model().message).toMatch(/^Local uniquement/);
    } finally { panel.dispose(); controller.dispose(); editor.dispose(); f.director.dispose(); }
  });

  it('places the grid inside the panel without overlapping the camera keys', () => {
    const grid = panelButtons.filter((button) => button.id.startsWith('projection-') && !['projection-preview', 'projection-page', 'projection-output', 'projection-start', 'projection-receiver', 'projection-reject'].includes(button.id));
    expect(grid).toHaveLength(7);
    expect(grid.some((button) => button.id.startsWith('projection-orbit-'))).toBe(false);
    // The ZOOM slider is the whole last row, under every key; no two keys overlap.
    const zoom = grid.find((button) => button.id === 'projection-zoom')!;
    for (const button of grid.filter((entry) => entry !== zoom)) expect(button.y - button.height / 2).toBeGreaterThanOrEqual(zoom.y + zoom.height / 2);
    expect(zoom.width).toBeGreaterThan(5.9);
    for (const a of grid) for (const b of grid) if (a !== b) expect(Math.abs(a.x - b.x) >= (a.width + b.width) / 2 || Math.abs(a.y - b.y) >= (a.height + b.height) / 2).toBe(true);
    for (const button of grid) {
      expect(button.x - button.width / 2).toBeGreaterThan(-0.59);
      expect(button.x + button.width / 2).toBeLessThan(6.5);
      expect(button.y - button.height / 2).toBeGreaterThan(-2.6);
    }
  });
});
