import { describe, expect, it, vi } from 'vitest';
import { createSignalingClient } from '../../src/infrastructure/network/projection/createSignalingClient';
import { createPeerSender } from '../../src/infrastructure/network/projection/createPeerSender';
import { createReceiverConnection } from '../../src/infrastructure/network/projection/createReceiverConnection';
import type { ReceiverConnectionEvent } from '../../src/infrastructure/network/projection/createReceiverConnection';
import { cryptoRandomIndex, supportsReceiverMode } from '../../src/infrastructure/network/projection/createReceiverMode';
import type { GeneralFrame } from '../../src/infrastructure/babylon/rendering/createGeneralView';
import { projectionProfiles } from '../../src/domain/rendering/projectionBudget';

const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

class FakeEventSource {
  closed = false;
  private listeners = new Map<string, Set<(event: Event) => void>>();
  constructor(readonly url: string) {}
  addEventListener(type: string, listener: (event: Event) => void) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type)!.add(listener); }
  removeEventListener(type: string, listener: (event: Event) => void) { this.listeners.get(type)?.delete(listener); }
  close() { this.closed = true; }
  fire(type: string, data?: unknown) { const event = Object.assign(new Event(type), data === undefined ? {} : { data: JSON.stringify(data) }); for (const listener of [...this.listeners.get(type) ?? []]) listener(event); }
}
function fakeFetch(responses: Record<string, unknown>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const key = Object.keys(responses).find((entry) => url.includes(entry));
    const body = key ? responses[key] : {};
    const status = (body as { status?: number })?.status ?? 200;
    return new Response(JSON.stringify(body), { status });
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
}

describe('director signalling client', () => {
  it('opens a session, relays valid receiver messages, serialises sends and closes the session once', async () => {
    const sources: FakeEventSource[] = [];
    const { fetch, calls } = fakeFetch({ '/api/director/session': { token: 'jeton-secret', addresses: ['http://192.168.1.20:8787/'] } });
    const client = createSignalingClient('http://127.0.0.1:8787/', { fetch, createEventSource: (url) => { const source = new FakeEventSource(url); sources.push(source); return source as unknown as EventSource; } });
    const opening = client.open(new AbortController().signal);
    await flush();
    expect(sources[0].url).toBe('http://127.0.0.1:8787/api/director/events?token=jeton-secret');
    sources[0].fire('open');
    const session = await opening;
    expect(session.addresses).toEqual(['http://192.168.1.20:8787/']);
    const received = vi.fn();
    session.subscribe(received);
    sources[0].fire('message', { from: 'receiver-aaaaaaaa', message: { type: 'code', code: '123456' } });
    sources[0].fire('message', { from: 'receiver-aaaaaaaa', message: { type: 'broadcast' } });
    expect(received).toHaveBeenCalledTimes(1);
    expect(received).toHaveBeenCalledWith('receiver-aaaaaaaa', { type: 'code', code: '123456' });
    await Promise.all([session.send('receiver-aaaaaaaa', { type: 'approved' }), session.send('receiver-aaaaaaaa', { type: 'offer', sdp: 'v=0' })]);
    const sent = calls.filter((call) => call.url.endsWith('/api/director/send')).map((call) => JSON.parse(String(call.init?.body)).message.type);
    expect(sent).toEqual(['approved', 'offer']);
    const lost = vi.fn(); session.onLost(lost);
    session.close(); session.close();
    expect(sources[0].closed).toBe(true);
    expect(calls.filter((call) => call.init?.method === 'DELETE')).toHaveLength(1);
    sources[0].fire('error');
    expect(lost).not.toHaveBeenCalled();
    await expect(session.send('x', { type: 'approved' })).rejects.toThrow('fermée');
  });

  it('reports a lost stream once and an unreachable or refusing service', async () => {
    const source = new FakeEventSource('');
    const { fetch } = fakeFetch({ '/api/director/session': { token: 't', addresses: [] } });
    const client = createSignalingClient('http://127.0.0.1:8787', { fetch, createEventSource: () => source as unknown as EventSource });
    const opening = client.open(new AbortController().signal);
    await flush(); source.fire('open');
    const session = await opening;
    const lost = vi.fn(); session.onLost(lost);
    source.fire('error'); source.fire('error');
    expect(lost).toHaveBeenCalledTimes(1);
    const refusing = createSignalingClient('http://127.0.0.1:8787', { fetch: fakeFetch({ '/api/director/session': { status: 403, error: 'Réservé à la régie locale.' } }).fetch, createEventSource: () => new FakeEventSource('') as unknown as EventSource });
    await expect(refusing.open(new AbortController().signal)).rejects.toThrow('Réservé à la régie locale.');
    const down = createSignalingClient('http://127.0.0.1:8787', { fetch: (async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof globalThis.fetch, createEventSource: () => new FakeEventSource('') as unknown as EventSource });
    await expect(down.open(new AbortController().signal)).rejects.toThrow('Failed to fetch');
  });
});

/* ---------- Simulated canvas, capture and peer connection ---------- */
class FakeContext {
  draws = 0; puts = 0; transforms: number[][] = [];
  createImageData(width: number, height: number) { return { data: new Uint8ClampedArray(width * height * 4), width, height }; }
  putImageData() { this.puts++; }
  setTransform(...values: number[]) { this.transforms.push(values); }
  drawImage() { this.draws++; }
}
class FakeTrack { stopped = false; requested = 0; contentHint = ''; requestFrame() { this.requested++; } stop() { this.stopped = true; } }
class FakeCanvas {
  width = 0; height = 0; readonly context = new FakeContext(); readonly track = new FakeTrack(); captures: number[] = [];
  getContext() { return this.context; }
  captureStream(rate: number) { this.captures.push(rate); const track = this.track; return { getVideoTracks: () => [track], getTracks: () => [track] }; }
}
class FakeConnection {
  remoteDescription: unknown = null; localDescription: { sdp: string } | null = null; closed = false; connectionState = 'new';
  transceivers: unknown[] = []; added: unknown[] = []; offers: unknown[] = []; parameters = { encodings: [{} as { maxFramerate?: number; scaleResolutionDownBy?: number }], degradationPreference: '' };
  private listeners = new Map<string, Set<(event: unknown) => void>>();
  constructor(readonly configuration: RTCConfiguration) {}
  addTransceiver(track: unknown, init: unknown) { this.transceivers.push({ track, init }); }
  async createOffer(options?: unknown) { this.offers.push(options); return { type: 'offer', sdp: `sdp-${this.offers.length}` }; }
  async setLocalDescription(description: { sdp: string }) { this.localDescription = description; }
  async setRemoteDescription(description: unknown) { this.remoteDescription = description; }
  async addIceCandidate(candidate: unknown) { this.added.push(candidate); }
  async createAnswer() { return { type: 'answer', sdp: 'answer-sdp' }; }
  getSenders() { const track = (this.transceivers[0] as { track: unknown }).track; return [{ track, getParameters: () => this.parameters, setParameters: async (value: typeof this.parameters) => { this.parameters = value; } }]; }
  addEventListener(type: string, listener: (event: unknown) => void) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type)!.add(listener); }
  removeEventListener(type: string, listener: (event: unknown) => void) { this.listeners.get(type)?.delete(listener); }
  close() { this.closed = true; }
  fire(type: string, event: unknown) { for (const listener of [...this.listeners.get(type) ?? []]) listener(event); }
}

describe('peer sender (clean general image → video track → WebRTC)', () => {
  it('captures a dedicated canvas only, one requested frame per shared copy, without STUN/TURN', async () => {
    const canvases: FakeCanvas[] = [], connections: FakeConnection[] = [];
    let reader: ((frame: GeneralFrame) => void) | null = null;
    const stopFrames = vi.fn(() => { reader = null; });
    const view = { readFrames: vi.fn((listener: (frame: GeneralFrame) => void) => { reader = listener; return stopFrames; }) };
    const document = { createElement: () => { const canvas = new FakeCanvas(); canvases.push(canvas); return canvas; } } as unknown as Document;
    const factory = createPeerSender(document, view, (configuration) => { const connection = new FakeConnection(configuration); connections.push(connection); return connection as unknown as RTCPeerConnection; });
    const link = factory.create(projectionProfiles.reduced);
    const [capture, staging] = canvases;
    expect(view.readFrames).toHaveBeenCalledWith(expect.any(Function), 30);
    expect([capture.width, capture.height]).toEqual([640, 360]);
    expect(capture.captures).toEqual([0]);
    expect(staging.captures).toEqual([]);
    expect(connections[0].configuration).toEqual({ iceServers: [] });
    expect(capture.track.contentHint).toBe('detail');
    reader!({ data: new Uint8Array(4 * 4 * 4), width: 4, height: 4, sequence: 1 });
    reader!({ data: new Uint8Array(4 * 4 * 4), width: 4, height: 4, sequence: 2 });
    expect(staging.context.puts).toBe(2);
    expect(capture.context.draws).toBe(2);
    expect(capture.track.requested).toBe(2);
    // Vertical flip of the bottom-up GPU rows; the capture takes the general image's own size (never rescaled).
    expect(capture.context.transforms[0]).toEqual([1, 0, 0, -1, 0, 4]);
    expect([capture.width, capture.height]).toEqual([4, 4]);
    expect(factory.stats()).toMatchObject({ links: 1, framesCaptured: 2, tracks: 1, encoders: 1 });

    expect(await link.offer(false)).toBe('sdp-1');
    expect(await link.offer(true)).toBe('sdp-2');
    expect(connections[0].offers).toEqual([undefined, { iceRestart: true }]);
    await link.addCandidate({ candidate: 'early', sdpMid: '0', sdpMLineIndex: 0 });
    expect(connections[0].added).toEqual([]);
    await link.accept('answer');
    expect(connections[0].added).toHaveLength(1);
    expect(connections[0].parameters).toMatchObject({ encodings: [{ maxFramerate: 30, scaleResolutionDownBy: 1 }], degradationPreference: 'maintain-resolution' });
    const states = vi.fn(), candidates = vi.fn();
    link.onState(states); link.onCandidate(candidates);
    connections[0].connectionState = 'disconnected'; connections[0].fire('connectionstatechange', {});
    connections[0].fire('icecandidate', { candidate: { candidate: 'candidate:9', sdpMid: '0', sdpMLineIndex: 0 } });
    connections[0].fire('icecandidate', { candidate: null });
    expect(states).toHaveBeenCalledWith('disconnected');
    expect(candidates).toHaveBeenCalledTimes(1);

    link.close(); link.close();
    expect(stopFrames).toHaveBeenCalledTimes(1);
    expect(capture.track.stopped).toBe(true);
    expect(connections[0].closed).toBe(true);
    expect([capture.width, staging.width]).toEqual([0, 0]);
    expect(factory.stats()).toMatchObject({ links: 0, tracks: 0, encoders: 0 });
  });
});

describe('receiver connection (receiver page)', () => {
  it('joins, answers the offer with buffered candidates and closes on revocation', async () => {
    const sources: FakeEventSource[] = [], connections: FakeConnection[] = [];
    const { fetch, calls } = fakeFetch({ '/api/receiver/join': { id: 'receiver-aaaaaaaaaa' } });
    const connection = createReceiverConnection({ fetch, createEventSource: (url) => { const source = new FakeEventSource(url); sources.push(source); return source as unknown as EventSource; },
      createConnection: (configuration) => { const created = new FakeConnection(configuration); connections.push(created); return created as unknown as RTCPeerConnection; } });
    const events: ReceiverConnectionEvent[] = [];
    connection.subscribe((event) => events.push(event));
    await connection.join();
    expect(sources[0].url).toBe('/api/receiver/events?id=receiver-aaaaaaaaaa');
    await connection.sendCode('123456');
    sources[0].fire('message', { type: 'ice', candidate: { candidate: 'early', sdpMid: '0', sdpMLineIndex: 0 } });
    sources[0].fire('message', { type: 'offer', sdp: 'offer-sdp' });
    await flush();
    expect(connections[0].configuration).toEqual({ iceServers: [] });
    expect(connections[0].added).toHaveLength(1);
    const posted = calls.filter((call) => call.url === '/api/receiver/send').map((call) => JSON.parse(String(call.init?.body)).message);
    expect(posted).toEqual([{ type: 'code', code: '123456' }, { type: 'answer', sdp: 'answer-sdp' }]);
    sources[0].fire('message', { type: 'pairing', status: 'awaiting-approval' });
    sources[0].fire('message', { type: 'zoom-in' });
    expect(events).toEqual([{ type: 'message', message: { type: 'pairing', status: 'awaiting-approval' } }]);
    sources[0].fire('message', { type: 'revoked', reason: 'Accès retiré.' });
    expect(sources[0].closed).toBe(true);
    expect(connections[0].closed).toBe(true);
    sources[0].fire('error');
    expect(events.filter((event) => event.type === 'lost')).toHaveLength(0);
  });

  it('reports a lost relay stream and a refused join', async () => {
    const source = new FakeEventSource('');
    const connection = createReceiverConnection({ fetch: fakeFetch({ '/api/receiver/join': { id: 'receiver-aaaaaaaaaa' } }).fetch, createEventSource: () => source as unknown as EventSource, createConnection: () => new FakeConnection({}) as unknown as RTCPeerConnection });
    const events: ReceiverConnectionEvent[] = [];
    connection.subscribe((event) => events.push(event));
    await connection.join();
    source.fire('error');
    expect(events).toEqual([{ type: 'lost', reason: 'Liaison avec la régie perdue : demander un nouveau code au réalisateur.' }]);
    const refused = createReceiverConnection({ fetch: fakeFetch({ '/api/receiver/join': { status: 409, error: 'Aucune session de réception ouverte.' } }).fetch, createEventSource: () => source as unknown as EventSource, createConnection: () => new FakeConnection({}) as unknown as RTCPeerConnection });
    await expect(refused.join()).rejects.toThrow('Aucune session de réception ouverte.');
  });
});

describe('receiver mode support', () => {
  it('draws uniform digits from a cryptographic source and detects browser support', () => {
    const bytes = [255, 250, 7, 13];
    const index = cryptoRandomIndex({ getRandomValues: <T extends ArrayBufferView | null>(array: T) => { (array as unknown as Uint8Array)[0] = bytes.shift()!; return array; } });
    // 255 and 250 are rejected (≥ 250 for size 10), 7 is kept.
    expect(index(10)).toBe(7);
    expect(index(10)).toBe(3);
    expect(() => index(0)).toThrow('invalide');
    const browser = { RTCPeerConnection: function RTCPeerConnection() {}, EventSource: function EventSource() {}, HTMLCanvasElement: { prototype: { captureStream() {} } }, crypto: { getRandomValues() {} } } as unknown as Window;
    expect(supportsReceiverMode(browser)).toBe(true);
    expect(supportsReceiverMode({ ...browser, RTCPeerConnection: undefined } as unknown as Window)).toBe(false);
    expect(supportsReceiverMode({ ...browser, HTMLCanvasElement: { prototype: {} } } as unknown as Window)).toBe(false);
  });
});
