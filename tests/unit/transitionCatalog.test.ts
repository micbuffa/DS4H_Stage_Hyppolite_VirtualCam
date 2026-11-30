import { expect, it, vi } from 'vitest';
import { routingFixture } from '../helpers/routingFixture';
import { CameraEditor } from '../../src/application/commands/cameraEditor';
import { DirectorPanel } from '../../src/application/commands/directorPanel';
import { availableTransitionModes, transitionNames } from '../../src/domain/direction/basicTransitions';
import { isAvailableTransitionMode, transitionCatalog } from '../../src/domain/direction/transitionCatalog';
import type { AvailableTransitionMode } from '../../src/domain/direction/transitionCatalog';

const fixture = () => {
  const f = routingFixture();
  const editor = new CameraEditor(f.cameras, { suspend: vi.fn(), resume: vi.fn() });
  const view = { render: vi.fn() };
  const panel = new DirectorPanel(f.cameras, f.director, editor, view, vi.fn());
  return { ...f, view, panel, dispose: () => { panel.dispose(); editor.dispose(); f.director.dispose(); } };
};

it('lists every passage of the panel once, in the EFFET SUIVANT order, with its panel name and a description', () => {
  expect(transitionCatalog.map((entry) => entry.mode)).toEqual([...availableTransitionModes]);
  for (const entry of transitionCatalog) {
    expect(entry.name).toBe(transitionNames[entry.mode]);
    expect(entry.description.length).toBeGreaterThan(10);
    expect(entry.description.endsWith('.')).toBe(true);
  }
  expect(transitionCatalog.filter((entry) => entry.family === 'Essentiels').map((entry) => entry.mode)).toEqual(['cut', 'dissolve', 'dip-black', 'wipe']);
  expect(transitionCatalog.filter((entry) => entry.family === 'Trajet').map((entry) => entry.mode)).toEqual(['drone-spiral', 'virtual-travel']);
  expect(isAvailableTransitionMode('glitch')).toBe(true);
  expect(isAvailableTransitionMode('fade')).toBe(false);
  expect(isAvailableTransitionMode(3)).toBe(false);
});

it('selects any passage directly with the same rules as EFFET SUIVANT, without touching the direct', async () => {
  const f = fixture();
  try {
    await f.director.initialize();
    const routes = f.director.snapshot().routes;
    // From any panel page: the gallery does not require the TRANSITIONS page.
    f.panel.selectTransition('glitch');
    expect(f.panel.transitionMode()).toBe('glitch');
    expect(f.director.transitionSettings().durationMs).toBe(600);
    expect(f.panel.model().transitionLabel).toContain('Glitch');
    expect(f.view.render).toHaveBeenCalled();
    // Entering the travel keeps the order to restore and sets 2 s; leaving it restores 600 ms.
    f.panel.selectTransition('virtual-travel');
    expect(f.director.transitionSettings()).toMatchObject({ mode: 'virtual-travel', durationMs: 2000 });
    f.panel.selectTransition('dissolve');
    expect(f.director.transitionSettings()).toMatchObject({ mode: 'dissolve', durationMs: 600, order: 'simultaneous' });
    f.panel.selectTransition('cut');
    expect(f.director.transitionSettings().mode).toBe('cut');
    expect(f.director.snapshot().routes).toEqual(routes);
  } finally { f.dispose(); }
});

it('keeps the chosen duration between effects and reports an unknown mode without changing the passage', async () => {
  const f = fixture();
  try {
    await f.director.initialize();
    f.panel.selectTransition('dissolve');
    await f.panel.activate('transition-page'); await f.panel.activate('duration-plus');
    f.panel.selectTransition('zoom');
    expect(f.director.transitionSettings()).toMatchObject({ mode: 'zoom', durationMs: 700 });
    f.panel.selectTransition('fade' as AvailableTransitionMode);
    expect(f.panel.transitionMode()).toBe('zoom');
    expect(f.panel.model()).toMatchObject({ error: true });
    expect(f.panel.model().message).toContain('Effet de transition inconnu.');
    f.panel.selectTransition('zoom');
    expect(f.panel.model().error).toBe(false);
  } finally { f.dispose(); }
});

it('attaches the chosen effect to the selected camera, follows the selection and clears it back to a cut', async () => {
  const f = fixture();
  try {
    await f.director.initialize();
    expect(f.panel.selectedEffect()).toBeNull();
    f.cameras.select(4); expect(f.panel.selectedEffect()).toBeNull();
    f.panel.selectTransition('dissolve');
    await f.panel.activate('transition-page'); await f.panel.activate('duration-plus');
    expect(f.panel.effectCameraId()).toBe(4);
    expect(f.panel.model().cameraEffects).toEqual([{ camera: 4, name: 'Fondu enchaîné' }]);
    // Another camera without effect is reached by a cut.
    f.cameras.select(7);
    expect(f.director.transitionSettings().mode).toBe('cut');
    f.panel.selectTransition('glitch');
    expect(f.panel.model().cameraEffects).toEqual([{ camera: 4, name: 'Fondu enchaîné' }, { camera: 7, name: 'Glitch' }]);
    // Back to C4: its effect and its own duration are prepared again.
    f.cameras.select(4);
    expect(f.director.transitionSettings()).toMatchObject({ mode: 'dissolve', durationMs: 700 });
    // Second click: C4 loses its effect only.
    expect(f.panel.selectedEffect()).toBe('dissolve');
    f.panel.clearTransition(); expect(f.panel.selectedEffect()).toBeNull(); expect(f.panel.model().effectChosen).toBe(false);
    expect(f.director.transitionSettings().mode).toBe('cut');
    expect(f.panel.model().cameraEffects).toEqual([{ camera: 7, name: 'Glitch' }]);
    f.cameras.select(7);
    expect(f.director.transitionSettings().mode).toBe('glitch');
    // An explicit cut is a choice like any other, and can be removed.
    f.panel.selectTransition('cut');
    expect(f.panel.selectedEffect()).toBe('cut');
    expect(f.panel.model().cameraEffects).toEqual([{ camera: 7, name: 'Coupe' }]);
    f.panel.clearTransition(); expect(f.panel.selectedEffect()).toBeNull();
    expect(f.panel.model().cameraEffects).toEqual([]);
  } finally { f.dispose(); }
});
