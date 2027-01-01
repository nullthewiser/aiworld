// The admin portal on its own host name. Run the stack with ADMIN_HOST=admin.localhost and
// ADMIN_URL=http://admin.localhost:8080 first.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
async function on(base) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(base + '/bff/login');
  await page.getByLabel('Test user').fill('admin');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(base + '/');
  const rpc = (id) => page.evaluate(async (id) => (await fetch('/bff/rpc/' + id, { method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: '{}' })).status, id);
  return { page, rpc };
}
try {
  const main = await on('http://localhost:8080');
  assert.equal(await main.rpc('admin_overview'), 404, 'staff calls are not served on the main address');
  assert.equal(await main.rpc('me'), 200);
  assert.equal(await main.page.getByText('Staff', { exact: true }).count(), 0, 'no staff tab there');
  const portal = await on('http://admin.localhost:8080');
  assert.equal(await portal.rpc('admin_overview'), 200);
  await portal.page.getByText('Staff', { exact: true }).click();
  await portal.page.getByRole('heading', { name: 'Cloudflare' }).waitFor();
  await portal.page.getByText('Not connected.', { exact: false }).waitFor();
  console.log('admin portal check passed');
} finally { await browser.close(); }
