// Every browser test keeps what is needed to explain a failure: screen, console, errors, network and timings.
// Use `test` and `expect` from here, not from @playwright/test.
import { test as base } from '@playwright/test';

interface Diagnostics { url: string; console: string[]; errors: string[]; failedRequests: string[]; timings: string }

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
  }, { auto: true }],
});
export { expect } from '@playwright/test';
