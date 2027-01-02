import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';

const { createApi, server, Refused, SignInNeeded } = await import('../src/api.ts');
type Server = Parameters<typeof createApi>[0];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, statusText: 'status text', headers: { 'content-type': 'application/json' } });
const memory = () => {
  const kept = new Map<string, string>();
  return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
};
const noServer = {} as Server;

/** An API behind a gateway that answers each address from a list. */
function gateway(answers: Record<string, () => Response>) {
  const asked: { url: string; init?: RequestInit }[] = [];
  const fetch = ((url: string, init?: RequestInit) => {
    asked.push({ url, init });
    return Promise.resolve((answers[url] ?? (() => json({}, 404)))());
  }) as typeof globalThis.fetch;
  const said: string[] = [];
  const log = { warn: (event: string, text?: unknown) => { said.push(`warn ${event} ${String(text)}`); }, debug: (event: string, text?: unknown) => { said.push(`debug ${event} ${String(text)}`); } };
  return { asked, said, api: createApi(noServer, { fetch, storage: memory(), log }) };
}
const quiet = { warn: () => undefined, debug: () => undefined };
const signedIn = () => json({ name: 'ann', staffHere: false });

describe('web api behind the gateway', () => {
  it('posts calls with the CSRF header', async () => {
    const { api, asked } = gateway({ 'bff/user': signedIn, 'bff/rpc/me': () => json({ username: 'ann' }) });
    assert.deepEqual(await api.call('me', {}), { username: 'ann' });
    assert.equal(new Headers(asked.at(-1)?.init?.headers).get('X-CSRF'), '1');
  });
  it('turns answers into sign-in and rule errors', async () => {
    const out = gateway({ 'bff/user': signedIn, 'bff/rpc/me': () => json({}, 401) });
    await assert.rejects(out.api.call('me', {}), SignInNeeded);
    const no = gateway({ 'bff/user': signedIn, 'bff/rpc/me': () => json({ message: 'GoError: too tired at line 3' }, 400) });
    await assert.rejects(no.api.call('me', {}), { message: 'too tired' });
    const quiet = gateway({ 'bff/user': signedIn, 'bff/rpc/me': () => json({}, 500) });
    await assert.rejects(quiet.api.call('me', {}), { message: 'status text' });
  });
  it('sends each call with its own id, and notes the failed ones with it', async () => {
    const out = gateway({ 'bff/user': signedIn, 'bff/rpc/me': () => json({}, 500), 'bff/rpc/market_list': () => json({ message: 'no' }, 400) });
    const sent = () => new Headers(out.asked.at(-1)?.init?.headers).get('X-Correlation-ID');
    await assert.rejects(out.api.call('me', {}), { message: 'status text' });
    const first = sent();
    await assert.rejects(out.api.call('market_list', {}), { message: 'no' });
    assert.notEqual(sent(), first);
    assert.deepEqual(out.said, [`warn call.failed 500 POST bff/rpc/me ref ${first}`, `debug call.failed 400 POST bff/rpc/market_list ref ${sent()}`]);
  });
  it('notes a call that never arrived', async () => {
    const said: string[] = [];
    const fetch = (input: unknown) => (input === 'bff/user' ? Promise.resolve(signedIn()) : Promise.reject(new Error('cable out')));
    const api = createApi(noServer, { fetch, storage: memory(), log: { ...quiet, warn: (event: string) => { said.push(event); } } });
    await assert.rejects(api.call('me', {}), { message: 'cable out' });
    assert.deepEqual(said, ['call.unreachable']);
  });
  it('knows whether staff screens belong on this address', async () => {
    assert.equal(await gateway({ 'bff/user': signedIn }).api.staffHere(), false);
    assert.equal(await gateway({ 'bff/user': () => json({}) }).api.staffHere(), true);
    assert.equal(await gateway({}).api.staffHere(), true);
    assert.equal(await gateway({ 'bff/user': () => new Response(null) }).api.hasGateway(), false);
    assert.equal(await gateway({ 'bff/user': () => new Response('<html>') }).api.hasGateway(), false);
    const broken = createApi(noServer, { fetch: () => Promise.reject(new Error('offline')), storage: memory(), log: quiet });
    assert.equal(await broken.hasGateway(), false);
  });
  it('offers no API keys for a game on your own computer', async () => {
    assert.equal(await gateway({ 'bff/user': signedIn }).api.keysHere(), true);
    assert.equal(await gateway({ 'bff/user': () => json({ local: true }) }).api.isLocal(), true);
    assert.equal(await gateway({ 'bff/user': signedIn }).api.isLocal(), false);
    assert.equal(await gateway({ 'bff/user': () => json({ local: true }) }).api.keysHere(), false);
    assert.equal(await gateway({}).api.keysHere(), false);
  });
  it('shows and changes the model on your own computer', async () => {
    const local = () => json({ local: true });
    const status = { model: 'a', models: ['a'], running: true };
    const { api, asked } = gateway({ 'bff/user': local, 'bff/ai': () => json(status) });
    assert.deepEqual(await api.localAi(), status);
    const choice = { provider: 'ollama', model: 'a' };
    await api.chooseModel(choice);
    assert.equal(asked.at(-1)?.init?.body, JSON.stringify(choice));
    await assert.rejects(gateway({ 'bff/ai': () => json({ message: 'no such model' }, 400) }).api.chooseModel({ provider: 'ollama', model: 'b' }), { message: 'no such model' });
    assert.deepEqual(await gateway({ 'bff/ai/test': () => json({ ok: true, reply: 'hi' }) }).api.testModel(), { ok: true, reply: 'hi' });
    assert.equal(await gateway({ 'bff/user': signedIn }).api.localAi(), undefined);
    assert.equal(await gateway({}).api.localAi(), undefined);
  });
});

describe('what only your own computer offers', () => {
  it('fetches diagnostics from this computer only, and whichever licence notices were built', async () => {
    const local = () => json({ local: true });
    const { api } = gateway({ 'bff/user': local, 'bff/diagnostics': () => json({ text: 'report' }), 'licences-app.txt': () => new Response('A'), 'licences-computer.txt': () => new Response('no', { status: 404 }) });
    assert.equal(await api.diagnostics(), 'report');
    assert.equal(await api.licences(), 'A\n');
    assert.equal(await gateway({ 'bff/user': signedIn }).api.diagnostics(), undefined);
  });
  it('takes and restores a backup, passing on why one is refused', async () => {
    const local = () => json({ local: true });
    const { api, asked } = gateway({ 'bff/user': local, 'bff/backup': () => new Response('{"a":1}'), 'bff/restore': () => new Response(null, { status: 204 }) });
    assert.equal(await api.takeBackup(), '{"a":1}');
    await api.restoreBackup('{"b":2}');
    assert.equal(asked.at(-1)?.init?.body, '{"b":2}');
    const refused = gateway({ 'bff/restore': () => new Response('{"message":"not ours"}', { status: 400 }) });
    await assert.rejects(refused.api.restoreBackup('{}'), { message: 'not ours' });
  });
  it('tells the game on this computer to stay offline, and no other server', async () => {
    const local = () => json({ local: true });
    const { api, asked } = gateway({ 'bff/user': local, 'bff/offline': () => new Response(null, { status: 204 }) });
    await api.tellOffline(true);
    assert.deepEqual([asked.at(-1)?.url, asked.at(-1)?.init?.body], ['bff/offline', '{"offline":true}']);
    const shared = gateway({ 'bff/user': signedIn });
    await shared.api.tellOffline(true);
    assert.ok(!shared.asked.some((a) => a.url === 'bff/offline'));
  });
  it('reads memories and passes the weather on, only on your own computer', async () => {
    const local = () => json({ local: true });
    const kept = [{ at: 1, text: 'I chose to eat.' }];
    const { api, asked } = gateway({ 'bff/user': local, 'bff/memories/a%2Fb': () => json(kept), 'bff/weather': () => new Response(null, { status: 204 }) });
    assert.deepEqual(await api.memoriesOf('a/b'), kept);
    await api.tellWeather({ name: 'snow', temperature: -1 });
    assert.equal(asked.at(-1)?.init?.body, JSON.stringify({ name: 'snow', temperature: -1 }));
    await api.tellWeather(undefined);
    assert.equal(asked.at(-1)?.init?.body, '{}');
    const shared = gateway({ 'bff/user': signedIn });
    assert.equal(await shared.api.memoriesOf('a'), undefined);
    await shared.api.tellWeather(undefined);
    assert.ok(!shared.asked.some((a) => a.url.includes('weather')));
  });
  it('manages API keys', async () => {
    const { api, asked } = gateway({ 'bff/keys': () => json([{ id: 'a' }]), 'bff/keys/a%2Fb': () => new Response(null, { status: 204 }) });
    assert.deepEqual(await api.listKeys(), [{ id: 'a' }]);
    assert.deepEqual(await api.createKey('script', 7, ['look']), [{ id: 'a' }]);
    assert.equal(asked.at(-1)?.init?.body, JSON.stringify({ name: 'script', days: 7, scopes: ['look'] }));
    await api.deleteKey('a/b');
    await assert.rejects(gateway({ 'bff/keys': () => json({}, 401) }).api.listKeys(), SignInNeeded);
    await assert.rejects(gateway({ 'bff/keys': () => json({ message: 'too many keys' }, 409) }).api.listKeys(), { message: 'too many keys' });
    await assert.rejects(gateway({ 'bff/keys': () => json({}, 500) }).api.listKeys(), { message: 'status text' });
  });
});

describe('web api talking to the game server directly', () => {
  const noGateway = () => Promise.resolve(new Response('', { status: 404 }));
  const direct = (rpc: () => Promise<unknown>, expired = false) => {
    const signIns: string[] = [];
    const storage = memory();
    const client = {
      authenticateDevice: (id: string) => { signIns.push(id); return Promise.resolve({ isexpired: () => expired }); },
      rpc,
    } as unknown as Server;
    return { signIns, storage, api: createApi(client, { fetch: noGateway, storage, log: quiet }) };
  };

  it('signs in once with a device id it keeps', async () => {
    const { api, signIns, storage } = direct(() => Promise.resolve({ payload: { username: 'ann' } }));
    await api.call('me', {});
    await api.call('me', {});
    assert.deepEqual(signIns, [storage.kept.get('device')]);
  });
  it('signs in again when the session has run out, with the same device id', async () => {
    const { api, signIns } = direct(() => Promise.resolve({ payload: {} }), true);
    await api.call('me', {});
    await api.call('me', {});
    assert.equal(signIns.length, 2);
    assert.equal(signIns[0], signIns[1]);
  });
  it('passes on rule errors, and anything else as unreachable', async () => {
    const refused = direct(() => Promise.reject(json({ message: 'no such pet' }, 400) as unknown as Error)); // Nakama rejects with the response itself
    await assert.rejects(refused.api.call('me', {}), (e) => e instanceof Refused && e.message === 'no such pet');
    const down = direct(() => Promise.reject(new TypeError('unreachable')));
    await assert.rejects(down.api.call('me', {}), TypeError);
  });
  it('finds the server on this machine unless told otherwise', () => {
    assert.equal(server({}, '').host, '127.0.0.1');
    assert.equal(server({}, 'town.example').host, 'town.example');
    const told = server({ VITE_NAKAMA_HOST: 'h', VITE_NAKAMA_PORT: '1', VITE_NAKAMA_KEY: 'k', VITE_NAKAMA_SSL: 'true' }, 'x');
    assert.deepEqual([told.host, told.port, told.serverkey, told.useSSL], ['h', '1', 'k', true]);
  });
});

describe('choosing memories', () => {
  it('posts the choice for that character', async () => {
    const { api, asked } = gateway({ 'bff/memories/a%20b': () => json({}) });
    await api.chooseMemory('a b', 5, 'keep');
    assert.equal(asked.at(-1)?.url, 'bff/memories/a%20b');
    assert.equal(asked.at(-1)?.init?.body, JSON.stringify({ at: 5, choice: 'keep' }));
  });
});
