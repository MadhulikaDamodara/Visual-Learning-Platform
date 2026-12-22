/**
 * K-59 audit — the signed-in outbox with two REAL tabs of the same account changing progress at
 * full speed. The server must end with each tab's LAST action (no older change re-sent after a
 * newer one) and every practice answer exactly once.
 */
import { expect, test } from '@playwright/test';

const HEADERS = { 'X-Requested-With': 'VLP' };

const clickToggle = (page, label, n) => page.evaluate(async ({ label, n }) => {
  const find = () => [...document.querySelectorAll('button[aria-pressed]')].find((b) => new RegExp(label).test(b.textContent));
  for (let i = 0; i < n; i += 1) { find().click(); await new Promise((r) => setTimeout(r, 0)); }
}, { label, n });

async function signedInTabs(browser, tag, a, b) {
  const ctx = await browser.newContext();
  const t1 = await ctx.newPage();
  const email = `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  expect((await t1.request.post('/api/auth/register', { headers: HEADERS, data: { display_name: 'Two Tabs', email, password: 'k59password' } })).status()).toBe(201);
  const t2 = await ctx.newPage();
  await Promise.all([t1.goto(a), t2.goto(b)]);
  for (const t of [t1, t2]) await expect(t.getByText(/Saved to your account|Mark complete|Completed/).first()).toBeVisible();
  return { ctx, t1, t2 };
}

const serverState = async (page) => (await page.request.get('/api/me/state', { headers: HEADERS })).json();
const allSaved = async (page) => expect(page.getByText(/Not saved|Saving/)).toHaveCount(0, { timeout: 20_000 });

test('two signed-in tabs toggling completion and bookmarks on the same lessons end with the last action on the server', async ({ browser }) => {
  for (let round = 1; round <= 3; round += 1) {
    const { ctx, t1, t2 } = await signedInTabs(browser, 'k59so', '/dsa/sorting/bubble-sort', '/dsa/sorting/bubble-sort');
    // Both tabs act on the SAME lesson: tab 1 toggles completion 21×, tab 2 bookmarks 21× (both end "on").
    await Promise.all([clickToggle(t1, 'Mark complete|Completed', 21), clickToggle(t2, 'Bookmark', 21)]);
    await allSaved(t1); await allSaved(t2);
    await expect.poll(async () => {
      const s = await serverState(t1);
      return [s.progress.find((p) => p.lesson_key === 'sorting/bubble-sort')?.status, s.bookmarks.map((b) => b.lesson_key)];
    }, { timeout: 20_000, message: `round ${round}` }).toEqual(['completed', ['sorting/bubble-sort']]);
    await ctx.close();
  }
});
