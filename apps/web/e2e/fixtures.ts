// Every browser test keeps what is needed to explain a failure: screen, console, errors, network and timings.
// Use `test` and `expect` from here, not from @playwright/test.
import { expect, test as base } from '@playwright/test';

interface Diagnostics { url: string; console: string[]; errors: string[]; failedRequests: string[]; timings: string }
const unfetched = ['Failed to load resource', 'Failed to fetch dynamically imported module'];

export const test = base.extend<{ diagnostics: undefined }>({
  // One HAR per test, next to its trace and video.
  contextOptions: async ({ contextOptions }, use, testInfo) => {
    await use({ ...contextOptions, recordHar: { path: testInfo.outputPath('network.har'), mode: 'full' } });
  },
  diagnostics: [async ({ page }, use, testInfo) => {
    const seen: Diagnostics = { url: '', console: [], errors: [], failedRequests: [], timings: '' };
    page.on('console', (m) => seen.console.push(`${m.type()}: ${m.text()}`));
    page.on('pageerror', (e) => seen.errors.push(e.stack ?? e.message));
    page.on('requestfailed', (r) => seen.failedRequests.push(`${r.method()} ${r.url()} ${r.failure()?.errorText ?? ''}`));
    await use(undefined);
    seen.url = page.url();
    seen.timings = await page.evaluate(() => JSON.stringify(performance.getEntries()));
    await testInfo.attach('diagnostics.json', { body: JSON.stringify(seen, null, 2), contentType: 'application/json' });
    await testInfo.attach('screen.png', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
    // A screen that throws while drawing just leaves a hole, so a thrown error fails the test. What could not be
    // fetched is left to the test itself: a stand-in server may already be closing.
    const thrown = [...seen.errors, ...seen.console.filter((line) => line.startsWith('error: '))].filter((line) => !unfetched.some((text) => line.includes(text)));
    expect(thrown).toEqual([]);
  }, { auto: true }],
});
export { expect } from '@playwright/test';
