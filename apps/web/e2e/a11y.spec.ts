import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const screen of ['World', 'Create', 'Settings']) {
  test(`${screen} screen meets WCAG 2.2 AA (automated checks)`, async ({ page }) => {
    await page.route((url) => url.hostname !== 'localhost', (route) => route.abort());
    await page.goto('/');
    await expect(page.getByText('Birch the beaver')).toBeVisible();
    if (screen !== 'World') await page.getByText(screen, { exact: true }).click();
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => ({ id: v.id, help: v.help, targets: v.nodes.map((n) => n.target.join(' ')) }))).toEqual([]);
  });
}
