import { describe, expect, it } from 'vitest';
import { approveReceiver, closePairing, maySendVideo, openPairing, pairingPolicy, rejectCandidate, submitCode, validatePairingPolicy } from '../../src/domain/projection/receiverPairing';
import { actionLabels, displayAvailability, receiverAvailability, validateDisplayCapabilities } from '../../src/domain/projection/projectionCapabilities';
import { combinedSourceBudget, fitProjection, projectionProfile, projectionProfiles, validateProjectionCounters, validateRenderGraph } from '../../src/domain/rendering/projectionBudget';
import type { SourceConsumer } from '../../src/domain/rendering/sourceBudget';

const digits = (sequence: number[]) => { let i = 0; return () => sequence[i++ % sequence.length]; };
const phone = 'receiver-phone-01', laptop = 'receiver-laptop-02';

describe('single receiver pairing policy', () => {
  it('creates an expiring numeric code from the injected random source', () => {
    const pairing = openPairing(digits([1, 2, 3, 4, 5, 6]), 1000);
    expect(pairing).toMatchObject({ code: '123456', expiresAtMs: 1000 + pairingPolicy.ttlMs, authorized: null, candidate: null });
    expect(() => openPairing(() => 10, 0)).toThrow('aléatoire');
    expect(() => openPairing(() => 0, Number.NaN)).toThrow('Horloge');
    expect(() => validatePairingPolicy({ ...pairingPolicy, codeLength: 4 })).toThrow();
  });

  it('sends no video before the director approves', () => {
    const pairing = openPairing(digits([7]), 0);
    const submitted = submitCode(pairing, phone, '777777', 10);
    expect(submitted.status).toBe('awaiting-approval');
    expect(maySendVideo(submitted.pairing, phone)).toBe(false);
    const approved = approveReceiver(submitted.pairing, phone, 20);
    expect(maySendVideo(approved.pairing, phone)).toBe(true);
    expect(approved.pairing.code).toBeNull();
    expect(submitCode(approved.pairing, laptop, '777777', 30).status).toBe('closed');
  });

  it('refuses incorrect and expired codes without echoing the secret', () => {
    const pairing = openPairing(digits([3]), 0);
    const wrong = submitCode(pairing, phone, '000000', 1);
    expect(wrong.status).toBe('invalid');
    if (wrong.status !== 'awaiting-approval') expect(wrong.reason).not.toContain('333333');
    const expired = submitCode(pairing, phone, '333333', pairingPolicy.ttlMs);
    expect(expired.status).toBe('expired');
    expect(expired.pairing.code).toBeNull();
    const pending = submitCode(pairing, phone, '333333', 1).pairing;
    expect(() => approveReceiver(pending, phone, pairingPolicy.ttlMs + 1)).toThrow('expiré');
    expect(() => approveReceiver(pending, laptop, 2)).toThrow('Aucun récepteur');
    expect(() => submitCode(pairing, 'x', '333333', 1)).toThrow('Identifiant');
  });

  it('locks the session after too many attempts', () => {
    let pairing = openPairing(digits([5]), 0);
    for (let i = 1; i < pairingPolicy.maxAttempts; i++) pairing = submitCode(pairing, phone, '111111', i).pairing;
    const last = submitCode(pairing, phone, '111111', 10);
    expect(last.status).toBe('locked');
    expect(submitCode(last.pairing, phone, '555555', 11).status).toBe('closed');
  });

  it('revokes the previous receiver on replacement and on close', () => {
    let pairing = approveReceiver(submitCode(openPairing(digits([1]), 0), phone, '111111', 1).pairing, phone, 2).pairing;
    pairing = openPairing(digits([2]), 10, pairing);
    expect(maySendVideo(pairing, phone)).toBe(true);
    const replaced = approveReceiver(submitCode(pairing, laptop, '222222', 11).pairing, laptop, 12);
    expect(replaced.revoked).toBe(phone);
    expect(maySendVideo(replaced.pairing, phone)).toBe(false);
    expect(maySendVideo(replaced.pairing, laptop)).toBe(true);
    const reopened = openPairing(digits([4]), 20, replaced.pairing);
    expect(submitCode(reopened, phone, '444444', 21).status).toBe('invalid');
    const closed = closePairing(replaced.pairing);
    expect(maySendVideo(closed, laptop)).toBe(false);
    expect(closed.code).toBeNull();
    expect(rejectCandidate(submitCode(openPairing(digits([9]), 0), phone, '999999', 1).pairing).candidate).toBeNull();
  });
});

describe('display and receiver capabilities', () => {
  const base = { fullscreen: true } as const;
  it('does not present an unavailable capability as detected', () => {
    expect(displayAvailability({ ...base, windowManagement: 'unsupported', externalScreens: null })).toMatchObject({ status: 'detection-unavailable', message: 'Détection automatique indisponible' });
    expect(displayAvailability({ ...base, windowManagement: 'denied', externalScreens: null }).actions).toContain('move-window-manually');
    expect(() => validateDisplayCapabilities({ ...base, windowManagement: 'denied', externalScreens: 0 })).toThrow('détection autorisée');
    expect(displayAvailability({ ...base, windowManagement: 'prompt', externalScreens: null }).status).toBe('permission-needed');
  });
  it('separates no external screen from unknown and available screens', () => {
    const none = displayAvailability({ ...base, windowManagement: 'granted', externalScreens: 0 });
    expect(none.message).toBe('Aucun écran externe disponible');
    expect(none.actions.map((action) => actionLabels[action])).toEqual(['Brancher un écran puis réessayer', 'Connecter un téléphone ou un ordinateur', 'Ouvrir une fenêtre locale']);
    expect(displayAvailability({ ...base, windowManagement: 'granted', externalScreens: null }).status).toBe('detection-unavailable');
    expect(displayAvailability({ ...base, windowManagement: 'granted', externalScreens: 2 }).status).toBe('screens-available');
    expect(() => validateDisplayCapabilities({ ...base, windowManagement: 'granted', externalScreens: -1 })).toThrow();
  });
  it('never offers Bluetooth and explains each receiver limitation', () => {
    const labels = Object.values(actionLabels).join(' ');
    expect(labels).not.toMatch(/bluetooth/i);
    const ready = { webRtc: true, canvasCapture: true, signaling: 'running', secureOrigin: true } as const;
    expect(receiverAvailability(ready).available).toBe(true);
    expect(receiverAvailability({ ...ready, webRtc: false }).available).toBe(false);
    expect(receiverAvailability({ ...ready, secureOrigin: false }).message).toContain('Origine non sécurisée');
    expect(receiverAvailability({ ...ready, signaling: 'stopped' }).message).toContain('arrêté');
    expect(receiverAvailability({ ...ready, signaling: 'unreachable' }).message).toContain('pare-feu');
  });
});

describe('combined budget, profiles and render graph', () => {
  const live = (owner: string, source: SourceConsumer['source']): SourceConsumer => ({ owner, source, use: 'live', rendering: true });
  const three = [live('s1', 1), live('s2', 5), live('s3', 9)];

  it('adds one shared general pass: 4/5/6 with projection, 3/4/5 without', () => {
    expect(combinedSourceBudget(three, 'live', [])).toMatchObject({ total: 3, limit: 3, projectionPasses: 0 });
    const both = combinedSourceBudget(three, 'live', [{ owner: 'p', use: 'general-preview' }, { owner: 'd', use: 'destination' }]);
    expect(both).toMatchObject({ total: 4, limit: 4, projectionPasses: 1 });
    const travel = [...three, { owner: 't', source: 'temporary', use: 'travel', rendering: true } as const, live('s4', 2)];
    expect(combinedSourceBudget(travel, 'travel', [{ owner: 'p', use: 'general-preview' }])).toMatchObject({ total: 6, limit: 6 });
  });

  it('rejects a second destination, duplicate owners and unknown uses', () => {
    expect(() => combinedSourceBudget(three, 'live', [{ owner: 'a', use: 'destination' }, { owner: 'b', use: 'destination' }])).toThrow('Une seule destination');
    expect(() => combinedSourceBudget(three, 'live', [{ owner: 's1', use: 'general-preview' }])).toThrow('dupliqué');
    expect(() => combinedSourceBudget(three, 'live', [{ owner: 'x', use: 'screen' as never }])).toThrow('Usage');
  });

  it('keeps the historical capture limits under the projection budget', () => {
    expect(() => combinedSourceBudget([...three, live('s4', 2)], 'live', [{ owner: 'p', use: 'general-preview' }])).toThrow('Budget de captation');
  });

  it('counts passes, copies, captures and encoders separately', () => {
    const counters = { scenePasses: 1, copies: 1, presentationDraws: 2, captures: 1, encoders: 1, tracks: 1 };
    expect(() => validateProjectionCounters(counters)).not.toThrow();
    expect(() => validateProjectionCounters({ ...counters, scenePasses: 2 })).toThrow('passe générale');
    expect(() => validateProjectionCounters({ ...counters, tracks: 0 })).toThrow('Encodage sans piste');
    expect(() => validateProjectionCounters({ ...counters, copies: -1 })).toThrow('invalides');
  });

  it('declares explicit output profiles and letterboxes without stretching', () => {
    expect(projectionProfiles.standard).toEqual({ name: 'standard', width: 1280, height: 720, framesPerSecond: 30 });
    expect(projectionProfile('reduced')).toMatchObject({ width: 640, height: 360 });
    expect(() => projectionProfile('ultra')).toThrow('Profil');
    expect(fitProjection(1920, 1200)).toEqual({ x: 0, y: 60, width: 1920, height: 1080 });
    expect(fitProjection(1080, 1920)).toMatchObject({ x: 0, width: 1080, height: 607.5 });
    expect(() => fitProjection(0, 10)).toThrow();
  });

  it('accepts captures → screens → projection → outputs and refuses every reverse route', () => {
    const graph = [
      { id: 'out', kind: 'destination', reads: ['general'] },
      { id: 'general', kind: 'projection', reads: ['screen-1', 'screen-3'] },
      { id: 'screen-1', kind: 'screen', reads: ['C4'] },
      { id: 'screen-3', kind: 'screen', reads: ['C4'] },
      { id: 'C4', kind: 'capture', reads: [] },
      { id: 'monitor', kind: 'general-preview', reads: ['general'] },
    ] as const;
    expect(validateRenderGraph(graph)).toEqual(['C4', 'screen-1', 'screen-3', 'general', 'monitor', 'out']);
    expect(() => validateRenderGraph([...graph.slice(1), { id: 'out', kind: 'screen', reads: ['general'] }])).toThrow('Routage interdit : projection vers screen');
    expect(() => validateRenderGraph([{ id: 'C1', kind: 'capture', reads: ['general'] }, { id: 'general', kind: 'projection', reads: [] }])).toThrow('Routage interdit');
    expect(() => validateRenderGraph([{ id: 'a', kind: 'projection', reads: [] }, { id: 'b', kind: 'projection', reads: [] }])).toThrow('Une seule passe');
    expect(() => validateRenderGraph([{ id: 's', kind: 'screen', reads: ['missing'] }])).toThrow('inconnue');
  });
});
