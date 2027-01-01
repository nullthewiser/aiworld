// The signed-in screens against a stand-in gateway; the real server is covered by scripts/stack-e2e.mjs.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const pet = {
  id: 'p1', name: 'Willow', kind: 'animal', species: 'fox', color: '#6b4226', stage: 'child', ageDays: 4, retired: false, achievements: [],
  temperament: { trust: 50, confidence: 50, kindness: 50, sociability: 50 }, needs: { food: 70, energy: 70, joy: 60 }, purse: 30, parentFactor: 0.8,
  settings: { visits: 'nobody', gestures: false, meet: false }, guardians: [{ userId: 'u1', share: 1 }],
};
const me = { userId: 'u1', username: 'ann-code', coins: 50, leaderboard: false, pets: [pet], invites: [], friends: [{ userId: 'u2', username: 'bo-code', state: 0 }], board: [],
  role: 'player', programmatic: false, suspendedUntil: 0, site: { announcement: '', readOnly: false } };
const overview = { site: { announcement: '', readOnly: false }, reports: [{ id: 'r1', by: 'ann-code', against: 'bo-code', kind: 'spam', note: 'too many waves', at: 0, byScript: true, open: true }], staff: [], banRequests: [], audit: [{ at: 0, by: 'root', action: 'role moderator', target: 'mo' }] };

async function gateway(page: Page, signedIn = true, role = 'player') {
  const calls: { id: string; body: unknown }[] = [];
  const keys: object[] = [];
  await page.route('**/bff/keys**', async (route) => {
    const method = route.request().method();
    if (method === 'DELETE') { keys.length = 0; return route.fulfill({ status: 204 }); }
    if (method === 'GET') return route.fulfill({ json: keys });
    keys.push({ id: 'aw_1', name: 'bot', ends: '2027-03-01T00:00:00Z' });
    return route.fulfill({ json: { ...keys[0], secret: 'aws_secret' } });
  });
  await page.route((url) => url.hostname !== 'localhost', (route) => route.abort());
  await page.route('**/bff/user', (route) => route.fulfill({ json: { signedIn } }));
  await page.route('**/bff/rpc/*', async (route) => {
    const id = route.request().url().split('/').pop() ?? '';
    if (!signedIn) return route.fulfill({ status: 401, json: {} });
    if (id !== 'me') calls.push({ id, body: route.request().postDataJSON() as unknown });
    if (id === 'shop_buy') return route.fulfill({ status: 400, json: { message: 'Error: not enough coins at shopBuy (index.js:1)' } });
    const answers: Record<string, object> = { me: { ...me, role }, admin_overview: overview, admin_player: { userId: 'u2', username: 'bo-code', role: 'player', suspendedUntil: 0, banned: false }, pets_of: { pets: [{ ...pet, id: 'p2', name: 'Moss' }] } };
    return route.fulfill({ json: answers[id] ?? { counted: true, pay: 5, applied: true } });
  });
  return calls;
}
const open = async (page: Page, screen: string) => {
  await page.goto('/');
  await page.getByText(screen, { exact: true }).click();
};
const accessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(' ')) }))).toEqual([]);
};

test('my pet can be cared for and put to work, and refusals are explained', async ({ page }) => {
  const calls = await gateway(page);
  await open(page, 'My pets');
  await expect(page.getByRole('heading', { name: 'Willow' })).toBeVisible();
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Chores' }).click();
  await expect(page.getByRole('status')).toHaveText('Earned 5 coins.');
  await page.getByRole('button', { name: 'Toy for 25', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('not enough coins');
  expect(calls.map((c) => c.id)).toEqual(['pet_care', 'pet_work', 'shop_buy']);
  await accessible(page);
});

test('friends can be added and visited', async ({ page }) => {
  const calls = await gateway(page);
  await open(page, 'Friends');
  await expect(page.getByText('Your friend code: ann-code')).toBeVisible();
  await page.getByRole('button', { name: 'See their pets' }).click();
  await page.getByRole('button', { name: 'Visit' }).click();
  await expect(page.getByRole('status')).toHaveText('Done.');
  expect(calls.map((c) => c.id)).toEqual(['pets_of', 'pet_visit']);
  await accessible(page);
});

test('a signed-out player is offered sign-in', async ({ page }) => {
  await gateway(page, false);
  await open(page, 'My pets');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('a key is shown once and can be removed', async ({ page }) => {
  await gateway(page);
  await open(page, 'Settings');
  await page.getByRole('textbox', { name: 'Key name' }).fill('bot');
  await page.getByRole('button', { name: 'Make a key' }).click();
  await expect(page.getByRole('alert')).toContainText('aws_secret');
  await accessible(page);
  await page.getByRole('button', { name: 'Remove key bot' }).click();
  await expect(page.getByRole('button', { name: 'Remove key bot' })).toHaveCount(0);
});

test('a friend can be reported', async ({ page }) => {
  const calls = await gateway(page);
  await open(page, 'Friends');
  await page.getByRole('button', { name: 'Report', exact: true }).click();
  await page.getByRole('textbox', { name: 'What happened' }).fill('too many waves');
  await accessible(page);
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByRole('status')).toHaveText('Report sent.');
  expect(calls.map((c) => c.id)).toEqual(['report_player']);
});

test('only staff see the staff screen, where reports are handled', async ({ page }) => {
  const calls = await gateway(page, true, 'moderator');
  await open(page, 'Staff');
  await expect(page.getByText('too many waves')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Site' })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'What was done' }).fill('warned');
  await page.getByRole('button', { name: 'Close report' }).click();
  await page.getByRole('textbox', { name: 'Player code' }).fill('bo-code');
  await page.getByRole('button', { name: 'Find' }).click();
  await page.getByRole('textbox', { name: 'Reason' }).fill('spam');
  await page.getByRole('button', { name: 'Suspend', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Done.');
  expect(calls.map((c) => c.id).filter((id) => id !== 'admin_overview' && id !== 'admin_player')).toEqual(['admin_report_close', 'admin_suspend']);
  await accessible(page);
});
