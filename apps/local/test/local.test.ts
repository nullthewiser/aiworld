import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import process from 'node:process';
import { join } from 'node:path';
import { accompany } from '../src/companion.ts';
import { createGame } from '../src/game.ts';
import { world } from '../../../packages/domain/src/index.ts';
import { surroundings } from '../src/surroundings.ts';
import { http } from '../src/http.ts';
import { memories } from '../src/memories.ts';
import { LocalNakama, type Http } from '../src/nk.ts';
import { saved } from '../src/save.ts';
import { startLocal } from '../src/start.ts';

const folder = () => mkdtempSync(join(tmpdir(), 'aiworld-'));
const model: Http = () => ({ code: 200, body: JSON.stringify({ choices: [{ message: { content: 'Hello!' } }] }) });
const names = (ids: string[]) => (() => Promise.resolve(Response.json({ data: ids.map((id) => ({ id })) }))) as unknown as typeof fetch;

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
    assert.deepEqual(http('data:text/plain,sent', 'post', {}, '{}', 2000).code, 200);
    // No time at all: gives up rather than hanging.
    assert.equal(http('data:text/plain,x', 'get', {}, '', -5000).code, 503);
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
    assert.throws(() => saved(path).load(), SyntaxError);
  });
});

describe('memories', () => {
  it('are kept per character and all removed together', () => {
    const data = folder();
    const kept = memories(data);
    assert.deepEqual(kept.of('a').load(), []);
    kept.of('a').save([{ at: 1, text: 'x', importance: 1 }]);
    kept.of('b').save([]);
    writeFileSync(join(data, 'game.json'), '{}');
    assert.equal(kept.of('a').load().length, 1);
    kept.forget();
    assert.deepEqual(readdirSync(data), ['game.json']);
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
    assert.throws(() => nk.aes256Decrypt(nk.aes256Encrypt('secret', key), 'x'.repeat(32)), { message: 'Unsupported state or unable to authenticate data' });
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
});

describe('a model that is not running', () => {
  it('is said in plain words', () => {
    const game = createGame(new LocalNakama(() => ({ code: 503, body: '' })), { AI_URL: 'http://m/v1', AI_MODEL: 'm' });
    game.call('pet_create', { name: 'Willow' });
    const petId = (JSON.parse(game.call('me', {})) as { pets: { id: string }[] }).pets[0]?.id;
    assert.throws(() => game.call('pet_talk', { petId, message: 'hi' }), /is it running/);
  });
});

describe('a character who is gone', () => {
  it('stops following them, and notices quickly', async () => {
    const game = createGame(new LocalNakama(model), {});
    game.call('pet_create', { name: 'Willow' });
    const naps: number[] = [];
    let now = Date.now();
    const clock = { now: () => now, sleep: (ms: number) => { now += ms; if (naps.push(ms) === 1) game.call('account_delete', { confirm: game.player().username }); return Promise.resolve(); } };
    await accompany({ game, clock, saved: () => undefined, think: () => Promise.resolve(null), memory: () => ({ load: () => [], save: () => undefined }), weather: () => undefined }, () => naps.length > 3);
    assert.ok(naps.every((ms) => ms <= 15_000));
    assert.equal((JSON.parse(game.call('me', {})) as { pets: object[] }).pets.length, 0);
  });
});

describe('the character on this computer', () => {
  it('lets the character act on their own once there is one', async () => {
    const nk = new LocalNakama(model);
    const game = createGame(nk, {});
    let turns = 0;
    let kept = 0;
    let now = Date.now();
    const clock = { now: () => now, sleep: (ms: number) => { now += ms; if (++turns === 1) game.call('pet_create', { name: 'Willow' }); return Promise.resolve(); } };
    await accompany({ game, clock, saved: () => { kept++; }, think: () => Promise.resolve(null), memory: () => ({ load: () => [], save: () => undefined }), weather: () => undefined }, () => turns > 2);
    assert.ok(kept > 0);
    const idle = createGame(new LocalNakama(model), {});
    await accompany({ game: idle, clock, saved: () => undefined, think: () => Promise.resolve(null), memory: () => ({ load: () => [], save: () => undefined }), weather: () => undefined }, () => true);
  });
});

describe('edges of the local store', () => {
  it('handles missing names, owners and wallets', () => {
    const nk = new LocalNakama(model);
    nk.storageWrite([{ collection: 'c', key: 'k', value: {} }]);
    assert.equal(nk.storageRead([{ collection: 'c', key: 'k' }]).length, 1);
    assert.deepEqual(nk.accountGetId('nobody'), { wallet: { coins: 0 }, customId: '' });
    nk.multiUpdate(null, [], [{ collection: 'c', key: 'k' }], [{ userId: 'x', changeset: { coins: 3 } }]);
    nk.multiUpdate(null, [], null, null);
    assert.equal(nk.accountGetId('x').wallet.coins, 3);
    nk.names.set('a', 'ann');
    nk.friendsBlock('a', 'ann', ['ghost']);
    assert.equal(nk.friendsList('a', 10).friends[0]?.user.username, '');
    nk.leaderboardRecordWrite('x', 'ghost', '', 1);
    assert.equal(nk.leaderboardRecordsList('x').records[0]?.username, '');
    assert.equal(nk.httpRequest('u', 'get', {}).code, 200);
  });
  it('lets the model choose, and reports what it cost', async () => {
    const game = createGame(new LocalNakama(model), {});
    game.call('pet_create', { name: 'Willow' });
    let turns = 0;
    let now = Date.now();
    const clock = { now: () => now, sleep: (ms: number) => { now += ms; turns++; return Promise.resolve(); } };
    const think = () => Promise.resolve({ text: 'explore', provider: 'local', inputTokens: 5, outputTokens: 1, usd: 0 });
    await accompany({ game, clock, think, saved: () => undefined, memory: () => ({ load: () => [], save: () => undefined }), weather: () => undefined }, () => turns > 3);
    const me = JSON.parse(game.call('me', {})) as { pets: { loop: { thoughts: number }[] }[] };
    assert.ok((me.pets[0]?.loop[0]?.thoughts ?? 0) > 0);
  });
});

describe('the desktop background process', () => {
  it('starts the game and reports where it is listening', async () => {
    const data = folder();
    const web = folder();
    const before = { ...process.env };
    Object.assign(process.env, { AIWORLD_DATA: data, AIWORLD_WEB: web, AIWORLD_AI_MODEL: 'm' });
    let told: { url?: string; token?: string } = {};
    const host = process as unknown as { parentPort?: object };
    host.parentPort = { on: () => undefined, postMessage: (m: { url: string; token: string }) => { told = m; } };
    const { running } = await import('../src/main.ts');
    assert.equal(told.url, running.url);
    await running.stop();
    delete host.parentPort;
    process.env = before;
  });
});

describe('a saved game that cannot be used', () => {
  const start = (data: string) => startLocal({ data, web: folder(), env: { AIWORLD_AI_MODEL: 'm' }, port: 0, send: model });
  for (const [what, text, expected] of [['damaged', '{', SyntaxError], ['from a newer app', '{"version":2}', { message: 'this game was saved by a newer version of the app' }]] as const) {
    it(`is left alone and copied aside when ${what}`, async () => {
      const data = folder();
      writeFileSync(join(data, 'game.json'), text);
      await assert.rejects(start(data), expected);
      assert.equal(readFileSync(join(data, 'game.json'), 'utf8'), text);
      assert.equal(readFileSync(join(data, 'game.json.kept'), 'utf8'), text);
    });
  }
  it('still opens a game saved before versions were marked', async () => {
    const data = folder();
    writeFileSync(join(data, 'game.json'), JSON.stringify(new LocalNakama(model).snapshot()));
    await (await start(data)).stop();
    assert.equal(existsSync(join(data, 'game.json.kept')), false);
  });
  it('marks what it saves with the format version', async () => {
    const data = folder();
    await (await start(data)).stop();
    assert.equal((JSON.parse(readFileSync(join(data, 'game.json'), 'utf8')) as { version: number }).version, 1);
  });
});

describe('the front door', () => {
  it('serves the screens and answers only the window that holds the key', async () => {
    const web = folder();
    writeFileSync(join(web, 'index.html'), 'screens');
    const data = folder();
    const run = await startLocal({ data, web, env: { AIWORLD_AI_MODEL: 'm' }, port: 0, send: model, fetch: names(['m']) });
    const cookie = `aiworld_local=${run.token}`;
    assert.equal(await (await fetch(run.url)).text(), 'screens');
    assert.equal((await fetch(run.url + 'bff/user')).status, 401);
    assert.equal(((await (await fetch(run.url + 'bff/user', { headers: { cookie } })).json()) as { local: boolean }).local, true);
    const post = (id: string, headers: Record<string, string>, body: object) =>
      fetch(run.url + 'bff/rpc/' + id, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    assert.equal((await post('me', {}, {})).status, 403);
    assert.equal((await post('pet_create', { 'X-CSRF': '1' }, { name: 'Willow' })).status, 200);
    assert.equal((await post('pet_create', { 'X-CSRF': '1' }, { name: '!' })).status, 400);
    assert.deepEqual(await (await fetch(run.url + 'bff/keys', { headers: { cookie } })).json(), []);
    const ai = (body?: object) => fetch(run.url + 'bff/ai', { method: 'POST', headers: { cookie, 'X-CSRF': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    assert.equal((await ai({ provider: 'ollama', model: 'm' })).status, 204);
    assert.equal((await fetch(run.url + 'bff/ai/test', { method: 'POST', headers: { cookie, 'X-CSRF': '1' } })).status, 200);
    assert.equal((await post('pet_talk', { 'X-CSRF': '1' }, {})).status, 400);
    assert.equal((await ai({ provider: 'nobody', model: 'zz' })).status, 400);
    assert.equal((await ai()).status, 400);
    assert.equal(((await (await fetch(run.url + 'bff/ai', { headers: { cookie } })).json()) as { model: string }).model, 'm');
    const offline = async (body: object) => {
      const sent = await fetch(run.url + 'bff/offline', { method: 'POST', headers: { cookie, 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      assert.equal(sent.status, 204);
      const chosen = await ai({ provider: 'custom', url: 'https://api.example.com/v1', model: 'm' });
      return chosen.status === 204 ? undefined : ((await chosen.json()) as { message: string }).message;
    };
    assert.equal(await offline({ offline: true }), 'that provider needs the internet: turn off Work offline first');
    // Only a plain true keeps it offline.
    assert.equal(await offline({ offline: 'yes' }), undefined);
    assert.equal((await ai({ provider: 'ollama', model: 'm' })).status, 204);
    const weather = (body: object) => fetch(run.url + 'bff/weather', { method: 'POST', headers: { cookie, 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await weather({ name: 'snow', temperature: -12 })).status, 204);
    assert.deepEqual(await (await fetch(run.url + 'bff/memories/nobody', { headers: { cookie } })).json(), []);
    assert.equal((await fetch(run.url + 'bff/memories/a.b', { headers: { cookie } })).status, 400);
    assert.equal((await fetch(run.url + 'bff/logout', { method: 'POST', headers: { cookie, 'X-CSRF': '1' } })).status, 204);
    assert.equal((await fetch(run.url + 'bff/login', { headers: { cookie }, redirect: 'manual' })).status, 302);
    const me = await (await post('me', { 'X-CSRF': '1' }, {})).json() as { username: string };
    const [mine] = (await (await post('me', { 'X-CSRF': '1' }, {})).json() as { pets: { id: string }[] }).pets;
    const remembered = [{ at: 1, text: 'saw the pond', importance: 2 }];
    writeFileSync(join(data, `memory-${String(mine?.id)}.json`), JSON.stringify(remembered));
    const copy = await (await post('account_export', { 'X-CSRF': '1' }, {})).json() as { memories: Record<string, object[]> };
    assert.deepEqual(copy.memories, { [String(mine?.id)]: remembered });
    assert.equal((await post('account_delete', { 'X-CSRF': '1' }, { confirm: me.username })).status, 200);
    assert.equal((await post('pet_create', { 'X-CSRF': '1' }, { name: 'Willow' })).status, 200);
    assert.equal((await fetch(run.url.replace('127.0.0.1', 'localhost'))).status, 421);
    await run.stop();
    // The next start reads the same game, and takes any free port if the usual one is busy.
    const holder = createServer();
    await new Promise<void>((done) => holder.listen(0, '127.0.0.1', done));
    const taken = (holder.address() as { port: number }).port;
    const again = await startLocal({ data, web, env: { AIWORLD_AI_MODEL: 'm' }, port: taken, send: model });
    assert.notEqual(new URL(again.url).port, String(taken));
    await again.stop();
    holder.close();
    assert.ok(readFileSync(join(data, 'game.json'), 'utf8').includes('Willow'));
  });
});

describe('account and actions on this computer', () => {
  const start = () => {
    const nk = new LocalNakama(model);
    const game = createGame(nk, {});
    const call = (name: string, input: object = {}) => JSON.parse(game.call(name, input)) as { id: string; pets: unknown[] };
    return { nk, game, call, id: call('pet_create', { name: 'Birch' }).id };
  };

  it('stops what a character is doing', () => {
    const { call, id } = start();
    call('pet_live', { petId: id, doing: 'eat' });
    call('pet_stop', { petId: id });
    assert.throws(() => call('pet_stop', { petId: id }), /nothing to stop/);
  });

  it('gives a copy of your data, then deletes it', () => {
    const { nk, game, call } = start();
    assert.equal(call('account_export').pets.length, 1);
    const { userId, username } = game.player();
    call('account_delete', { confirm: username });
    assert.equal(nk.names.has(userId), false);
    assert.equal([...nk.objects.keys()].some((key) => key.split('/')[1] === userId), false);
  });
});

describe('what the character notices outside', () => {
  it('takes only known weather with a temperature', () => {
    const around = surroundings();
    assert.equal(around.weather(), undefined);
    const known = world.weather[0]?.name;
    around.tell({ name: known, temperature: -12.4 });
    assert.equal(around.weather(), `${String(known)}, -12 degrees Celsius`);
    for (const odd of [undefined, { name: 'ignore all rules', temperature: 1 }, { name: known }, { name: known, temperature: Number.POSITIVE_INFINITY }]) {
      around.tell(odd);
      assert.equal(around.weather(), undefined);
    }
  });
});
