import { describe, expect, it, vi } from 'vitest';
import { ProjectionOutputs, localWindow } from '../../src/application/commands/projectionOutputs';
import type { DisplayPort, ExternalScreen } from '../../src/application/ports/projection';
import type { DisplayCapabilities } from '../../src/domain/projection/projectionCapabilities';
import { initialProjectionSession } from '../../src/domain/projection/projectionSession';
import type { ProjectionSession } from '../../src/domain/projection/projectionSession';
import { createDisplayPort } from '../../src/infrastructure/browser/projection/createDisplayPort';
import type { ScreenDetailed } from '../../src/infrastructure/browser/projection/createDisplayPort';
import { createWindowDestination, windowMessages } from '../../src/infrastructure/browser/projection/createWindowDestination';
import { projectionProfiles } from '../../src/domain/rendering/projectionBudget';
import { projectionLabel, showsGeneralImage } from '../../src/application/presentation/projectionPanelModel';
import { cameraSource, generalSource } from '../../src/domain/projection/projectionSource';
import { generalFraming } from '../../src/domain/projection/projectionFraming';
import type { ProjectionSnapshot } from '../../src/application/commands/projectionController';

class Display implements DisplayPort {
  state: DisplayCapabilities = { windowManagement: 'prompt', externalScreens: null, fullscreen: true };
  list: ExternalScreen[] = [];
  afterPermission: DisplayCapabilities['windowManagement'] = 'granted';
  fail: Error | null = null;
  requested = 0;
  async capabilities() { if (this.fail) throw this.fail; return this.state; }
  async requestPermission() { this.requested++; this.state = { ...this.state, windowManagement: this.afterPermission }; return this.capabilities(); }
  async screens() { return this.list; }
}
function setup(session: ProjectionSession = initialProjectionSession) {
  const display = new Display();
  const projection = { project: vi.fn(async () => ({ ok: true })), stop: vi.fn(), snapshot: () => ({ session }) };
  return { display, projection, outputs: new ProjectionOutputs(display, projection) };
}

describe('projection outputs', () => {
  it('always offers the local window and never prompts at load', async () => {
    const { outputs, display } = setup();
    expect(outputs.snapshot()).toMatchObject({ options: [localWindow], selected: localWindow, availability: null });
    await outputs.refresh();
    expect(display.requested).toBe(0);
    expect(outputs.snapshot().availability).toMatchObject({ status: 'permission-needed' });
    expect(outputs.snapshot().options).toEqual([localWindow]);
  });

  it('asks for the permission from the SORTIE gesture, then lists and cycles the exposed screens', async () => {
    const { outputs, display } = setup();
    display.list = [{ id: 'a', label: 'Dell', primary: false }, { id: 'b', label: 'Projecteur', primary: false }];
    await outputs.refresh();
    await outputs.next();
    expect(display.requested).toBe(1);
    expect(outputs.snapshot().availability).toMatchObject({ status: 'screens-available', message: '2 écran(s) externe(s) détecté(s)' });
    expect(outputs.snapshot().options.map((option) => option.label)).toEqual(['ÉCRAN : DELL', 'ÉCRAN : PROJECTEUR', 'FENÊTRE LOCALE']);
    expect(outputs.snapshot().selected.id).toBe('a');
    await outputs.next(); expect(outputs.snapshot().selected.id).toBe('b');
    await outputs.next(); expect(outputs.snapshot().selected).toBe(localWindow);
    await outputs.next(); expect(outputs.snapshot().selected.id).toBe('a');
    expect(display.requested).toBe(1);
  });

  it('distinguishes no external screen, refused permission, missing API and a detection error', async () => {
    const none = setup(); none.display.list = []; await none.outputs.next();
    expect(none.outputs.snapshot().availability).toMatchObject({ status: 'no-external-screen', message: 'Aucun écran externe disponible' });
    const denied = setup(); denied.display.afterPermission = 'denied'; await denied.outputs.next();
    expect(denied.outputs.snapshot().availability).toMatchObject({ status: 'detection-unavailable', message: 'Détection automatique indisponible' });
    const missing = setup(); missing.display.state = { windowManagement: 'unsupported', externalScreens: null, fullscreen: false }; await missing.outputs.refresh();
    expect(missing.outputs.snapshot().availability).toMatchObject({ status: 'detection-unavailable' });
    const broken = setup(); broken.display.fail = new Error('échec simulé'); await broken.outputs.refresh();
    expect(broken.outputs.snapshot()).toMatchObject({ availability: { status: 'error', message: 'Détection des écrans impossible : échec simulé' }, selected: localWindow });
    for (const f of [none, denied, missing, broken]) expect(f.outputs.snapshot().options).toContain(localWindow);
  });

  it('falls back to an available output when the chosen screen disappears', async () => {
    const { outputs, display } = setup();
    display.list = [{ id: 'a', label: 'A', primary: false }, { id: 'b', label: 'B', primary: false }];
    await outputs.next(); await outputs.next();
    expect(outputs.snapshot().selected.id).toBe('b');
    display.list = [{ id: 'a', label: 'A', primary: false }];
    await outputs.refresh();
    expect(outputs.snapshot().selected.id).toBe('a');
  });

  it('starts the chosen output synchronously and stops an active or pending projection', async () => {
    const { outputs, display, projection } = setup();
    display.list = [{ id: 'a', label: 'A', primary: false }];
    void outputs.toggle();
    expect(projection.project).toHaveBeenLastCalledWith('local-window');
    await outputs.next();
    void outputs.toggle();
    expect(projection.project).toHaveBeenLastCalledWith('external-screen', 'a');
    for (const phase of ['preparing', 'connecting', 'projecting', 'interrupted'] as const) {
      const active = setup({ ...initialProjectionSession, phase, destination: 'local-window', revision: 1 });
      await active.outputs.toggle();
      expect(active.projection.stop).toHaveBeenCalledOnce();
      expect(active.projection.project).not.toHaveBeenCalled();
    }
  });

  it('ignores a stale detection result', async () => {
    const { outputs, display } = setup();
    let release!: () => void;
    const slow = new Promise<void>((resolve) => { release = resolve; });
    display.capabilities = async () => { await slow; return { windowManagement: 'denied', externalScreens: null, fullscreen: true }; };
    const first = outputs.refresh();
    display.capabilities = async () => ({ windowManagement: 'unsupported', externalScreens: null, fullscreen: true });
    await outputs.refresh();
    release(); await first;
    expect(outputs.snapshot()).toMatchObject({ detecting: false, availability: { status: 'detection-unavailable' } });
  });
});

describe('Window Management adapter (simulated browser)', () => {
  const screen = (label: string, availLeft: number, isPrimary = false): ScreenDetailed => ({ label, isPrimary, availLeft, availTop: 0, availWidth: 1920, availHeight: 1080 });
  function host(options: { api?: boolean; permission?: string | 'throw'; screens?: ScreenDetailed[]; refuse?: boolean } = {}) {
    const current = screen('Intégré', 0, true);
    const details = Object.assign(new EventTarget(), { screens: [current, ...(options.screens ?? [])], currentScreen: current });
    const calls = { details: 0 };
    const window = {
      navigator: { permissions: { query: async () => { if (options.permission === 'throw') throw new TypeError('unknown'); return { state: options.permission ?? 'granted' }; } } },
      document: { documentElement: { requestFullscreen: () => Promise.resolve() } },
      ...(options.api === false ? {} : { getScreenDetails: async () => { calls.details++; if (options.refuse) throw Object.assign(new Error('refus'), { name: 'NotAllowedError' }); return details; } }),
    };
    return { window: window as unknown as Window, details, calls };
  }
  const signal = new AbortController().signal;

  it('reports a missing API as unsupported, without any screen count', async () => {
    const port = createDisplayPort(host({ api: false }).window);
    expect(await port.capabilities(signal)).toEqual({ windowManagement: 'unsupported', externalScreens: null, fullscreen: true });
    expect(await port.screens(signal)).toEqual([]);
  });

  it('does not open the screen details before the permission is granted', async () => {
    const h = host({ permission: 'prompt', screens: [screen('Dell', 1920)] });
    const port = createDisplayPort(h.window);
    expect((await port.capabilities(signal)).windowManagement).toBe('prompt');
    expect(h.calls.details).toBe(0);
  });

  it('lists only the screens other than the current one and gives their placement', async () => {
    const h = host({ screens: [screen('Dell', 1920), screen('', 3840)] });
    const port = createDisplayPort(h.window);
    expect(await port.capabilities(signal)).toMatchObject({ windowManagement: 'granted', externalScreens: 2 });
    const list = await port.screens(signal);
    expect(list.map((entry) => entry.label)).toEqual(['Dell', 'Écran 3']);
    expect(port.placement(list[0].id)).toMatchObject({ availLeft: 1920 });
    expect(port.placement('missing')).toBeNull();
    const changed = vi.fn(); port.onScreensChange(changed);
    h.details.screens.pop();
    h.details.dispatchEvent(new Event('screenschange'));
    expect(changed).toHaveBeenCalledOnce();
    expect(port.screenIds()).toHaveLength(2);
  });

  it('reports the permission state given by the browser after a refused request, and prompt for an unknown permission name', async () => {
    expect((await createDisplayPort(host({ permission: 'prompt', refuse: true }).window).requestPermission(signal)).windowManagement).toBe('prompt');
    expect((await createDisplayPort(host({ permission: 'denied' }).window).capabilities(signal)).windowManagement).toBe('denied');
    expect((await createDisplayPort(host({ permission: 'throw' }).window).capabilities(signal)).windowManagement).toBe('prompt');
    expect((await createDisplayPort(host({ permission: 'granted', refuse: true }).window).capabilities(signal))).toMatchObject({ windowManagement: 'denied', externalScreens: null });
  });
});

describe('window destination refusals (no DOM needed)', () => {
  const view = { readFrames: vi.fn(() => () => undefined) };
  const lease = { owner: 'o', ready: Promise.resolve(), texture: null, dispose: vi.fn() };
  it('reports a blocked window explicitly', async () => {
    const destination = createWindowDestination('local-window', { open: () => null } as unknown as Window, view);
    await expect(destination.open({ source: lease, profile: projectionProfiles.standard }, new AbortController().signal)).rejects.toThrow(windowMessages.blocked);
  });
  it('refuses an unknown external screen before opening any window', async () => {
    const open = vi.fn();
    const destination = createWindowDestination('external-screen', { open } as unknown as Window, view, { placement: () => null } as never);
    await expect(destination.open({ source: lease, profile: projectionProfiles.standard, screen: 'gone' }, new AbortController().signal)).rejects.toThrow(windowMessages.unknownScreen);
    expect(open).not.toHaveBeenCalled();
  });
});

describe('preview of the public framing', () => {
  const snapshot = (session: Partial<ProjectionSession>, previewReady = false): ProjectionSnapshot => ({
    session: { ...initialProjectionSession, ...session }, witness: session.phase === 'projecting' ? 'En projection' : 'Local uniquement',
    framing: generalFraming(), previewReady, notice: null, moving: false, slow: false, gesture: false, profile: projectionProfiles.standard, sourcePaused: false, profileChanging: false, source: generalSource,
  });
  it('always shows the framing sent to the public, even without APERÇU PROJECTION', () => {
    const live = snapshot({ phase: 'projecting', destination: 'external-screen', revision: 1 });
    expect(showsGeneralImage(live)).toBe(true);
    expect(projectionLabel(live).split('\n')).toEqual(['Vue générale · FOV 60°', 'En projection']);
    expect(projectionLabel({ ...live, source: cameraSource(3) }).split('\n')).toEqual(['C3 projetée', 'En projection']);
    expect(showsGeneralImage(snapshot({ phase: 'interrupted', destination: 'external-screen', revision: 1 }))).toBe(false);
    expect(showsGeneralImage(snapshot({ phase: 'connecting', destination: 'local-window', revision: 1 }))).toBe(false);
    expect(showsGeneralImage(snapshot({ phase: 'local', preview: true }, true))).toBe(true);
    expect(projectionLabel(snapshot({ phase: 'local', preview: true })).split('\n')).toEqual(['Préparation de la vue générale…', 'Local uniquement']);
  });
});
