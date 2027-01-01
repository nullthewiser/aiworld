import { test, expect } from '@playwright/test';

test('shows the animal and draws the town', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://**', (r) => r.abort()); // works offline
  await page.goto('/');
  await expect(page.getByText('Birch the beaver')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Town' })).toHaveAttribute('data-ready', 'true'); // a frame was drawn
  await page.screenshot({ path: 'test-results/town.png' });
  expect(errors).toEqual([]);
});
