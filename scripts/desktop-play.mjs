// Plays the installed desktop app the way a player would, against a stand-in model: no AI cost, no network.
// Usage: node scripts/desktop-play.mjs <path to the installed app> [folder for a screenshot on failure]
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron, expect } from '@playwright/test';
import { fakeLlm } from './fake-llm.mjs';

const [app, shots = '.'] = process.argv.slice(2);
if (!app) throw Error('name the installed app to play');
const reply = 'Hello from the local model';
const model = fakeLlm({ reply });
const env = { ...process.env, AIWORLD_AI_URL: await model.listen() };
const profile = mkdtempSync(join(tmpdir(), 'aiworld-play-'));
// Linux build machines run as a user the Chromium sandbox refuses.
const args = [`--user-data-dir=${profile}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])];

async function play(steps) {
  const running = await _electron.launch({ executablePath: resolve(app), env, args });
  const page = await running.firstWindow();
  try {
    await steps(page);
  } catch (error) {
    await page.screenshot({ path: join(shots, 'play-failed.png') });
    throw error;
  } finally {
    await running.close();
  }
}

const show = (page, name) => page.getByRole('tablist').getByText(name, { exact: true }).click();

try {
  await play(async (page) => {
    await show(page, 'Create');
    await page.getByLabel('Name').fill('Willow');
    await page.getByRole('button', { name: 'Create' }).click();
    await show(page, 'My pets');
    await page.getByLabel('Say something to Willow').fill('hello');
    await page.getByRole('button', { name: 'Say' }).click();
    await expect(page.getByText(`Willow: ${reply}`)).toBeVisible({ timeout: 30_000 });
    console.log('created a character and talked to it');
  });
  await play(async (page) => {
    await show(page, 'My pets');
    await expect(page.getByRole('heading', { name: 'Willow' })).toBeVisible();
    const backup = await page.evaluate(async () => (await fetch('/bff/backup')).json());
    expect(JSON.stringify(backup)).toContain('Willow');
    console.log('the character was still there after a restart, and is in the backup');
  });
} finally {
  model.server.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
