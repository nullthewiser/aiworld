import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildApp } from '../src/app.ts';
import { settings } from '../src/env.ts';

const auth = (token: string) => ({ authorization: 'Bearer ' + token });

describe('world bridge', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  before(async () => { app = await buildApp({ luanti: 'w', hyperfy: 'h' }, 'a'); });
  after(() => app.close());

  it('delivers a command once, only to the addressed world', async () => {
    const payload = { type: 'say', characterId: 'c1', text: 'hello' };
    assert.equal((await app.inject({ method: 'POST', url: '/v1/worlds/luanti/commands', headers: auth('a'), payload })).statusCode, 202);
    const take = async (world: string, token: string): Promise<unknown> => (await app.inject({ url: `/v1/worlds/${world}/commands`, headers: auth(token) })).json();
    assert.deepEqual(await take('hyperfy', 'h'), { commands: [] });
    assert.deepEqual(await take('luanti', 'w'), { commands: [payload] });
    assert.deepEqual(await take('luanti', 'w'), { commands: [] });
  });
  it('keeps worlds from acting as each other or as admin', async () => {
    assert.equal((await app.inject({ url: '/v1/worlds/luanti/commands', headers: auth('h') })).statusCode, 401);
    assert.equal((await app.inject({ method: 'POST', url: '/v1/worlds/luanti/commands', headers: auth('w'), payload: { type: 'say', characterId: 'c', text: 'x' } })).statusCode, 401);
  });
  it('rejects unknown fields and tracks who is in a world', async () => {
    const send = (payload: object) => app.inject({ method: 'POST', url: '/v1/worlds/luanti/events', headers: auth('w'), payload });
    assert.equal((await send({ type: 'joined', player: 'ann', ip: '1.2.3.4' })).statusCode, 400);
    assert.equal((await send({ type: 'joined', player: 'ann' })).statusCode, 204);
    assert.deepEqual((await app.inject({ url: '/v1/worlds/luanti/players', headers: auth('a') })).json(), ['ann']);
  });
  it('has an up to date openapi.json', () => {
    assert.deepEqual(JSON.parse(readFileSync(new URL('../openapi.json', import.meta.url), 'utf8')), JSON.parse(JSON.stringify(app.swagger())), 'run npm run openapi -w apps/bridge');
  });
});

describe('world bridge limits and start-up', () => {
  it('forgets players who leave, refuses unknown worlds and a full queue', async () => {
    const app = await buildApp({ luanti: 'w' }, 'a');
    const send = (type: string) => app.inject({ method: 'POST', url: '/v1/worlds/luanti/events', headers: auth('w'), payload: { type, player: 'ann' } });
    await send('joined');
    await send('left');
    assert.deepEqual((await app.inject({ url: '/v1/worlds/luanti/players', headers: auth('a') })).json(), []);
    assert.deepEqual((await app.inject({ url: '/v1/worlds/elsewhere/players', headers: auth('a') })).json(), []);
    const queue = (world: string) => app.inject({ method: 'POST', url: `/v1/worlds/${world}/commands`, headers: auth('a'), payload: { type: 'say', characterId: 'c', text: 'x' } });
    assert.equal((await queue('elsewhere')).statusCode, 404);
    for (let i = 0; i < 100; i++) assert.equal((await queue('luanti')).statusCode, 202);
    assert.equal((await queue('luanti')).statusCode, 429);
    assert.equal((await app.inject({ url: '/v1/worlds/elsewhere/commands' })).statusCode, 401);
    await app.close();
  });
  it('starts from the environment', async () => {
    Object.assign(process.env, { BRIDGE_WORLDS: 'luanti:w,broken', BRIDGE_ADMIN_TOKEN: 'a', PORT: '0' });
    const { app } = await import('../src/main.ts');
    assert.equal((await app.inject({ url: '/v1/worlds/luanti/commands', headers: auth('w') })).statusCode, 200);
    await app.close();
    for (const name of ['BRIDGE_WORLDS', 'BRIDGE_ADMIN_TOKEN', 'PORT']) Reflect.deleteProperty(process.env, name);
  });
  it('has no default secrets, and keeps colons that are part of one', () => {
    assert.deepEqual(settings({}), { tokens: {}, adminToken: '', host: '127.0.0.1', port: 8095 });
    assert.deepEqual(settings({ BRIDGE_WORLDS: 'luanti:a:b,broken', HOST: 'h', PORT: '1' }), { tokens: { luanti: 'a:b', broken: '' }, adminToken: '', host: 'h', port: 1 });
  });
  it('prints its API description', async () => {
    const printed: string[] = [];
    const log = console.log;
    console.log = (text: string) => { printed.push(text); };
    try {
      await import('../src/openapi.ts');
    } finally {
      console.log = log;
    }
    assert.equal((JSON.parse(printed[0] ?? '{}') as { info: { title: string } }).info.title, 'World bridge');
  });
});
