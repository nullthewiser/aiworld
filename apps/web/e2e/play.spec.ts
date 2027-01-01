// The signed-in screens against a stand-in gateway; the real server is covered by scripts/stack-e2e.mjs.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const pet = {
  id: 'p1', name: 'Willow', kind: 'animal', species: 'fox', color: '#6b4226', stage: 'child', ageDays: 4, retired: false, achievements: [],
  temperament: { trust: 50, confidence: 50, kindness: 50, sociability: 50 }, needs: { food: 70, energy: 70, joy: 60 }, purse: 30, parentFactor: 0.8,
  settings: { visits: 'nobody', gestures: false, meet: false }, guardians: [{ userId: 'u1', share: 1 }],
};
const me = { userId: 'u1', username: 'ann-code', coins: 50, leaderboard: false, pets: [pet], invites: [], friends: [{ userId: 'u2', username: 'bo-code', state: 0 }], board: [] };

async function gateway(page: Page, signedIn = true) {
  const calls: { id: string; body: unknown }[] = [];
  await page.route((url) => url.hostname !== 'localhost', (route) => route.abort());
  await page.route('**/bff/user', (route) => route.fulfill({ json: { signedIn } }));
  await page.route('**/bff/rpc/*', async (route) => {
    const id = route.request().url().split('/').pop() ?? '';
    if (!signedIn) return route.fulfill({ status: 401, json: {} });
    if (id !== 'me') calls.push({ id, body: route.request().postDataJSON() as unknown });
    if (id === 'shop_buy') return route.fulfill({ status: 400, json: { message: 'Error: not enough coins at shopBuy (index.js:1)' } });
    const answers: Record<string, object> = { me, pets_of: { pets: [{ ...pet, id: 'p2', name: 'Moss' }] } };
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
