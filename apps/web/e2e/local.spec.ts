// Every screen of the game on your own computer: the real rules behind the real screens, with a stand-in model.
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

let server: ChildProcess;
let model: ChildProcess;
let at: { url: string; token: string };

async function start(script: string, env: Record<string, string>): Promise<[ChildProcess, string]> {
  const child = spawn(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  const [line] = await once(child.stdout, 'data') as [Buffer];
  return [child, line.toString().trim()];
}

test.beforeEach(async ({ context }) => {
  const [standIn, url] = await start('../../../scripts/fake-llm.mjs', { PORT: '0', REPLY: 'Hello from the local model' });
  model = standIn;
  const [game, line] = await start('local-server.mjs', { AI_URL: url });
  server = game;
  at = JSON.parse(line) as typeof at;
  await context.addCookies([{ name: 'aiworld_local', value: at.token, url: at.url }]);
  // Nothing outside this computer: no weather, no map.
  await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
});

test.afterEach(() => { server.kill(); model.kill(); });

const show = (page: Page, name: string) => page.getByRole('tablist').getByText(name, { exact: true }).click();

function problems(page: Page): string[] {
  const seen: string[] = [];
  page.on('pageerror', (e) => seen.push(e.message));
  // Until there is a character the app looks for a shared world, which this computer does not have.
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/api/state')) seen.push(`${String(r.status())} ${r.url()}`); });
  return seen;
}

async function create(page: Page, choose?: () => Promise<void>) {
  await page.goto(at.url);
  await show(page, 'Create');
  await choose?.();
  await page.getByLabel('Name').fill('Willow');
  await page.getByRole('button', { name: 'Create' }).click();
  await show(page, 'My pets');
  await expect(page.getByRole('heading', { name: 'Willow' })).toBeVisible();
}

// Types the code the screen asks for, deletes the account, and comes back as a new player.
async function deleteEverything(page: Page) {
  const code = (await page.getByText('Deleting cannot be undone.').innerText()).split('Type ')[1]?.split(' to confirm')[0] ?? '';
  await page.getByLabel('Code to confirm').fill(code);
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByText('Your account has been deleted.')).toBeVisible();
  await page.reload();
}

test('plays alone: create, care, shop, talk and set their loop', async ({ page }) => {
  const seen = problems(page);
  await create(page);
  await page.getByRole('button', { name: 'Check in' }).click();
  await page.getByLabel('Say something to Willow').fill('hello');
  await page.getByRole('button', { name: 'Say' }).click();
  await expect(page.getByText('Willow: Hello from the local model')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What they remember' })).toBeVisible();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByText('Right now: exploring.')).toBeVisible();
  await page.getByRole('button', { name: 'Eat', exact: true }).click();
  await expect(page.getByText('Right now: eating.')).toBeVisible();
  await page.getByText('Choose one').last().click();
  await page.getByRole('radio', { name: 'Keep it short' }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'What you teach them' })).toHaveValue('Answer in one or two short sentences.');
  await page.getByRole('button', { name: 'Save loop settings' }).click();
  await page.getByRole('button', { name: 'Treat for 10' }).click();
  await expect(page.getByRole('banner')).toContainText('45 coins');
  await show(page, 'World');
  await expect(page.getByRole('img', { name: 'Town' })).toBeVisible();
  expect(seen).toEqual([]);
});

test('says friends need a server, and has profile and settings without accounts or keys', async ({ page }) => {
  const seen = problems(page);
  await create(page);
  await show(page, 'Friends');
  await expect(page.getByText('This game is just you.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add' })).toHaveCount(0);
  await show(page, 'Profile');
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible();
  await expect(page.getByText('The free AI gives you')).toHaveCount(0);
  await show(page, 'Settings');
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('It answered: Hello from the local model');
  // Change provider, save, and it is still there afterwards.
  await page.getByRole('button', { name: 'Save' }).or(page.getByRole('button', { name: 'Use this AI' })).first().click();
  await expect(page.getByRole('status')).toHaveText('Done.');
  await expect(page.getByText('API keys')).toHaveCount(0);
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data' }).click();
  await saved;
  expect(seen).toEqual([]);
});

test('deletes everything on request and starts over', async ({ page }) => {
  await create(page);
  await show(page, 'Settings');
  await deleteEverything(page);
  await show(page, 'My pets');
  await expect(page.getByText('You have no pet yet.')).toBeVisible();
});

test('starts with a welcome of your own, not a demo animal', async ({ page }) => {
  await page.goto(at.url);
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
  await expect(page.getByText('Birch the beaver')).toHaveCount(0);
  await expect(page.getByText('written by AI and not checked by a person')).toBeVisible();
  // The stand-in model answers, so nothing asks you to fetch one.
  await expect(page.getByRole('link', { name: 'Download Ollama' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Create your character' }).click();
  await expect(page.getByLabel('Name')).toBeVisible();
});

test('can be told to stay offline, and says what stops working', async ({ page }) => {
  await page.goto(at.url);
  await show(page, 'Settings');
  await page.getByRole('switch', { name: 'Work offline' }).click();
  await expect(page.getByRole('region', { name: 'Work offline' })).toContainText('Offline. These are not available');
  await expect(page.getByRole('button', { name: 'Connect', exact: true })).toBeDisabled();
  await expect(page.getByRole('switch', { name: 'Use local weather' })).toBeDisabled();
});

test('says what is private, and gives a report to send when asking for help', async ({ page }) => {
  await page.goto(at.url);
  await show(page, 'Settings');
  const about = page.getByRole('region', { name: 'Privacy and help' });
  await expect(about).toContainText('nothing is tracked');
  await expect(about.getByRole('link', { name: 'Report a problem or a bad reply' })).toHaveAttribute('href', 'https://github.com/nullthewiser/aiworld/issues/new');
  await expect(about.getByRole('link', { name: 'Check for a newer version' })).toHaveAttribute('href', 'https://github.com/nullthewiser/aiworld/releases');
  await about.getByRole('button', { name: 'Show diagnostics' }).click();
  await expect.poll(() => about.getByRole('textbox', { name: 'Diagnostics' }).inputValue()).toContain('AI: ');
  await about.getByRole('button', { name: 'Show third-party licences' }).click();
  await expect.poll(() => about.getByRole('textbox', { name: 'Third-party licences' }).inputValue()).toContain('MIT');
});

test('saves a backup, and brings the character back after it is deleted', async ({ page }) => {
  await page.goto(at.url);
  await show(page, 'Create');
  await page.getByLabel('Name').fill('Willow');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await show(page, 'Settings');
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a backup' }).click();
  const copy = await (await saved).path();
  await deleteEverything(page);
  await show(page, 'Settings');
  await page.getByRole('checkbox', { name: 'Replace the game on this computer' }).click();
  await page.getByLabel('Restore a backup').setInputFiles(copy);
  await expect(page.getByText('The backup has been restored.')).toBeVisible();
  await show(page, 'My pets');
  await expect(page.getByText('Willow').first()).toBeVisible();
});

test('offers to fetch an AI when none answers, and notices once one does', async ({ page }) => {
  let running = false;
  await page.route('**/bff/ai', async (route) => {
    const answer = await route.fetch();
    await route.fulfill({ json: { ...(await answer.json() as object), running } });
  });
  await page.goto(at.url);
  await expect(page.getByRole('link', { name: 'Download Ollama' })).toBeVisible();
  running = true;
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByRole('link', { name: 'Download Ollama' })).toHaveCount(0);
});

test('a ready-made character fills the form and can be made', async ({ page }) => {
  const seen = problems(page);
  await create(page, async () => {
    await page.getByText('My own design').last().click();
    await page.getByRole('radio', { name: 'Curious scout' }).click();
    await page.getByRole('button', { name: 'OK', exact: true }).click();
    await expect(page.getByRole('slider', { name: 'confidence' })).toHaveAttribute('aria-valuenow', '75');
  });
  expect(seen).toEqual([]);
});

test('a pack body can be chosen and is worn in the town', async ({ page }) => {
  const seen = problems(page);
  const worn = page.waitForResponse((r) => r.url().endsWith('packs/kenney-play/character.glb') && r.ok());
  await create(page, async () => {
    await page.getByText('The usual one').last().click();
    await page.getByRole('radio', { name: 'Kenney figure' }).click();
    await page.getByRole('button', { name: 'OK', exact: true }).click();
  });
  await show(page, 'World');
  await worn;
  expect(seen).toEqual([]);
});
