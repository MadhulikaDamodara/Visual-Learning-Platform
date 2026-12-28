/**
 * K-59 audit — fault injection and edge cases (SIMULATED: jsdom + fake-indexeddb, a
 * spec-conformant in-memory IndexedDB; real-browser counterparts are in e2e/k59-audit.spec.js).
 *
 * A1 replay never double-applies, however many changes happened since (watermark, not a capped list)
 * A2 a failed/aborted commit is retried in order, the UI says "not saved" meanwhile
 * A3 a closed connection is reopened
 * A4 an IndexedDB open that is "blocked" still succeeds (no fallback)
 * A5 open pages replay journals of tabs that closed meanwhile
 * A6 the UI never says "saved" before the change is durable
 * O1 two tabs never send the same outbox change twice / out of order (Web Locks)
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { IDBDatabase, IDBObjectStore } from 'fake-indexeddb';
import { createGuestStore, resetGuestStoreForTests } from './guestStore';
import { makeOp } from './progressModel';
import { AuthProvider, useAuth } from './AuthContext';
import { ProgressProvider, useProgress } from './ProgressContext';
import { LessonSaveIndicator, SaveStatusBanner } from '../components/SaveStatus';

const KEY = 'sorting/bubble-sort';
const toggle = (key) => makeOp({ kind: 'bookmark-toggle', key });
const complete = (key, status = 'completed') => makeOp({ kind: 'progress', key, status });
const noLocks = { locks: null, session: null, recoverEveryMs: 0 };
const lsKeys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));

/** A minimal Web Locks stand-in (exclusive, ifAvailable) whose holders a test can "close". */
function fakeLocks() {
  const held = new Set();
  const queues = new Map();
  const grant = (name) => {
    if (held.has(name)) return;
    const next = (queues.get(name) ?? []).shift();
    if (!next) return;
    held.add(name);
    Promise.resolve().then(() => next.cb({ name })).then((v) => { held.delete(name); grant(name); next.resolve(v); }, (e) => { held.delete(name); grant(name); next.reject(e); });
  };
  return {
    request(name, opts, cb) {
      const callback = typeof opts === 'function' ? opts : cb;
      const options = typeof opts === 'function' ? {} : opts;
      return new Promise((resolve, reject) => {
        if (options.ifAvailable && held.has(name)) { Promise.resolve(callback(null)).then(resolve, reject); return; }
        queues.set(name, [...(queues.get(name) ?? []), { cb: callback, resolve, reject }]);
        grant(name);
      });
    },
    release(name) { held.delete(name); grant(name); },
  };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('A1: a replay never applies a change twice', () => {
  it('even after more than 1,000 later changes (bookmark toggle = not idempotent)', async () => {
    const a = createGuestStore({ idb: globalThis.indexedDB, ...noLocks });
    const pending = a.update(toggle('w/x'));
    const journaled = localStorage.getItem(a.journalKey);
    await pending;
    // Crash between commit and journal clean-up: the page's journal key is still there.
    localStorage.setItem(a.journalKey, journaled);
    a.dispose();
    const c = createGuestStore({ idb: globalThis.indexedDB, ...noLocks });
    for (let i = 0; i < 1100; i += 1) await c.update(complete(`l/${i}`));
    const aId = a.journalKey.slice('vlp_guest_wal:'.length);
    const b = createGuestStore({ idb: globalThis.indexedDB, locks: null, session: { getItem: () => aId, setItem: () => {} }, recoverEveryMs: 0 });
    const final = await b.read();
    expect(final.bookmarks).toHaveProperty('w/x');                // toggled once, not flipped back by the replay
    expect(lsKeys()).not.toContain(a.journalKey);                 // replayed and cleaned up
  });

  it('replays an UNapplied change exactly once, in journal order', async () => {
    const neverOpens = { open: () => ({}) };
    const session = new Map();
    const sess = { getItem: (k) => session.get(k) ?? null, setItem: (k, v) => session.set(k, v) };
    const crashed = createGuestStore({ idb: neverOpens, locks: null, session: sess, recoverEveryMs: 0 });
    crashed.update(complete('o/1'));
    crashed.update(complete('o/1', 'in_progress'));               // order matters: last action = in_progress
    crashed.update(toggle('o/1'));
    crashed.dispose();
    const next = createGuestStore({ idb: globalThis.indexedDB, locks: null, session: sess, recoverEveryMs: 0 });
    const s = await next.read();
    expect([s.progress['o/1'].status, Boolean(s.bookmarks['o/1'])]).toEqual(['in_progress', true]);
    const again = createGuestStore({ idb: globalThis.indexedDB, locks: null, session: sess, recoverEveryMs: 0 });
    expect(Boolean((await again.read()).bookmarks['o/1'])).toBe(true);   // nothing left to replay twice
  });

  it('watermarks of finished journals are pruned (the record does not grow per page load)', async () => {
    for (let i = 0; i < 5; i += 1) {
      const s = createGuestStore({ idb: globalThis.indexedDB, ...noLocks });
      await s.update(complete(`p/${i}`));
      s.dispose();
    }
    const last = createGuestStore({ idb: globalThis.indexedDB, ...noLocks });
    await last.init();
    const rec = await new Promise((resolve) => {
      const r = indexedDB.open('vlp-progress', 1);
      r.onsuccess = () => { const g = r.result.transaction('guest').objectStore('guest').get('state'); g.onsuccess = () => resolve(g.result); };
    });
    expect(Object.keys(rec.wal)).toHaveLength(0);                 // all five journals are finished and gone
    expect(Object.keys(rec.state.progress)).toHaveLength(5);
  });
});

describe('A2/A3: failed commits are retried in order; a closed connection is reopened', () => {
  it('two aborted transactions, then success: order kept, status "not saved" then cleared', async () => {
    const realPut = IDBObjectStore.prototype.put;
    let aborts = 2;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function put(...args) {
      const req = realPut.apply(this, args);
      if (aborts > 0) { aborts -= 1; this.transaction.abort(); }    // fault: the transaction is aborted
      return req;
    });
    const s = createGuestStore({ idb: globalThis.indexedDB, ...noLocks, retryDelays: [5, 5, 5] });
    const events = [];
    s.subscribe((e) => events.push(e));
    const first = s.update(complete('r/1'));
    const second = s.update(complete('r/1', 'in_progress'));    // must not overtake the failing one
    const [r1, r2] = await Promise.all([first, second]);
    expect([r1.persisted, r2.persisted]).toEqual([true, true]);
    expect((await s.read()).progress['r/1'].status).toBe('in_progress');
    expect(events.filter((e) => e.type === 'status').map((e) => e.reason)).toEqual(['storage', null]);
    expect(lsKeys().filter((k) => k.startsWith('vlp_guest_wal:'))).toEqual([]);   // journal cleaned after commit
  });

  it('a connection closed by the browser is reopened and the change commits', async () => {
    const s = createGuestStore({ idb: globalThis.indexedDB, ...noLocks, retryDelays: [5] });
    await s.update(complete('c/1'));
    const realTx = IDBDatabase.prototype.transaction;
    let failures = 1;
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function transaction(...args) {
      if (failures > 0) { failures -= 1; const e = new Error('The database connection is closing.'); e.name = 'InvalidStateError'; throw e; }
      return realTx.apply(this, args);
    });
    expect((await s.update(complete('c/2'))).persisted).toBe(true);
    expect(Object.keys((await s.read()).progress).sort()).toEqual(['c/1', 'c/2']);
  });

  it('the banner says "not saved" while a commit keeps failing, and clears when it succeeds', async () => {
    const realPut = IDBObjectStore.prototype.put;
    let aborts = 3;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function put(...args) {
      const req = realPut.apply(this, args);
      if (aborts > 0) { aborts -= 1; this.transaction.abort(); }
      return req;
    });
    resetGuestStoreForTests({ idb: globalThis.indexedDB, ...noLocks, retryDelays: [80, 80, 80] });
    let ctx;
    function Grab() { ctx = useProgress(); return null; }
    render(<MemoryRouter><AuthProvider><ProgressProvider><SaveStatusBanner /><Grab /></ProgressProvider></AuthProvider></MemoryRouter>);
    await waitFor(() => expect(ctx).toBeTruthy());
    await act(async () => { ctx.setStatus(KEY, 'completed'); });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/not allowing websites to store data/));
    expect(ctx.isCompleted(KEY)).toBe(true);                       // still shown
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull(), { timeout: 3000 });
    await waitFor(() => expect(JSON.parse(localStorage.getItem('vlp_guest_v1')).progress[KEY].status).toBe('completed'));
  });
});

describe('A7: a change made before the login check finishes stays on screen while it is saved', () => {
  afterEach(() => { delete globalThis.fetch; });

  it('slow /api/auth/me + a failing commit: the change never disappears, then is saved', async () => {
    let releaseAuth;
    const authGate = new Promise((r) => { releaseAuth = r; });
    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).endsWith('/auth/me')) { await authGate; return { ok: true, status: 200, statusText: '200', text: async () => JSON.stringify({ user: null }) }; }
      throw new TypeError('Failed to fetch');
    });
    const realPut = IDBObjectStore.prototype.put;
    let aborts = 2;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function put(...args) {
      const req = realPut.apply(this, args);
      if (aborts > 0) { aborts -= 1; this.transaction.abort(); }
      return req;
    });
    resetGuestStoreForTests({ idb: globalThis.indexedDB, ...noLocks, retryDelays: [150, 150] });
    let ctx; let auth;
    function Grab() { ctx = useProgress(); auth = useAuth(); return null; }
    render(<MemoryRouter><AuthProvider><ProgressProvider><Grab /></ProgressProvider></AuthProvider></MemoryRouter>);
    await waitFor(() => expect(ctx).toBeTruthy());
    expect(auth.status).not.toBe('ready');
    await act(async () => { ctx.setStatus(KEY, 'completed'); });        // before the login check returns
    await new Promise((r) => setTimeout(r, 30));                          // the first commit has failed by now
    await act(async () => { releaseAuth(); });                            // the app now switches to guest mode
    await waitFor(() => expect(auth.status).toBe('ready'));
    expect(ctx.isCompleted(KEY)).toBe(true);                              // still on screen while retrying
    await waitFor(() => expect(JSON.parse(localStorage.getItem('vlp_guest_v1') ?? '{}').progress?.[KEY]?.status).toBe('completed'), { timeout: 3000 });
    expect(ctx.isCompleted(KEY)).toBe(true);
  });

  it('snapshot() never applies a change twice (the snapshot records what it already contains)', async () => {
    const s = createGuestStore({ idb: globalThis.indexedDB, ...noLocks });
    const p = s.update(toggle('n/1'));
    const journaled = localStorage.getItem(s.journalKey);
    await p;
    // The moment between commit (snapshot already contains it) and journal clean-up:
    localStorage.setItem(s.journalKey, journaled);
    expect(JSON.parse(localStorage.getItem('vlp_guest_v1')).bookmarks).toHaveProperty('n/1');
    expect(Boolean(s.snapshot().bookmarks['n/1'])).toBe(true);     // not toggled a second time
  });
});

describe('A8: signing in never waits forever for failing guest storage', () => {
  it('commits keep failing: the merge goes ahead after a bounded wait and includes the pending change', async () => {
    const realPut = IDBObjectStore.prototype.put;
    const s = createGuestStore({ idb: globalThis.indexedDB, ...noLocks, retryDelays: [20], syncWaitMs: 150 });
    await s.update(complete('m/committed'));
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function put(...args) {
      const req = realPut.apply(this, args); this.transaction.abort(); return req;   // every later commit fails
    });
    s.update(complete('m/pending'));
    const started = Date.now();
    let sent = null;
    await s.takeForSync(async (guest) => { sent = guest; return 'ok'; });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(Object.keys(sent.progress).sort()).toEqual(['m/committed', 'm/pending']);
    s.dispose();                                                     // stop the retry loop
  });
});

describe('A4: "blocked" while opening is not a failure', () => {
  it('waits for the open to complete instead of falling back', async () => {
    const base = globalThis.indexedDB;
    const blocking = {
      open(name, version) {
        const req = {};
        const real = base.open(name, version);
        real.onupgradeneeded = (e) => { req.result = real.result; req.onupgradeneeded?.(e); };
        real.onerror = () => { req.error = real.error; req.onerror?.(); };
        real.onsuccess = () => {
          req.onblocked?.();                                        // fault: "blocked" fires first
          setTimeout(() => { req.result = real.result; req.onsuccess?.(); }, 20);
        };
        return req;
      },
    };
    const s = createGuestStore({ idb: blocking, ...noLocks });
    expect(await s.init()).toBe('idb');
    expect((await s.update(complete('b/1'))).persisted).toBe(true);
  });
});

describe('A5: open pages replay journals of tabs that closed meanwhile', () => {
  it('within the recovery interval, and the page is told to refresh', async () => {
    const locks = fakeLocks();
    const live = createGuestStore({ idb: globalThis.indexedDB, locks, session: null, recoverEveryMs: 30 });
    await live.init();
    const replayed = new Promise((resolve) => live.subscribe((e) => e.type === 'replayed' && resolve(e)));
    const closing = createGuestStore({ idb: { open: () => ({}) }, locks, session: null, recoverEveryMs: 0 });
    closing.update(toggle('z/closed'));
    await new Promise((r) => setTimeout(r, 80));
    expect((await live.read()).bookmarks).not.toHaveProperty('z/closed');      // owner alive: untouched
    locks.release(`vlp-guest-wal:${closing.journalKey.slice('vlp_guest_wal:'.length)}`);   // that tab closes
    expect((await replayed).count).toBe(1);
    expect((await live.read()).bookmarks).toHaveProperty('z/closed');
    live.dispose();
  });
});

describe('A6: never "saved" before the change is durable', () => {
  it('journal write refused → "Saving…" until the commit lands, then "Saved in this browser"', async () => {
    const realSet = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
      if (String(k).startsWith('vlp_guest_wal:')) throw new Error('QuotaExceededError');   // fault: journal not written
      return realSet(k, v);
    });
    const base = globalThis.indexedDB;
    const slow = { open: (n, v) => { const req = {}; setTimeout(() => { const r = base.open(n, v); r.onupgradeneeded = (e) => { req.result = r.result; req.onupgradeneeded?.(e); }; r.onsuccess = () => { req.result = r.result; req.onsuccess?.(); }; }, 150); return req; } };
    resetGuestStoreForTests({ idb: slow, ...noLocks });
    let ctx;
    function Grab() { ctx = useProgress(); return null; }
    render(<MemoryRouter><AuthProvider><ProgressProvider><LessonSaveIndicator lessonKey={KEY} /><Grab /></ProgressProvider></AuthProvider></MemoryRouter>);
    await waitFor(() => expect(ctx).toBeTruthy());
    await act(async () => { ctx.setStatus(KEY, 'completed'); });
    expect(screen.getByRole('status')).toHaveTextContent('Saving…');
    expect(screen.getByRole('status')).not.toHaveTextContent('Saved');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved in this browser'), { timeout: 3000 });
  });

  it('normal case: journaled synchronously → durable at once', () => {
    const s = createGuestStore({ idb: globalThis.indexedDB, ...noLocks });
    const p = s.update(complete('d/1'));
    expect(p.journaled).toBe(true);
    expect(JSON.parse(localStorage.getItem(s.journalKey))[0]).toMatchObject({ kind: 'progress', key: 'd/1', jseq: 1 });
    return p;
  });
});

// ── O1: two signed-in tabs and one shared outbox ────────────────────────────
const USER = { id: 7, email: 'ada@example.com', display_name: 'Ada', created_at: '2026-01-01T00:00:00Z' };
function delayedServer() {
  const s = { progress: {}, bookmarks: new Set(), puts: [], delays: [] };
  const json = (status, body) => ({ ok: status < 400, status, statusText: String(status), text: async () => JSON.stringify(body) });
  s.fetch = vi.fn(async (url, init = {}) => {
    const path = url.replace(/^\/api/, '');
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : undefined;
    if (path === '/auth/me') return json(200, { user: USER });
    if (path === '/me/state' || path === '/me/sync') {
      return json(200, { progress: Object.entries(s.progress).map(([lesson_key, status]) => ({ lesson_key, status, updated_at: 'x' })), bookmarks: [...s.bookmarks].map((k) => ({ lesson_key: k, created_at: 'x' })), attempts: [], activity: [], stats: { total: 0, correct: 0, by_lesson: {}, latest: {} } });
    }
    // Writes take effect when the (delayed) request reaches the server, as on a real network.
    await new Promise((r) => setTimeout(r, s.delays.shift() ?? 5));
    if (path.startsWith('/me/progress/')) { s.puts.push(body.status); s.progress[path.slice(13)] = body.status; }
    if (path.startsWith('/me/bookmarks/')) { if (method === 'DELETE') s.bookmarks.delete(path.slice(14)); else s.bookmarks.add(path.slice(14)); }
    return json(200, { ok: true });
  });
  return s;
}

async function twoSignedInTabs() {
  const tabs = [{}, {}];
  function Grab({ t }) { t.ctx = useProgress(); t.auth = useAuth(); return null; }
  render(<>{tabs.map((t, i) => <MemoryRouter key={i}><AuthProvider><ProgressProvider><Grab t={t} /></ProgressProvider></AuthProvider></MemoryRouter>)}</>);
  await waitFor(() => tabs.forEach((t) => expect(t.ctx?.isGuest).toBe(false)));
  await waitFor(() => tabs.forEach((t) => expect(t.ctx.loading).toBe(false)));
  return tabs;
}

/** Tab A completes then un-completes; tab B's own flush starts while A's first request is in flight. */
async function staleResendScenario(server) {
  const [a, b] = await twoSignedInTabs();
  server.delays = [60, 200, 10, 10, 10, 10];                    // A's PUT 60 ms; a duplicate by B would take 200 ms
  await act(async () => { a.ctx.setStatus(KEY, 'completed'); });
  await new Promise((r) => setTimeout(r, 10));
  await act(async () => { b.ctx.toggleBookmark('graphs/bfs'); });  // B flushes the SHARED outbox now
  await new Promise((r) => setTimeout(r, 80));
  await act(async () => { a.ctx.setStatus(KEY, 'in_progress'); });  // the student's last action
  await new Promise((r) => setTimeout(r, 500));
  return { a, b };
}

describe('O1: the signed-in outbox is sent by one tab at a time', () => {
  afterEach(() => { delete globalThis.fetch; delete navigator.locks; });

  it('with Web Locks: no change is sent twice, and the server ends with the last action', async () => {
    const server = delayedServer();
    globalThis.fetch = server.fetch;
    Object.defineProperty(navigator, 'locks', { value: fakeLocks(), configurable: true });
    await staleResendScenario(server);
    expect(server.progress[KEY]).toBe('in_progress');
    expect(server.puts).toEqual(['completed', 'in_progress']);   // each change exactly once, in order
    expect(server.bookmarks.has('graphs/bfs')).toBe(true);
  });

  it('NEGATIVE CONTROL — without Web Locks the old behaviour can re-send an older change last', async () => {
    const server = delayedServer();
    globalThis.fetch = server.fetch;
    await staleResendScenario(server);
    // Documents the remaining limitation in browsers without Web Locks (K-64): the duplicate arrives last.
    expect(server.puts.filter((p) => p === 'completed').length).toBeGreaterThan(1);
    expect(server.progress[KEY]).toBe('completed');
  });
});
