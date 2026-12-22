// Batch 2 regression tests (Stage 1 audit): AU-05 drawer focus, AU-12 guest reset.
import { expect, test } from '@playwright/test';

const inDrawer = (page) => page.evaluate(() => Boolean(document.activeElement?.closest('.sidebar')));

test('AU-05: phone Contents drawer traps focus, makes the page inert and restores focus', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/dsa/sorting/bubble-sort');
  const contents = page.getByRole('button', { name: 'Contents' });

  // Closed drawer: its links are not reachable with Tab.
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  for (let i = 0; i < 25; i += 1) {
    await page.keyboard.press('Tab');
    expect(await inDrawer(page), `Tab ${i + 1} reached the hidden drawer`).toBe(false);
  }

  await contents.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'DSA curriculum' });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close curriculum' })).toBeFocused();

  // 60 Tabs and 20 Shift+Tabs never leave the drawer.
  for (let i = 0; i < 60; i += 1) {
    await page.keyboard.press('Tab');
    expect(await inDrawer(page), `Tab ${i + 1} left the drawer`).toBe(true);
  }
  for (let i = 0; i < 20; i += 1) {
    await page.keyboard.press('Shift+Tab');
    expect(await inDrawer(page), `Shift+Tab ${i + 1} left the drawer`).toBe(true);
  }
  // The page behind is inert: screen readers and the keyboard cannot reach it.
  expect(await page.evaluate(() => Boolean(document.querySelector('.lesson-main')?.closest('[inert]')))).toBe(true);
  // Even a script cannot focus a control behind the drawer (the browser refuses to focus inert elements).
  expect(await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.lesson-main button')].find((b) => b.textContent.includes('Mark complete'));
    btn.focus();
    return document.activeElement === btn;
  })).toBe(false);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(contents).toBeFocused();
  expect(await page.evaluate(() => document.querySelectorAll('[inert]').length)).toBe(0);

  // Widening the window while open turns the drawer back into a column and frees the page.
  await contents.click();
  await expect(dialog).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 844 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => document.querySelectorAll('[inert]').length)).toBe(0);
  await ctx.close();
});

test('AU-12: a guest can reset progress from the dashboard, and other tabs follow', async ({ browser }) => {
  const ctx = await browser.newContext();
  const a = await ctx.newPage();
  await a.goto('/dsa/sorting/bubble-sort');
  await a.getByRole('button', { name: 'Mark complete' }).click();
  await a.getByRole('button', { name: /Bookmark/ }).first().click();
  const b = await ctx.newPage();
  await b.goto('/dashboard');
  await expect(b.getByText('lessons completed')).toBeVisible();
  await expect(b.locator('.stat strong').first()).toHaveText(/^1\//);

  await a.goto('/dashboard');
  a.once('dialog', (d) => d.accept());
  await a.getByRole('button', { name: 'Reset progress in this browser' }).click();
  await expect(a.getByRole('status').filter({ hasText: 'Progress in this browser was reset.' })).toBeVisible();
  await expect(a.locator('.stat strong').first()).toHaveText(/^0\//);
  await expect(b.locator('.stat strong').first()).toHaveText(/^0\//); // the other tab updated without a reload
  await a.reload();
  await expect(a.locator('.stat strong').first()).toHaveText(/^0\//);
  await expect(a.getByText('No bookmarks yet.', { exact: false })).toBeVisible();
  await ctx.close();
});
