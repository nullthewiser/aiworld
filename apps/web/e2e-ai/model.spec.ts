// Needs a real model, so it runs only through `npm run test:e2e:ai`.
import { test, expect } from '../e2e/fixtures';

test('a model drives the animal', async ({ request }) => {
  test.setTimeout(180_000);
  await expect.poll(async () => ((await (await request.get('/api/state')).json()) as { by?: string }).by, { timeout: 170_000 }).not.toBe('rules');
  expect((await request.get('/api/state')).ok()).toBe(true);
});
