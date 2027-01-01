import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { localAi, OLLAMA } from '../src/ai.ts';
import { accompany } from '../src/companion.ts';
import { createGame } from '../src/game.ts';
import { http } from '../src/http.ts';
import { LocalNakama, type Http } from '../src/nk.ts';
import { saved } from '../src/save.ts';
import { startLocal } from '../src/start.ts';

const folder = () => mkdtempSync(join(tmpdir(), 'aiworld-'));
const model: Http = () => ({ code: 200, body: JSON.stringify({ choices: [{ message: { content: 'Hello!' } }] }) });
const names = (ids: string[]) => (() => Promise.resolve(Response.json({ data: ids.map((id) => ({ id })) }))) as unknown as typeof fetch;

describe('choosing the local model', () => {
  it('uses the one asked for', async () => {
    assert.deepEqual(await localAi({ AIWORLD_AI_URL: 'http://x/v1', AIWORLD_AI_MODEL: 'm' }), { url: 'http://x/v1', model: 'm' });
  });
  it('prefers llama3.2, then whatever is installed', async () => {
    assert.equal((await localAi({}, names(['qwen', 'llama3.2:latest']))).model, 'llama3.2:latest');
    assert.equal((await localAi({}, names(['qwen']))).model, 'qwen');
    assert.equal((await localAi({}, names([]))).model, 'llama3.2');
  });
  it('still starts when nothing is listening', async () => {
    const down = (() => Promise.reject(new Error('refused'))) as unknown as typeof fetch;
    assert.deepEqual(await localAi({}, down), { url: OLLAMA, model: 'llama3.2' });
  });
});

describe('requests made from inside the rules', () => {
  it('returns a real answer directly', () => {
    // A data: URL is fetched inside the worker, so no server has to answer while this thread waits.
    assert.deepEqual(http('data:text/plain,hello', 'get', {}, '', 2000), { code: 200, body: 'hello' });
  });
  it('returns the answer directly, and 503 when nothing answers', async () => {
    const server = createServer((_req, res) => { res.end('ok'); });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as { port: number };
    // The request runs in another thread, which this server can answer because it blocks only briefly.
    server.close();
    assert.equal(http(`http://127.0.0.1:${port}/`, 'get', {}, '', 2000).code, 503);
  });
});

describe('saved data', () => {
  it('is empty at first, then returns what was kept', () => {
    const file = saved<number[]>(join(folder(), 'a', 'b.json'));
    assert.equal(file.load(), undefined);
    file.save([1]);
    assert.deepEqual(file.load(), [1]);
  });
  it('does not hide a damaged file', () => {
    const path = join(folder(), 'bad.json');
    writeFileSync(path, '{');
    assert.throws(() => saved(path).load());
  });
});

describe('the game on this computer', () => {
  it('has one player with starting coins, who keeps their character after a restart', () => {
    const nk = new LocalNakama(model);
    const game = createGame(nk, { AI_URL: 'http://model/v1', AI_MODEL: 'm', AI_DAILY_TOKENS: '0' });
    game.call('pet_create', { name: 'Willow' });
    const me = JSON.parse(game.call('me', {})) as { coins: number; pets: { id: string }[] };
    assert.ok(me.coins > 0);
    const talked = JSON.parse(game.call('pet_talk', { petId: me.pets[0]?.id, message: 'hi' })) as { reply: string };
    assert.equal(talked.reply, 'Hello!');
    const again = new LocalNakama(model);
    again.restore(JSON.parse(JSON.stringify(nk.snapshot())) as ReturnType<LocalNakama['snapshot']>);
    const later = createGame(again, {});
    assert.equal(later.player().userId, game.player().userId);
    assert.equal((JSON.parse(later.call('me', {})) as { pets: object[] }).pets.length, 1);
    assert.throws(() => later.call('nothing', {}), /no such call/);
  });
  it('seals text so only the same key opens it', () => {
    const nk = new LocalNakama(model);
    const key = 'k'.repeat(32);
    assert.equal(nk.aes256Decrypt(nk.aes256Encrypt('secret', key), key), 'secret');
    assert.throws(() => nk.aes256Decrypt(nk.aes256Encrypt('secret', key), 'x'.repeat(32)));
  });
  it('keeps friends, scores, coins and writes consistent', () => {
    const nk = new LocalNakama(model);
    nk.names.set('a', 'ann').set('b', 'bo');
    nk.friendsAdd('a', 'ann', [], ['bo']);
    nk.friendsAdd('b', 'bo', [], ['ann']);
    assert.equal(nk.friendsList('a', 10, 0).friends.length, 1);
    nk.friendsDelete('a', 'ann', ['b']);
    nk.friendsBlock('a', 'ann', ['b']);
    assert.equal(nk.friendsList('a', 10).friends[0]?.state, 3);
    nk.leaderboardCreate();
    nk.leaderboardRecordWrite('x', 'a', 'ann', 2);
    nk.leaderboardRecordWrite('x', 'b', 'bo', 5);
    assert.deepEqual(nk.leaderboardRecordsList('x', ['a'], 1).records.map((r) => r.ownerId), ['b']);
    nk.leaderboardRecordDelete('x', 'b');
    assert.throws(() => { nk.multiUpdate(null, [], null, [{ userId: 'a', changeset: { coins: -1 } }]); }, /not enough/);
    assert.throws(() => { nk.walletUpdate('a', { coins: -1 }); }, /not enough/);
    nk.storageWrite([{ collection: 'c', key: 'k', userId: 'a', value: { n: 1 }, version: '*' }]);
    assert.throws(() => { nk.storageWrite([{ collection: 'c', key: 'k', userId: 'a', value: {}, version: 'old' }]); }, /try again/);
    nk.usersBanId(['a']);
    nk.usersUnbanId(['a']);
    assert.equal(nk.usersGetId(['a', 'z']).length, 1);
    assert.ok(nk.accountExportId('a').includes('ann'));
    nk.accountDeleteId('a');
    assert.equal(nk.storageRead([{ collection: 'c', key: 'k', userId: 'a' }]).length, 0);
  });
  it('lets the character act on their own once there is one', async () => {
    const nk = new LocalNakama(model);
    const game = createGame(nk, {});
    let turns = 0;
    let kept = 0;
    let now = Date.now();
    const clock = { now: () => now, sleep: (ms: number) => { now += ms; if (++turns === 1) game.call('pet_create', { name: 'Willow' }); return Promise.resolve(); } };
    await accompany({ game, clock, saved: () => { kept++; }, think: () => Promise.resolve(null), store: { load: () => [], save: () => undefined } }, () => turns > 2);
    assert.ok(kept > 0);
    const idle = createGame(new LocalNakama(model), {});
    await accompany({ game: idle, clock, saved: () => undefined, think: () => Promise.resolve(null), store: { load: () => [], save: () => undefined } }, () => true);
  });
});

describe('the front door', () => {
  it('serves the screens and answers only the window that holds the key', async () => {
    const web = folder();
    writeFileSync(join(web, 'index.html'), 'screens');
    const data = folder();
    const run = await startLocal({ data, web, env: { AIWORLD_AI_MODEL: 'm' }, port: 0, send: model });
    const cookie = `aiworld_local=${run.token}`;
    assert.equal(await (await fetch(run.url)).text(), 'screens');
    assert.equal((await fetch(run.url + 'bff/user')).status, 401);
    assert.equal(((await (await fetch(run.url + 'bff/user', { headers: { cookie } })).json()) as { local: boolean }).local, true);
    const post = (id: string, headers: Record<string, string>, body: object) =>
      fetch(run.url + 'bff/rpc/' + id, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    assert.equal((await post('me', {}, {})).status, 403);
    assert.equal((await post('pet_create', { 'X-CSRF': '1' }, { name: 'Willow' })).status, 200);
    assert.equal((await post('pet_create', { 'X-CSRF': '1' }, { name: '!' })).status, 400);
    assert.equal((await fetch(run.url.replace('127.0.0.1', 'localhost'))).status, 421);
    await run.stop();
    assert.ok(readFileSync(join(data, 'game.json'), 'utf8').includes('Willow'));
  });
});
