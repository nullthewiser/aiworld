import { test, expect } from './fixtures';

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

test('a town that comes with the game can be visited, and left again', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.goto('/');
  await page.getByText('Build or swap the town').click();
  await page.getByRole('button', { name: 'Garden town' }).click();
  // The page reloads to draw the other town.
  await expect(page.getByRole('img', { name: 'Town' })).toHaveAttribute('data-ready', 'true');
  await page.getByText('Build or swap the town').click();
  await page.getByRole('button', { name: 'Back to the standard town' }).click();
  await page.getByText('Build or swap the town').click();
  await expect(page.getByRole('button', { name: 'Back to the standard town' })).toHaveCount(0);
});
