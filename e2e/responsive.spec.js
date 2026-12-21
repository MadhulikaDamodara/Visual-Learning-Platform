import { expect, test } from '@playwright/test';

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }]]) {
  test(`${name}: no horizontal overflow, menu and contents drawer work`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport, isMobile: name === 'phone', hasTouch: true });
    const page = await ctx.newPage();
    for (const path of ['/', '/dsa', '/dsa/sorting/merge-sort?tab=visualize', '/dsa/graphs/bfs?tab=visualize', '/dashboard', '/login']) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(1);
    }
    await page.goto('/dsa/sorting/bubble-sort');
    if (name === 'phone') {
      await page.getByRole('button', { name: 'Open menu' }).click();
      await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
      await page.getByRole('button', { name: 'Close menu' }).click();
    }
    await page.getByRole('button', { name: 'Contents' }).click();
    await expect(page.locator('.sidebar.is-open')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.sidebar.is-open')).toHaveCount(0);
    await ctx.close();
  });
}
