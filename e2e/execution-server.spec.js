/**
 * Phase 3 — server execution in the default no-provider mode (the supported Windows set-up),
 * through the real built app, Vite preview proxy and Flask. C++/Java must say "not available";
 * Python in the browser and progress saving must keep working.
 */
import { expect, test } from '@playwright/test';

const HEADERS = { 'X-Requested-With': 'VLP' };

test('no engine configured: C++/Java not available, Python and progress still work', async ({ page }) => {
  const guestLangs = await (await page.request.get('/api/execution/languages')).json();
  expect(guestLangs.languages.map((l) => [l.id, l.available, l.reason])).toEqual([['cpp', false, 'not_configured'], ['java', false, 'not_configured']]);
  expect((await (await page.request.get('/api/health')).json()).execution).toBe('not_configured');
  expect((await page.request.post('/api/execution/runs', { headers: HEADERS, data: { language: 'cpp', source: 'int main(){}' } })).status()).toBe(401);

  const email = `p3-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  expect((await page.request.post('/api/auth/register', { headers: HEADERS, data: { display_name: 'Phase Three', email, password: 'phase3pass' } })).status()).toBe(201);
  const run = await page.request.post('/api/execution/runs', { headers: HEADERS, data: { language: 'java', source: 'class Main {}' } });
  expect(run.status()).toBe(503);
  expect((await run.json()).error).toMatchObject({ code: 'execution_not_configured', message: expect.stringMatching(/Python still runs in your browser/) });

  // Python in the browser is unaffected.
  await page.goto('/run/python');
  await expect(page.getByText('Python is ready.')).toBeVisible({ timeout: 90_000 });
  await page.getByLabel('Python code').fill('print(6 * 7)');
  await page.getByRole('button', { name: /^Run$/ }).click();
  await expect(page.locator('.run-result [data-stream="stdout"]')).toHaveText('42\n');

  // Progress saving is unaffected.
  await page.goto('/dsa/sorting/bubble-sort');
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByText('Saved to your account')).toBeVisible();
  const state = await (await page.request.get('/api/me/state', { headers: HEADERS })).json();
  expect(state.progress.find((p) => p.lesson_key === 'sorting/bubble-sort')?.status).toBe('completed');
});
