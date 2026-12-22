/**
 * Batch 1 (data integrity) end-to-end regression tests — the audit's original
 * reproductions for AU-01…AU-04, plus rollback, reload-while-offline and
 * duplicate-free retries, against the real Flask API.
 */
import { expect, test } from '@playwright/test';

const PASSWORD = 'batch1pass';
const HEADERS = { 'X-Requested-With': 'VLP' };
const uniqueEmail = (tag) => `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

/** Registering through page.request shares cookies with the page, so it is already logged in. */
async function openDashboard(page) {
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Welcome back, Batch One');
}

async function register(page, tag) {
  const email = uniqueEmail(tag);
  const r = await page.request.post('/api/auth/register', { headers: HEADERS, data: { display_name: 'Batch One', email, password: PASSWORD } });
  expect(r.status()).toBe(201);
  return email;
}

/** Reads the account's data from a separate, fresh browser context ("another device"). */
async function serverState(browser, email) {
  const ctx = await browser.newContext();
  const api = ctx.request;
  await api.post('/api/auth/login', { headers: HEADERS, data: { email, password: PASSWORD } });
  const state = await (await api.get('/api/me/state')).json();
  await ctx.close();
  return state;
}

const failMe = (page, status = 503) => page.route('**/api/me/**', (route) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Service unavailable' } }) }));

test('AU-02: two guest tabs never overwrite each other', async ({ browser }) => {
  const ctx = await browser.newContext();
  const t1 = await ctx.newPage();
  const t2 = await ctx.newPage();
  await t1.goto('/dsa/sorting/bubble-sort');
  await t2.goto('/dsa/sorting/merge-sort');
  await t1.getByRole('button', { name: 'Mark complete' }).click();
  await t2.getByRole('button', { name: 'Mark complete' }).click();
  // Tab 1 sees tab 2's change without reloading:
  await expect(t1.locator('a.sidebar-sub[href="/dsa/sorting/merge-sort"]').getByLabel('completed')).toBeVisible();
  const stored = await t1.evaluate(() => JSON.parse(localStorage.getItem('vlp_guest_v1')).progress);
  const completed = Object.entries(stored).filter(([, v]) => v.status === 'completed').map(([k]) => k).sort();
  expect(completed).toEqual(['sorting/bubble-sort', 'sorting/merge-sort']);
  await ctx.close();
});

test('AU-01: a failed save is shown as "not saved", kept, retried, and really saved afterwards', async ({ page, browser }) => {
  const email = await register(page, 'au01');
  await openDashboard(page);
  await page.goto('/dsa/graphs/bfs');
  await expect(page.getByText('Saved to your account')).toBeVisible();
  await failMe(page);
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByText('Not saved yet — will retry')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'The server can’t be reached right now' })).toBeVisible();
  expect((await serverState(browser, email)).progress.find((p) => p.lesson_key === 'graphs/bfs')?.status).not.toBe('completed');
  await page.unroute('**/api/me/**');
  await page.getByRole('button', { name: 'Retry now' }).click();
  await expect(page.getByText('Saved to your account')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  expect((await serverState(browser, email)).progress.find((p) => p.lesson_key === 'graphs/bfs')?.status).toBe('completed');
});

test('AU-01: unsaved changes survive a reload while the server is still unreachable', async ({ page, browser }) => {
  const email = await register(page, 'reload');
  await openDashboard(page);
  await page.goto('/dsa/dp/knapsack');
  await expect(page.getByText('Saved to your account')).toBeVisible();
  await failMe(page);
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByText('Not saved yet — will retry')).toBeVisible();
  await page.reload();                                       // server still failing
  await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  await expect(page.getByText('Not saved yet — will retry')).toBeVisible();
  await page.unroute('**/api/me/**');
  await page.getByRole('button', { name: 'Retry now' }).click();
  await expect(page.getByText('Saved to your account')).toBeVisible();
  expect((await serverState(browser, email)).progress.find((p) => p.lesson_key === 'dp/knapsack')?.status).toBe('completed');
});

test('AU-16: a change the server rejects is rolled back and explained', async ({ page }) => {
  await register(page, 'reject');
  await openDashboard(page);
  await page.goto('/dsa/trees/bst');
  await expect(page.getByText('Saved to your account')).toBeVisible();
  await page.route('**/api/me/progress/**', (route) => (route.request().method() === 'PUT'
    ? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Invalid lesson key.' } }) })
    : route.continue()));
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByRole('alert')).toContainText('The change was undone');
  await expect(page.getByRole('button', { name: 'Mark complete' })).toBeVisible();   // rolled back
  await page.getByRole('button', { name: 'Dismiss message' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('AU-16: a retry after a lost response does not store the answer twice', async ({ page, browser }) => {
  const email = await register(page, 'dup');
  await openDashboard(page);
  await page.goto('/dsa/sorting/bubble-sort?tab=practice');
  let lose = true;
  await page.route('**/api/me/attempts', async (route) => {
    if (!lose) return route.continue();
    await route.fetch();          // the server receives and stores it…
    return route.abort('connectionreset');   // …but the browser never gets the answer
  });
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText('Not saved yet')).toBeVisible();
  lose = false;
  await page.getByRole('button', { name: 'Retry now' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Not saved yet' })).toHaveCount(0);
  const s = await serverState(browser, email);
  expect(s.stats.total).toBe(1);
});

test('AU-03: an expired session is detected, explained, and pending changes are saved after logging in again', async ({ page, browser }) => {
  const email = await register(page, 'au03');
  await openDashboard(page);
  await page.goto('/dsa/queue/circular-queue');
  await expect(page.getByText('Saved to your account')).toBeVisible();
  // Let the page's own saves (e.g. recording the visit) finish first, so exactly one change is pending below.
  await page.waitForLoadState('networkidle');
  await page.context().clearCookies();                       // the session ends on the server side
  await page.getByRole('button', { name: 'Bookmark' }).click();
  const banner = page.getByRole('alert').filter({ hasText: 'Your session has expired' });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('1 unsaved change is kept on this device');
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();  // navbar now shows logged out
  await banner.getByRole('link', { name: 'Log in again' }).click();
  await expect(page.getByText(/Your session expired\. Log in as Batch One/)).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/circular-queue/);            // back where the student was
  await expect(page.getByRole('button', { name: 'Bookmarked', exact: true })).toBeVisible();
  await expect(page.getByText('Saved to your account')).toBeVisible();
  const s = await serverState(browser, email);
  expect(s.bookmarks.map((b) => b.lesson_key)).toContain('queue/circular-queue');
});

test('AU-04: dashboard and lesson statistics are exact beyond 300 practice answers', async ({ page }) => {
  await register(page, 'au04');
  for (let i = 0; i < 310; i++) {
    const r = await page.request.post('/api/me/attempts', {
      headers: HEADERS,
      data: { lesson_key: 'sorting/bubble-sort', question_id: `q${i}`, question_type: 'mcq', correct: i < 10, hint_used: false },
    });
    expect(r.status()).toBe(201);
  }
  await openDashboard(page);
  await expect(page.getByLabel('Summary')).toContainText('3%');
  await expect(page.getByLabel('Summary')).toContainText('practice accuracy (310 answers)');
  await expect(page.locator('section.card', { has: page.getByRole('heading', { name: 'Practice results' }) })).toContainText('10/310');
  await page.goto('/dsa/sorting/bubble-sort?tab=practice');
  await expect(page.getByText('All-time on this lesson: 10 correct of 310 attempts.')).toBeVisible();
});

test('regression: bookmarking, completion and logout still work normally when nothing fails', async ({ page, browser }) => {
  const email = await register(page, 'normal');
  await openDashboard(page);
  await page.goto('/dsa/searching-algos/binary-search');
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await page.getByRole('button', { name: 'Bookmark' }).click();
  await expect(page.getByText('Saved to your account')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const s = await serverState(browser, email);
  expect(s.progress.find((p) => p.lesson_key === 'searching-algos/binary-search').status).toBe('completed');
  expect(s.bookmarks.map((b) => b.lesson_key)).toEqual(['searching-algos/binary-search']);
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);       // a normal logout is not an "expired session"
});
