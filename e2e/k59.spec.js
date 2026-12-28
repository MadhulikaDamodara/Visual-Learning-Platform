/**
 * K-59 — guest progress changed in two REAL tabs (separate browser processes) at the same time.
 * Each scenario fires dozens of changes from both tabs as fast as the UI allows, then checks the
 * authoritative stored data. The same spec reproduces the original data loss on the build before
 * the fix (it reads IndexedDB when present, otherwise the old localStorage value); see
 * docs/17_EVIDENCE/k59/.
 */
import { expect, test } from '@playwright/test';

/** The stored guest data: IndexedDB (since K-59) or the pre-K-59 localStorage value. */
const storedGuest = (page) => page.evaluate(async () => {
  const names = (await indexedDB.databases?.()) ?? [];
  if (names.some((d) => d.name === 'vlp-progress')) {
    const state = await new Promise((resolve) => {
      const r = indexedDB.open('vlp-progress');
      r.onsuccess = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('guest')) { db.close(); resolve(null); return; }
        const g = db.transaction('guest').objectStore('guest').get('state');
        g.onsuccess = () => { db.close(); resolve(g.result?.state ?? null); };
        g.onerror = () => { db.close(); resolve(null); };
      };
      r.onerror = () => resolve(null);
    });
    if (state) return state;
  }
  return JSON.parse(localStorage.getItem('vlp_guest_v1') || 'null');
});

/** Clicks a lesson-page toggle button n times as fast as the page re-renders. */
const clickToggle = (page, label, n) => page.evaluate(async ({ label, n }) => {
  const find = () => [...document.querySelectorAll('button[aria-pressed]')].find((b) => new RegExp(label).test(b.textContent));
  for (let i = 0; i < n; i += 1) {
    find().click();
    await new Promise((r) => setTimeout(r, 0));
  }
}, { label, n });

/** Answers practice questions as fast as possible; returns how many answers were checked. */
const answerMany = (page, n) => page.evaluate(async (n) => {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const button = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent) && !b.disabled);
  const setInput = (el, value) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  let answered = 0;
  for (let guard = 0; answered < n && guard < n * 20; guard += 1) {
    const again = button(/Practise again/);
    if (again) { again.click(); await tick(); continue; }
    const option = document.querySelector('.practice .option input, .practice .option');
    const text = document.querySelector('.practice input[type="text"], .practice textarea');
    if (text) setInput(text, '1'); else if (option) option.click();
    await tick();
    const check = button(/^Check answer$/);
    if (check) { check.click(); answered += 1; await tick(); }
    const next = button(/Next question|See results/);
    if (next) { next.click(); await tick(); }
  }
  return answered;
}, n);

async function twoTabs(browser, a, b) {
  const ctx = await browser.newContext();
  const t1 = await ctx.newPage();
  const t2 = await ctx.newPage();
  await Promise.all([t1.goto(a), t2.goto(b)]);
  await Promise.all([t1, t2].map((t) => expect(t.getByRole('heading', { level: 1 })).toBeVisible()));
  return { ctx, t1, t2 };
}

const ROUNDS = 3;

test.describe('K-59: simultaneous guest changes in two real tabs', () => {
  test('bookmarks: 2 tabs × 51 rapid toggles on different lessons → both end bookmarked', async ({ browser }) => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const { ctx, t1, t2 } = await twoTabs(browser, '/dsa/sorting/bubble-sort', '/dsa/sorting/merge-sort');
      await Promise.all([clickToggle(t1, 'Bookmark', 51), clickToggle(t2, 'Bookmark', 51)]);
      await expect.poll(async () => Object.keys((await storedGuest(t1))?.bookmarks ?? {}).sort(), { timeout: 10_000, message: `round ${round}` })
        .toEqual(['sorting/bubble-sort', 'sorting/merge-sort']);
      await ctx.close();
    }
  });

  test('completions: 2 tabs × 31 rapid "Mark complete" toggles → both end completed', async ({ browser }) => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const { ctx, t1, t2 } = await twoTabs(browser, '/dsa/sorting/insertion-sort', '/dsa/sorting/quick-sort');
      await Promise.all([clickToggle(t1, 'Mark complete|Completed', 31), clickToggle(t2, 'Mark complete|Completed', 31)]);
      await expect.poll(async () => {
        const p = (await storedGuest(t1))?.progress ?? {};
        return [p['sorting/insertion-sort']?.status, p['sorting/quick-sort']?.status];
      }, { timeout: 10_000, message: `round ${round}` }).toEqual(['completed', 'completed']);
      await ctx.close();
    }
  });

  test('practice answers: 2 tabs answering at full speed → every answer counted', async ({ browser }) => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const { ctx, t1, t2 } = await twoTabs(browser, '/dsa/sorting/bubble-sort?tab=practice', '/dsa/graphs/bfs?tab=practice');
      const [n1, n2] = await Promise.all([answerMany(t1, 40), answerMany(t2, 40)]);
      expect(n1 + n2).toBeGreaterThan(60);
      await expect.poll(async () => {
        const s = (await storedGuest(t1))?.stats;
        return [s?.total, s?.byLesson?.['sorting/bubble-sort']?.total, s?.byLesson?.['graphs/bfs']?.total];
      }, { timeout: 10_000, message: `round ${round}: answered ${n1} + ${n2}` }).toEqual([n1 + n2, n1, n2]);
      await ctx.close();
    }
  });

  test('the original AU-02 scenario, 15 times: both single completions survive', async ({ browser }) => {
    for (let round = 1; round <= 15; round += 1) {
      const { ctx, t1, t2 } = await twoTabs(browser, '/dsa/sorting/bubble-sort', '/dsa/sorting/merge-sort');
      await Promise.all([t1.getByRole('button', { name: 'Mark complete' }).click(), t2.getByRole('button', { name: 'Mark complete' }).click()]);
      await expect.poll(async () => Object.entries((await storedGuest(t1))?.progress ?? {}).filter(([, v]) => v.status === 'completed').map(([k]) => k).sort(), { timeout: 10_000, message: `round ${round}` })
        .toEqual(['sorting/bubble-sort', 'sorting/merge-sort']);
      // …and a third tab opened afterwards shows both.
      const t3 = await ctx.newPage();
      await t3.goto('/dsa/sorting/heap-sort');   // a lesson page shows the topic's lessons in the sidebar
      await expect(t3.locator('a.sidebar-sub[href="/dsa/sorting/bubble-sort"]').getByLabel('completed')).toBeVisible();
      await expect(t3.locator('a.sidebar-sub[href="/dsa/sorting/merge-sort"]').getByLabel('completed')).toBeVisible();
      await ctx.close();
    }
  });

  test('a change made just before an immediate reload is kept (10 times)', async ({ browser }) => {
    for (let round = 1; round <= 10; round += 1) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto('/dsa/sorting/selection-sort');
      await expect(page.getByRole('button', { name: 'Bookmark', exact: true })).toBeVisible();
      // Click and reload in the same task: the IndexedDB transaction cannot finish first.
      await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Bookmark').click(); location.reload(); });
      await expect(page.getByRole('button', { name: 'Bookmarked', exact: true }), `round ${round}`).toBeVisible();
      await ctx.close();
    }
  });

  test('a change made just before the tab is closed is kept and appears in the next tab (10 times)', async ({ browser }) => {
    for (let round = 1; round <= 10; round += 1) {
      const ctx = await browser.newContext();
      const keep = await ctx.newPage();                       // keeps the browser context (and its storage) alive
      await keep.goto('/dsa');
      const closing = await ctx.newPage();
      await closing.goto('/dsa/sorting/heap-sort');
      await expect(closing.getByRole('button', { name: 'Mark complete' })).toBeVisible();
      await closing.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Mark complete/.test(b.textContent)).click());
      await closing.close();                                  // closed at once
      const next = await ctx.newPage();
      await next.goto('/dsa/sorting/heap-sort');
      await expect(next.getByRole('button', { name: 'Completed', exact: true }), `round ${round}`).toBeVisible();
      await ctx.close();
    }
  });
});
