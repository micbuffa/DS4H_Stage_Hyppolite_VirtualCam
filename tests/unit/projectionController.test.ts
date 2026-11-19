import { describe, expect, it } from 'vitest';
import { ProjectionController } from '../../src/application/commands/projectionController';
import type { DestinationEvent, DestinationHandle, DestinationPort, DestinationRequest, GeneralViewLease, GeneralViewPort, ProjectionClock } from '../../src/application/ports/projection';
import type { TravelPose } from '../../src/domain/cameras/travelPath';
import type { TravelObstacle } from '../../src/domain/cameras/travelCollision';
import { generalFraming, interpolateFraming, projectionPosition } from '../../src/domain/projection/projectionFraming';
import type { ProjectionDestinationKind } from '../../src/domain/projection/projectionSession';
import { createConcertTravelObstacles } from '../../src/domain/concert/travelObstacles';

interface Deferred<T = void> { promise: Promise<T>; resolve(value: T): void; reject(error: unknown): void }
function deferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((ok, ko) => { resolve = ok; reject = ko; });
  promise.catch(() => undefined);
  return { promise, resolve, reject };
}
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

class ManualClock implements ProjectionClock {
  time = 0;
  private timers: { at: number; resolve: () => void }[] = [];
  now() { return this.time; }
  delay(ms: number, signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
      const timer = { at: this.time + ms, resolve };
      this.timers.push(timer);
      signal.addEventListener('abort', () => { this.timers = this.timers.filter((entry) => entry !== timer); reject(new Error('aborted')); }, { once: true });
    });
  }
  get pending() { return this.timers.length; }
  async advance(ms: number) {
    this.time += ms;
    const due = this.timers.filter((timer) => timer.at <= this.time);
    this.timers = this.timers.filter((timer) => timer.at > this.time);
    due.forEach((timer) => timer.resolve());
    await flush();
  }
}

class FakeView implements GeneralViewPort<string> {
  poses: TravelPose[] = [];
  leases = new Set<string>();
  readyOf = new Map<string, Deferred>();
  autoReady = true;
  retain(owner: string, _profile: unknown, signal: AbortSignal): GeneralViewLease<string> {
    if (this.leases.has(owner)) throw new Error('duplicate lease');
    this.leases.add(owner);
    const ready = deferred();
    this.readyOf.set(owner, ready);
    if (this.autoReady) ready.resolve();
    signal.addEventListener('abort', () => ready.reject(new Error('aborted')), { once: true });
    let disposed = false;
    return { owner, ready: ready.promise, texture: 'general-rtt', dispose: () => { if (disposed) throw new Error('double dispose'); disposed = true; this.leases.delete(owner); } };
  }
  setPose(pose: TravelPose) { this.poses.push(pose); }
  counters() { return { scenePasses: this.leases.size ? 1 : 0, copies: 0, presentationDraws: 0, captures: 0, encoders: 0, tracks: 0 }; }
}

class FakeHandle implements DestinationHandle {
  closed = 0;
  frame = deferred();
  listeners = new Set<(event: DestinationEvent) => void>();
  constructor(readonly kind: ProjectionDestinationKind) {}
  firstFrame() { return this.frame.promise; }
  subscribe(listener: (event: DestinationEvent) => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  emit(event: DestinationEvent) { [...this.listeners].forEach((listener) => listener(event)); }
  close() { this.closed++; }
}
class FakeDestination implements DestinationPort<string> {
  handles: FakeHandle[] = [];
  requests: DestinationRequest<string>[] = [];
  next: Deferred<DestinationHandle> | null = null;
  constructor(readonly kind: ProjectionDestinationKind) {}
  open(request: DestinationRequest<string>) {
    this.requests.push(request);
    if (this.next) { const next = this.next; this.next = null; return next.promise; }
    const handle = new FakeHandle(this.kind);
    this.handles.push(handle);
    return Promise.resolve(handle);
  }
  get last() { return this.handles[this.handles.length - 1]; }
}

function setup(obstacles: readonly TravelObstacle[] = createConcertTravelObstacles()) {
  const clock = new ManualClock(), view = new FakeView();
  const screen = new FakeDestination('external-screen'), window = new FakeDestination('local-window'), receiver = new FakeDestination('receiver');
  const controller = new ProjectionController({ view, destinations: [screen, window, receiver], clock, obstacles });
  return { clock, view, screen, window, receiver, controller };
}

describe('projection controller', () => {
  it('starts on the general view without a lease, and has no routing dependency', () => {
    const { controller, view } = setup();
    expect(controller.snapshot()).toMatchObject({ witness: 'Local uniquement', notice: null, session: { phase: 'inactive' } });
    expect(controller.snapshot().framing).toEqual(generalFraming());
    expect(view.poses).toHaveLength(1);
    expect(view.leases.size).toBe(0);
  });

  it('moves the framing only through validated commands and stops at the last safe pose', () => {
    const wall: TravelObstacle = { id: 'w', label: 'mur', min: [9, 0, -40], max: [9.5, 40, 40] };
    const { controller, view } = setup([wall]);
    const general = controller.snapshot().framing;
    expect(controller.frame({ ...general, fovDegrees: 40 }).ok).toBe(true);
    expect(controller.snapshot().framing.fovDegrees).toBe(40);
    const blocked = controller.frame({ ...general, fovDegrees: 40, azimuthDegrees: 60 });
    expect(blocked.ok).toBe(false);
    const after = controller.snapshot();
    expect(after.notice).toBe('Mouvement arrêté avant mur.');
    expect(after.framing.azimuthDegrees).toBeGreaterThan(0);
    expect(after.framing.azimuthDegrees).toBeLessThan(60);
    expect(view.poses.at(-1)?.fovDegrees).toBe(40);
    expect(() => controller.frame({ ...general, fovDegrees: Number.NaN })).toThrow('non fini');
    expect(controller.snapshot().framing).toBe(after.framing);
  });

  it('refuses a blocked return to the general view and keeps the framing', () => {
    const general = generalFraming();
    const side = { ...general, azimuthDegrees: 90 }, close = { ...side, radius: general.radius / 2 };
    // A post on the direct return spiral, but neither on the orbit nor on the radial approach.
    const [x, y, z] = projectionPosition(interpolateFraming(close, general, 0.5));
    const post: TravelObstacle = { id: 'p', label: 'poteau', min: [x - 0.5, y - 0.5, z - 0.5], max: [x + 0.5, y + 0.5, z + 0.5] };
    const { view, clock } = setup([]);
    const controller = new ProjectionController({ view, destinations: [], clock, obstacles: [post], general });
    expect(controller.frame(side).ok).toBe(true);
    expect(controller.frame(close).ok).toBe(true);
    const kept = controller.snapshot().framing;
    expect(controller.returnToGeneral().ok).toBe(false);
    expect(controller.snapshot().framing).toBe(kept);
    expect(controller.snapshot().notice).toBe('Retour à la vue générale refusé : Mouvement arrêté avant poteau.');
    controller.resetGeneralInstantly();
    expect(controller.snapshot().framing).toEqual(general);
    expect(controller.frame(side).ok).toBe(true);
    expect(controller.returnToGeneral().ok).toBe(true);
    expect(controller.snapshot()).toMatchObject({ moving: true, framing: side });
    for (let t = 0; t <= 20_000; t += 16) controller.tick(t);
    expect(controller.snapshot()).toMatchObject({ moving: false, framing: general });
  });

  it('shares one general image between preview and destination and releases each lease once', async () => {
    const { controller, view, window } = setup();
    await controller.openPreview();
    expect(controller.snapshot()).toMatchObject({ previewReady: true, session: { phase: 'local', preview: true } });
    const projecting = controller.project('local-window');
    await flush();
    window.last.frame.resolve();
    expect(await projecting).toEqual({ ok: true });
    expect(view.leases).toEqual(new Set(['projection-preview', 'projection-destination-1']));
    expect(view.counters().scenePasses).toBe(1);
    expect(window.requests[0].source.texture).toBe('general-rtt');
    expect(controller.snapshot().witness).toBe('En projection');
    controller.stop();
    expect(window.last.closed).toBe(1);
    expect(view.leases).toEqual(new Set(['projection-preview']));
    expect(controller.snapshot().session.phase).toBe('local');
    controller.stop();
    expect(window.last.closed).toBe(1);
    controller.closePreview();
    expect(view.leases.size).toBe(0);
    expect(controller.snapshot().session.phase).toBe('inactive');
  });

  it('refuses a concurrent request and an unavailable destination explicitly', async () => {
    const clock = new ManualClock(), view = new FakeView();
    const controller = new ProjectionController({ view, destinations: [new FakeDestination('local-window')], clock, obstacles: [] });
    expect(await controller.project('receiver')).toEqual({ ok: false, reason: 'Destination de projection indisponible dans ce navigateur.' });
    void controller.project('local-window');
    await expect(controller.project('local-window')).rejects.toThrow('déjà en cours');
    await expect(controller.project('bluetooth' as never)).rejects.toThrow('inconnue');
  });

  it('times out a missing first general image, releases it and reports the error', async () => {
    const { controller, view, clock, window } = setup();
    view.autoReady = false;
    const result = controller.project('local-window');
    await flush();
    await clock.advance(9_999);
    expect(controller.snapshot().session.phase).toBe('preparing');
    await clock.advance(1);
    expect(await result).toEqual({ ok: false, reason: 'Première image générale non prête.' });
    expect(controller.snapshot().session).toMatchObject({ phase: 'error', reason: 'Première image générale non prête.' });
    expect(view.leases.size).toBe(0);
    // The window opens at once, within the user's activation, and is closed on failure.
    expect(window.requests).toHaveLength(1);
    expect(window.last.closed).toBe(1);
    expect(clock.pending).toBe(0);
  });

  it('closes a destination opened after cancellation (stale result)', async () => {
    const { controller, view, window } = setup();
    const opening = deferred<DestinationHandle>();
    window.next = opening;
    const result = controller.project('local-window');
    await flush();
    controller.stop();
    expect(await result).toEqual({ ok: false, reason: 'Projection annulée.' });
    const late = new FakeHandle('local-window');
    opening.resolve(late);
    await flush();
    expect(late.closed).toBe(1);
    expect(controller.snapshot().session).toMatchObject({ phase: 'inactive', revision: 2 });
    expect(view.leases.size).toBe(0);
  });

  it('closes a late handle resolved after a timeout', async () => {
    const { controller, window, clock, view } = setup();
    const opening = deferred<DestinationHandle>();
    window.next = opening;
    const result = controller.project('local-window');
    await flush();
    await clock.advance(15_000);
    expect(await result).toEqual({ ok: false, reason: 'Ouverture de la destination trop longue.' });
    const late = new FakeHandle('local-window');
    opening.resolve(late);
    await flush();
    expect(late.closed).toBe(1);
    expect(view.leases.size).toBe(0);
    expect(controller.snapshot().session.phase).toBe('error');
  });

  it('waits for an approved receiver within the pairing delay', async () => {
    const { controller, receiver, clock, view } = setup();
    const result = controller.project('receiver');
    await flush();
    expect(controller.snapshot().session.phase).toBe('awaiting-pairing');
    receiver.last.frame.resolve();
    await flush();
    // No first frame is accepted before pairing.
    expect(controller.snapshot().session.phase).toBe('awaiting-pairing');
    receiver.last.emit({ type: 'paired' });
    expect(await result).toEqual({ ok: true });
    expect(controller.snapshot().session.phase).toBe('projecting');

    controller.stop();
    const expired = controller.project('receiver');
    await flush();
    await clock.advance(120_000);
    expect(await expired).toEqual({ ok: false, reason: 'Aucun récepteur autorisé avant l’expiration.' });
    expect(receiver.last.closed).toBe(1);
    expect(view.leases.size).toBe(0);
  });

  it('reports interruption, resumption and closure of the active destination', async () => {
    const { controller, screen, view } = setup();
    const started = controller.project('external-screen', 'screen-2');
    await flush();
    expect(screen.requests[0].screen).toBe('screen-2');
    screen.last.frame.resolve();
    await started;
    screen.last.emit({ type: 'fullscreen-exited' });
    expect(controller.snapshot()).toMatchObject({ witness: 'En projection', notice: 'Plein écran quitté : la projection continue dans sa fenêtre.' });
    screen.last.emit({ type: 'interrupted', reason: 'Écran retiré.' });
    // The interruption replaces the older fullscreen notice: the real state is always shown.
    expect(controller.snapshot()).toMatchObject({ witness: 'Projection interrompue', notice: null, session: { phase: 'interrupted', reason: 'Écran retiré.' } });
    screen.last.emit({ type: 'resumed' });
    expect(controller.snapshot().session.phase).toBe('projecting');
    screen.last.emit({ type: 'closed', reason: 'Fenêtre de projection fermée.' });
    expect(controller.snapshot().session).toMatchObject({ phase: 'inactive', reason: 'Fenêtre de projection fermée.' });
    expect(screen.last.closed).toBe(1);
    expect(view.leases.size).toBe(0);
    screen.last.emit({ type: 'interrupted', reason: 'late' });
    expect(controller.snapshot().session.phase).toBe('inactive');
  });

  it('fails when the destination closes before its first frame', async () => {
    const { controller, window, view } = setup();
    const result = controller.project('local-window');
    await flush();
    window.last.emit({ type: 'closed', reason: 'Fenêtre bloquée par le navigateur.' });
    expect(await result).toEqual({ ok: false, reason: 'Fenêtre bloquée par le navigateur.' });
    expect(view.leases.size).toBe(0);
  });

  it('keeps the previous destination until the replacement presents its first frame', async () => {
    const { controller, screen, receiver, view, clock } = setup();
    const first = controller.project('external-screen');
    await flush(); screen.last.frame.resolve(); await first;
    const replacing = controller.project('receiver');
    await flush();
    expect(controller.snapshot().witness).toBe('En projection');
    expect(screen.last.closed).toBe(0);
    await clock.advance(120_000);
    expect(await replacing).toMatchObject({ ok: false });
    expect(controller.snapshot().session).toMatchObject({ phase: 'projecting', destination: 'external-screen' });
    expect(screen.last.closed).toBe(0);
    expect(receiver.last.closed).toBe(1);

    const second = controller.project('receiver');
    await flush();
    receiver.last.emit({ type: 'paired' });
    receiver.last.frame.resolve();
    expect(await second).toEqual({ ok: true });
    expect(screen.last.closed).toBe(1);
    expect(view.leases).toEqual(new Set(['projection-destination-3']));
  });

  it('releases the previous destination lost during a replacement instead of claiming it live', async () => {
    const { controller, screen, window } = setup();
    const first = controller.project('external-screen');
    await flush(); screen.last.frame.resolve(); await first;
    const replacing = controller.project('local-window');
    await flush();
    screen.last.emit({ type: 'interrupted', reason: 'Écran débranché.' });
    expect(screen.last.closed).toBe(1);
    expect(controller.snapshot().witness).toBe('Connexion en cours');
    window.last.frame.resolve();
    expect(await replacing).toEqual({ ok: true });
  });

  it('refuses an instant reset while projecting and stops all work on dispose', async () => {
    const { controller, window, view } = setup();
    await controller.openPreview();
    const started = controller.project('local-window');
    await flush(); window.last.frame.resolve(); await started;
    expect(() => controller.resetGeneralInstantly()).toThrow('Arrêter la projection');
    controller.dispose();
    controller.dispose();
    expect(view.leases.size).toBe(0);
    expect(window.last.closed).toBe(1);
    expect(() => controller.frame(generalFraming())).toThrow('détruit');
  });

  it('releases the preview when its first image is not ready in time', async () => {
    const { controller, view, clock } = setup();
    view.autoReady = false;
    const opening = controller.openPreview();
    await flush();
    expect(controller.snapshot()).toMatchObject({ previewReady: false, session: { preview: true } });
    await clock.advance(10_000);
    await expect(opening).rejects.toThrow('Première image générale non prête.');
    expect(view.leases.size).toBe(0);
    expect(controller.snapshot().session.phase).toBe('inactive');
  });
});
