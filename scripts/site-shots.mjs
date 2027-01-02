// Takes the website's screenshots from a running stack, so the site only ever shows the real app.
import { chromium } from '@playwright/test';

const base = process.env.STACK_URL ?? 'http://localhost:8080';
const out = new URL('../docs/images/', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' })).newPage();

async function shot(screen, file, ready) {
  await page.getByText(screen, { exact: true }).click();
  await ready();
  await page.screenshot({ path: out + file, animations: 'disabled' });
}

// The town follows the real weather. Pin a clear afternoon so the pictures are not taken in the dark.
await page.route('https://api.open-meteo.com/v1/forecast**', (route) => route.fulfill({ json: { current: { temperature_2m: 18, weather_code: 0, is_day: 1 } } }));

try {
  await page.goto(base + '/bff/login');
  await page.getByLabel('Test user').fill('demo' + Date.now().toString().slice(-5));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(base + '/');
  await page.getByText('Create', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Willow');
  await page.screenshot({ path: out + 'create.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Created' }).waitFor();
  await shot('My pets', 'care.png', () => page.getByRole('heading', { name: 'Willow' }).waitFor());
  await shot('World', 'world.png', async () => {
    await page.getByRole('img', { name: 'Town' }).waitFor();
    await page.evaluate(() => new Promise((done) => { let frames = 60; const next = () => (frames-- ? requestAnimationFrame(next) : done()); next(); }));
  });
} finally {
  await browser.close();
}
