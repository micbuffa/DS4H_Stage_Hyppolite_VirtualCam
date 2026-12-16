import { describe, expect, it } from 'vitest';
import { ProjectionController } from '../../src/application/commands/projectionController';
import type { DestinationEvent, DestinationHandle, DestinationPort, DestinationRequest, GeneralViewLease, GeneralViewPort, ProjectionClock, ReconfigureResult } from '../../src/application/ports/projection';
import type { ProjectionProfile } from '../../src/domain/rendering/projectionBudget';
import type { TravelPose } from '../../src/domain/cameras/travelPath';
import type { TravelObstacle } from '../../src/domain/cameras/travelCollision';
import { generalFraming, interpolateFraming, projectionPosition } from '../../src/domain/projection/projectionFraming';
import type { ProjectionDestinationKind } from '../../src/domain/projection/projectionSession';
import { createConcertTravelObstacles } from '../../src/domain/concert/travelObstacles';
import { recoveryNotices, sourceNotices } from '../../src/domain/projection/projectionRecovery';
import { projectionProfiles } from '../../src/domain/rendering/projectionBudget';
import { cameraProjectionPose, cameraSource, generalSource } from '../../src/domain/projection/projectionSource';
import { createCameraPresets } from '../../src/domain/cameras/cameraPresets';
import type { CameraDefinition } from '../../src/domain/cameras/cameraDefinition';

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
  /** Profile rebuilds: resolved by the test (`reconfiguring`), or immediately when `autoReconfigure` is set. */
  reconfigured: ProjectionProfile[] = [];
  reconfiguring: Deferred<ReconfigureResult> | null = null;
  reconfigureSignal: AbortSignal | null = null;
  autoReconfigure: ReconfigureResult | null = { ok: true };
  reconfigure(profile: ProjectionProfile, signal: AbortSignal) {
    this.reconfigured.push(profile); this.reconfigureSignal = signal;
    if (this.autoReconfigure) return Promise.resolve(this.autoReconfigure);
    this.reconfiguring = deferred<ReconfigureResult>();
    return this.reconfiguring.promise;
  }
  /** Valid images after a pause: resolved by the test with `image()`. */
  waiting: { resolve(): void; signal: AbortSignal }[] = [];
  nextImage(signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
      this.waiting.push({ resolve, signal });
      signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    });
  }
  image() { const waiting = this.waiting.splice(0); waiting.forEach((entry) => entry.resolve()); return waiting.length; }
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
  pauses: (string | null)[] = [];
  pause(reason: string) { this.pauses.push(reason); }
  resume() { this.pauses.push(null); }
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

describe('projection robustness (T24)', () => {
  const projecting = async (f: ReturnType<typeof setup>) => {
    const started = f.controller.project('local-window');
    await flush();
    f.window.last.frame.resolve();
    expect(await started).toEqual({ ok: true });
    return f.window.last;
  };

  it('interrupts the projection on a GPU loss and resumes only after a valid new image', async () => {
    const f = setup();
    const handle = await projecting(f);
    f.controller.pauseSource('gpu');
    f.controller.pauseSource('gpu');
    expect(f.controller.snapshot()).toMatchObject({ witness: 'Projection interrompue', sourcePaused: true, session: { phase: 'interrupted', reason: sourceNotices.gpu } });
    expect(handle.pauses).toEqual([sourceNotices.gpu]);
    const resuming = f.controller.resumeSource('gpu');
    await flush();
    // Restored context but no image yet: still interrupted, never a blank image claimed live.
    expect(f.controller.snapshot().witness).toBe('Projection interrompue');
    f.clock.time += 120;
    expect(f.view.image()).toBe(1);
    await resuming;
    expect(f.controller.snapshot()).toMatchObject({ witness: 'En projection', sourcePaused: false, notice: null, session: { phase: 'projecting', reason: null } });
    expect(handle.pauses).toEqual([sourceNotices.gpu, null]);
    expect(f.controller.measurements()).toMatchObject({ interruptions: 1, recovery: { count: 1, lastMs: 120 }, preparation: { count: 1 } });
    expect(handle.closed).toBe(0);
  });

  it('stops with an explicit reason when no valid image comes back in time', async () => {
    const f = setup();
    const handle = await projecting(f);
    f.controller.pauseSource('hidden');
    const resuming = f.controller.resumeSource('hidden');
    await flush();
    await f.clock.advance(10_000);
    await resuming;
    expect(f.controller.snapshot()).toMatchObject({ witness: 'Local uniquement', session: { phase: 'inactive', reason: recoveryNotices.noImage } });
    expect(handle.closed).toBe(1);
    expect(f.view.leases.size).toBe(0);
    expect(f.clock.pending).toBe(0);
  });

  it('keeps the projection interrupted until both the image and the destination are back', async () => {
    const f = setup();
    const handle = await projecting(f);
    handle.emit({ type: 'interrupted', reason: 'Écran retiré.' });
    f.controller.pauseSource('hidden');
    expect(f.controller.snapshot().session.reason).toBe(sourceNotices.hidden);
    const resuming = f.controller.resumeSource('hidden');
    await flush(); f.view.image(); await resuming;
    // The image is valid again but the screen is still missing: explain that.
    expect(f.controller.snapshot().session).toMatchObject({ phase: 'interrupted', reason: 'Écran retiré.' });
    handle.emit({ type: 'resumed' });
    expect(f.controller.snapshot().session.phase).toBe('projecting');

    f.controller.pauseSource('gpu');
    handle.emit({ type: 'interrupted', reason: 'Écran retiré.' });
    handle.emit({ type: 'resumed' });
    // The destination is back but the GPU image is not: still interrupted, for the GPU reason.
    expect(f.controller.snapshot().session).toMatchObject({ phase: 'interrupted', reason: sourceNotices.gpu });
    const resuming2 = f.controller.resumeSource('gpu');
    await flush(); f.view.image(); await resuming2;
    expect(f.controller.snapshot().session.phase).toBe('projecting');
    expect(f.controller.measurements().interruptions).toBe(2);
  });

  it('explains the most serious pause first and refuses to start a destination on a paused image', async () => {
    const f = setup();
    f.controller.pauseSource('hidden');
    f.controller.pauseSource('gpu');
    expect(f.controller.snapshot().notice).toBe(sourceNotices.gpu);
    expect(await f.controller.project('local-window')).toEqual({ ok: false, reason: `${recoveryNotices.paused} (${sourceNotices.gpu})` });
    expect(f.window.requests).toHaveLength(0);
    expect(f.controller.snapshot().session.revision).toBe(0);
    await f.controller.resumeSource('gpu');
    expect(f.controller.snapshot().notice).toBe(sourceNotices.hidden);
    // No consumer: nothing to wait for.
    await f.controller.resumeSource('hidden');
    expect(f.controller.snapshot()).toMatchObject({ notice: null, sourcePaused: false });
    expect(f.view.waiting).toHaveLength(0);
  });

  it('does not fail a pending pairing when the régie tab is briefly hidden', async () => {
    const f = setup();
    const result = f.controller.project('receiver');
    await flush();
    f.controller.pauseSource('hidden');
    expect(f.controller.snapshot().session.phase).toBe('awaiting-pairing');
    const resuming = f.controller.resumeSource('hidden');
    await flush(); f.view.image(); await resuming;
    f.receiver.last.emit({ type: 'paired' });
    f.receiver.last.frame.resolve();
    expect(await result).toEqual({ ok: true });
    expect(f.receiver.handles).toHaveLength(1);
  });

  it('applies a profile to the next consumer when nothing holds the image', async () => {
    const f = setup();
    expect(await f.controller.setProfile('reduced')).toEqual({ ok: true });
    expect(f.view.reconfigured).toEqual([]);
    expect(f.controller.snapshot()).toMatchObject({ profile: projectionProfiles.reduced, notice: 'Profil de projection : réduit 640 × 360.' });
    await projecting(f);
    expect(f.window.requests[0].profile).toBe(projectionProfiles.reduced);
    expect(await f.controller.setProfile('reduced')).toEqual({ ok: true });
    await expect(f.controller.setProfile('ultra')).rejects.toThrow('inconnu');
  });

  it('rebuilds the image during projection with an explicit interruption, then resumes', async () => {
    const f = setup();
    const handle = await projecting(f);
    f.view.autoReconfigure = null;
    const changing = f.controller.setProfile('reduced');
    expect(f.controller.snapshot()).toMatchObject({ profileChanging: true, witness: 'Projection interrompue', session: { reason: sourceNotices.profile } });
    expect(handle.pauses).toEqual([sourceNotices.profile]);
    expect(await f.controller.setProfile('standard')).toEqual({ ok: false, reason: recoveryNotices.changing });
    f.clock.time += 300;
    f.view.reconfiguring!.resolve({ ok: true });
    await flush(); f.view.image(); await changing;
    expect(f.view.reconfigured).toEqual([projectionProfiles.reduced]);
    // The witness stays visible while projecting; the reduced profile is shown on the preview label.
    expect(f.controller.snapshot()).toMatchObject({ profile: projectionProfiles.reduced, profileChanging: false, witness: 'En projection', notice: null });
    expect(handle.pauses).toEqual([sourceNotices.profile, null]);
    expect(f.controller.measurements()).toMatchObject({ profileChange: { count: 1, lastMs: 300 }, failedProfileChanges: 0 });
    expect(handle.closed).toBe(0);
    expect(f.clock.pending).toBe(0);
  });

  it('keeps the previous profile when the rebuild fails or times out', async () => {
    const f = setup();
    await projecting(f);
    f.view.autoReconfigure = { ok: false, reason: 'Shader refusé.', restored: true };
    const failing = f.controller.setProfile('reduced');
    await flush(); f.view.image();
    expect(await failing).toEqual({ ok: false, reason: 'Changement de profil impossible : profil standard 1280 × 720 conservé (Shader refusé.).' });
    expect(f.controller.snapshot()).toMatchObject({ profile: projectionProfiles.standard, witness: 'En projection' });

    f.view.autoReconfigure = null;
    const slow = f.controller.setProfile('reduced');
    await flush();
    await f.clock.advance(10_000);
    // The renderer is asked to give up and restore the previous profile.
    expect(f.view.reconfigureSignal?.aborted).toBe(true);
    f.view.reconfiguring!.resolve({ ok: false, reason: 'Changement de profil annulé.', restored: true });
    await flush(); f.view.image();
    expect(await slow).toEqual({ ok: false, reason: 'Changement de profil impossible : profil standard 1280 × 720 conservé (nouveau profil non prêt dans le délai).' });
    expect(f.controller.measurements().failedProfileChanges).toBe(2);
    expect(f.controller.snapshot().profile).toBe(projectionProfiles.standard);
  });

  it('stops everything explicitly when neither profile gives an image back', async () => {
    const f = setup();
    await f.controller.openPreview();
    const handle = await projecting(f);
    f.view.autoReconfigure = { ok: false, reason: 'Contexte perdu.', restored: false };
    const result = await f.controller.setProfile('reduced');
    expect(result.ok).toBe(false);
    expect(handle.closed).toBe(1);
    expect(f.view.leases.size).toBe(0);
    expect(f.controller.snapshot()).toMatchObject({ sourcePaused: false, profileChanging: false, previewReady: false, session: { phase: 'inactive' } });
    expect(f.controller.snapshot().notice).toContain('non rétabli : projection arrêtée (Contexte perdu.)');
  });

  it('refuses a profile change during a request, and cancels a change on dispose', async () => {
    const f = setup();
    void f.controller.project('receiver');
    await flush();
    expect(await f.controller.setProfile('reduced')).toEqual({ ok: false, reason: recoveryNotices.pending });
    f.controller.stop(); f.controller.stop();
    await flush();
    expect(f.receiver.last.closed).toBe(1);
    await f.controller.openPreview();
    f.view.autoReconfigure = null;
    const changing = f.controller.setProfile('reduced');
    f.controller.dispose();
    expect(f.view.reconfigureSignal?.aborted).toBe(true);
    f.view.reconfiguring!.resolve({ ok: false, reason: 'Changement de profil annulé.', restored: true });
    expect(await changing).toEqual({ ok: false, reason: 'Changement de profil annulé.' });
    expect(f.view.leases.size).toBe(0);
    expect(f.clock.pending).toBe(0);
    f.controller.pauseSource('gpu');
    await f.controller.resumeSource('gpu');
  });

  it('counts failed preparations and returns every resource after repeated cycles', async () => {
    const f = setup();
    for (let cycle = 0; cycle < 5; cycle++) {
      const handle = await projecting(f);
      f.controller.stop();
      expect(handle.closed).toBe(1);
    }
    f.view.autoReady = false;
    const failing = f.controller.project('local-window');
    await flush();
    await f.clock.advance(10_000);
    expect((await failing).ok).toBe(false);
    expect(f.controller.measurements()).toMatchObject({ preparation: { count: 5 }, failedPreparations: 1 });
    expect(f.view.leases.size).toBe(0);
    expect(f.clock.pending).toBe(0);
  });
});

/* ---------- Projected camera: what one capture camera sees, C1 excepted (addition of 14 December 2026). ---------- */
function setupWithCameras() {
  const clock = new ManualClock(), view = new FakeView();
  const window = new FakeDestination('local-window');
  const presets = new Map(createCameraPresets().map((camera) => [camera.id as number, camera]));
  const cameras = { camera: (id: number) => presets.get(id) ?? null };
  const controller = new ProjectionController({ view, destinations: [window], clock, obstacles: createConcertTravelObstacles(), cameras });
  return { clock, view, window, controller, presets };
}
const lastPose = (view: FakeView) => view.poses[view.poses.length - 1];
const poseOf = (presets: Map<number, CameraDefinition>, id: number) => cameraProjectionPose(presets.get(id)!);

describe('projected camera (right click « Projeter Cn »)', () => {
  it('starts on the general view and takes the pose of a chosen camera, without a lease', () => {
    const { controller, view, presets } = setupWithCameras();
    expect(controller.snapshot().source).toEqual(generalSource);
    expect(controller.setSource(cameraSource(4))).toEqual({ ok: true });
    expect(controller.snapshot().source).toEqual(cameraSource(4));
    expect(lastPose(view)).toEqual(poseOf(presets, 4));
    expect(view.leases.size).toBe(0);
  });

  it('cuts to another camera during the projection, on the same destination, without a new lease or pairing', async () => {
    const { controller, view, window, presets } = setupWithCameras();
    controller.setSource(cameraSource(2));
    const projecting = controller.project('local-window');
    await flush();
    window.last.frame.resolve();
    expect(await projecting).toEqual({ ok: true });
    expect(controller.setSource(cameraSource(6))).toEqual({ ok: true });
    expect(lastPose(view)).toEqual(poseOf(presets, 6));
    expect(controller.snapshot()).toMatchObject({ witness: 'En projection', notice: null, source: cameraSource(6), session: { phase: 'projecting' } });
    expect(window.requests).toHaveLength(1);
    expect(window.last.closed).toBe(0);
    expect(view.leases).toEqual(new Set(['projection-destination-1']));
  });

  it('follows the projected camera when it moves, and touches the view only then', () => {
    const { controller, view, presets } = setupWithCameras();
    controller.setSource(cameraSource(3));
    const count = view.poses.length;
    controller.tick(0); controller.tick(16);
    expect(view.poses).toHaveLength(count);
    const moved = { ...presets.get(3)!, pose: { ...presets.get(3)!.pose, position: [1, 2, 3] as const }, fovDegrees: 30 };
    presets.set(3, moved);
    controller.tick(32);
    expect(lastPose(view)).toEqual(cameraProjectionPose(moved));
    expect(view.poses).toHaveLength(count + 1);
  });

  it('goes back to the general view when the projected camera is removed', () => {
    const { controller, view, presets } = setupWithCameras();
    const general = lastPose(view);
    controller.setSource(cameraSource(8));
    presets.delete(8);
    controller.tick(0);
    expect(controller.snapshot()).toMatchObject({ source: generalSource, notice: 'C8 indisponible : retour à la vue générale.' });
    expect(lastPose(view)).toEqual(general);
  });

  it('refuses framing while a camera is projected, and VUE GÉNÉRALE gives the image back at the last framing', () => {
    const { controller, view } = setupWithCameras();
    const general = controller.snapshot().framing;
    expect(controller.frame({ ...general, fovDegrees: 40 }).ok).toBe(true);
    const framed = lastPose(view);
    controller.setSource(cameraSource(2));
    const count = view.poses.length;
    controller.nudge({ fov: -5 });
    controller.beginGesture();
    expect(controller.snapshot()).toMatchObject({ moving: false, gesture: false });
    expect(controller.snapshot().notice).toContain('la projection montre C2');
    expect(controller.frame(general)).toMatchObject({ ok: false });
    controller.tick(0); controller.tick(500);
    expect(view.poses).toHaveLength(count);
    expect(controller.returnToGeneral()).toEqual({ ok: true });
    expect(controller.snapshot().source).toEqual(generalSource);
    expect(lastPose(view)).toEqual(framed);
  });

  it('stops a general movement in progress when a camera is chosen', () => {
    const { controller, view, presets } = setupWithCameras();
    controller.nudge({ azimuth: 15 });
    controller.tick(0);
    controller.setSource(cameraSource(3));
    controller.tick(100); controller.tick(200);
    expect(controller.snapshot().moving).toBe(false);
    expect(lastPose(view)).toEqual(poseOf(presets, 3));
  });

  it('refuses C1 and a missing camera, and keeps the projected source', () => {
    const { controller } = setupWithCameras();
    expect(controller.setSource({ kind: 'camera', id: 1 })).toEqual({ ok: false, reason: 'C1 n’est pas proposée pour la projection.' });
    expect(controller.setSource(cameraSource(12))).toEqual({ ok: false, reason: 'C12 indisponible pour la projection.' });
    expect(controller.snapshot().source).toEqual(generalSource);
    const bare = new ProjectionController({ view: new FakeView(), destinations: [], clock: new ManualClock(), obstacles: createConcertTravelObstacles() });
    expect(bare.setSource(cameraSource(2))).toMatchObject({ ok: false });
  });
});

describe('ORBITE and HAUTEUR sliders of the projection circle', () => {
  const play = (clock: ManualClock, controller: ProjectionController<string>, from: number, to: number) => { for (let t = from; t <= to; t += 16) { clock.time = t; controller.tick(t); } };

  it('set absolute, bounded goals that the general camera reaches smoothly', () => {
    const { controller, clock } = setupWithCameras();
    controller.orbitTo(30); controller.elevateTo(45);
    expect(controller.snapshot()).toMatchObject({ goalAzimuthDegrees: 30, goalElevationDegrees: 45 });
    expect(controller.snapshot().framing.azimuthDegrees).toBe(generalFraming().azimuthDegrees);
    play(clock, controller, 0, 10_000);
    expect(controller.snapshot().framing.azimuthDegrees).toBeCloseTo(30, 6);
    expect(controller.snapshot().framing.elevationDegrees).toBeCloseTo(45, 6);
    controller.elevateTo(200); expect(controller.snapshot().goalElevationDegrees).toBe(80);
    expect(() => controller.orbitTo(Number.NaN)).toThrow('Commande de cadrage non finie.');
    expect(() => controller.elevateTo(Number.POSITIVE_INFINITY)).toThrow('Commande de cadrage non finie.');
  });

  it('turns the shortest way round: from 170° to −170° the camera crosses 180°', () => {
    const clock = new ManualClock(), controller = new ProjectionController({ view: new FakeView(), destinations: [], clock, obstacles: [] });
    controller.orbitTo(170); play(clock, controller, 0, 12_000);
    expect(controller.snapshot().framing.azimuthDegrees).toBeCloseTo(170, 6);
    controller.orbitTo(-170); play(clock, controller, 12_016, 12_300);
    expect(Math.abs(controller.snapshot().framing.azimuthDegrees)).toBeGreaterThan(170);
    play(clock, controller, 12_316, 20_000);
    expect(controller.snapshot().framing.azimuthDegrees).toBeCloseTo(-170, 6);
    // −180° and 180° are the same place: no move.
    controller.orbitTo(180); controller.orbitTo(-180);
    expect(controller.snapshot().goalAzimuthDegrees).toBe(180);
  });

  it('is refused with an explanation while a camera is projected', () => {
    const { controller } = setupWithCameras();
    controller.setSource(cameraSource(4));
    controller.orbitTo(40); controller.elevateTo(50);
    expect(controller.snapshot()).toMatchObject({ goalAzimuthDegrees: generalFraming().azimuthDegrees, goalElevationDegrees: generalFraming().elevationDegrees });
    expect(controller.snapshot().notice).toContain('Cadrage indisponible');
  });
});

describe('ZOOM slider of the PROJECTION page', () => {
  it('sets an absolute, bounded FOV goal that the general camera follows smoothly', () => {
    const { controller, clock } = setupWithCameras();
    controller.zoomTo(35);
    expect(controller.snapshot().goalFovDegrees).toBe(35);
    expect(controller.snapshot().framing.fovDegrees).toBe(generalFraming().fovDegrees);
    for (let t = 0; t <= 10_000; t += 16) { clock.time = t; controller.tick(t); }
    expect(controller.snapshot().framing.fovDegrees).toBeCloseTo(35, 6);
    controller.zoomTo(200); expect(controller.snapshot().goalFovDegrees).toBe(90);
    expect(() => controller.zoomTo(Number.NaN)).toThrow('Commande de cadrage non finie.');
  });

  it('is refused with an explanation while a camera is projected', () => {
    const { controller } = setupWithCameras();
    controller.setSource(cameraSource(4));
    controller.zoomTo(30);
    expect(controller.snapshot().goalFovDegrees).toBe(generalFraming().fovDegrees);
    expect(controller.snapshot().notice).toContain('Cadrage indisponible');
  });
});
