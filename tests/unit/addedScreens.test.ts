import { describe, expect, it, vi } from 'vitest';
import { emptyRouting, planRouting, routedScreens, routingSources, sameRouting, withScreen, withoutScreen } from '../../src/domain/direction/screenRouting';
import { nextScreenOrder, screenOrderFor, screenOrderPresets, screenOrderPresetsFor } from '../../src/domain/direction/screenSequence';
import { planTransition } from '../../src/domain/direction/transitionPlan';
import { sourceBudget, sourceLimitsFor } from '../../src/domain/rendering/sourceBudget';
import { addedScreenMark, nextScreenId, screenKeyName } from '../../src/domain/screens/addedScreen';
import { panelButtons, panelButtonsFor, screenKeys } from '../../src/domain/direction/panelLayout';
import { CameraEditor } from '../../src/application/commands/cameraEditor';
import { DirectorPanel } from '../../src/application/commands/directorPanel';
import { routingFixture } from '../helpers/routingFixture';
import type { FakeTexture } from '../helpers/routingFixture';

describe('screens added by other code: rules', () => {
  it('routes exactly the screens present, up to six', () => {
    expect(emptyRouting()).toEqual({ 1: null, 2: null, 3: null });
    const four = withScreen({ 1: 1, 2: 4, 3: null }, 4);
    expect(four).toEqual({ 1: 1, 2: 4, 3: null, 4: null });
    expect(routedScreens({ 10: null, 2: null, 4: null })).toEqual([2, 4, 10]);
    expect(planRouting(four, 7, [4])).toEqual({ 1: 1, 2: 4, 3: null, 4: 7 });
    expect(() => planRouting({ 1: 1, 2: 1, 3: 1 }, 7, [4])).toThrow('L’écran 4 n’existe plus.');
    expect(routingSources(planRouting(four, 7, [4]))).toEqual([1, 4, 7]);
    expect(sameRouting(four, { 1: 1, 2: 4, 3: null })).toBe(false);
    expect(sameRouting(four, { 4: null, 3: null, 2: 4, 1: 1 })).toBe(true);
    expect(withoutScreen(four, 2)).toEqual({ 1: 1, 3: null, 4: null });
    expect(() => withScreen(emptyRouting([1, 2, 3, 4, 5, 6]), 7)).toThrow('6 écrans au plus');
    expect(() => withScreen(four, 0)).toThrow('Identifiant écran invalide');
  });

  it('keeps the six historical orders and offers rotations both ways for other screen sets', () => {
    expect(screenOrderPresets.map((order) => order.join(''))).toEqual(['312', '123', '231', '321', '213', '132']);
    const four = screenOrderPresetsFor([1, 2, 3, 4]);
    expect(four.map((order) => order.join(''))).toEqual(['4123', '1234', '2341', '3412', '4321', '3214', '2143', '1432']);
    let order: readonly number[] = [3, 1, 2];
    const seen = new Set<string>();
    for (let i = 0; i < four.length; i++) { order = nextScreenOrder(order, [1, 2, 3, 4]); seen.add(order.join()); }
    expect(seen.size).toBe(8);
    expect(screenOrderFor([3, 1, 2], [1, 2, 3, 4])).toEqual([3, 1, 2, 4]);
    expect(screenOrderFor([3, 1, 2], [1, 3, 5])).toEqual([3, 1, 5]);
    expect(screenOrderPresetsFor([2])).toEqual([[2]]);
  });

  it('plans passages on an added screen, appended after the chosen order', () => {
    const routes = { 1: 1, 2: 1, 3: 1, 4: null };
    const plan = planTransition(routes, 5, [4, 1, 3], { mode: 'dissolve', order: 'staggered', durationMs: 500, delayMs: 100 });
    expect(plan.steps.map((step) => step.screen)).toEqual([3, 1, 4]);
    expect(plan.steps.at(-1)).toMatchObject({ screen: 4, from: null, startMs: 1200 });
    expect(planTransition(routes, 5, [4]).after).toEqual({ ...routes, 4: 5 });
  });

  it('allows one more distinct live camera per added screen', () => {
    expect(sourceLimitsFor(3)).toEqual({ live: 3, preview: 4, transition: 4, travel: 5 });
    expect(sourceLimitsFor(5)).toEqual({ live: 5, preview: 6, transition: 6, travel: 7 });
    const live = [1, 2, 3, 4].map((source) => ({ owner: `screen-${source}`, source: source as 1, use: 'live' as const, rendering: true }));
    expect(() => sourceBudget(live, 'live')).toThrow('Budget');
    expect(sourceBudget(live, 'live', 4).active).toBe(4);
  });

  it('reads the video-surface mark, numbers and names the screen', () => {
    expect(addedScreenMark({ category: 'video-surface' })).toEqual({ id: null, name: null });
    expect(addedScreenMark({ category: 'video-surface', screenId: 7, screenName: '  Fond de scène ' })).toEqual({ id: 7, name: 'Fond de scène' });
    expect(addedScreenMark({ category: 'video-surface', screenId: 2.5, screenName: 3 })).toEqual({ id: null, name: null });
    for (const metadata of [null, undefined, 'video-surface', { category: 'concert' }]) expect(addedScreenMark(metadata)).toBeNull();
    // Decor screens follow their video channel (outputs 1 to 3), never a new screen.
    expect(addedScreenMark({ category: 'video-surface', theme: 'decors' })).toBeNull();
    expect(nextScreenId([1, 2, 3])).toBe(4);
    expect(nextScreenId([1, 3], null)).toBe(2);
    expect(nextScreenId([1, 2, 3], 9)).toBe(9);
    expect(nextScreenId([1, 2, 3], 2)).toBe(4);
    expect(nextScreenId([1, 2, 3], 120)).toBe(4);
    expect(() => nextScreenId([1, 2, 3, 4, 5, 6])).toThrow('6 écrans au plus');
    expect(screenKeyName(4, null)).toBe('ÉCRAN 4');
    expect(screenKeyName(5, 'Fond de scène')).toBe('FOND DE SCÈN');
  });

  it('lays out one row of ÉCRANS CIBLES keys, unchanged for three screens', () => {
    expect(screenKeys([1, 2, 3])).toEqual(panelButtons.filter((button) => button.id.startsWith('screen-')));
    expect(panelButtonsFor([1, 2, 3])).toEqual(panelButtons);
    for (const count of [4, 5, 6]) {
      const keys = screenKeys(Array.from({ length: count }, (_, i) => i + 1));
      expect(keys).toHaveLength(count);
      expect(keys[0].x - keys[0].width / 2).toBeCloseTo(-0.335, 6);
      expect(keys.at(-1)!.x + keys.at(-1)!.width / 2).toBeCloseTo(5.635, 6);
      keys.slice(1).forEach((key, i) => expect(key.x - key.width / 2).toBeGreaterThan(keys[i].x + keys[i].width / 2));
    }
    const layout = panelButtonsFor([1, 2, 3, 7]);
    expect(layout.filter((button) => button.id.startsWith('screen-')).map((button) => button.id)).toEqual(['screen-1', 'screen-2', 'screen-3', 'screen-7']);
    expect(layout.filter((button) => !button.id.startsWith('screen-'))).toEqual(panelButtons.filter((button) => !button.id.startsWith('screen-')));
  });
});

describe('screens added by other code: routing and panel', () => {
  const fixture = () => {
    const f = routingFixture();
    const editor = new CameraEditor(f.cameras, { suspend: vi.fn(), resume: vi.fn() });
    const panel = new DirectorPanel(f.cameras, f.director, editor, { render: vi.fn() }, vi.fn());
    const add = (id: number, name = `Écran ${id}`) => {
      f.originals.set(id, { label: `offline-${id}` }); f.current.set(id, f.originals.get(id)!);
      const port = { getTexture: () => f.current.get(id)!, setTexture: vi.fn((texture: FakeTexture | null) => { f.current.set(id, texture!); }) };
      f.router.addScreen(id, port); f.director.addScreen({ id, name });
      return port;
    };
    const state = (id: string) => panel.model().buttons.find((entry) => entry.id === id);
    return { ...f, editor, panel, add, state, dispose: () => { panel.dispose(); editor.dispose(); f.director.dispose(); } };
  };

  it('targets, broadcasts and lists an added screen, and shows it on the panel', async () => {
    const f = fixture();
    try {
      await f.director.initialize();
      f.add(4);
      expect(f.director.snapshot().routes).toEqual({ 1: 1, 2: 1, 3: 1, 4: null });
      expect(f.director.snapshot().screens?.map((screen) => screen.name)).toEqual(['GAUCHE', 'DROITE', 'CENTRE', 'Écran 4']);
      expect(f.current.get(4)).toEqual({ label: 'offline-4' });
      expect(f.state('screen-4')).toMatchObject({ label: '4', detail: 'ÉCRAN 4', selected: false, visible: true, onPanel: true });
      expect(f.state('screen-1')?.detail).toBe('GAUCHE');
      expect(f.panel.model().routes).toEqual(['Écran 1 ← C1', 'Écran 2 ← C1', 'Écran 3 ← C1', 'Écran 4 ← Sans signal']);
      await f.panel.activate('screen-1'); await f.panel.activate('screen-4');
      expect(f.state('screen-4')?.label).toBe('✓ 4');
      await f.panel.activate('camera-5'); await f.panel.activate('broadcast');
      expect(f.director.snapshot().routes).toEqual({ 1: 1, 2: 1, 3: 1, 4: 5 });
      expect(f.current.get(4)).toEqual({ label: 'C5' });
      expect(f.panel.model().routes.at(-1)).toBe('Écran 4 ← C5');
      // TOUS LES ÉCRANS includes it; the order key lists it after the chosen order.
      await f.panel.activate('all');
      expect(f.director.snapshot().targets).toEqual([1, 2, 3, 4]);
      expect(f.state('sequence-order')?.detail).toBe('3 → 1 → 2 → 4');
      f.director.configureTransition({ ...f.director.transitionSettings(), mode: 'dissolve', order: 'staggered' });
      await f.panel.activate('transition-page'); await f.panel.activate('sequence-page'); await f.panel.activate('sequence-order');
      expect(f.director.transitionSettings().screenOrder).toEqual([4, 1, 2, 3]);
    } finally { f.dispose(); }
  });

  it('shows four distinct cameras on four screens, within the scaled budget', async () => {
    const f = fixture();
    try {
      await f.director.initialize(); f.add(4);
      await f.director.assign(2, [2]); await f.director.assign(3, [3]); await f.director.assign(4, [4]);
      expect(f.router.stats()).toMatchObject({ allocated: 4, active: 4, consumers: { 1: 1, 2: 1, 3: 1, 4: 1 } });
      expect([1, 2, 3, 4].map((id) => f.current.get(id)?.label)).toEqual(['C1', 'C2', 'C3', 'C4']);
    } finally { f.dispose(); }
  });

  it('forgets a removed screen: route, target and key gone, its only source released', async () => {
    const f = fixture();
    try {
      await f.director.initialize(); f.add(4);
      await f.director.assign(6, [4]);
      f.director.toggleTarget(4);
      const feed = f.feeds.find((entry) => entry.id === 6)!;
      f.router.removeScreen(4); f.director.removeScreen(4);
      expect(f.director.snapshot().routes).toEqual({ 1: 1, 2: 1, 3: 1 });
      expect(f.director.snapshot().targets).toEqual([1]);
      expect(f.state('screen-4')).toBeUndefined();
      expect(feed.dispose).toHaveBeenCalledOnce();
      expect(() => f.director.toggleTarget(4)).toThrow('n’existe plus');
      // Removing twice or an unknown screen does nothing.
      f.router.removeScreen(4); f.director.removeScreen(4); f.director.removeScreen(9);
      await f.director.assign(2, [1, 2, 3]);
      expect(f.router.stats()).toMatchObject({ allocated: 1, consumers: { 2: 3 } });
    } finally { f.dispose(); }
  });

  it('keeps a passage valid when its screen disappears before the end', async () => {
    const f = fixture();
    try {
      await f.director.initialize(); f.add(4);
      f.delayed.add(7);
      const cut = f.director.assign(7, [1, 4]);
      f.router.removeScreen(4); f.director.removeScreen(4);
      f.feeds.find((entry) => entry.id === 7)!.resolve(); await cut;
      expect(f.director.snapshot().routes).toEqual({ 1: 7, 2: 1, 3: 1 });
      expect(f.current.get(1)).toEqual({ label: 'C7' });
    } finally { f.dispose(); }
  });
});
