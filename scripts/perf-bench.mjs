// Runs the town benchmark in a browser and keeps the numbers in reports/perf.
//   npm run bench:client                              this machine, starting the demo server
//   npm run bench:client -- --url http://host:8080    a running game
//   npm run bench:client -- --capture                 also screenshot, network, console, trace and CPU profile
//   npm run bench:client -- --cdp http://127.0.0.1:9222   a real phone or the desktop app over remote debugging
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { capture } from './perf-capture.mjs';
import { chromium } from '@playwright/test';

const { values } = parseArgs({ options: {
  url: { type: 'string' }, cdp: { type: 'string' }, characters: { type: 'string', default: '2,10,30' },
  seconds: { type: 'string', default: '30' }, capture: { type: 'boolean', default: false }, slow: { type: 'string', default: '1' }, out: { type: 'string', default: 'reports/perf' },
} });

let url = values.url ?? 'http://localhost:8098';
const server = values.url || values.cdp ? undefined : spawn(process.execPath, ['apps/server/main.ts'], { env: { ...process.env, PORT: '8098', AI_CONFIG: 'off', AI_CONFIG_JSON: '' }, stdio: 'ignore' });

async function answering() {
  for (let tries = 0; tries < 100; tries++) {
    if ((await fetch(url).catch(() => undefined))?.ok) return;
    await new Promise((done) => { setTimeout(done, 100); });
  }
  throw new Error(`nothing answers at ${url}`);
}

const browser = values.cdp ? await chromium.connectOverCDP(values.cdp) : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  mkdirSync(values.out, { recursive: true });
  const context = browser.contexts()[0] ?? await browser.newContext();
  // An app attached to over remote debugging may not open new windows, so its own is used, at its own address.
  const attached = values.cdp ? context.pages()[0] : undefined;
  if (attached && !values.url) url = new URL(attached.url()).origin;
  else await answering();
  for (const count of values.characters.split(',')) {
    const page = attached ?? await context.newPage();
    const name = `${values.out}/bench-${count}-x${values.slow}`;
    const collected = values.capture ? await capture(context, page, name) : undefined;
    // Slows the processor, to stand in for a weaker device. The graphics chip is not slowed.
    await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(values.slow) });
    await page.goto(`${url}/?bench=${count}&seconds=${values.seconds}#/world`);
    await page.waitForFunction(() => window.aiworldBench, undefined, { timeout: (Number(values.seconds) + 60) * 1000 });
    const result = await page.evaluate(() => window.aiworldBench);
    await collected?.save();
    writeFileSync(`${name}.json`, JSON.stringify(result, null, 2) + '\n');
    const { summary } = result;
    console.log(`${count} characters: ${summary.fps} fps, render p95 ${summary.render.p95} ms, ${summary.calls} draw calls, ready ${result.readyMs} ms`);
    if (!attached) await page.close();
  }
} finally {
  await browser.close();
  server?.kill();
}
