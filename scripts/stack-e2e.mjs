// End to end against the running stack: two players sign in through the gateway and play together.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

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
  const asset = await ann.page.locator('script[type="module"]').getAttribute('src');
  assert.equal(await cache('/' + asset.replace(/^\.?\//, '')), 'public, max-age=31536000, immutable', 'versioned files are kept');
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
  assert.ok((await ann.rpc('me')).board.some((row) => row.username === annCode));

  assert.equal((await ann.api('/bff/logout')).status, 204);
  assert.equal((await ann.api('/bff/rpc/me')).status, 401, 'signed out again');
  console.log('stack e2e passed');
} finally {
  await browser.close();
}
