import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { Relay } from '../../server/receiver/relay';
import type { Sink } from '../../server/receiver/relay';
import { createReceiverService, isLoopback } from '../../server/receiver/createReceiverServer';

class Recorder implements Sink {
  readonly messages: unknown[] = [];
  ended = false;
  send(data: unknown) { this.messages.push(data); }
  end() { this.ended = true; }
}
function relay(now = { value: 0 }) {
  let next = 0;
  return new Relay({ maxReceivers: 2, maxQueued: 3, maxMessagesPerMinute: 4, randomId: () => `identifiant-${String(++next).padStart(8, '0')}`, now: () => now.value });
}

describe('receiver relay', () => {
  it('relays between one director session and receivers, queueing until streams attach', () => {
    const r = relay();
    expect(r.join()).toMatchObject({ ok: false, status: 409 });
    const { token } = (r.openSession() as { value: { token: string } }).value;
    const joined = r.join();
    expect(joined.ok).toBe(true);
    const id = (joined as { value: { id: string } }).value.id;
    const director = new Recorder(), receiver = new Recorder();
    expect(r.fromReceiver(id, { type: 'code', code: '123456' }).ok).toBe(true);
    r.attachDirector(token, director);
    expect(director.messages).toEqual([{ from: id, message: { type: 'joined' } }, { from: id, message: { type: 'code', code: '123456' } }]);
    expect(r.fromDirector(token, id, { type: 'pairing', status: 'awaiting-approval' }).ok).toBe(true);
    r.attachReceiver(id, receiver);
    expect(receiver.messages).toEqual([{ type: 'pairing', status: 'awaiting-approval' }]);
  });

  it('refuses régie commands, unknown ids, wrong tokens, floods and too many devices', () => {
    const now = { value: 0 }, r = relay(now);
    const { token } = (r.openSession() as { value: { token: string } }).value;
    const id = (r.join() as { value: { id: string } }).value.id;
    expect(r.fromReceiver(id, { type: 'broadcast' })).toMatchObject({ ok: false, status: 400 });
    expect(r.fromReceiver(id, 'texte')).toMatchObject({ ok: false, status: 400 });
    expect(r.fromReceiver('inconnu-0000000000', { type: 'presented' })).toMatchObject({ ok: false, status: 404 });
    expect(r.fromDirector('mauvais', id, { type: 'approved' })).toMatchObject({ ok: false, status: 403 });
    expect(r.attachDirector(token.slice(1), new Recorder())).toMatchObject({ ok: false, status: 403 });
    for (let i = 0; i < 4; i++) expect(r.fromReceiver(id, { type: 'presented' }).ok).toBe(true);
    expect(r.fromReceiver(id, { type: 'presented' })).toMatchObject({ ok: false, status: 429 });
    now.value = 61_000;
    expect(r.fromReceiver(id, { type: 'presented' }).ok).toBe(true);
    expect(r.join().ok).toBe(true);
    expect(r.join()).toMatchObject({ ok: false, status: 429 });
  });

  it('ends a receiver after revocation and closes everything with the session or the director stream', () => {
    const r = relay();
    const { token } = (r.openSession() as { value: { token: string } }).value;
    const a = (r.join() as { value: { id: string } }).value.id, b = (r.join() as { value: { id: string } }).value.id;
    const sinkA = new Recorder(), sinkB = new Recorder(), director = new Recorder();
    r.attachReceiver(a, sinkA); r.attachReceiver(b, sinkB); r.attachDirector(token, director);
    r.fromDirector(token, a, { type: 'revoked', reason: 'Accès retiré.' });
    expect(sinkA).toMatchObject({ ended: true, messages: [{ type: 'revoked', reason: 'Accès retiré.' }] });
    expect(r.fromReceiver(a, { type: 'presented' }).ok).toBe(false);
    r.detachDirector(token, director);
    expect(sinkB.ended).toBe(true);
    expect(sinkB.messages.at(-1)).toMatchObject({ type: 'closed' });
    expect(r.sessionOpen).toBe(false);
    // A new session replaces the old one and informs its receivers.
    const second = (r.openSession() as { value: { token: string } }).value.token;
    const c = (r.join() as { value: { id: string } }).value.id, sinkC = new Recorder();
    r.attachReceiver(c, sinkC);
    r.openSession();
    expect(sinkC.messages).toEqual([{ type: 'closed', reason: 'Session de réception remplacée par le réalisateur.' }]);
    expect(r.closeSession(second).ok).toBe(false);
  });

  it('tells the director when a receiver leaves or its stream closes', () => {
    const r = relay();
    const { token } = (r.openSession() as { value: { token: string } }).value;
    const director = new Recorder(); r.attachDirector(token, director);
    const a = (r.join() as { value: { id: string } }).value.id, sink = new Recorder();
    r.attachReceiver(a, sink);
    r.detachReceiver(a, new Recorder()); // a stale stream does not remove the receiver
    expect(r.receiverCount).toBe(1);
    r.detachReceiver(a, sink);
    expect(director.messages.at(-1)).toEqual({ from: a, message: { type: 'gone' } });
    const b = (r.join() as { value: { id: string } }).value.id;
    r.fromReceiver(b, { type: 'leave' });
    expect(director.messages.at(-1)).toEqual({ from: b, message: { type: 'leave' } });
    expect(r.receiverCount).toBe(0);
  });
});

/** Fake request for checks that need a non-loopback socket. */
function fakeExchange(url: string, remoteAddress: string, headers: Record<string, string> = {}, method = 'GET') {
  const request = Object.assign(Readable.from([]), { url, method, headers, socket: { remoteAddress } });
  const response = { status: 0, headers: {} as Record<string, string>, body: '', headersSent: false,
    writeHead(status: number, values: Record<string, string>) { this.status = status; this.headers = values; this.headersSent = true; return this; },
    write(chunk: string) { this.body += chunk; return true; }, end(chunk?: string | Buffer) { if (chunk) this.body += String(chunk); } };
  return { request, response };
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('receiver HTTP service', () => {
  const cleanup: Array<() => void> = [];
  afterEach(() => { cleanup.splice(0).reverse().forEach((entry) => entry()); });

  async function start() {
    const dir = mkdtempSync(join(tmpdir(), 'receiver-'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Projection — récepteur</title>');
    const service = createReceiverService({ staticDir: dir, addresses: () => ['http://192.168.1.20:8787/'], keepAliveMs: 50 });
    const server = createServer(service.handle);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    cleanup.push(() => { service.dispose(); server.closeAllConnections(); server.close(); rmSync(dir, { recursive: true, force: true }); });
    return { base, service, dir };
  }
  /** Reads server-sent events until `count` JSON messages were received. */
  async function events(url: string, count: number, headers: Record<string, string> = {}) {
    const abort = new AbortController();
    cleanup.push(() => abort.abort());
    const response = await fetch(url, { signal: abort.signal, headers });
    const reader = response.body!.getReader(), decoder = new TextDecoder();
    let buffer = '';
    const messages: unknown[] = [];
    const done = (async () => {
      while (messages.length < count) {
        const { value, done: finished } = await reader.read();
        if (finished) break;
        buffer += decoder.decode(value, { stream: true });
        let index;
        while ((index = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, index); buffer = buffer.slice(index + 2);
          if (frame.startsWith('data: ')) messages.push(JSON.parse(frame.slice(6)));
        }
      }
      return messages;
    })();
    return { response, messages, done };
  }

  it('serves the receiver page with a strict policy and refuses paths outside it', async () => {
    const { base } = await start();
    const page = await fetch(`${base}/`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Projection — récepteur');
    expect(page.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(page.headers.get('referrer-policy')).toBe('no-referrer');
    expect((await fetch(`${base}/..%2fpackage.json`)).status).toBe(404);
    expect((await fetch(`${base}/assets/absent.js`)).status).toBe(404);
    expect((await fetch(`${base}/`, { method: 'POST' })).status).toBe(405);
  });

  it('explains an unbuilt receiver page', async () => {
    const { base, dir } = await start();
    rmSync(join(dir, 'index.html'));
    const page = await fetch(`${base}/`);
    expect(page.status).toBe(503);
    expect(await page.text()).toContain('npm run receiver');
  });

  it('runs a whole relay exchange over HTTP with CORS limited to the loopback régie', async () => {
    const { base } = await start();
    const origin = 'http://127.0.0.1:5173';
    const preflight = await fetch(`${base}/api/director/session`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' } });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(origin);
    expect((await fetch(`${base}/api/director/session`, { method: 'POST', headers: { Origin: 'http://evil.example' } })).status).toBe(403);
    const health = await fetch(`${base}/api/health`, { headers: { Origin: origin } });
    expect(await health.json()).toEqual({ ok: true, session: false });

    const opened = await (await fetch(`${base}/api/director/session`, { method: 'POST', headers: { Origin: origin } })).json() as { token: string; addresses: string[] };
    expect(opened.addresses).toEqual(['http://192.168.1.20:8787/']);
    const director = await events(`${base}/api/director/events?token=${opened.token}`, 2, { Origin: origin });
    expect(director.response.headers.get('content-type')).toContain('text/event-stream');
    const joined = await (await fetch(`${base}/api/receiver/join`, { method: 'POST' })).json() as { id: string };
    // The receiver endpoints never grant cross-origin access.
    const sent = await fetch(`${base}/api/receiver/send`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://evil.example' }, body: JSON.stringify({ id: joined.id, message: { type: 'code', code: '123456' } }) });
    expect(sent.status).toBe(200);
    expect(sent.headers.get('access-control-allow-origin')).toBeNull();
    expect(await director.done).toEqual([{ from: joined.id, message: { type: 'joined' } }, { from: joined.id, message: { type: 'code', code: '123456' } }]);

    const receiver = await events(`${base}/api/receiver/events?id=${joined.id}`, 2);
    await fetch(`${base}/api/director/send`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify({ token: opened.token, to: joined.id, message: { type: 'approved' } }) });
    expect((await fetch(`${base}/api/receiver/send`, { method: 'POST', body: JSON.stringify({ id: joined.id, message: { type: 'zoom-in' } }) })).status).toBe(400);
    expect((await fetch(`${base}/api/receiver/send`, { method: 'POST', body: 'pas du json' })).status).toBe(400);
    expect((await fetch(`${base}/api/receiver/send`, { method: 'POST', body: 'x'.repeat(70_000) })).status).toBe(400);
    await fetch(`${base}/api/director/session?token=${opened.token}`, { method: 'DELETE', headers: { Origin: origin } });
    expect(await receiver.done).toEqual([{ type: 'approved' }, { type: 'closed', reason: 'Projection arrêtée par le réalisateur.' }]);
  });

  it('closes the session when the director stream disconnects', async () => {
    const { base, service } = await start();
    const opened = await (await fetch(`${base}/api/director/session`, { method: 'POST' })).json() as { token: string };
    const abort = new AbortController();
    const director = await fetch(`${base}/api/director/events?token=${opened.token}`, { signal: abort.signal });
    expect(director.status).toBe(200);
    expect(service.relay.sessionOpen).toBe(true);
    abort.abort();
    await flush(); await flush();
    expect(service.relay.sessionOpen).toBe(false);
  });

  it('reserves director endpoints to loopback connections', async () => {
    expect(isLoopback('127.0.0.1')).toBe(true);
    expect(isLoopback('::ffff:127.0.0.1')).toBe(true);
    expect(isLoopback('192.168.1.30')).toBe(false);
    const service = createReceiverService({ staticDir: tmpdir(), addresses: () => [] });
    cleanup.push(() => service.dispose());
    for (const path of ['/api/director/session', '/api/health']) {
      const { request, response } = fakeExchange(path, '192.168.1.30', {}, 'POST');
      service.handle(request as never, response as never);
      await flush();
      expect(response.status).toBe(403);
      expect(service.relay.sessionOpen).toBe(false);
    }
    // A receiver on the network can join only once a session exists.
    const { request, response } = fakeExchange('/api/receiver/join', '192.168.1.30', {}, 'POST');
    service.handle(request as never, response as never);
    await flush();
    expect(response.status).toBe(409);
  });
});
