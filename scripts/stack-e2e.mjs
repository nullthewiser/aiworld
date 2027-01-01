// End to end against the running stack: sign in through the gateway and play.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const base = process.env.STACK_URL ?? 'http://localhost:8080';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
await page.route((url) => !url.href.startsWith(base), (r) => r.abort());
const api = (path, { csrf = true, data } = {}) => page.evaluate(async ([path, csrf, data]) => {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF': '1' } : {}) }, body: JSON.stringify(data ?? {}) });
  return { status: res.status, body: await res.text() };
}, [path, csrf, data]);

try {
  await page.goto(base);
  assert.equal((await api('/bff/rpc/pet_create', { data: { name: 'Willow' } })).status, 401, 'signed-out calls are refused');

  await page.goto(base + '/bff/login');
  await page.getByLabel('Test user').fill('ann' + Date.now().toString().slice(-6));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(base + '/');
  const user = await page.evaluate(() => fetch('/bff/user').then((r) => r.json()));
  assert.equal(user.signedIn, true);

  const cookies = await page.context().cookies();
  assert.ok(cookies.filter((c) => c.name.startsWith('bff')).every((c) => c.httpOnly), 'session cookie is HttpOnly');
  assert.equal((await api('/bff/rpc/pet_create', { csrf: false, data: { name: 'Willow' } })).status, 403, 'needs the CSRF header');

  const created = await api('/bff/rpc/pet_create', { data: { name: 'Willow' } });
  assert.equal(created.status, 200, created.body);
  const id = JSON.parse(created.body).id;
  const cared = await api('/bff/rpc/pet_care', { data: { petId: id, action: 'play' } });
  assert.equal(JSON.parse(cared.body).points, 2, cared.body);

  assert.equal((await api('/bff/logout')).status, 204);
  assert.equal((await api('/bff/rpc/pet_get', { data: { petId: id } })).status, 401, 'signed out again');
  console.log('stack e2e passed');
} finally {
  await browser.close();
}
