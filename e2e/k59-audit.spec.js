/**
 * K-59 audit — fault injection in a REAL browser (Chromium, production build). Faults are injected
 * into the page before the app loads (addInitScript): aborted IndexedDB transactions, no IndexedDB,
 * no Web Locks. Unit-level (simulated) counterparts: src/context/k59-audit.test.jsx.
 */
import { expect, test } from '@playwright/test';

const storedProgress = (page) => page.evaluate(async () => {
  const state = await new Promise((resolve) => {
    const r = indexedDB.open('vlp-progress');
    r.onsuccess = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('guest')) { db.close(); resolve(null); return; }
      const g = db.transaction('guest').objectStore('guest').get('state');
      g.onsuccess = () => { db.close(); resolve(g.result?.state ?? null); };
    };
    r.onerror = () => resolve(null);
  });
  return state?.progress ?? {};
});

/** Aborts the next window.__FAULTS__ IndexedDB writes in the context (counter shared via localStorage). */
const abortWrites = () => () => {
  const realPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function put(...args) {
    const left = Number(localStorage.getItem('__faults') ?? 'NaN');
    const req = realPut.apply(this, args);
    if (left > 0) { localStorage.setItem('__faults', String(left - 1)); this.transaction.abort(); }
    return req;
  };
  if (localStorage.getItem('__faults') === null) localStorage.setItem('__faults', String(window.__FAULTS__));
};

test('E1: aborted IndexedDB transactions → "not saved" shown, retried in order, then saved', async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => { window.__FAULTS__ = 3; });
  await ctx.addInitScript(abortWrites());
  const page = await ctx.newPage();
  await page.goto('/dsa/sorting/bubble-sort');
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByRole('alert')).toContainText(/not allowing websites to store data/);   // honest while failing
  await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();      // kept on screen
  await page.getByRole('button', { name: 'Bookmark', exact: true }).click();                      // queued behind it
  await expect(page.getByRole('alert')).toHaveCount(0, { timeout: 15_000 });                      // retried → saved
  await expect.poll(() => storedProgress(page)).toMatchObject({ 'sorting/bubble-sort': { status: 'completed' } });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bookmarked', exact: true })).toBeVisible();
  await ctx.close();
});

test('E2: reload while a commit is still failing → the journal is replayed on the next load', async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => { window.__FAULTS__ = 1000; });   // every write fails on the first page…
  await ctx.addInitScript(abortWrites());
  const page = await ctx.newPage();
  await page.goto('/dsa/sorting/merge-sort');
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByRole('alert')).toContainText(/not allowing websites to store data/);
  await page.evaluate(() => localStorage.setItem('__faults', '0'));   // …storage works again after the reload
  await page.reload();
  await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  await expect.poll(() => storedProgress(page)).toMatchObject({ 'sorting/merge-sort': { status: 'completed' } });
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('vlp_guest_wal:')).length)).toBeLessThanOrEqual(1);
  await ctx.close();
});

test('E3: no IndexedDB (Web Locks only) — one tab writes; the other says so and saves when that tab closes', async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); });
  const writer = await ctx.newPage();
  await writer.goto('/dsa/sorting/bubble-sort');
  await writer.getByRole('button', { name: 'Mark complete' }).click();
  await expect(writer.getByRole('alert')).toHaveCount(0);
  const other = await ctx.newPage();
  await other.goto('/dsa/sorting/quick-sort');
  await other.getByRole('button', { name: 'Mark complete' }).click();
  await expect(other.getByRole('alert')).toContainText(/Another VLP tab is saving your guest progress/);
  await writer.close();                                                         // the writer tab closes
  await expect(other.getByRole('alert')).toHaveCount(0, { timeout: 10_000 });  // this tab took over and saved
  const stored = await other.evaluate(() => JSON.parse(localStorage.getItem('vlp_guest_v1')).progress);
  expect(Object.keys(stored).filter((k) => stored[k].status === 'completed').sort()).toEqual(['sorting/bubble-sort', 'sorting/quick-sort']);
  await ctx.close();
});

test('E4: neither IndexedDB nor Web Locks — nothing is persisted and the student is told', async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
  });
  const page = await ctx.newPage();
  await page.goto('/dsa/sorting/heap-sort');
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByRole('alert')).toContainText(/no safe way to save guest progress/);
  await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('vlp_guest_v1'))).toBeNull();
  await ctx.close();
});
