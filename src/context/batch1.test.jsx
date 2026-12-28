/**
 * Batch 1 (data integrity) regression tests.
 * AU-01 silent save failure · AU-02 multi-tab guest overwrite · AU-03 session expiry
 * AU-04 statistics beyond 300 attempts · AU-16 retry / rollback without duplicates
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { ProgressProvider, useProgress } from './ProgressContext';
import {
  GUEST_KEY, applyOp, emptyState, enqueueOp, fromServer, isTransient, loadGuestState, makeOp, outboxKey,
  readOutbox, removeOp, retryDelay, statsFromAttempts, toSyncPayload,
} from './progressModel';
import { createGuestStore } from './guestStore';
import { summarize } from '../pages/Dashboard';
import { SaveStatusBanner } from '../components/SaveStatus';

const KEY = 'sorting/bubble-sort';
const USER = { id: 7, email: 'ada@example.com', display_name: 'Ada', created_at: '2026-01-01T00:00:00Z' };

// ── A tiny fake API server behind a mocked fetch ─────────────────────────────
function createServer() {
  const s = {
    mode: 'ok',                 // 'ok' | 'down' (network error) | 'error500' | 'reject' (400) | 'unauth' (401)
    loseResponse: false,        // process the request, then fail as if the response was lost
    loggedIn: true,
    progress: {}, bookmarks: new Set(), attempts: [], requests: [],
  };
  const json = (status, body) => ({ ok: status < 400, status, statusText: String(status), text: async () => JSON.stringify(body) });
  s.fetch = vi.fn(async (url, init = {}) => {
    const path = url.replace(/^\/api/, '');
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : undefined;
    s.requests.push({ method, path, body });
    if (path === '/auth/me') return json(200, { user: s.loggedIn ? USER : null });
    if (path === '/auth/login') { s.loggedIn = true; return json(200, { user: USER }); }
    if (s.mode === 'down') throw new TypeError('Failed to fetch');
    if (s.mode === 'error500') return json(500, { error: { message: 'Internal server error.' } });
    if (s.mode === 'unauth' || !s.loggedIn) return json(401, { error: { message: 'You need to log in.' } });
    const isWrite = method !== 'GET';
    if (s.mode === 'reject' && isWrite) return json(400, { error: { message: 'Invalid lesson key.' } });
    let res;
    if (path === '/me/state' || path === '/me/sync') {
      const total = s.attempts.length;
      const correct = s.attempts.filter((a) => a.correct).length;
      const byLesson = {};
      for (const a of s.attempts) { const b = (byLesson[a.lesson_key] ??= { total: 0, correct: 0 }); b.total++; if (a.correct) b.correct++; }
      res = json(200, {
        progress: Object.entries(s.progress).map(([lesson_key, status]) => ({ lesson_key, status, updated_at: 'x' })),
        bookmarks: [...s.bookmarks].map((lesson_key) => ({ lesson_key, created_at: 'x' })),
        attempts: s.attempts.slice(-300).reverse(),
        activity: [],
        stats: { total, correct, by_lesson: byLesson },
      });
    } else if (path.startsWith('/me/progress/')) {
      const key = path.slice('/me/progress/'.length);
      if (method === 'DELETE') delete s.progress[key]; else s.progress[key] = body.status;
      res = json(200, { ok: true });
    } else if (path.startsWith('/me/bookmarks/')) {
      const key = path.slice('/me/bookmarks/'.length);
      if (method === 'DELETE') s.bookmarks.delete(key); else s.bookmarks.add(key);
      res = json(200, { ok: true });
    } else if (path === '/me/attempts') {
      const dup = body.client_id && s.attempts.some((a) => a.client_id === body.client_id);
      if (!dup) s.attempts.push(body);
      res = json(201, { ok: true, duplicate: Boolean(dup) });
    } else if (path === '/me/activity') {
      if (!s.progress[body.lesson_key]) s.progress[body.lesson_key] = 'in_progress';
      res = json(201, { ok: true });
    } else if (path === '/me/reset') {
      s.progress = {}; s.bookmarks.clear(); s.attempts = []; res = json(200, { ok: true });
    } else res = json(404, { error: { message: 'nope' } });
    if (s.loseResponse && isWrite) throw new TypeError('Failed to fetch'); // server already applied it
    return res;
  });
  return s;
}

let server;
let ctx;
let auth;
function Grab() { ctx = useProgress(); auth = useAuth(); return null; }
const mount = () => render(
  <MemoryRouter><AuthProvider><ProgressProvider><SaveStatusBanner /><Grab /></ProgressProvider></AuthProvider></MemoryRouter>,
);
const puts = () => server.requests.filter((r) => r.method === 'PUT' && r.path === `/me/progress/${KEY}`);

beforeEach(() => { server = createServer(); globalThis.fetch = server.fetch; });
afterEach(() => { vi.useRealTimers(); delete globalThis.fetch; });

// ── Pure model ───────────────────────────────────────────────────────────────
describe('progress model', () => {
  it('attempt ops update all-time statistics and are never counted twice', () => {
    const op = makeOp({ kind: 'attempt', lessonKey: KEY, questionId: 'q', questionType: 'mcq', correct: true, hintUsed: false });
    const once = applyOp(emptyState(), op);
    const twice = applyOp(once, op);
    expect(once.stats).toEqual({ total: 1, correct: 1, byLesson: { [KEY]: { total: 1, correct: 1 } }, latest: { [KEY]: { q: true } } });
    expect(twice).toBe(once);
  });

  it('only the first completion logs a "completed" activity', () => {
    let s = applyOp(emptyState(), makeOp({ kind: 'progress', key: KEY, status: 'completed' }));
    s = applyOp(s, makeOp({ kind: 'progress', key: KEY, status: 'completed' }));
    expect(s.activity.filter((a) => a.event === 'completed')).toHaveLength(1);
  });

  it('a visit never downgrades a completed lesson', () => {
    let s = applyOp(emptyState(), makeOp({ kind: 'progress', key: KEY, status: 'completed' }));
    s = applyOp(s, makeOp({ kind: 'visit', key: KEY }));
    expect(s.progress[KEY].status).toBe('completed');
  });

  it('outbox coalesces progress/bookmark changes per lesson but keeps every attempt', () => {
    enqueueOp(1, makeOp({ kind: 'progress', key: KEY, status: 'in_progress' }));
    enqueueOp(1, makeOp({ kind: 'progress', key: KEY, status: 'completed' }));
    enqueueOp(1, makeOp({ kind: 'bookmark', key: KEY, on: true }));
    enqueueOp(1, makeOp({ kind: 'bookmark', key: KEY, on: false }));
    enqueueOp(1, makeOp({ kind: 'attempt', lessonKey: KEY, questionId: 'a', questionType: 'mcq', correct: true }));
    enqueueOp(1, makeOp({ kind: 'attempt', lessonKey: KEY, questionId: 'b', questionType: 'mcq', correct: false }));
    const ops = readOutbox(1);
    expect(ops.map((o) => o.kind)).toEqual(['progress', 'bookmark', 'attempt', 'attempt']);
    expect(ops[0].status).toBe('completed');
    expect(ops[1].on).toBe(false);
    expect(readOutbox(2)).toEqual([]); // per-user
    expect(removeOp(1, ops[0].id)).toHaveLength(3);
  });

  it('corrupt outbox data is ignored safely', () => {
    localStorage.setItem(outboxKey(1), '{broken');
    expect(readOutbox(1)).toEqual([]);
  });

  it('guest read-modify-write keeps changes made by another tab', async () => {
    // Two tabs = two independent stores on the same IndexedDB database (K-59).
    const thisTab = createGuestStore({ idb: globalThis.indexedDB });
    const otherTab = createGuestStore({ idb: globalThis.indexedDB });
    const staleCopyInThisTab = thisTab.snapshot();
    // Another tab completes Merge Sort meanwhile:
    await otherTab.update(makeOp({ kind: 'progress', key: 'sorting/merge-sort', status: 'completed' }));
    // This tab completes Bubble Sort — applied to the LATEST committed data, not to its stale copy:
    const { state } = await thisTab.update(makeOp({ kind: 'progress', key: KEY, status: 'completed' }));
    expect(Object.keys(staleCopyInThisTab.progress)).toEqual([]);
    expect(Object.keys(state.progress).sort()).toEqual(['sorting/bubble-sort', 'sorting/merge-sort']);
  });

  it('old guest data without statistics gets them derived once', () => {
    localStorage.setItem(GUEST_KEY, JSON.stringify({ progress: {}, bookmarks: {}, attempts: [{ lessonKey: KEY, correct: true }, { lessonKey: KEY, correct: false }], activity: [] }));
    expect(loadGuestState().stats).toEqual({ total: 2, correct: 1, byLesson: { [KEY]: { total: 2, correct: 1 } }, latest: {} });
  });

  it('sync payload carries client ids so a repeated sync cannot duplicate attempts', () => {
    const s = applyOp(emptyState(), makeOp({ kind: 'attempt', lessonKey: KEY, questionId: 'q', questionType: 'mcq', correct: true }));
    expect(toSyncPayload(s).attempts[0].client_id).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it('server statistics are used as-is (not recomputed from the capped list)', () => {
    const st = fromServer({ attempts: [], stats: { total: 310, correct: 10, by_lesson: { [KEY]: { total: 310, correct: 10 } } } });
    expect(st.stats.total).toBe(310);
    expect(statsFromAttempts([])).toEqual({ total: 0, correct: 0, byLesson: {}, latest: {} });
  });

  it('classifies errors and backs off', () => {
    expect([0, 408, 429, 500, 503].map((status) => isTransient({ status }))).toEqual([true, true, true, true, true]);
    expect([400, 401, 403, 404, 409, 413].map((status) => isTransient({ status }))).toEqual([false, false, false, false, false, false]);
    expect([1, 2, 3, 4, 5, 9].map(retryDelay)).toEqual([2000, 5000, 10000, 30000, 60000, 60000]);
  });
});

// ── Provider behaviour against the fake server ──────────────────────────────
describe('signed-in saving (AU-01, AU-16)', () => {
  it('a failed save is NOT shown as saved: it stays pending, is kept on the device and retried', async () => {
    mount();
    await waitFor(() => expect(ctx.isGuest).toBe(false));
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    server.mode = 'down';
    await act(async () => { ctx.setStatus(KEY, 'completed'); });
    await waitFor(() => expect(ctx.saveStatus).toBe('retrying'));
    expect(ctx.isCompleted(KEY)).toBe(true);          // shown immediately…
    expect(ctx.isPending(KEY)).toBe(true);            // …but clearly marked as not saved
    expect(readOutbox(USER.id)).toHaveLength(1);      // kept on the device
    expect(screen.getByRole('status')).toHaveTextContent('Not saved yet');
    expect(server.progress[KEY]).toBeUndefined();
    server.mode = 'ok';
    await act(async () => { ctx.retryNow(); });
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    expect(server.progress[KEY]).toBe('completed');
    expect(readOutbox(USER.id)).toEqual([]);
  });

  it('retries automatically with backoff', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    mount();
    await vi.waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    server.mode = 'error500';
    await act(async () => { ctx.setStatus(KEY, 'completed'); });
    await vi.waitFor(() => expect(ctx.saveStatus).toBe('retrying'));
    server.mode = 'ok';
    await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
    await vi.waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    expect(server.progress[KEY]).toBe('completed');
  });

  it('a change the server rejects is rolled back and explained', async () => {
    server.progress[KEY] = 'in_progress';
    mount();
    await waitFor(() => expect(ctx.statusOf(KEY)).toBe('in_progress'));
    server.mode = 'reject';
    await act(async () => { ctx.setStatus(KEY, 'completed'); });
    await waitFor(() => expect(ctx.error?.message).toMatch(/Could not save — marking “Bubble Sort” complete: Invalid lesson key\. The change was undone\./));
    server.mode = 'ok';
    await waitFor(() => expect(ctx.statusOf(KEY)).toBe('in_progress')); // rolled back to the server's value
    expect(readOutbox(USER.id)).toEqual([]);
    expect(screen.getByRole('alert')).toHaveTextContent('The change was undone');
  });

  it('a retry after a lost response does not duplicate the attempt', async () => {
    mount();
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    server.loseResponse = true;                         // server stores it, client sees a network error
    await act(async () => { ctx.recordAttempt({ lessonKey: KEY, questionId: 'q1', questionType: 'mcq', correct: true, hintUsed: false }); });
    await waitFor(() => expect(ctx.saveStatus).toBe('retrying'));
    server.loseResponse = false;
    await act(async () => { ctx.retryNow(); });
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    expect(server.requests.filter((r) => r.path === '/me/attempts')).toHaveLength(2); // sent twice…
    expect(server.attempts).toHaveLength(1);                                           // …stored once
    expect(ctx.lessonStats(KEY)).toEqual({ total: 1, correct: 1 });
  });

  it('unsent changes survive a page reload and are sent afterwards', async () => {
    // Simulate a previous page that queued a completion but never managed to send it.
    enqueueOp(USER.id, makeOp({ kind: 'progress', key: KEY, status: 'completed' }));
    server.mode = 'down';
    mount();
    await waitFor(() => expect(ctx.isGuest).toBe(false));
    await waitFor(() => expect(ctx.isCompleted(KEY)).toBe(true));   // re-applied on top of whatever loaded
    expect(ctx.isPending(KEY)).toBe(true);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load your saved progress (Cannot reach the server)');
    server.mode = 'ok';
    server.requests.length = 0;                          // count only what happens once the server is back
    await act(async () => { ctx.retryNow(); });
    await waitFor(() => expect(server.progress[KEY]).toBe('completed'));
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    expect(puts()).toHaveLength(1);
    expect(ctx.isCompleted(KEY)).toBe(true);
  });

  it('only one request per change, even when many changes are queued while offline', async () => {
    mount();
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    server.mode = 'down';
    await act(async () => {
      ctx.setStatus(KEY, 'completed');
      ctx.setStatus(KEY, 'in_progress');
      ctx.setStatus(KEY, 'completed');
    });
    await waitFor(() => expect(ctx.saveStatus).toBe('retrying'));
    server.mode = 'ok';
    server.requests.length = 0;
    await act(async () => { ctx.retryNow(); });
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    expect(puts()).toHaveLength(1);                     // coalesced to the final state
    expect(server.progress[KEY]).toBe('completed');
  });
});

describe('expired session (AU-03)', () => {
  it('detects 401, logs out, keeps the change, and sends it after logging in again', async () => {
    mount();
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    server.loggedIn = false;                            // cookie expired on the server side
    await act(async () => { ctx.toggleBookmark(KEY); });
    await waitFor(() => expect(auth.user).toBeNull());
    expect(auth.sessionExpired).toEqual({ userId: USER.id, displayName: 'Ada' });
    expect(readOutbox(USER.id)).toHaveLength(1);       // preserved
    expect(screen.getByRole('alert')).toHaveTextContent('Your session has expired');
    expect(screen.getByRole('alert')).toHaveTextContent('1 unsaved change is kept on this device');
    expect(server.bookmarks.has(KEY)).toBe(false);
    await act(async () => { await auth.login('ada@example.com', 'pw'); });
    await waitFor(() => expect(server.bookmarks.has(KEY)).toBe(true)); // replayed
    await waitFor(() => expect(readOutbox(USER.id)).toEqual([]));
    expect(auth.sessionExpired).toBeNull();
    expect(ctx.isBookmarked(KEY)).toBe(true);
  });

  it('a 401 while loading the account also expires the session', async () => {
    server.mode = 'unauth';
    mount();
    await waitFor(() => expect(auth.sessionExpired).not.toBeNull());
    expect(auth.user).toBeNull();
  });

  it("another user's queued changes are never sent to a different account", async () => {
    enqueueOp(99, makeOp({ kind: 'progress', key: KEY, status: 'completed' })); // belongs to user 99
    mount();
    await waitFor(() => expect(ctx.saveStatus).toBe('saved'));
    expect(puts()).toHaveLength(0);
    expect(readOutbox(99)).toHaveLength(1);
  });
});

describe('guests in several tabs (AU-02)', () => {
  it('picks up changes made in another tab and never overwrites them', async () => {
    server.loggedIn = false;
    mount();
    await waitFor(() => expect(auth.status).toBe('ready'));
    await waitFor(() => expect(ctx.isGuest).toBe(true));
    const tab2 = createGuestStore({ idb: globalThis.indexedDB });   // an independent second tab (K-59)
    // Tab 2 writes Merge Sort as completed and the browser notifies this tab:
    await tab2.update(makeOp({ kind: 'progress', key: 'sorting/merge-sort', status: 'completed' }));
    await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: GUEST_KEY })); });
    await waitFor(() => expect(ctx.isCompleted('sorting/merge-sort')).toBe(true));
    // Tab 2 completes Quick Sort but this tab misses the event; this tab then completes Bubble Sort:
    await tab2.update(makeOp({ kind: 'progress', key: 'sorting/quick-sort', status: 'completed' }));
    await act(async () => { ctx.setStatus(KEY, 'completed'); });
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem(GUEST_KEY)).progress;
      expect(Object.keys(stored).sort()).toEqual(['sorting/bubble-sort', 'sorting/merge-sort', 'sorting/quick-sort']);
    });
    // …and the authoritative store agrees, and this tab shows all three.
    expect(Object.keys((await tab2.read()).progress).sort()).toEqual(['sorting/bubble-sort', 'sorting/merge-sort', 'sorting/quick-sort']);
    expect(['sorting/merge-sort', 'sorting/quick-sort', KEY].every((k) => ctx.isCompleted(k))).toBe(true);
  });
});

describe('practice statistics (AU-04)', () => {
  it('uses all-time server totals, not the newest 300 attempts', async () => {
    for (let i = 0; i < 310; i++) server.attempts.push({ lesson_key: KEY, question_id: `q${i}`, question_type: 'mcq', correct: i < 10, hint_used: false });
    mount();
    await waitFor(() => expect(ctx.stats.total).toBe(310));
    expect(ctx.attempts).toHaveLength(300);
    expect(ctx.lessonStats(KEY)).toEqual({ total: 310, correct: 10 });
    const s = summarize(ctx);
    expect(s.attempts).toBe(310);
    expect(s.accuracy).toBe(3);                         // 10 / 310 = 3.2 %, not 0 %
  });

  it('guest statistics keep counting beyond the 300 stored attempts', () => {
    let s = emptyState();
    for (let i = 0; i < 305; i++) s = applyOp(s, makeOp({ kind: 'attempt', lessonKey: KEY, questionId: `q${i}`, questionType: 'mcq', correct: i % 2 === 0 }));
    expect(s.attempts).toHaveLength(300);
    expect(s.stats.total).toBe(305);
    expect(s.stats.correct).toBe(153);
  });
});

describe('reset', () => {
  it('does not clear the screen if the server could not delete anything', async () => {
    server.progress[KEY] = 'completed';
    mount();
    await waitFor(() => expect(ctx.isCompleted(KEY)).toBe(true));
    server.mode = 'error500';
    let ok;
    await act(async () => { ok = await ctx.resetAll(); });
    expect(ok).toBe(false);
    expect(ctx.isCompleted(KEY)).toBe(true);
    expect(ctx.error.message).toMatch(/Nothing was deleted/);
  });
});

// ── Batch 5 (ED-04): mastery from the latest answer per question ─────────────
describe('mastery', () => {
  it('uses the latest answer per question and needs 80% of the lesson', async () => {
    const { masteryFrom } = await import('./progressModel');
    expect(masteryFrom({}, 6)).toMatchObject({ correct: 0, needed: 5, mastered: false });
    expect(masteryFrom({ a: true, b: true, c: true, d: true, e: false }, 6)).toMatchObject({ correct: 4, mastered: false });
    expect(masteryFrom({ a: true, b: true, c: true, d: true, e: true }, 6)).toMatchObject({ correct: 5, mastered: true });
    expect(masteryFrom({ a: true }, 0).mastered).toBe(false);
    let s = emptyState();
    const answer = (q, correct) => { s = applyOp(s, makeOp({ kind: 'attempt', lessonKey: KEY, questionId: q, questionType: 'mcq', correct })); };
    answer('q1', false); answer('q1', true); answer('q2', true); answer('q2', false);
    expect(s.stats.latest[KEY]).toEqual({ q1: true, q2: false });
    expect(statsFromAttempts(s.attempts).latest).toEqual(s.stats.latest); // guests derive the same from their attempts
  });

  it('server results are used for accounts', () => {
    const st = fromServer({ attempts: [], stats: { total: 1, correct: 1, by_lesson: {}, latest: { [KEY]: { q9: true } } } });
    expect(st.stats.latest).toEqual({ [KEY]: { q9: true } });
  });
});
