// A whole visit with only a controller: the browser is told a pad is connected and which buttons are down.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

interface Held { held: number[] }

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as unknown as Held;
    state.held = [];
    navigator.getGamepads = () => [{ index: 0, axes: [], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: state.held.includes(i) })) } as unknown as Gamepad];
  });
});

// Holds a button until the app has read it twice, then lets go.
async function push(page: Page, button: number) {
  const frames = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  await page.evaluate((b) => { (window as unknown as Held).held = [b]; }, button);
  await frames();
  await page.evaluate(() => { (window as unknown as Held).held = []; });
  await frames();
}

const A = 0, B = 1, RB = 5, DOWN = 13;

test('moves between screens and controls with a controller alone', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { window.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: navigator.getGamepads()[0] })); });
  await push(page, RB);
  await expect(page).toHaveURL('/#/pets');
  await push(page, B);
  await expect(page).not.toHaveURL('/#/pets');
  // Down past World, My pets, Friends and Profile to the Create tab.
  for (let stop = 0; stop < 5; stop++) await push(page, DOWN);
  await expect(page.getByRole('tab', { name: 'Create' })).toBeFocused();
  await push(page, A);
  await expect(page).toHaveURL('/#/create');
  await expect(page.getByLabel('Name')).toBeVisible();
});
