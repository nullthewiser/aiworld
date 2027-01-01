import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildApp } from '../src/app.ts';

const auth = (token: string) => ({ authorization: 'Bearer ' + token });

describe('world bridge', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  before(async () => { app = await buildApp({ luanti: 'w', hyperfy: 'h' }, 'a'); });
  after(() => app.close());

  it('delivers a command once, only to the addressed world', async () => {
    const payload = { type: 'say', characterId: 'c1', text: 'hello' };
    assert.equal((await app.inject({ method: 'POST', url: '/v1/worlds/luanti/commands', headers: auth('a'), payload })).statusCode, 202);
    const take = async (world: string, token: string) => (await app.inject({ url: `/v1/worlds/${world}/commands`, headers: auth(token) })).json();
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
