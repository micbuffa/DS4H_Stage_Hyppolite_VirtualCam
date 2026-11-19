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
  private current: ProjectionFraming;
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
    this.current = this.general;
    options.view.setPose(projectionPose(this.current, this.limits));
  }

  snapshot(): ProjectionSnapshot {
    return Object.freeze({ session: this.session, witness: projectionWitness(this.session), framing: this.current, previewReady: this.previewReady, notice: this.notice });
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /* ---------- Framing commands: only the general camera moves. ---------- */

  /** Moves along the validated path; a blocked move stops at the last safe framing with an explanation. */
  frame(candidate: ProjectionFraming): FramingCheck {
    this.assertUsable();
    const target = validateFraming(candidate, this.limits);
    const check = checkFramingPath(this.current, target, this.options.obstacles, this.limits);
    this.apply(check.ok ? target : check.safe, check.ok ? null : check.reason);
    return check;
  }

  /** VUE GÉNÉRALE: validated return; if the path is blocked, the framing is kept and the refusal explained. */
  returnToGeneral(): FramingCheck {
    this.assertUsable();
    const check = checkFramingPath(this.current, this.general, this.options.obstacles, this.limits);
    if (check.ok) this.apply(this.general, null);
    else this.apply(this.current, `Retour à la vue générale refusé : ${check.reason}`);
    return check;
  }

  /** Explicit instant reset, allowed only when nothing is shown to the public. */
  resetGeneralInstantly(): void {
    this.assertUsable();
    if (isPublic(this.session) || isProjectionPending(this.session)) throw new Error('Arrêter la projection avant une réinitialisation instantanée.');
    this.apply(this.general, null);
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
    try {
      lease = this.options.view.retain(`projection-destination-${revision}`, this.profile, abort.signal);
      await this.within(lease.ready, this.timeouts.firstImageMs, 'Première image générale non prête.', abort.signal);
      handle = await this.within(port.open({ source: lease, profile: this.profile, ...(screen === undefined ? {} : { screen }) }, abort.signal),
        this.timeouts.openDestinationMs, 'Ouverture de la destination trop longue.', abort.signal, (late) => late.close());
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
      unsubscribe?.(); handle?.close(); lease?.dispose();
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
        if (active && this.session.phase === 'interrupted') this.dispatch({ type: 'resumed', revision: this.session.revision });
        return;
      case 'closed':
        if (pending) pending.onClosed?.(event.reason);
        else if (active) this.onActiveLost(event.reason, true);
        return;
    }
  }

  private onActiveLost(reason: string, closed: boolean): void {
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
    this.current = framing;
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

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }

  private assertUsable(): void {
    if (this.disposed) throw new Error('Contrôleur de projection détruit.');
  }
}
