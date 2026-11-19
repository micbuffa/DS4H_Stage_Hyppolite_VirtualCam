import type { TravelObstacle } from '../../domain/cameras/travelCollision';
import { checkFramingPath, generalFraming, projectionLimits, projectionPose, validateFraming } from '../../domain/projection/projectionFraming';
import type { FramingCheck, ProjectionFraming, ProjectionLimits } from '../../domain/projection/projectionFraming';
import {
  assertDestinationKind, initialProjectionSession, isProjectionPending, isPublic, projectionStep, projectionTimeouts, projectionWitness, validateProjectionTimeouts,
} from '../../domain/projection/projectionSession';
import type { ProjectionDestinationKind, ProjectionEvent, ProjectionSession, ProjectionTimeouts, ProjectionWitness } from '../../domain/projection/projectionSession';
import { projectionProfiles } from '../../domain/rendering/projectionBudget';
import type { ProjectionProfile } from '../../domain/rendering/projectionBudget';
import type { DestinationEvent, DestinationHandle, DestinationPort, GeneralViewLease, GeneralViewPort, ProjectionClock } from '../ports/projection';
import { abortable } from './abortable';
import { createMotion, isMoving, nudgeGoal, startPath, stepMotion, stopMotion } from '../../domain/projection/projectionMotion';
import type { FramingDelta, ProjectionMotion } from '../../domain/projection/projectionMotion';

export interface ProjectionControllerOptions<T> {
  readonly view: GeneralViewPort<T>;
  readonly destinations: readonly DestinationPort<T>[];
  readonly clock: ProjectionClock;
  readonly obstacles: readonly TravelObstacle[];
  readonly limits?: ProjectionLimits;
  readonly timeouts?: ProjectionTimeouts;
  readonly profile?: ProjectionProfile;
  readonly general?: ProjectionFraming;
}
export interface ProjectionSnapshot {
  readonly session: ProjectionSession;
  readonly witness: ProjectionWitness;
  readonly framing: ProjectionFraming;
  /** True once the dedicated preview holds a valid first general image. */
  readonly previewReady: boolean;
  /** Last framing refusal or destination notice, in French; null when none. */
  readonly notice: string | null;
  readonly moving: boolean;
  readonly slow: boolean;
  /** A pointer gesture on the dedicated preview is in progress. */
  readonly gesture: boolean;
}
export type ProjectionResult = { readonly ok: true } | { readonly ok: false; readonly reason: string };

class ProjectionTimeoutError extends Error {
  constructor(message: string) { super(message); this.name = 'ProjectionTimeoutError'; }
}
interface ActiveDestination<T> { readonly handle: DestinationHandle; readonly lease: GeneralViewLease<T>; readonly unsubscribe: () => void }
interface PendingRequest { readonly revision: number; readonly abort: AbortController; handle: DestinationHandle | null; paired: boolean; onPaired: (() => void) | null; onClosed: ((reason: string) => void) | null }

const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Erreur de projection.';

/**
 * Owns the projection session and requests. It has no access to the routes of screens 1…3, to the
 * FeedRouter or to C1…C9: framing commands and projection commands are distinct and never change the live concert.
 */
export class ProjectionController<T> {
  private session: ProjectionSession = initialProjectionSession;
  private motion: ProjectionMotion;
  private slow = false;
  private gestureStart: ProjectionFraming | null = null;
  private lastTick: number | null = null;
  private signature = '';
  private readonly general: ProjectionFraming;
  private readonly limits: ProjectionLimits;
  private readonly timeouts: ProjectionTimeouts;
  private readonly profile: ProjectionProfile;
  private notice: string | null = null;
  private preview: GeneralViewLease<T> | null = null;
  private previewReady = false;
  private active: ActiveDestination<T> | null = null;
  private pending: PendingRequest | null = null;
  private readonly listeners = new Set<() => void>();
  private disposed = false;

  constructor(private readonly options: ProjectionControllerOptions<T>) {
    this.limits = options.limits ?? projectionLimits;
    this.timeouts = options.timeouts ?? projectionTimeouts;
    validateProjectionTimeouts(this.timeouts);
    this.profile = options.profile ?? projectionProfiles.standard;
    this.general = validateFraming(options.general ?? generalFraming(undefined, this.limits), this.limits);
    const start = checkFramingPath(this.general, this.general, options.obstacles, this.limits);
    if (!start.ok) throw new Error(`Vue générale invalide : ${start.reason}`);
    this.motion = createMotion(this.general, this.limits);
    options.view.setPose(projectionPose(this.current, this.limits));
  }

  private get current(): ProjectionFraming { return this.motion.current; }

  snapshot(): ProjectionSnapshot {
    return Object.freeze({ session: this.session, witness: projectionWitness(this.session), framing: this.current, previewReady: this.previewReady, notice: this.notice,
      moving: isMoving(this.motion), slow: this.slow, gesture: this.gestureStart !== null });
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /* ---------- Framing commands: only the general camera moves. ---------- */

  /** Instant validated move (tests and adapters); a blocked move stops at the last safe framing with an explanation. */
  frame(candidate: ProjectionFraming): FramingCheck {
    this.assertUsable();
    const target = validateFraming(candidate, this.limits);
    const check = checkFramingPath(this.current, target, this.options.obstacles, this.limits);
    this.apply(check.ok ? target : check.safe, check.ok ? null : check.reason);
    return check;
  }

  /** Relative, bounded change of the goal; the camera follows with damped, speed-limited motion. */
  nudge(delta: FramingDelta): void {
    this.assertUsable();
    this.motion = nudgeGoal(this.motion, delta, this.limits);
    this.notice = null;
    this.emit();
  }

  setSlow(slow: boolean): void {
    this.assertUsable();
    if (this.slow === slow) return;
    this.slow = slow;
    this.emit();
  }

  /** A drag starts on the focused preview: remember its starting framing for Escape. */
  beginGesture(): void {
    this.assertUsable();
    this.gestureStart = this.current;
    this.emit();
  }

  /** Release: continuous input stops, the planned damping finishes towards the goal. */
  endGesture(): void {
    if (!this.gestureStart) return;
    this.gestureStart = null;
    this.emit();
  }

  /** Escape during a gesture: bounded, validated return to the gesture's initial framing. */
  cancelGesture(): FramingCheck {
    this.assertUsable();
    const start = this.gestureStart;
    this.gestureStart = null;
    if (!start) { this.emit(); return { ok: true }; }
    return this.travelTo(start, 'Retour au cadrage initial du geste refusé');
  }

  /** Focus loss, pointercancel or hidden tab: stop input and inertia immediately at the last safe framing. */
  interrupt(reason: string | null = null): void {
    if (this.disposed) return;
    const changed = isMoving(this.motion) || this.gestureStart !== null;
    this.motion = stopMotion(this.motion);
    this.gestureStart = null;
    this.lastTick = null;
    if (changed && reason) this.notice = reason;
    if (changed) this.emit();
  }

  /** VUE GÉNÉRALE: smooth return along a validated path; a blocked path keeps the framing and explains the refusal. */
  returnToGeneral(): FramingCheck {
    this.assertUsable();
    return this.travelTo(this.general, 'Retour à la vue générale refusé');
  }

  /** Explicit instant reset, allowed only when nothing is shown to the public. */
  resetGeneralInstantly(): void {
    this.assertUsable();
    if (isPublic(this.session) || isProjectionPending(this.session)) throw new Error('Arrêter la projection avant une réinitialisation instantanée.');
    this.apply(this.general, null);
  }

  /** Frame callback with a monotonic time in ms; independent of the frame rate, never catches up hidden time. */
  tick(nowMs: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(nowMs)) throw new Error('Horloge de projection invalide.');
    const previous = this.lastTick;
    this.lastTick = nowMs;
    if (previous === null || nowMs <= previous || !isMoving(this.motion)) return;
    const step = stepMotion(this.motion, (nowMs - previous) / 1000, { limits: this.limits, obstacles: this.options.obstacles, slow: this.slow });
    this.motion = step.motion;
    if (step.moved) this.options.view.setPose(projectionPose(this.current, this.limits));
    if (step.blocked) this.notice = step.blocked;
    if (step.blocked || !isMoving(this.motion)) this.emit();
    else this.emitIfVisibleChange();
  }

  private travelTo(target: ProjectionFraming, refusal: string): FramingCheck {
    const started = startPath(this.motion, target, { limits: this.limits, obstacles: this.options.obstacles, slow: this.slow });
    this.motion = started.motion;
    this.notice = started.refused ? `${refusal} : ${started.refused}` : null;
    this.emit();
    return started.refused ? { ok: false, safe: this.current, progress: 0, reason: started.refused } : { ok: true };
  }

  /* ---------- Dedicated preview: a consumer of the same general image. ---------- */

  async openPreview(signal?: AbortSignal): Promise<void> {
    this.assertUsable();
    if (this.preview) return;
    const abort = new AbortController();
    const onAbort = () => abort.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    const lease = this.options.view.retain('projection-preview', this.profile, abort.signal);
    this.preview = lease;
    this.dispatch({ type: 'open-preview' });
    try {
      await this.within(lease.ready, this.timeouts.firstImageMs, 'Première image générale non prête.', abort.signal);
      if (this.preview === lease) { this.previewReady = true; this.emit(); }
    } catch (error) {
      if (this.preview === lease) this.closePreview();
      throw error;
    } finally {
      signal?.removeEventListener('abort', onAbort);
    }
  }

  closePreview(): void {
    const lease = this.preview;
    this.preview = null;
    this.previewReady = false;
    lease?.dispose();
    if (this.session.preview) this.dispatch({ type: 'close-preview' });
  }

  /* ---------- Projection commands: distinct from DIFFUSER. ---------- */

  async project(destination: ProjectionDestinationKind, screen?: string): Promise<ProjectionResult> {
    this.assertUsable();
    assertDestinationKind(destination);
    const port = this.options.destinations.find((entry) => entry.kind === destination);
    if (!port) return { ok: false, reason: 'Destination de projection indisponible dans ce navigateur.' };
    this.dispatch({ type: 'request', destination });
    const revision = this.session.revision;
    const abort = new AbortController();
    const request: PendingRequest = { revision, abort, handle: null, paired: false, onPaired: null, onClosed: null };
    this.pending = request;
    this.notice = null;
    let lease: GeneralViewLease<T> | null = null, handle: DestinationHandle | null = null, unsubscribe: (() => void) | null = null;
    let early: DestinationHandle | null = null;
    try {
      lease = this.options.view.retain(`projection-destination-${revision}`, this.profile, abort.signal);
      // Opened synchronously, within the user's activation (window.open, permissions), before any wait.
      const opening = port.open({ source: lease, profile: this.profile, ...(screen === undefined ? {} : { screen }) }, abort.signal);
      void opening.then((opened) => { early = opened; if (abort.signal.aborted) opened.close(); }, () => undefined);
      await this.within(lease.ready, this.timeouts.firstImageMs, 'Première image générale non prête.', abort.signal);
      // A handle resolving after a failure or cancellation is closed by the `opening` observer above.
      handle = await this.within(opening, this.timeouts.openDestinationMs, 'Ouverture de la destination trop longue.', abort.signal);
      request.handle = handle;
      const opened = handle;
      unsubscribe = handle.subscribe((event) => this.onDestinationEvent(opened, event));
      const closed = new Promise<never>((_, reject) => { request.onClosed = (reason) => reject(new Error(reason)); });
      closed.catch(() => undefined);
      this.dispatch({ type: 'prepared', revision, pairing: destination === 'receiver' });
      if (destination === 'receiver' && !request.paired) {
        const paired = new Promise<void>((resolve) => { request.onPaired = resolve; });
        await this.within(Promise.race([paired, closed]), this.timeouts.pairingMs, 'Aucun récepteur autorisé avant l’expiration.', abort.signal);
      }
      await this.within(Promise.race([handle.firstFrame(abort.signal), closed]), this.timeouts.firstFrameMs, 'La destination n’a présenté aucune image.', abort.signal);
      this.pending = null;
      this.dispatch({ type: 'first-frame', revision });
      this.releaseActive();
      this.active = { handle, lease, unsubscribe };
      return { ok: true };
    } catch (error) {
      const opened = early as DestinationHandle | null;
      unsubscribe?.(); handle?.close(); if (opened !== handle) opened?.close(); lease?.dispose();
      abort.abort();
      if (this.pending === request) this.pending = null;
      if (this.session.revision !== revision || !isProjectionPending(this.session)) return { ok: false, reason: 'Projection annulée.' };
      const reason = errorMessage(error);
      this.dispatch({ type: 'failed', revision, reason });
      // An interrupted destination is not kept by a failed replacement.
      if (this.session.phase === 'error') this.releaseActive();
      return { ok: false, reason };
    }
  }

  /** Idempotent: cancels pending preparation and pairing, closes the destination; the preview may remain. */
  stop(reason?: string): void {
    const pending = this.pending;
    this.pending = null;
    pending?.abort.abort();
    this.releaseActive();
    if ((this.session.phase !== 'inactive' && this.session.phase !== 'local') || this.session.reason !== (reason ?? null)) {
      this.dispatch({ type: 'stop', ...(reason === undefined ? {} : { reason }) });
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.stop();
    this.closePreview();
    this.disposed = true;
    this.listeners.clear();
  }

  private onDestinationEvent(handle: DestinationHandle, event: DestinationEvent): void {
    const pending = this.pending?.handle === handle ? this.pending : null;
    const active = this.active?.handle === handle ? this.active : null;
    if (!pending && !active) return;
    switch (event.type) {
      case 'awaiting-pairing':
        return;
      case 'paired':
        if (pending && this.session.phase === 'awaiting-pairing') {
          pending.paired = true;
          this.dispatch({ type: 'paired', revision: pending.revision });
          pending.onPaired?.();
        }
        return;
      case 'fullscreen-exited':
        this.notice = 'Plein écran quitté : la projection continue dans sa fenêtre.';
        this.emit();
        return;
      case 'interrupted':
        if (active) this.onActiveLost(event.reason, false);
        return;
      case 'resumed':
        if (active && this.session.phase === 'interrupted') { this.notice = null; this.dispatch({ type: 'resumed', revision: this.session.revision }); }
        return;
      case 'closed':
        if (pending) pending.onClosed?.(event.reason);
        else if (active) this.onActiveLost(event.reason, true);
        return;
    }
  }

  private onActiveLost(reason: string, closed: boolean): void {
    // The real state of the destination prevails over any older notice (e.g. fullscreen exited).
    this.notice = null;
    if (isProjectionPending(this.session)) {
      // The destination kept during a replacement is lost: release it rather than claim it live.
      this.releaseActive();
      this.dispatch({ type: 'previous-lost', reason });
      return;
    }
    if (closed) {
      this.releaseActive();
      this.dispatch({ type: 'closed', revision: this.session.revision, reason });
    } else {
      this.dispatch({ type: 'interrupted', revision: this.session.revision, reason });
    }
  }

  private releaseActive(): void {
    const active = this.active;
    this.active = null;
    if (!active) return;
    active.unsubscribe(); active.handle.close(); active.lease.dispose();
  }

  private within<V>(operation: Promise<V>, ms: number, message: string, signal: AbortSignal, abandoned?: (value: V) => void): Promise<V> {
    const local = new AbortController();
    const forward = () => local.abort();
    if (signal.aborted) local.abort(); else signal.addEventListener('abort', forward, { once: true });
    let timedOut = false;
    const timer = this.options.clock.delay(ms, local.signal).then(() => { timedOut = true; local.abort(); }, () => undefined);
    return abortable(operation, local.signal, abandoned).then(
      (value) => value,
      (error: unknown) => { throw timedOut ? new ProjectionTimeoutError(message) : error; },
    ).finally(() => { signal.removeEventListener('abort', forward); local.abort(); void timer; });
  }

  private apply(framing: ProjectionFraming, notice: string | null): void {
    this.motion = createMotion(framing, this.limits);
    this.notice = notice;
    this.options.view.setPose(projectionPose(framing, this.limits));
    this.emit();
  }

  private dispatch(event: ProjectionEvent): void {
    const step = projectionStep(this.session, event);
    if (!step.accepted) return;
    this.session = step.session;
    this.emit();
  }

  /** While moving, only re-render subscribers when a displayed value changes (rounded FOV). */
  private emitIfVisibleChange(): void {
    if (`${Math.round(this.current.fovDegrees)}` !== this.signature) this.emit();
  }

  private emit(): void {
    this.signature = `${Math.round(this.current.fovDegrees)}`;
    for (const listener of [...this.listeners]) listener();
  }

  private assertUsable(): void {
    if (this.disposed) throw new Error('Contrôleur de projection détruit.');
  }
}
