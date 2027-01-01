import { test, expect } from './fixtures';

test('a model drives the animal', async ({ request }) => {
  test.skip(!process.env.E2E_AI_CONFIG, 'set E2E_AI_CONFIG, or use npm run test:e2e:ai');
  test.setTimeout(180_000);
  await expect.poll(async () => ((await (await request.get('/api/state')).json()) as { by?: string }).by, { timeout: 170_000 }).not.toBe('rules');
});
