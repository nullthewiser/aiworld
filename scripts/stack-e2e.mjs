// End to end against the running stack: two players sign in through the gateway and play together.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { serverWorld } from '../packages/ai/src/worlds.ts';

const base = process.env.STACK_URL ?? 'http://localhost:8080';
const run = Date.now().toString().slice(-6);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

async function open() {
  const page = await (await browser.newContext()).newPage();
  await page.route((url) => !url.href.startsWith(base), (r) => r.abort());
  await page.goto(base);
  const api = (path, { csrf = true, data } = {}) => page.evaluate(async ([path, csrf, data]) => {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF': '1' } : {}) }, body: JSON.stringify(data ?? {}) });
    return { status: res.status, body: await res.text() };
  }, [path, csrf, data]);
  const rpc = async (id, data) => {
    const res = await api('/bff/rpc/' + id, { data });
    assert.equal(res.status, 200, `${id}: ${res.body}`);
    return JSON.parse(res.body);
  };
  return { page, api, rpc };
}

async function signIn(player, name) {
  await player.page.goto(base + '/bff/login');
  await player.page.getByLabel('Test user').fill(name);
  await player.page.getByRole('button', { name: 'Sign in' }).click();
  await player.page.waitForURL(base + '/');
}

try {
  const ann = await open(), bo = await open();
  assert.equal((await ann.api('/bff/rpc/me')).status, 401, 'signed-out calls are refused');
  const cache = async (path) => (await ann.page.request.get(base + path)).headers()['cache-control'];
  const [loaded] = await Promise.all([ann.page.waitForResponse((r) => r.request().resourceType() === 'script'), ann.page.goto(base + '/')]);
  assert.equal(await cache(new URL(loaded.url()).pathname), 'public, max-age=31536000, immutable', 'versioned files are kept');
  assert.equal(await cache('/'), 'no-cache', 'the page is rechecked so a release shows up');
  assert.equal(await cache('/bff/user'), 'no-store', 'account data is never stored');
  await signIn(ann, 'ann' + run);
  await signIn(bo, 'bo' + run);
  const cookies = await ann.page.context().cookies();
  assert.ok(cookies.filter((c) => c.name.startsWith('bff')).every((c) => c.httpOnly), 'session cookie is HttpOnly');
  assert.equal((await ann.api('/bff/rpc/me', { csrf: false })).status, 403, 'needs the CSRF header');

  const { id } = await ann.rpc('pet_create', { name: 'Willow' });
  assert.equal((await ann.rpc('pet_care', { petId: id, action: 'play' })).points, 2);
  await ann.rpc('shop_buy', { petId: id, item: 'treat' });
  const { id: own } = await bo.rpc('pet_create', { name: 'Fern' });
  assert.equal((await bo.rpc('pet_mind', { petId: own, thoughtsPerHour: 5, memoryBytes: 8192, notes: 'Likes rain.' })).pace.thoughtsPerHour, 5);
  const lived = await bo.rpc('pet_live', { petId: own, doing: 'eat', used: { inputTokens: 9, outputTokens: 1 } });
  assert.deepEqual([lived.at, lived.loop[0].inputTokens], ['grove', 9]);
  // The same on screen.
  await bo.page.goto(base + '/');
  await bo.page.getByText('My pets', { exact: true }).click();
  await bo.page.getByRole('heading', { name: 'Their own life' }).waitFor();
  await bo.page.getByText('At the grove.').waitFor();
  await bo.page.getByLabel('Most thoughts an hour').fill('7');
  await bo.page.getByRole('button', { name: 'Save loop settings' }).click();
  await bo.page.getByText('Done.').waitFor();
  assert.equal((await bo.rpc('pet_get', { petId: own })).pace.thoughtsPerHour, 7);
  const [annCode, boCode] = [(await ann.rpc('me')).username, (await bo.rpc('me')).username];
  assert.equal((await bo.api('/bff/rpc/pet_get', { data: { petId: id } })).status === 200, false, 'pets are private');

  await ann.rpc('friend_add', { username: boCode });
  await bo.rpc('friend_add', { username: annCode });
  await ann.rpc('pet_setting', { petId: id, key: 'visits', value: 'friends' });
  assert.equal((await bo.rpc('pets_of', { username: annCode })).pets[0].name, 'Willow');
  assert.equal((await bo.rpc('pet_visit', { petId: id })).counted, true);
  await ann.rpc('pet_invite', { petId: id, username: boCode, share: 0.4, arrangement: 'co-parents' });
  assert.equal((await bo.rpc('me')).invites[0].petName, 'Willow');
  assert.equal((await bo.rpc('pet_accept', { petId: id })).guardians.length, 2);
  await ann.rpc('prefs_set', { leaderboard: true });
  await ann.rpc('pet_care', { petId: id, action: 'teach' });
  const seen = (await ann.rpc('me')).board;
  assert.ok(seen.some((row) => row.username === annCode), annCode + ' not in ' + JSON.stringify(seen));

  // Scripts: a key gets its owner's token, for what the owner ticked and nothing else.
  const csrf = { 'X-CSRF': '1' };
  assert.equal((await ann.page.request.get(base + '/bff/keys')).status(), 403, 'keys need the CSRF header');
  const made = await ann.page.request.post(base + '/bff/keys', { headers: csrf, data: { name: 'e2e', days: 1, scopes: ['look', 'care', 'live'] } });
  assert.equal(made.status(), 200, await made.text());
  const key = await made.json();
  const token = () => fetch(base + '/auth/connect/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: key.id, client_secret: key.secret }) });
  const bearer = (await (await token()).json()).access_token;
  assert.ok(bearer, 'a key gets a token');
  // The native console client, when it has been built, reads the same player through the same server.
  if (process.env.AIWORLD_CONSOLE) {
    const env = { ...process.env, AIWORLD_KEY_ID: key.id, AIWORLD_KEY_SECRET: key.secret };
    const { stdout } = await promisify(execFile)(process.env.AIWORLD_CONSOLE, [base], { env });
    const [first, ...rest] = stdout.split('\n');
    assert.ok(first.startsWith(`${annCode} has `) && first.endsWith(' coins'), stdout);
    assert.ok(rest.some((line) => line.startsWith('- Willow the ')), stdout);
  }
  const script = (id, data = {}) => fetch(base + '/api/rpc/' + id, { method: 'POST', headers: { Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  assert.equal((await (await script('me')).json()).programmatic, true, 'the game knows it is a script');
  assert.equal((await script('prefs_set', { leaderboard: false })).ok, false, 'a key cannot change privacy');
  assert.equal((await script('shop_buy', { petId: id, item: 'treat' })).ok, false, 'a key cannot do what was not ticked');
  assert.equal((await fetch(base + '/auth/keys', { headers: { Authorization: 'Bearer ' + bearer } })).status, 403, 'a key cannot manage keys');
  assert.equal((await fetch(base + '/api/rpc/me', { method: 'POST', headers: { Authorization: 'Bearer made-up' } })).status, 401);
  await script('pet_care', { petId: id, action: 'feed' });
  assert.equal((await ann.rpc('me')).board.find((row) => row.username === annCode).scripted, true, 'others can tell');
  // The character's own loop, through the same key: it acts, and the server holds it to the action's length.
  const world = serverWorld({ url: base, id: key.id, secret: key.secret });
  assert.equal((await world.observe()).name, 'Willow');
  assert.ok((await world.act('explore')).busyUntil > Date.now(), 'the action takes time');
  await assert.rejects(world.act('rest'), (e) => e.message.includes('pet_live was refused'), 'one thing at a time');
  assert.equal((await ann.rpc('pet_get', { petId: id })).doing, 'explore');
  assert.equal((await ann.page.request.delete(base + '/bff/keys/' + key.id, { headers: csrf })).status(), 204);
  assert.equal((await token()).ok, false, 'a removed key gets nothing');

  // AI: the platform's model when one is configured, and a linked key that is stored but never returned.
  const ai = await ann.rpc('ai_overview');
  if (ai.platform) {
    const first = await ann.rpc('pet_talk', { petId: id, message: 'hello ' + run });
    assert.equal(first.cached, false);
    assert.equal((await ann.rpc('pet_talk', { petId: id, message: 'hello ' + run })).cached, true);
    assert.ok((await ann.rpc('ai_overview')).days[0].platform.savedTokens > 0);
    await ann.rpc('pet_talk', { petId: id, message: 'keep sk-0123456789abcdef safe ' + run });
  }
  if (ai.canLink) {
    await ann.rpc('ai_link', { provider: 'openai', model: 'e2e', key: 'sk-e2e-not-a-real-key', inputPerM: 1, outputPerM: 2, dailyUsd: 1 });
    const linked = await ann.rpc('ai_overview');
    assert.equal(linked.link.model, 'e2e');
    assert.equal(JSON.stringify(linked).includes('not-a-real-key'), false, 'the key is never returned');
    await ann.rpc('ai_unlink');
  }

  // Staff: reports reach the admin, and nobody else.
  await ann.rpc('report_player', { username: boCode, kind: 'spam', note: 'e2e ' + run });
  assert.equal((await ann.api('/bff/rpc/admin_overview')).status === 200, false, 'players are not staff');
  const admin = await open();
  await signIn(admin, 'admin');
  assert.equal((await admin.rpc('me')).role, 'admin');
  assert.ok((await admin.rpc('admin_overview')).reports.some((r) => r.note === 'e2e ' + run));
  await admin.rpc('admin_suspend', { username: boCode, hours: 1, reason: 'e2e' });
  assert.equal((await bo.api('/bff/rpc/pet_care', { data: { petId: id, action: 'play' } })).status === 200, false, 'suspended');
  await admin.rpc('admin_suspend', { username: boCode, hours: 0, reason: 'done' });

  assert.equal((await ann.api('/bff/logout')).status, 204);
  assert.equal((await ann.api('/bff/rpc/me')).status, 401, 'signed out again');
  console.log('stack e2e passed');
} finally {
  await browser.close();
}
