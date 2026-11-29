import { describe, expect, it, vi } from 'vitest';
import { ProjectionController } from '../../src/application/commands/projectionController';
import { ReceiverDestination, receiverNotices } from '../../src/application/commands/receiverDestination';
import { DirectorPanel } from '../../src/application/commands/directorPanel';
import { ProjectionOutputs, localWindow, receiverDevice } from '../../src/application/commands/projectionOutputs';
import { CameraEditor } from '../../src/application/commands/cameraEditor';
import type { DisplayPort, GeneralViewLease, GeneralViewPort, ProjectionClock } from '../../src/application/ports/projection';
import type { PeerFactory, PeerLink, PeerState, SignalingPort, SignalingSession } from '../../src/application/ports/receiver';
import type { DirectorMessage, IceCandidate, ReceiverMessage } from '../../src/domain/projection/receiverProtocol';
import { createConcertTravelObstacles } from '../../src/domain/concert/travelObstacles';
import { projectionProfiles } from '../../src/domain/rendering/projectionBudget';
import { receiverLine } from '../../src/application/presentation/directorPanelModel';
import { routingFixture } from '../helpers/routingFixture';

const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

class ManualClock implements ProjectionClock {
  time = 0;
  private timers: { at: number; resolve: () => void }[] = [];
  now() { return this.time; }
  delay(ms: number, signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
      if (signal.aborted) { reject(new Error('aborted')); return; }
      const timer = { at: this.time + ms, resolve };
      this.timers.push(timer);
      signal.addEventListener('abort', () => { this.timers = this.timers.filter((entry) => entry !== timer); reject(new Error('aborted')); }, { once: true });
    });
  }
  get pending() { return this.timers.length; }
  async advance(ms: number) {
    const end = this.time + ms;
    for (;;) {
      const next = this.timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.time = next.at;
      this.timers = this.timers.filter((timer) => timer !== next);
      next.resolve();
      await flush();
    }
    this.time = end;
    await flush();
  }
}

class FakeChannel implements SignalingSession {
  readonly addresses = ['http://192.168.1.20:8787/', 'http://10.0.0.4:8787/'];
  sent: { to: string; message: DirectorMessage }[] = [];
  closed = 0;
  private listeners = new Set<(from: string, message: ReceiverMessage) => void>();
  private lost = new Set<(reason: string) => void>();
  async send(to: string, message: DirectorMessage) { this.sent.push({ to, message }); }
  subscribe(listener: (from: string, message: ReceiverMessage) => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  onLost(listener: (reason: string) => void) { this.lost.add(listener); return () => { this.lost.delete(listener); }; }
  close() { this.closed++; }
  receive(from: string, message: ReceiverMessage) { for (const listener of [...this.listeners]) listener(from, message); }
  lose(reason: string) { for (const listener of [...this.lost]) listener(reason); }
  to(id: string) { return this.sent.filter((entry) => entry.to === id).map((entry) => entry.message); }
  get listenerCount() { return this.listeners.size + this.lost.size; }
}
class FakeSignaling implements SignalingPort {
  channels: FakeChannel[] = [];
  fail: Error | null = null;
  async open() { if (this.fail) throw this.fail; const channel = new FakeChannel(); this.channels.push(channel); return channel; }
  get last() { return this.channels.at(-1)!; }
}
class FakePeer implements PeerLink {
  offers: boolean[] = [];
  answers: string[] = [];
  candidates: IceCandidate[] = [];
  closed = 0;
  offerError: Error | null = null;
  private candidateListeners = new Set<(candidate: IceCandidate) => void>();
  private stateListeners = new Set<(state: PeerState) => void>();
  async offer(restart: boolean) { if (this.offerError) throw this.offerError; this.offers.push(restart); return `offer-${this.offers.length}`; }
  async accept(answer: string) { this.answers.push(answer); }
  async addCandidate(candidate: IceCandidate) { this.candidates.push(candidate); }
  onCandidate(listener: (candidate: IceCandidate) => void) { this.candidateListeners.add(listener); return () => { this.candidateListeners.delete(listener); }; }
  onState(listener: (state: PeerState) => void) { this.stateListeners.add(listener); return () => { this.stateListeners.delete(listener); }; }
  close() { this.closed++; }
  state(state: PeerState) { for (const listener of [...this.stateListeners]) listener(state); }
  candidate(candidate: IceCandidate) { for (const listener of [...this.candidateListeners]) listener(candidate); }
}
class FakePeers implements PeerFactory {
  created: FakePeer[] = [];
  create() { const peer = new FakePeer(); this.created.push(peer); return peer; }
  get open() { return this.created.filter((peer) => peer.closed === 0).length; }
}
class FakeView implements GeneralViewPort<string> {
  leases = new Set<string>();
  retain(owner: string): GeneralViewLease<string> {
    this.leases.add(owner);
    return { owner, ready: Promise.resolve(), texture: 'general', dispose: () => { this.leases.delete(owner); } };
  }
  setPose() {}
  counters() { return { scenePasses: this.leases.size ? 1 : 0, copies: 0, presentationDraws: 0, captures: 0, encoders: 0, tracks: 0 }; }
  reconfigure() { return Promise.resolve({ ok: true as const }); }
  /** A valid image is rendered right away (GPU restored, tab visible again). */
  nextImage() { return Promise.resolve(); }
}

const A = 'receiver-aaaaaaaaaa', B = 'receiver-bbbbbbbbbb', C = 'receiver-cccccccccc';
function setup() {
  const clock = new ManualClock(), signaling = new FakeSignaling(), peers = new FakePeers(), view = new FakeView();
  const digits = [1, 2, 3, 4, 5, 6];
  let index = 0;
  const receiver = new ReceiverDestination<string>({ signaling, peers, clock, randomIndex: () => digits[index++ % digits.length], reconnectWindowMs: 30_000 });
  const controller = new ProjectionController<string>({ view, destinations: [receiver], clock, obstacles: createConcertTravelObstacles() });
  return { clock, signaling, peers, view, receiver, controller };
}
/** Starts receiver mode and brings A to the projecting state. */
async function projectTo(f: ReturnType<typeof setup>, id = A) {
  const result = f.controller.project('receiver');
  await flush();
  const code = f.receiver.snapshot().code!;
  f.signaling.last.receive(id, { type: 'code', code });
  f.receiver.approve();
  await flush();
  f.signaling.last.receive(id, { type: 'presented' });
  await flush();
  return { result: await result, code };
}

describe('receiver destination', () => {
  it('shows an address, a QR link with the code and a countdown, sending nothing before approval', async () => {
    const f = setup();
    expect(f.receiver.snapshot().phase).toBe('idle');
    const pending = f.controller.project('receiver');
    await flush();
    const state = f.receiver.snapshot();
    expect(f.controller.snapshot().session.phase).toBe('awaiting-pairing');
    expect(f.controller.snapshot().witness).toBe('Connexion en cours');
    expect(state).toMatchObject({ phase: 'pairing', code: '123456', remainingSeconds: 120, candidate: false, authorized: false, addresses: f.signaling.last.addresses });
    expect(state.link).toBe('http://192.168.1.20:8787/#code=123456');
    expect(receiverLine(state)).toBe('Appareil : http://192.168.1.20:8787/ · code 123456 (120 s)');
    const listener = vi.fn(); f.receiver.subscribe(listener);
    await f.clock.advance(1000);
    expect(listener).toHaveBeenCalled();
    expect(f.receiver.snapshot().remainingSeconds).toBe(119);
    // A wrong code is refused and counted; no peer or video exists yet.
    f.signaling.last.receive(A, { type: 'code', code: '000000' });
    expect(f.signaling.last.to(A)).toEqual([{ type: 'pairing', status: 'invalid', reason: 'Code incorrect.' }]);
    f.signaling.last.receive(A, { type: 'code', code: '123456' });
    expect(f.signaling.last.to(A).at(-1)).toEqual({ type: 'pairing', status: 'awaiting-approval' });
    expect(f.receiver.snapshot()).toMatchObject({ candidate: true, notice: receiverNotices.candidate });
    expect(receiverLine(f.receiver.snapshot())).toBe('Appareil en attente : AUTORISER ou REFUSER');
    expect(f.peers.created).toHaveLength(0);
    // Messages of an unauthorised device are ignored.
    f.signaling.last.receive(A, { type: 'presented' });
    expect(f.controller.snapshot().session.phase).toBe('awaiting-pairing');
    f.controller.stop();
    expect(await pending).toEqual({ ok: false, reason: 'Projection annulée.' });
    expect(f.signaling.last.closed).toBe(1);
    expect(f.receiver.snapshot().phase).toBe('idle');
  });

  it('streams only after the director approves, then is live once the device presented an image', async () => {
    const f = setup();
    const pending = f.controller.project('receiver');
    await flush();
    f.signaling.last.receive(A, { type: 'code', code: f.receiver.snapshot().code! });
    f.receiver.approve();
    await flush();
    expect(f.signaling.last.to(A).slice(-2)).toEqual([{ type: 'approved' }, { type: 'offer', sdp: 'offer-1' }]);
    expect(f.controller.snapshot().session.phase).toBe('connecting');
    expect(f.receiver.snapshot()).toMatchObject({ phase: 'connecting', code: null, link: null, authorized: true });
    const peer = f.peers.created[0];
    peer.candidate({ candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 });
    await flush();
    expect(f.signaling.last.to(A).at(-1)).toMatchObject({ type: 'ice' });
    f.signaling.last.receive(A, { type: 'answer', sdp: 'answer-1' });
    f.signaling.last.receive(A, { type: 'ice', candidate: { candidate: 'candidate:2', sdpMid: '0', sdpMLineIndex: 0 } });
    await flush();
    expect(peer.answers).toEqual(['answer-1']);
    expect(peer.candidates).toHaveLength(1);
    f.signaling.last.receive(A, { type: 'presented' });
    expect(await pending).toEqual({ ok: true });
    expect(f.controller.snapshot()).toMatchObject({ witness: 'En projection', session: { phase: 'projecting', destination: 'receiver' } });
    expect(f.receiver.snapshot().phase).toBe('live');
    expect(f.view.leases.has('projection-destination-1')).toBe(true);
    f.controller.stop();
    expect(peer.closed).toBe(1);
    expect(f.signaling.last.closed).toBe(1);
    expect(f.view.leases.size).toBe(0);
    expect(f.clock.pending).toBe(0);
    expect(f.signaling.last.listenerCount).toBe(0);
  });

  it('rejects a candidate, refuses an expired code and fails the request after the pairing delay', async () => {
    const f = setup();
    const pending = f.controller.project('receiver');
    await flush();
    const code = f.receiver.snapshot().code!;
    f.signaling.last.receive(A, { type: 'code', code });
    f.receiver.reject();
    expect(f.signaling.last.to(A).at(-1)).toEqual({ type: 'pairing', status: 'rejected', reason: receiverNotices.rejected });
    expect(f.receiver.snapshot().candidate).toBe(false);
    expect(() => f.receiver.approve()).toThrow('Aucun appareil');
    f.signaling.last.receive(B, { type: 'code', code });
    await f.clock.advance(120_000);
    expect(f.signaling.last.to(B).at(-1)).toMatchObject({ type: 'pairing', status: 'expired' });
    expect(await pending).toEqual({ ok: false, reason: 'Aucun récepteur autorisé avant l’expiration.' });
    expect(f.controller.snapshot().session).toMatchObject({ phase: 'error', reason: 'Aucun récepteur autorisé avant l’expiration.' });
    expect(f.peers.created).toHaveLength(0);
    expect(f.signaling.last.closed).toBe(1);
    expect(f.clock.pending).toBe(0);
  });

  it('locks the code after five wrong attempts and replaces a candidate by a later one', async () => {
    const f = setup();
    void f.controller.project('receiver');
    await flush();
    const code = f.receiver.snapshot().code!;
    f.signaling.last.receive(A, { type: 'code', code });
    f.signaling.last.receive(B, { type: 'code', code });
    expect(f.signaling.last.to(A).at(-1)).toEqual({ type: 'pairing', status: 'rejected', reason: receiverNotices.replacedCandidate });
    for (let i = 0; i < 5; i++) f.signaling.last.receive(C, { type: 'code', code: '999999' });
    expect(f.signaling.last.to(C).at(-1)).toMatchObject({ status: 'locked' });
    expect(f.receiver.snapshot()).toMatchObject({ code: null, candidate: false });
    f.signaling.last.receive(C, { type: 'code', code });
    expect(f.signaling.last.to(C).at(-1)).toMatchObject({ status: 'closed', reason: receiverNotices.noCode });
    f.receiver.newCode();
    expect(f.receiver.snapshot()).toMatchObject({ code: '123456', remainingSeconds: 120 });
    f.controller.stop();
  });

  it('replaces the authorised device: the new code keeps A live until B is approved, then A is revoked', async () => {
    const f = setup();
    await projectTo(f, A);
    f.receiver.newCode();
    const code = f.receiver.snapshot().code!;
    expect(f.receiver.snapshot()).toMatchObject({ phase: 'live', authorized: true, code });
    f.signaling.last.receive(B, { type: 'code', code });
    expect(f.peers.created[0].closed).toBe(0);
    f.receiver.approve();
    await flush();
    expect(f.signaling.last.to(A).at(-1)).toEqual({ type: 'revoked', reason: receiverNotices.revoked });
    expect(f.peers.created[0].closed).toBe(1);
    expect(f.peers.open).toBe(1);
    expect(f.controller.snapshot().witness).toBe('Projection interrompue');
    // A revoked device cannot send anything that counts any more.
    f.signaling.last.receive(A, { type: 'presented' });
    expect(f.controller.snapshot().witness).toBe('Projection interrompue');
    f.signaling.last.receive(B, { type: 'presented' });
    expect(f.controller.snapshot().witness).toBe('En projection');
    f.controller.stop();
    expect(f.peers.open).toBe(0);
  });

  it('reports a network interruption, restarts ICE on request, and closes after the reconnection window', async () => {
    const f = setup();
    await projectTo(f, A);
    const peer = f.peers.created[0];
    peer.state('disconnected');
    expect(f.controller.snapshot()).toMatchObject({ witness: 'Projection interrompue', session: { reason: receiverNotices.network } });
    f.signaling.last.receive(A, { type: 'reconnect' });
    await flush();
    expect(peer.offers).toEqual([false, true]);
    f.signaling.last.receive(A, { type: 'presented' });
    expect(f.controller.snapshot().witness).toBe('En projection');
    peer.state('failed');
    await f.clock.advance(29_000);
    expect(f.controller.snapshot().witness).toBe('Projection interrompue');
    await f.clock.advance(1_000);
    expect(f.controller.snapshot().session).toMatchObject({ phase: 'inactive', reason: receiverNotices.lost });
    expect(peer.closed).toBe(1);
    expect(f.signaling.last.closed).toBe(1);
    expect(f.clock.pending).toBe(0);
  });

  it('fails clearly when the direct connection cannot be established before the first image', async () => {
    const f = setup();
    const pending = f.controller.project('receiver');
    await flush();
    f.signaling.last.receive(A, { type: 'code', code: f.receiver.snapshot().code! });
    f.receiver.approve();
    await flush();
    f.peers.created[0].state('failed');
    expect(await pending).toEqual({ ok: false, reason: receiverNotices.failed });
    expect(f.controller.snapshot().session.phase).toBe('error');
    expect(f.peers.open).toBe(0);
  });

  it('ends on device departure or service loss, and explains an unreachable service', async () => {
    const left = setup();
    await projectTo(left, A);
    left.signaling.last.receive(A, { type: 'gone' });
    expect(left.controller.snapshot().session).toMatchObject({ phase: 'inactive', reason: receiverNotices.receiverLeft });
    const lost = setup();
    await projectTo(lost, A);
    lost.signaling.last.lose('flux fermé');
    expect(lost.controller.snapshot().session.reason).toBe(receiverNotices.serviceLost);
    expect(lost.peers.open).toBe(0);
    const down = setup();
    down.signaling.fail = new Error('Failed to fetch');
    const result = await down.controller.project('receiver');
    expect(result).toEqual({ ok: false, reason: `${receiverNotices.unreachable} (Failed to fetch)` });
    expect(down.controller.snapshot().session.phase).toBe('error');
    expect(down.view.leases.size).toBe(0);
  });

  it('refuses a second session and ignores stale peers', async () => {
    const f = setup();
    await projectTo(f, A);
    await expect(f.receiver.open({ source: { owner: 'x', ready: Promise.resolve(), texture: null, dispose() {} }, profile: projectionProfiles.standard }, new AbortController().signal)).rejects.toThrow(receiverNotices.busy);
    f.controller.dispose();
    expect(f.peers.open).toBe(0);
    expect(() => f.receiver.newCode()).toThrow('Aucune session');
  });
});

describe('receiver output and panel keys', () => {
  const display: DisplayPort = { capabilities: async () => ({ windowManagement: 'unsupported', externalScreens: null, fullscreen: true }), requestPermission: async () => ({ windowManagement: 'unsupported', externalScreens: null, fullscreen: true }), screens: async () => [] };

  it('offers APPAREIL RÉSEAU next to the local window only when the browser can send video', async () => {
    const starter = { project: vi.fn(async () => ({ ok: true })), stop: vi.fn(), snapshot: () => ({ session: { phase: 'inactive', revision: 0, preview: false, destination: null, previous: null, reason: null } as const }) };
    const without = new ProjectionOutputs(display, starter);
    expect(without.snapshot().options).toEqual([localWindow]);
    const outputs = new ProjectionOutputs(display, starter, true);
    expect(outputs.snapshot().options).toEqual([localWindow, receiverDevice]);
    await outputs.refresh();
    await outputs.next();
    expect(outputs.snapshot().selected).toBe(receiverDevice);
    await outputs.toggle();
    expect(starter.project).toHaveBeenCalledWith('receiver');
  });

  it('shows AUTORISER / REFUSER on the panel for a waiting device and NOUVEAU CODE otherwise', async () => {
    const f = setup(), routing = routingFixture();
    const editor = new CameraEditor(routing.cameras, { suspend: vi.fn(), resume: vi.fn() });
    const panel = new DirectorPanel(routing.cameras, routing.director, editor, { render: vi.fn() }, vi.fn(), undefined, undefined, f.controller, undefined, f.receiver);
    const state = (id: string) => panel.model().buttons.find((entry) => entry.id === id)!;
    try {
      await routing.director.initialize();
      const routes = routing.director.snapshot().routes;
      expect(state('projection-receiver').visible).toBe(false);
      const pending = f.controller.project('receiver');
      await flush();
      expect(state('projection-receiver')).toMatchObject({ visible: true, label: 'NOUVEAU CODE', detail: 'CODE 123456', enabled: true });
      expect(state('projection-reject')).toMatchObject({ visible: true, enabled: false, reason: 'Aucun appareil en attente d’autorisation.' });
      await panel.activate('projection-page');
      expect(panel.model().message).toContain('code 123456');
      f.signaling.last.receive(A, { type: 'code', code: '123456' });
      expect(state('projection-receiver')).toMatchObject({ label: 'AUTORISER', detail: 'L’APPAREIL', selected: true });
      await panel.activate('projection-reject');
      expect(f.signaling.last.to(A).at(-1)).toMatchObject({ status: 'rejected' });
      f.signaling.last.receive(A, { type: 'code', code: '123456' });
      await panel.activate('projection-receiver');
      await flush();
      expect(f.signaling.last.to(A)).toContainEqual({ type: 'approved' });
      f.signaling.last.receive(A, { type: 'presented' });
      expect(await pending).toEqual({ ok: true });
      // The routes of the concert are untouched by the receiver commands.
      expect(routing.director.snapshot().routes).toEqual(routes);
      expect(routes).toEqual({ 1: 1, 2: 1, 3: 1 });
    } finally { panel.dispose(); f.controller.dispose(); editor.dispose(); routing.director.dispose(); }
  });
});

describe('receiver during a paused régie image (T24)', () => {
  it('tells only the authorised device, keeps its link and resumes without any new pairing or peer', async () => {
    const f = setup();
    await projectTo(f, A);
    f.receiver.newCode();
    f.signaling.last.receive(C, { type: 'code', code: f.receiver.snapshot().code! });
    f.controller.pauseSource('gpu');
    expect(f.signaling.last.to(A).at(-1)).toEqual({ type: 'paused', reason: receiverNotices.paused });
    expect(f.signaling.last.to(C).some((message) => message.type === 'paused')).toBe(false);
    expect(f.controller.snapshot().witness).toBe('Projection interrompue');
    expect(f.peers.created[0].closed).toBe(0);
    await f.controller.resumeSource('gpu');
    expect(f.signaling.last.to(A).at(-1)).toEqual({ type: 'resumed' });
    expect(f.controller.snapshot().witness).toBe('En projection');
    expect(f.peers.created).toHaveLength(1);
    expect(f.signaling.last.to(A).filter((message) => message.type === 'approved')).toHaveLength(1);

    // A device approved during a pause is told at once that the image is paused.
    f.controller.pauseSource('hidden');
    f.receiver.approve();
    await flush();
    expect(f.signaling.last.to(C).slice(0, 3).map((message) => message.type)).toEqual(['pairing', 'approved', 'paused']);
    f.controller.stop();
    expect(f.peers.open).toBe(0);
    expect(f.clock.pending).toBe(0);
  });
});
