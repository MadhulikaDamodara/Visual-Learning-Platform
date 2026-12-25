import { expect, test } from '@playwright/test';

const email = `student${Date.now()}@example.com`;
const password = 'learning123';

test.describe.configure({ mode: 'serial' });

test('register validates input, merges guest progress and shows the dashboard', async ({ page }) => {
  // Guest progress first
  await page.goto('/dsa/searching-algos/linear-search');
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await page.goto('/register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Name must be 2–40 characters.')).toBeVisible();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await page.getByLabel('Display name').fill('Test Student');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back, Test Student');
  await expect(page.getByLabel('Summary')).toContainText('1/112');   // guest progress merged
  await expect(page.getByText(/learning as a guest/)).toHaveCount(0);
});

test('duplicate registration is rejected', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Display name').fill('Someone');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('This email is already registered.')).toBeVisible();
});

test('progress, bookmarks and practice are saved to the account and follow the user to another device', async ({ browser }) => {
  const deviceA = await browser.newContext();
  const a = await deviceA.newPage();
  await a.goto('/login');
  await a.getByLabel('Email').fill(email);
  await a.getByLabel('Password').fill('wrong-password1');
  await a.getByRole('button', { name: 'Log in' }).click();
  await expect(a.getByRole('alert')).toContainText('Invalid email or password.');
  await a.getByLabel('Password').fill(password);
  await a.getByRole('button', { name: 'Log in' }).click();
  await expect(a).toHaveURL(/\/dashboard/);
  await a.goto('/dsa/dp/knapsack');
  await a.getByRole('button', { name: 'Mark complete' }).click();
  await a.getByRole('button', { name: 'Bookmark' }).click();
  await a.getByRole('tab', { name: /Practice/ }).click();
  await a.getByText('The best value using the first i items with capacity w').click();
  await a.getByRole('button', { name: 'Check answer' }).click();
  await expect(a.getByText('Correct!')).toBeVisible();
  await a.waitForTimeout(300);

  const deviceB = await browser.newContext(); // fresh browser: no localStorage
  const b = await deviceB.newPage();
  await b.goto('/login');
  await b.getByLabel('Email').fill(email);
  await b.getByLabel('Password').fill(password);
  await b.getByRole('button', { name: 'Log in' }).click();
  await expect(b).toHaveURL(/\/dashboard/);
  await expect(b.getByLabel('Summary')).toContainText('2/112');
  await expect(b.getByLabel('Summary')).toContainText('100%');
  await expect(b.locator('section.card', { has: b.getByRole('heading', { name: 'Bookmarks' }) })).toContainText('0/1 Knapsack');
  await b.goto('/dsa/dp/knapsack');
  await expect(b.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  await expect(b.getByRole('button', { name: 'Bookmarked', exact: true })).toBeVisible();

  // Logout on B, session persists on A after reload
  await b.getByRole('button', { name: 'Log out' }).click();
  await expect(b.getByRole('link', { name: 'Log in' })).toBeVisible();
  await a.reload();
  await expect(a.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  await deviceA.close();
  await deviceB.close();
});

test('profile: change name and password, then delete the account', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole('link', { name: 'Test Student' }).click();
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Renamed Student');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.getByLabel('Current password').fill(password);
  await page.getByLabel('New password').fill('newpass456');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Password changed.')).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.getByLabel('Password to confirm account deletion').fill('newpass456');
  await page.getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL(new URL('/', test.info().project.use.baseURL ?? 'http://localhost:4173').href);
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('newpass456');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid email or password.');
});

test('profile requires login', async ({ page }) => {
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login/);
});
