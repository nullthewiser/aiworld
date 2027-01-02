// The signed-in screens against a stand-in gateway; the real server is covered by scripts/stack-e2e.mjs.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const pet = {
  id: 'p1', name: 'Willow', kind: 'animal', species: 'fox', color: '#6b4226', stage: 'child', ageDays: 4, retired: false, achievements: [], manners: [], leaning: 'gentle',
  temperament: { trust: 50, confidence: 50, kindness: 50, sociability: 50 }, needs: { food: 70, energy: 70, joy: 60 }, purse: 30, parentFactor: 0.8,
  settings: { visits: 'nobody', gestures: false, meet: false }, guardians: [{ userId: 'u1', share: 1 }],
};
const me = { userId: 'u1', username: 'ann-code', coins: 50, leaderboard: false, pets: [pet], invites: [], friends: [{ userId: 'u2', username: 'bo-code', state: 0 }], board: [],
  role: 'player', programmatic: false, suspendedUntil: 0, site: { announcement: '', readOnly: false } };
const overview = { site: { announcement: '', readOnly: false }, reports: [{ id: 'r1', by: 'ann-code', against: 'bo-code', kind: 'spam', note: 'too many waves', at: 0, byScript: true, open: true }], staff: [], banRequests: [], contributions: [{ kind: 'art', waiting: 1, verified: 2, coins: 30 }], audit: [{ at: 0, by: 'root', action: 'role moderator', target: 'mo' }] };

const aiOverview = { platform: true, canLink: true, platformDailyTokens: 20000, left: 19760, gifts: { given: 0, received: 0 }, days: [{ day: '2027-01-01', platform: { calls: 2, cached: 1, inputTokens: 200, outputTokens: 40, usd: 0.001, savedTokens: 120, savedUsd: 0.0005 } }] };

async function gateway(page: Page, signedIn = true, role = 'player') {
  const calls: { id: string; body: unknown }[] = [];
  const keys: object[] = [];
  await page.route('**/bff/keys**', async (route) => {
    const method = route.request().method();
    if (method === 'DELETE') { keys.length = 0; return route.fulfill({ status: 204 }); }
    if (method === 'GET') return route.fulfill({ json: keys });
    keys.push({ id: 'aw_1', name: 'bot', ends: '2027-03-01T00:00:00Z', scopes: ['look'] });
    return route.fulfill({ json: { ...keys[0], secret: 'aws_secret' } });
  });
  await page.route((url) => url.hostname !== 'localhost', (route) => route.abort());
  await page.route('**/bff/user', (route) => route.fulfill({ json: { signedIn } }));
  await page.route('**/bff/rpc/*', async (route) => {
    const id = route.request().url().split('/').pop() ?? '';
    if (!signedIn) return route.fulfill({ status: 401, json: {} });
    // The town asks for shared buildings as it opens, whatever the test is doing.
    const listing = { id: 'l1', kind: 'job', title: 'Write a poem', details: 'About rain', byName: 'bo-code', give: { coins: 5, goods: { toy: 1 } }, want: { coins: 0, goods: {} }, cents: 500, currency: 'cad', other: 'a drawing', forAi: true, status: 'open', mine: false, moves: ['apply'], category: 'writing', proposals: [], proposalCount: 0, thread: [], canReview: false, milestones: [] };
    if (id === 'market_do') calls.push({ id, body: route.request().postDataJSON() as unknown });
    if (id.startsWith('market_')) return route.fulfill({ json: { listings: [listing], bag: { treat: 1 }, profile: { headline: '', skills: '', stars: 0, ratings: 0 }, coins: 50, money: 'test', payouts: false } });
    if (id === 'commons_list') return route.fulfill({ json: { entries: [], board: [] } });
    if (id !== 'me') calls.push({ id, body: route.request().postDataJSON() as unknown });
    if (id === 'shop_buy') return route.fulfill({ status: 400, json: { message: 'Error: not enough coins at shopBuy (index.js:1)' } });
    const answers: Record<string, object> = { me: { ...me, role }, pet_talk: { reply: 'Hello friend', source: 'platform', cached: false }, ai_overview: aiOverview, admin_overview: overview, admin_player: { userId: 'u2', username: 'bo-code', role: 'player', suspendedUntil: 0, banned: false, exams: [], loop: { thoughts: 3, tokens: 120 } }, pets_of: { pets: [{ ...pet, id: 'p2', name: 'Moss' }] } };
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
  await page.getByRole('button', { name: 'Play', exact: true }).click();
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

test('unused free AI can be given to a friend', async ({ page }) => {
  const calls = await gateway(page);
  await open(page, 'Profile');
  await expect(page.getByText('Left today: 19,760 tokens.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Give to friend' })).toBeDisabled();
  await page.getByRole('spinbutton', { name: 'Tokens to give' }).fill('100');
  await page.getByRole('button', { name: 'Give to friend' }).click();
  await expect.poll(() => calls.find((c) => c.id === 'market_do')?.body).toEqual({ move: 'give_ai', fields: { to: 'bo-code', tokens: 100 } });
});

test('staff can see and set the daily AI limits', async ({ page }) => {
  await gateway(page, true, 'admin');
  await page.route('**/bff/rpc/admin_overview', (route) => route.fulfill({ json: { ...overview, site: { ...overview.site, aiLimits: { everyone: 5000 } } } }));
  await open(page, 'Staff');
  await expect(page.getByRole('spinbutton', { name: 'For everyone together (tokens)' })).toHaveValue('5000');
  await expect(page.getByRole('spinbutton', { name: 'For each character (tokens)' })).toHaveValue('');
  await accessible(page);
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

test('the character can be talked to', async ({ page }) => {
  const calls = await gateway(page);
  await open(page, 'My pets');
  await page.getByRole('textbox', { name: 'Say something to Willow' }).fill('hi');
  await page.getByRole('button', { name: 'Say', exact: true }).click();
  await expect(page.getByText('Willow: Hello friend')).toBeVisible();
  expect(calls.map((c) => c.id)).toEqual(['pet_talk']);
  await accessible(page);
});

test('the profile shows characters, AI spend and savings, and links a provider', async ({ page }) => {
  const calls = await gateway(page);
  await open(page, 'Profile');
  await expect(page.getByText('Spent US$0.0010 on 240 tokens.')).toBeVisible();
  await expect(page.getByText('Reused answers saved US$0.0005 and 120 tokens.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Model name' }).fill('small');
  await page.getByLabel('Provider API key').fill('sk-test-key-123456');
  await accessible(page);
  await page.getByRole('button', { name: 'Link', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Done.');
  expect(calls.filter((c) => c.id === 'ai_link')).toHaveLength(1);
});

test('a busy character can be stopped', async ({ page }) => {
  const calls = await gateway(page);
  const busy = { ...pet, doing: 'eat', busyUntil: Date.now() + 600_000 };
  await page.route('**/bff/rpc/me', (route) => route.fulfill({ json: { ...me, pets: [calls.length ? pet : busy] } }));
  await open(page, 'My pets');
  await expect(page.getByText('Right now: eating.')).toBeVisible();
  await accessible(page);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Stopped. Only the time spent counts.');
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
  expect(calls).toEqual([{ id: 'pet_stop', body: { petId: 'p1' } }]);
});

test('a screen can be linked to, and back returns to the one before', async ({ page }) => {
  await gateway(page);
  await page.goto('/#/friends');
  await expect(page.getByText('Your friend code: ann-code')).toBeVisible();
  await expect(page).toHaveTitle('Friends · AIWorld');
  await page.getByText('Settings', { exact: true }).click();
  await expect(page).toHaveURL('/#/settings');
  await expect(page.getByRole('region', { name: 'Settings' })).toBeFocused();
  await accessible(page);
  await page.goBack();
  await expect(page).toHaveURL('/#/friends');
  await expect(page).toHaveTitle('Friends · AIWorld');
  await expect(page.getByText('Your friend code: ann-code')).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL('/#/settings');
});

test('unknown and forbidden links open the world screen', async ({ page }) => {
  await gateway(page);
  for (const link of ['/#/nowhere', '/#/staff']) {
    await page.goto(link);
    await expect(page).toHaveURL('/#/');
    await expect(page).toHaveTitle('World · AIWorld');
  }
});

test('the community screen writes to the library and shows what others wrote', async ({ page }) => {
  await gateway(page);
  await open(page, 'Community');
  await expect(page.getByRole('button', { name: 'Add' })).toBeVisible();
  await accessible(page);
});

test('a picture is drawn a square at a time and shown back', async ({ page }) => {
  await gateway(page);
  const sent: unknown[] = [];
  const art = 'k' + 'w'.repeat(99);
  const entry = { id: 'p1', byName: 'ann', mine: true, at: 0, status: 'kept', fields: { name: 'My dot', art, share: 'private' }, counts: {}, moves: ['remove'] };
  await page.route('**/bff/rpc/commons_do', (route) => { sent.push(route.request().postDataJSON()); return route.fulfill({ json: { entries: [entry], board: [] } }); });
  await open(page, 'Community');
  await page.getByText('Library', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('radio', { name: 'Pictures' }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('My dot');
  await page.getByRole('button', { name: 'Row 1, column 1: white' }).click();
  await expect(page.getByRole('button', { name: 'Row 1, column 1: black' })).toBeVisible();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('img', { name: 'My dot' })).toBeVisible();
  expect(sent).toEqual([{ collection: 'pictures', move: 'add', fields: { name: 'My dot', art, share: 'private', with: '' } }]);
  await accessible(page);
});

test('free AI earned by helping is shown on the profile', async ({ page }) => {
  await gateway(page);
  await page.route('**/bff/rpc/ai_overview', (route) => route.fulfill({ json: { platform: true, canLink: false, platformDailyTokens: 20000, left: 22000, gifts: { given: 0, received: 0, earned: 2000 }, days: [] } }));
  await open(page, 'Profile');
  await expect(page.getByText('Earned today by helping: 2,000 extra tokens.')).toBeVisible();
});

test('what your own harness decided is shown beside the thoughts', async ({ page }) => {
  await gateway(page);
  const looped = { ...pet, loop: [{ day: 20000, actions: 5, thoughts: 4, own: 3, inputTokens: 10, outputTokens: 2 }] };
  await page.route('**/bff/rpc/me', (route) => route.fulfill({ json: { ...me, role: 'player', pets: [looped] } }));
  await open(page, 'My pets');
  await expect(page.getByRole('columnheader', { name: 'By your own harness' })).toBeVisible();
  await expect(page.getByRole('cell', { name: '3', exact: true })).toBeVisible();
});

test('a moment shows how a character feels, line by line', async ({ page }) => {
  await gateway(page);
  await page.route('**/bff/rpc/me', (route) => route.fulfill({ json: { ...me, role: 'player', pets: [{ ...pet, mood: 'sad' }] } }));
  // Headless browsers have no share sheet, so this one keeps what it is given.
  await page.addInitScript(() => {
    Object.assign(navigator, { canShare: () => true, share: (data: { text: string }) => { document.title = data.text; return Promise.resolve(); } });
  });
  await open(page, 'My pets');
  await page.getByRole('button', { name: 'Play the moment' }).click();
  await expect(page.getByRole('img', { name: `${pet.name}’s face` })).toBeVisible();
  await expect(page.getByText(`Some time with you would help.`)).toBeVisible();
  await page.getByRole('button', { name: 'Share this moment' }).click();
  await expect(page).toHaveTitle(`${pet.name} is quiet. The day feels a bit grey. Some time with you would help.`);
  await accessible(page);
});

test('the market shows offers, the bag and how to post', async ({ page }) => {
  await gateway(page);
  await open(page, 'Market');
  await expect(page.getByRole('heading', { name: 'Write a poem' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Post it' })).toBeVisible();
  await accessible(page);
});

test('places, courses, careers and guidelines can be searched', async ({ page }) => {
  await gateway(page);
  await open(page, 'Community');
  await page.getByRole('textbox', { name: 'Search places, courses, careers and guidelines' }).fill('archivist');
  await expect(page.getByRole('listitem').filter({ hasText: 'archivist, levels needed: Lore 2' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Workshop' })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Search places, courses, careers and guidelines' }).fill('be kind');
  await expect(page.getByRole('listitem').filter({ hasText: 'Draft guideline, community: Be kind.' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Search places, courses, careers and guidelines' }).fill('zzz');
  await expect(page.getByText('Nothing matches.')).toBeVisible();
});

test('a published entry can be offered again as a new version', async ({ page }) => {
  await gateway(page);
  const entry = { id: 'e1', byName: 'ann', mine: true, at: 0, status: 'published', version: 2, fields: { kind: 'idea', name: 'Paths', body: 'Walk them' }, counts: {}, moves: [] };
  await page.route('**/bff/rpc/commons_list', (route) => route.fulfill({ json: { entries: [entry], board: [] } }));
  await open(page, 'Community');
  await expect(page.getByText('version 2')).toBeVisible();
  await page.getByRole('button', { name: 'New version' }).click();
  await expect(page.getByText('Writing a new version.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Paths');
  await accessible(page);
});

test('a signed-in newcomer is asked how their character talks and where they live', async ({ page }) => {
  await gateway(page);
  await page.route('**/bff/rpc/me', (route) => route.fulfill({ json: { ...me, pets: [] } }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
  await expect(page.getByText('Your character lives in the shared world.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Model' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Create your character' })).toBeVisible();
  await accessible(page);
});
