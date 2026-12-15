import { describe, expect, it } from 'vitest';
import { codeFromFragment, maxSdpLength, parseDirectorMessage, parseReceiverMessage, receiverAddress } from '../../src/domain/projection/receiverProtocol';
import { initialReceiverView, maxReconnections, receiverActions, receiverMessages, receiverViewStep } from '../../src/domain/projection/receiverView';
import type { ReceiverView, ReceiverViewEvent } from '../../src/domain/projection/receiverView';
import { expirePairing, openPairing, submitCode } from '../../src/domain/projection/receiverPairing';

const run = (events: ReceiverViewEvent[], from: ReceiverView = initialReceiverView) => events.reduce(receiverViewStep, from);

describe('receiver protocol', () => {
  it('accepts only the receiver vocabulary, with bounded sizes', () => {
    expect(parseReceiverMessage({ type: 'code', code: '123456' })).toEqual({ type: 'code', code: '123456' });
    expect(parseReceiverMessage({ type: 'answer', sdp: 'v=0' })).toEqual({ type: 'answer', sdp: 'v=0' });
    expect(parseReceiverMessage({ type: 'ice', candidate: { candidate: 'candidate:1 1 udp 1 10.0.0.2 5000 typ host', sdpMid: '0', sdpMLineIndex: 0 } })).toMatchObject({ type: 'ice' });
    expect(parseReceiverMessage({ type: 'presented', extra: 1 })).toEqual({ type: 'presented' });
    // No framing or régie command is part of the receiver vocabulary.
    for (const invalid of [null, [], { type: 'zoom-in' }, { type: 'broadcast' }, { type: 'answer', sdp: 'x'.repeat(maxSdpLength + 1) }, { type: 'answer', sdp: '' },
      { type: 'code', code: 'x'.repeat(40) }, { type: 'ice', candidate: { candidate: 'c', sdpMLineIndex: 99 } }, { type: 'ice', candidate: { candidate: 'c', sdpMid: 5 } }]) {
      expect(parseReceiverMessage(invalid)).toBeNull();
    }
  });

  it('validates director messages', () => {
    expect(parseDirectorMessage({ type: 'pairing', status: 'awaiting-approval' })).toEqual({ type: 'pairing', status: 'awaiting-approval' });
    expect(parseDirectorMessage({ type: 'pairing', status: 'invalid', reason: 'Code incorrect.' })).toMatchObject({ status: 'invalid' });
    expect(parseDirectorMessage({ type: 'pairing', status: 'other', reason: 'x' })).toBeNull();
    expect(parseDirectorMessage({ type: 'pairing', status: 'invalid' })).toBeNull();
    expect(parseDirectorMessage({ type: 'revoked', reason: 'Accès retiré.' })).toEqual({ type: 'revoked', reason: 'Accès retiré.' });
    expect(parseDirectorMessage({ type: 'offer', sdp: 'v=0' })).toEqual({ type: 'offer', sdp: 'v=0' });
    expect(parseDirectorMessage({ type: 'run', script: 'x' })).toBeNull();
  });

  it('builds the typed address and the QR address with the code in the fragment only', () => {
    expect(receiverAddress('http://192.168.1.20:8787/anything?x=1')).toBe('http://192.168.1.20:8787/');
    expect(receiverAddress('http://192.168.1.20:8787/', '123456')).toBe('http://192.168.1.20:8787/#code=123456');
    expect(() => receiverAddress('ftp://host/')).toThrow('invalide');
    expect(() => receiverAddress('pas une adresse')).toThrow('invalide');
    expect(() => receiverAddress('http://h/', '12')).toThrow('Code');
    expect(codeFromFragment('#code=123456')).toBe('123456');
    expect(codeFromFragment('#code=12ab56')).toBeNull();
    expect(codeFromFragment('')).toBeNull();
  });

  it('expires a code and its candidate without revoking the authorised receiver', () => {
    const indexes = [1, 2, 3, 4, 5, 6];
    let pairing = openPairing(() => indexes.shift()!, 0);
    pairing = submitCode(pairing, 'receiver-aaaa', pairing.code!, 10).pairing;
    expect(expirePairing(pairing, 119_999)).toBe(pairing);
    const expired = expirePairing({ ...pairing, authorized: 'receiver-old' }, 120_000);
    expect(expired).toMatchObject({ code: null, candidate: null, authorized: 'receiver-old' });
    expect(() => expirePairing(pairing, Number.NaN)).toThrow('Horloge');
  });
});

describe('receiver page state', () => {
  it('goes from code entry to approval, connection and playback', () => {
    const states = [{ type: 'submit' }, { type: 'awaiting-approval' }, { type: 'approved' }, { type: 'video', playing: true }] as ReceiverViewEvent[];
    const phases: string[] = [];
    states.reduce((state, event) => { const next = receiverViewStep(state, event); phases.push(next.phase); return next; }, initialReceiverView);
    expect(phases).toEqual(['checking', 'awaiting-approval', 'connecting', 'playing']);
    expect(receiverActions(run(states))).toEqual({ code: false, show: false, fullscreen: true, reconnect: false });
  });

  it('asks for a touch when autoplay is refused, and shows refusals in the code form', () => {
    const blocked = run([{ type: 'submit' }, { type: 'awaiting-approval' }, { type: 'approved' }, { type: 'video', playing: false }]);
    expect(blocked).toMatchObject({ phase: 'needs-gesture', message: receiverMessages.gesture });
    expect(receiverActions(blocked).show).toBe(true);
    expect(receiverViewStep(blocked, { type: 'playing' }).phase).toBe('playing');
    const refused = run([{ type: 'submit' }, { type: 'refused', reason: 'Code incorrect.' }]);
    expect(refused).toMatchObject({ phase: 'enter-code', message: 'Code incorrect.' });
    // Rejected by the director while waiting for approval.
    expect(run([{ type: 'submit' }, { type: 'awaiting-approval' }, { type: 'refused', reason: 'Connexion refusée par le réalisateur.' }]).phase).toBe('enter-code');
  });

  it('bounds explicit reconnections and never re-pairs silently', () => {
    let state = run([{ type: 'submit' }, { type: 'awaiting-approval' }, { type: 'approved' }, { type: 'video', playing: true }]);
    for (let attempt = 1; attempt <= maxReconnections; attempt++) {
      state = receiverViewStep(state, { type: 'interrupted', reason: 'Liaison réseau interrompue.' });
      expect(state).toMatchObject({ phase: 'interrupted', message: 'Liaison réseau interrompue.' });
      expect(receiverActions(state).reconnect).toBe(true);
      state = receiverViewStep(state, { type: 'reconnect' });
      expect(state).toMatchObject({ phase: 'connecting', reconnections: attempt });
      state = receiverViewStep(state, { type: 'playing' });
    }
    state = receiverViewStep(state, { type: 'interrupted', reason: 'Perdu.' });
    expect(receiverActions(state).reconnect).toBe(false);
    expect(receiverViewStep(state, { type: 'reconnect' })).toMatchObject({ phase: 'ended', message: receiverMessages.noMoreRetries });
  });

  it('ends on revocation or stop and ignores late events', () => {
    const playing = run([{ type: 'submit' }, { type: 'awaiting-approval' }, { type: 'approved' }, { type: 'video', playing: true }]);
    const ended = receiverViewStep(playing, { type: 'ended', reason: 'Accès retiré par le réalisateur.' });
    expect(ended).toMatchObject({ phase: 'ended', message: 'Accès retiré par le réalisateur.' });
    for (const event of [{ type: 'video', playing: true }, { type: 'approved' }, { type: 'reconnect' }, { type: 'submit' }] as ReceiverViewEvent[]) expect(receiverViewStep(ended, event)).toBe(ended);
    // Out-of-phase events are ignored.
    expect(receiverViewStep(initialReceiverView, { type: 'approved' })).toBe(initialReceiverView);
    expect(receiverViewStep(initialReceiverView, { type: 'video', playing: true })).toBe(initialReceiverView);
  });
});
