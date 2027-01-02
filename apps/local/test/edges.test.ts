// The front door's refusals and the exact edges of what a player can choose.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { modelChoice, type Settings } from '../src/model.ts';
import { LocalNakama } from '../src/nk.ts';
import { noVault } from '../src/vault.ts';
import { COOKIE, frontDoor, type FrontDoor } from '../src/web.ts';

const folder = () => mkdtempSync(join(tmpdir(), 'aiworld-edge-'));
const none = (() => Promise.resolve(Response.json({ data: [] }))) as unknown as typeof fetch;
const settings = (extra: Partial<Settings> = {}): Settings =>
  ({ file: join(folder(), 'ai.json'), env: {}, game: {}, fetch: none, vault: noVault, google: () => Promise.resolve('token'), ...extra });

describe('the front door’s order of business', () => {
  const happened: string[] = [];
  const door = {
    root: folder(), token: 'right',
    call: (name: string) => { happened.push('call ' + name); return '{}'; },
    model: { ready: () => { happened.push('ready'); return Promise.resolve(); } },
    around: { tell: (body: unknown) => happened.push('weather ' + JSON.stringify(body)) },
  } as unknown as FrontDoor;
  const ask = async (url: string, cookie: string, csrf = true, payload: object = {}) => {
    const app = await frontDoor(door);
    const res = await app.inject({ method: 'POST', url, payload, headers: { host: '127.0.0.1', cookie, ...(csrf ? { 'x-csrf': '1' } : {}) } });
    await app.close();
    return res;
  };
  beforeEach(() => { happened.length = 0; });

  it('finds its cookie among others, and says why it refuses', async () => {
    assert.equal((await ask('/bff/rpc/me', `theme=dark; ${COOKIE}=right`)).statusCode, 200);
    const stranger = await ask('/bff/rpc/me', `${COOKIE}=wrong`);
    assert.deepEqual([stranger.statusCode, stranger.json<{ message: string }>().message], [401, 'open this from the app']);
    const forged = await ask('/bff/rpc/me', `${COOKIE}=right`, false);
    assert.deepEqual([forged.statusCode, forged.json<{ message: string }>().message], [403, 'refused']);
  });
  it('gets the model ready before talking, and for nothing else', async () => {
    await ask('/bff/rpc/pet_talk', `${COOKIE}=right`);
    await ask('/bff/rpc/me', `${COOKIE}=right`);
    assert.deepEqual(happened, ['ready', 'call pet_talk', 'call me']);
  });
  it('passes the weather on', async () => {
    await ask('/bff/weather', `${COOKIE}=right`, true, { name: 'snow' });
    assert.deepEqual(happened, ['weather {"name":"snow"}']);
  });
});

describe('the edges of a choice', () => {
  const chosen = { provider: 'ollama', model: 'm' };
  it('takes a model name of 200 characters and a daily limit of none', async () => {
    const choice = await modelChoice(settings());
    await choice.choose({ ...chosen, model: 'm'.repeat(200), dailyRequests: 0 });
    assert.equal((await choice.status()).dailyRequests, 0);
    await assert.rejects(choice.choose({ ...chosen, model: 'm'.repeat(201) }), { message: 'enter a model name' });
    await assert.rejects(choice.choose({ ...chosen, dailyRequests: -1 }), { message: 'the daily limit must be a whole number' });
    await assert.rejects(choice.choose({ ...chosen, dailyRequests: 1.5 }), { message: 'the daily limit must be a whole number' });
  });
  it('tidies what was typed', async () => {
    const game: Record<string, string> = {};
    const choice = await modelChoice(settings({ game }));
    await choice.choose({ ...chosen, model: '  m  ', key: '  k  ' });
    assert.deepEqual([game.AI_MODEL, game.AI_API_KEY], ['m', 'k']);
  });
});

describe('signing what leaves', () => {
  it('signs as the game server does', () => {
    const nk = new LocalNakama(() => ({ code: 200, body: '' }));
    assert.equal(Buffer.from(nk.hmacSha256Hash('news', 'secret')).toString('hex'), createHmac('sha256', 'secret').update('news').digest('hex'));
  });
});
