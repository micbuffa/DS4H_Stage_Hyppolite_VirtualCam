import { describe, expect, it } from 'vitest';
import {
  initialProjectionSession, isPublic, projectionStep, projectionTimeouts, projectionWitness, validateProjectionTimeouts,
} from '../../src/domain/projection/projectionSession';
import type { ProjectionEvent, ProjectionSession } from '../../src/domain/projection/projectionSession';

const run = (events: ProjectionEvent[], from: ProjectionSession = initialProjectionSession) =>
  events.reduce((session, event) => projectionStep(session, event).session, from);

describe('projection session states', () => {
  it('distinguishes preview only from projection and reports the witness text', () => {
    const local = run([{ type: 'open-preview' }]);
    expect(local.phase).toBe('local');
    expect(projectionWitness(local)).toBe('Local uniquement');
    expect(run([{ type: 'close-preview' }], local).phase).toBe('inactive');
    expect(projectionWitness(initialProjectionSession)).toBe('Local uniquement');
  });

  it('goes through preparation, connection and first frame for a screen destination', () => {
    const preparing = run([{ type: 'request', destination: 'external-screen' }]);
    expect(preparing).toMatchObject({ phase: 'preparing', revision: 1, destination: 'external-screen' });
    expect(projectionWitness(preparing)).toBe('Connexion en cours');
    const connecting = run([{ type: 'prepared', revision: 1, pairing: false }], preparing);
    expect(connecting.phase).toBe('connecting');
    const live = run([{ type: 'first-frame', revision: 1 }], connecting);
    expect(live.phase).toBe('projecting');
    expect(projectionWitness(live)).toBe('En projection');
  });

  it('requires an approved pairing for the receiver only', () => {
    const preparing = run([{ type: 'request', destination: 'receiver' }]);
    expect(() => projectionStep(preparing, { type: 'prepared', revision: 1, pairing: false })).toThrow('Appairage');
    const waiting = run([{ type: 'prepared', revision: 1, pairing: true }], preparing);
    expect(waiting.phase).toBe('awaiting-pairing');
    expect(() => projectionStep(waiting, { type: 'first-frame', revision: 1 })).toThrow('inattendu');
    expect(run([{ type: 'paired', revision: 1 }], waiting).phase).toBe('connecting');
    const screen = run([{ type: 'request', destination: 'local-window' }]);
    expect(() => projectionStep(screen, { type: 'prepared', revision: 1, pairing: true })).toThrow('Appairage');
  });

  it('refuses a concurrent request explicitly and unknown destinations', () => {
    const preparing = run([{ type: 'request', destination: 'local-window' }]);
    expect(() => projectionStep(preparing, { type: 'request', destination: 'receiver' })).toThrow('déjà en cours');
    expect(() => projectionStep(initialProjectionSession, { type: 'request', destination: 'bluetooth' as never })).toThrow('inconnue');
  });

  it('ignores stale adapter results and rejects invalid revisions', () => {
    const preparing = run([{ type: 'request', destination: 'local-window' }, { type: 'stop' }, { type: 'request', destination: 'local-window' }]);
    expect(preparing.revision).toBe(3);
    const stale = projectionStep(preparing, { type: 'prepared', revision: 1, pairing: false });
    expect(stale.accepted).toBe(false);
    expect(stale.session).toBe(preparing);
    expect(() => projectionStep(preparing, { type: 'first-frame', revision: Number.NaN })).toThrow('Révision');
    expect(() => projectionStep(preparing, { type: 'failed', revision: -1, reason: 'x' })).toThrow('Révision');
  });

  it('stops idempotently from any phase, returning to the preview if it remains open', () => {
    const live = run([{ type: 'open-preview' }, { type: 'request', destination: 'local-window' }, { type: 'prepared', revision: 1, pairing: false }, { type: 'first-frame', revision: 1 }]);
    const stopped = run([{ type: 'stop' }], live);
    expect(stopped).toMatchObject({ phase: 'local', preview: true, destination: null, revision: 2 });
    expect(run([{ type: 'stop' }], stopped).phase).toBe('local');
    expect(run([{ type: 'close-preview' }, { type: 'stop', reason: 'Arrêt demandé.' }], live)).toMatchObject({ phase: 'inactive', reason: 'Arrêt demandé.' });
  });

  it('reports interruption without claiming a live image, then resumes', () => {
    const live = run([{ type: 'request', destination: 'receiver' }, { type: 'prepared', revision: 1, pairing: true }, { type: 'paired', revision: 1 }, { type: 'first-frame', revision: 1 }]);
    const interrupted = run([{ type: 'interrupted', revision: 1, reason: 'Réseau perdu.' }], live);
    expect(interrupted).toMatchObject({ phase: 'interrupted', reason: 'Réseau perdu.' });
    expect(projectionWitness(interrupted)).toBe('Projection interrompue');
    expect(isPublic(interrupted)).toBe(false);
    expect(run([{ type: 'resumed', revision: 1 }], interrupted).phase).toBe('projecting');
    expect(run([{ type: 'closed', revision: 1, reason: 'Fenêtre fermée.' }], interrupted)).toMatchObject({ phase: 'inactive', reason: 'Fenêtre fermée.' });
  });

  it('keeps the presented destination during a replacement and after its failure', () => {
    const live = run([{ type: 'request', destination: 'external-screen' }, { type: 'prepared', revision: 1, pairing: false }, { type: 'first-frame', revision: 1 }]);
    const replacing = run([{ type: 'request', destination: 'receiver' }], live);
    expect(replacing).toMatchObject({ phase: 'preparing', destination: 'receiver', previous: 'external-screen' });
    expect(projectionWitness(replacing)).toBe('En projection');
    expect(run([{ type: 'failed', revision: 2, reason: 'Délai dépassé.' }], replacing)).toMatchObject({ phase: 'projecting', destination: 'external-screen', previous: null, reason: 'Délai dépassé.' });
    const lost = run([{ type: 'previous-lost', reason: 'Écran débranché.' }], replacing);
    expect(lost).toMatchObject({ phase: 'preparing', previous: null });
    expect(projectionWitness(lost)).toBe('Connexion en cours');
    expect(run([{ type: 'failed', revision: 2, reason: 'Refus.' }], lost)).toMatchObject({ phase: 'error', destination: null, reason: 'Refus.' });
  });

  it('does not keep an interrupted destination as live during a replacement', () => {
    const interrupted = run([{ type: 'request', destination: 'local-window' }, { type: 'prepared', revision: 1, pairing: false }, { type: 'first-frame', revision: 1 }, { type: 'interrupted', revision: 1, reason: 'GPU.' }]);
    expect(run([{ type: 'request', destination: 'local-window' }], interrupted).previous).toBeNull();
  });

  it('rejects out-of-order adapter events and failures outside a pending phase', () => {
    expect(() => projectionStep(run([{ type: 'request', destination: 'local-window' }]), { type: 'first-frame', revision: 1 })).toThrow('inattendu');
    const live = run([{ type: 'request', destination: 'local-window' }, { type: 'prepared', revision: 1, pairing: false }, { type: 'first-frame', revision: 1 }]);
    expect(() => projectionStep(live, { type: 'failed', revision: 1, reason: 'x' })).toThrow('inattendu');
    expect(projectionStep(initialProjectionSession, { type: 'closed', revision: 0, reason: 'x' }).accepted).toBe(false);
  });

  it('bounds every delay', () => {
    expect(() => validateProjectionTimeouts(projectionTimeouts)).not.toThrow();
    expect(() => validateProjectionTimeouts({ ...projectionTimeouts, pairingMs: Number.POSITIVE_INFINITY })).toThrow('Délais');
    expect(() => validateProjectionTimeouts({ ...projectionTimeouts, firstFrameMs: 0 })).toThrow('Délais');
  });
});
