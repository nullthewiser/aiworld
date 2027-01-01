import { test, expect } from './fixtures';

test.use({ locale: 'fr-CA', timezoneId: 'America/Winnipeg' });

test('picks language, city and weather from the device, and designs a character', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Fixed weather so the test never depends on the outside world.
  await page.route('https://geocoding-api.open-meteo.com/**', (r) => r.fulfill({ json: { results: [{ name: 'Winnipeg', latitude: 49.9, longitude: -97.1 }] } }));
  await page.route('https://api.open-meteo.com/**', (r) => r.fulfill({ json: { current: { temperature_2m: -18, weather_code: 73, is_day: 1 } } }));
  await page.goto('/');
  await expect(page.getByText('Winnipeg · -18 °C')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Town' })).toHaveAttribute('data-ready', 'true');
  await page.screenshot({ path: 'test-results/snow.png' });
  await page.getByText('Créer', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Animal / Personne, Animal' }).press('Enter');
  await page.getByRole('radio', { name: 'Personne' }).click();
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.getByAltText('portrait')).toBeVisible();
  await page.screenshot({ path: 'test-results/designer.png' });
  expect(errors).toEqual([]);
});
