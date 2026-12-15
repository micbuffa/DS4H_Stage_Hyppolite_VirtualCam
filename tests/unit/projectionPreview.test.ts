import { sideBoardButtons } from '../../src/domain/direction/panelLayout';
import { createConcertTravelObstacles } from '../../src/domain/concert/travelObstacles';
import { describe, expect, it, vi } from 'vitest';
import { routingFixture } from '../helpers/routingFixture';
import { CameraEditor } from '../../src/application/commands/cameraEditor';
import { DirectorPanel } from '../../src/application/commands/directorPanel';
import { ProjectionController } from '../../src/application/commands/projectionController';
import type { GeneralViewLease, GeneralViewPort, ProjectionClock } from '../../src/application/ports/projection';
import { projectionLabel } from '../../src/application/presentation/projectionPanelModel';
import { createProjectionClock } from '../../src/infrastructure/browser/projection/createProjectionClock';

class View implements GeneralViewPort<string> {
  leases = new Set<string>();
  ready: { resolve(): void } | null = null;
  retain(owner: string): GeneralViewLease<string> {
    this.leases.add(owner);
    const ready = new Promise<void>((resolve) => { this.ready = { resolve }; });
    return { owner, ready, texture: 'general', dispose: () => { this.leases.delete(owner); } };
  }
  setPose() { /* pose recorded by the renderer */ }
  counters() { return { scenePasses: this.leases.size ? 1 : 0, copies: 0, presentationDraws: 0, captures: 0, encoders: 0, tracks: 0 }; }
  reconfigure() { return Promise.resolve({ ok: true as const }); }
  nextImage() { return Promise.resolve(); }
}
const clock: ProjectionClock = { now: () => 0, delay: (_ms, signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))) };

describe('projection clock', () => {
  it('resolves after the delay and clears its timer on abort', async () => {
    vi.useFakeTimers();
    try {
      const projectionClock = createProjectionClock(globalThis);
      const done = vi.fn();
      void projectionClock.delay(100, new AbortController().signal).then(done);
      await vi.advanceTimersByTimeAsync(99); expect(done).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1); expect(done).toHaveBeenCalled();
      const abort = new AbortController();
      const cancelled = projectionClock.delay(100, abort.signal);
      abort.abort();
      await expect(cancelled).rejects.toThrow('annulé');
      expect(vi.getTimerCount()).toBe(0);
      const already = new AbortController(); already.abort();
      await expect(projectionClock.delay(10, already.signal)).rejects.toThrow('annulé');
    } finally { vi.useRealTimers(); }
  });
});

describe('general preview on the panel', () => {
  const fixture = () => {
    const f = routingFixture();
    const editor = new CameraEditor(f.cameras, { suspend: vi.fn(), resume: vi.fn() });
    const view = new View();
    const projection = new ProjectionController({ view, destinations: [], clock, obstacles: [] });
    const panel = new DirectorPanel(f.cameras, f.director, editor, { render: vi.fn() }, vi.fn(), undefined, undefined, projection);
    const state = () => panel.model().buttons.find((entry) => entry.id === 'projection-preview')!;
    return { ...f, view, projection, panel, state, dispose: () => { panel.dispose(); projection.dispose(); editor.dispose(); f.director.dispose(); } };
  };

  it('toggles the dedicated preview without touching routes or selection', async () => {
    const f = fixture();
    try {
      await f.director.initialize();
      const routes = f.director.snapshot().routes, selected = f.cameras.snapshot().selectedId;
      expect(f.state()).toMatchObject({ label: 'APERÇU PROJECTION', enabled: true, selected: false, visible: true });
      expect(f.panel.model().projectionLabel).toBe('Aperçu général désactivé\nLocal uniquement');
      const opening = f.panel.activate('projection-preview');
      await Promise.resolve();
      expect(f.panel.model().projectionLabel).toBe('Préparation de la vue générale…\nLocal uniquement');
      f.view.ready!.resolve(); await opening;
      expect(f.state()).toMatchObject({ label: 'MASQUER L’APERÇU PROJECTION', selected: true });
      expect(f.panel.model().projectionLabel).toBe('Vue générale · FOV 60°\nLocal uniquement');
      expect(f.view.leases).toEqual(new Set(['projection-preview']));
      await f.panel.activate('projection-preview');
      expect(f.view.leases.size).toBe(0);
      expect(f.director.snapshot().routes).toEqual(routes);
      expect(f.cameras.snapshot().selectedId).toBe(selected);
    } finally { f.dispose(); }
  });

  it('reports an unavailable projection and keeps the button explicit', () => {
    const f = routingFixture();
    const editor = new CameraEditor(f.cameras, { suspend: vi.fn(), resume: vi.fn() });
    const panel = new DirectorPanel(f.cameras, f.director, editor, { render: vi.fn() }, vi.fn());
    try {
      expect(panel.model().buttons.find((entry) => entry.id === 'projection-preview')).toMatchObject({ enabled: false, reason: 'Projection indisponible.' });
      expect(projectionLabel()).toBe('Projection indisponible\nLocal uniquement');
    } finally { panel.dispose(); editor.dispose(); f.director.dispose(); }
  });

  it('removes the keys, texts and obstacles of the side boards when they are absent', async () => {
    const f = routingFixture();
    const editor = new CameraEditor(f.cameras, { suspend: vi.fn(), resume: vi.fn() });
    const projection = new ProjectionController({ view: new View(), destinations: [], clock, obstacles: [] });
    const panel = new DirectorPanel(f.cameras, f.director, editor, { render: vi.fn() }, vi.fn(), undefined, undefined, projection, undefined, undefined, false);
    try {
      for (const id of sideBoardButtons) {
        expect(panel.model().buttons.find((entry) => entry.id === id)?.visible).toBe(false);
        await panel.activate(id);
      }
      expect(projection.snapshot().session.preview).toBe(false);
      expect(panel.model().projectionLabel).toBe('Local uniquement');
      await panel.activate('projection-page');
      expect(panel.model().message).not.toContain('Aperçu');
      expect(panel.model().buttons.find((entry) => entry.id === 'broadcast')?.visible).toBe(true);
      const ids = createConcertTravelObstacles(undefined, undefined, false).map((obstacle) => obstacle.id);
      // The application panel is shown over the view: no pupitre, monitor or bridge stands in the concert.
      for (const id of ['panel', 'preview', 'preview-bridge', 'projection-preview']) expect(ids).not.toContain(id);
      expect(createConcertTravelObstacles().map((obstacle) => obstacle.id)).toContain('panel');
    } finally { panel.dispose(); projection.dispose(); editor.dispose(); f.director.dispose(); }
  });
});
