/**
 * K-59 — simultaneous progress changes from several tabs must never be lost.
 *
 * "Two tabs" = two independent guest stores (separate IndexedDB connections) on the same database,
 * driven concurrently. fake-indexeddb schedules transactions as the IndexedDB spec requires.
 * A NEGATIVE CONTROL (a deliberately non-atomic read-then-write) runs under the same concurrency
 * and must lose updates — proving these tests can detect the bug, not just pass.
 * Real two-tab browser tests: e2e/k59.spec.js.
 */
import { describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createGuestStore, resetGuestStoreForTests } from './guestStore';
import {
  GUEST_KEY, applyOp, clearOutbox, emptyState, enqueueOp, makeOp, normalizeGuest, outboxKey, outboxOpPrefix, readOutbox, removeOp,
} from './progressModel';
import { AuthProvider } from './AuthContext';
import { ProgressProvider, useProgress } from './ProgressContext';
import { SaveStatusBanner } from '../components/SaveStatus';

const lessons = Array.from({ length: 40 }, (_, i) => `l${i}/x`);
const complete = (key) => makeOp({ kind: 'progress', key, status: 'completed' });
const visit = (key) => makeOp({ kind: 'visit', key });
const bookmarkFlip = (key) => makeOp({ kind: 'bookmark-toggle', key });   // decided inside the transaction
const answer = (key, i) => makeOp({ kind: 'attempt', lessonKey: key, questionId: `q${i}`, questionType: 'mcq', correct: i % 2 === 0 });
const reset = () => makeOp({ kind: 'reset' });
const lsKeys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
const tab = () => createGuestStore({ idb: globalThis.indexedDB, locks: null, session: null });
const twoTabs = () => [tab(), tab()];

/** Seeded pseudo-random numbers, so every run interleaves the same (reproducible) way. */
function jitter(seed = 59) {
  let x = seed;
  return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
}
/**
 * Runs several tabs' changes at the same time. Each change starts at a (seeded) random moment in
 * the next few milliseconds, so the tabs' reads and writes genuinely overlap — a non-atomic store
 * loses updates under this harness (checked by sabotaging the store; see the K-59 test report).
 */
function concurrently(groups, rand = jitter()) {
  return Promise.all(groups.flatMap(([store, ops]) => ops.map((op) => new Promise((resolve, reject) => {
    setTimeout(() => store.update(op).then(resolve, reject), Math.floor(rand() * 4));
  }))));
}
const simultaneously = (a, aOps, b, bOps) => concurrently([[a, aOps], [b, bOps]]);
/** Splits ops round-robin over n new tabs. */
const overTabs = (n, ops) => { const tabs = Array.from({ length: n }, tab); return [tabs, tabs.map((t, i) => [t, ops.filter((_, j) => j % n === i)])]; };

describe('K-59: the original race, reproduced', () => {
  it('NEGATIVE CONTROL: a non-atomic read-then-write (two separate transactions) loses updates', async () => {
    // What the old localStorage code effectively did: read, then write later from that read.
    const open = () => new Promise((resolve) => { const r = indexedDB.open('control', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => resolve(r.result); });
    const [db1, db2] = [await open(), await open()];
    const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    const nonAtomicIncrement = async (db) => {
      const v = (await req(db.transaction('s').objectStore('s').get('n'))) ?? 0;           // read…
      await req(db.transaction('s', 'readwrite').objectStore('s').put(v + 1, 'n'));        // …write later
    };
    await Promise.all(Array.from({ length: 100 }, (_, i) => nonAtomicIncrement(i % 2 ? db1 : db2)));
    const final = await req(db1.transaction('s').objectStore('s').get('n'));
    expect(final).toBeLessThan(100);                    // updates were lost: the detector works
  });

  it('a stale read in one tab overwrote another tab\'s change (the pre-K-59 mechanism)', () => {
    // Two tabs, each with its own copy of the stored value (as browsers keep per process):
    const stored = { value: JSON.stringify(emptyState()) };
    const tab1Copy = JSON.parse(stored.value);
    const tab2Copy = JSON.parse(stored.value);
    stored.value = JSON.stringify(applyOp(tab1Copy, complete('sorting/bubble-sort')));   // tab 1 saves
    stored.value = JSON.stringify(applyOp(tab2Copy, complete('sorting/merge-sort')));    // tab 2 saves from its stale copy
    expect(Object.keys(JSON.parse(stored.value).progress)).toEqual(['sorting/merge-sort']);   // bubble-sort lost
  });
});

describe('K-59: simultaneous guest changes from two tabs all survive', () => {
  it('completions: 40 lessons completed at the same time from four tabs — all 40 kept', async () => {
    const [tabs, groups] = overTabs(4, lessons.map(complete));
    await concurrently(groups);
    const final = await tabs[0].read();
    expect(Object.keys(final.progress).sort()).toEqual([...lessons].sort());
    expect(Object.values(final.progress).every((p) => p.status === 'completed')).toBe(true);
  });

  it('practice answers: 2 × 150 answers at once — every one counted (attempts and all-time stats)', async () => {
    const [a, b] = twoTabs();
    await simultaneously(a, Array.from({ length: 150 }, (_, i) => answer('t/a', i)), b, Array.from({ length: 150 }, (_, i) => answer('t/b', i)));
    const final = await b.read();
    // (4 tabs, below, too)
    expect(final.stats.total).toBe(300);
    expect(final.stats.byLesson['t/a'].total).toBe(150);
    expect(final.stats.byLesson['t/b'].total).toBe(150);
    expect(final.attempts).toHaveLength(300);
  });

  it('practice answers from four tabs at once — every one counted', async () => {
    const [tabs, groups] = overTabs(4, Array.from({ length: 200 }, (_, i) => answer(`f/${i % 4}`, i)));
    await concurrently(groups);
    const final = await tabs[1].read();
    expect(final.stats.total).toBe(200);
    expect([0, 1, 2, 3].map((t) => final.stats.byLesson[`f/${t}`].total)).toEqual([50, 50, 50, 50]);
  });

  it('bookmarks: toggles decided inside the transaction stay consistent (5 + 4 flips → on; 2 + 2 → off)', async () => {
    const [a, b] = twoTabs();
    await simultaneously(a, Array.from({ length: 5 }, () => bookmarkFlip('k/odd')), b, Array.from({ length: 4 }, () => bookmarkFlip('k/odd')));
    await simultaneously(a, [bookmarkFlip('k/even'), bookmarkFlip('k/even')], b, [bookmarkFlip('k/even'), bookmarkFlip('k/even')]);
    const final = await a.read();
    expect(Object.keys(final.bookmarks)).toEqual(['k/odd']);
  });

  it('mixed: completions, bookmarks, answers and visits from four tabs at once — nothing lost', async () => {
    const ops = lessons.flatMap((k, i) => [complete(k), bookmarkFlip(k), answer(k, i), visit(k)]);
    const [tabs, groups] = overTabs(4, ops);
    await concurrently(groups);
    const final = await tabs[2].read();
    expect(Object.keys(final.progress)).toHaveLength(40);
    expect(Object.values(final.progress).every((p) => p.status === 'completed')).toBe(true);   // a visit never downgrades
    expect(Object.keys(final.bookmarks)).toHaveLength(40);
    expect(final.stats.total).toBe(40);
    expect(final.activity.length).toBeGreaterThan(0);
  });

  it('a visit and a completion of the SAME lesson at the same time end as completed, in either order', async () => {
    for (const order of [0, 1]) {
      const [a, b] = twoTabs();
      await (order ? simultaneously(a, [complete('s/x')], b, [visit('s/x')]) : simultaneously(b, [visit('s/x')], a, [complete('s/x')]));
      expect((await a.read()).progress['s/x'].status).toBe('completed');
      await a.reset();
    }
  });

  it('reset in one tab while the other changes something: the result is one of the two serial orders', async () => {
    const [a, b] = twoTabs();
    await a.update(complete('before/reset'));
    await simultaneously(a, [reset()], b, [complete('during/reset')]);
    const keys = Object.keys((await a.read()).progress);
    expect([[], ['during/reset']]).toContainEqual(keys);   // never a mix (e.g. 'before/reset' surviving a reset)
  });
});

describe('K-59: snapshot, migration and sign-in merge', () => {
  it('existing guest progress (localStorage, any older version) is imported on the first change', async () => {
    localStorage.setItem(GUEST_KEY, JSON.stringify({ progress: { 'old/one': { status: 'completed', updatedAt: 'x' } }, bookmarks: { 'old/bm': 'x' }, attempts: [], activity: [] }));
    localStorage.setItem('visualcs_progress', JSON.stringify({ 'proto/lesson': true }));     // the prototype's format
    const [a] = twoTabs();
    await a.update(complete('new/one'));
    const final = await a.read();
    expect(Object.keys(final.progress).sort()).toEqual(['new/one', 'old/one', 'proto/lesson']);
    expect(final.bookmarks).toHaveProperty('old/bm');
    expect(localStorage.getItem('visualcs_progress')).toBeNull();
  });

  it('snapshots carry a revision; an older one never overwrites a newer one, and read() repairs a stale snapshot', async () => {
    const [a, b] = twoTabs();
    await a.update(complete('one/x'));
    await b.update(complete('two/x'));
    expect(JSON.parse(localStorage.getItem(GUEST_KEY)).rev).toBe(2);
    localStorage.setItem(GUEST_KEY, JSON.stringify({ ...normalizeGuest({}), rev: 1 }));   // a stale snapshot landed late
    await a.read();                                                                        // any tab reading repairs it
    const snap = JSON.parse(localStorage.getItem(GUEST_KEY));
    expect([snap.rev, Object.keys(snap.progress).sort()]).toEqual([2, ['one/x', 'two/x']]);
  });

  it('sign-in merge deletes guest data only if no tab changed it meanwhile', async () => {
    const [a, b] = twoTabs();
    await a.update(complete('g/1'));
    // Unchanged during upload → emptied, snapshot removed.
    let sent = null;
    await a.takeForSync(async (guest) => { sent = guest; return 'ok'; });
    expect(Object.keys(sent.progress)).toEqual(['g/1']);
    expect(localStorage.getItem(GUEST_KEY)).toBeNull();
    expect(Object.keys((await a.read()).progress)).toEqual([]);
    // Changed by another tab during upload → kept (merged again next time; the merge is idempotent).
    await a.update(complete('g/2'));
    await a.takeForSync(async () => { await b.update(complete('g/3')); return 'ok'; });
    expect(Object.keys((await a.read()).progress).sort()).toEqual(['g/2', 'g/3']);
  });
});

/** A minimal Web Locks stand-in (exclusive locks, ifAvailable) that lets a test "close" a lock's holder. */
function fakeLocks() {
  const held = new Set();
  const queues = new Map();
  const grant = (name) => {
    if (held.has(name)) return;
    const next = (queues.get(name) ?? []).shift();
    if (!next) return;
    held.add(name);
    // A real lock is released when the callback's promise settles (never, for lifetime locks).
    Promise.resolve(next.cb({ name })).then((v) => { held.delete(name); grant(name); next.resolve(v); }, next.reject);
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
    /** The tab holding `name` closes. */
    release(name) { held.delete(name); grant(name); },
    holds: (name) => held.has(name),
  };
}

/** An IndexedDB whose open() never finishes: a page that is unloaded before anything commits. */
const neverOpens = { open: () => ({}) };

describe('K-59: a change survives an immediate reload or tab close (write-ahead journal)', () => {
  it('reload: the change is journaled synchronously and the next page load commits it', async () => {
    const session = new Map();
    const sess = { getItem: (k) => session.get(k) ?? null, setItem: (k, v) => session.set(k, v) };
    const unloaded = createGuestStore({ idb: neverOpens, locks: null, session: sess });
    unloaded.update(bookmarkFlip('r/bookmarked'));                 // click… and the page reloads at once
    expect(lsKeys().some((k) => k.startsWith('vlp_guest_wal:'))).toBe(true);
    unloaded.dispose();
    const next = createGuestStore({ idb: globalThis.indexedDB, locks: null, session: sess });   // same tab, next page load
    expect(Object.keys((await next.read()).bookmarks)).toEqual(['r/bookmarked']);
    expect(lsKeys().filter((k) => k.startsWith('vlp_guest_wal:'))).toEqual([]);   // journal cleared
  });

  it('closed tab: another tab replays the journal only after the owner is gone (Web Locks)', async () => {
    const locks = fakeLocks();
    const closing = createGuestStore({ idb: neverOpens, locks });
    closing.update(complete('c/closed-tab'));
    const other = createGuestStore({ idb: globalThis.indexedDB, locks });
    expect(Object.keys((await other.read()).progress)).toEqual([]);          // owner still alive → not touched
    expect(lsKeys()).toContain(closing.journalKey);
    locks.release(`vlp-guest-wal:${closing.journalKey.slice('vlp_guest_wal:'.length)}`);   // the tab closes
    const later = createGuestStore({ idb: globalThis.indexedDB, locks });     // any page opened afterwards
    expect(Object.keys((await later.read()).progress)).toEqual(['c/closed-tab']);
  });

  it('a replayed change is never applied twice (crash between commit and journal clean-up)', async () => {
    const [a] = twoTabs();
    const op = answer('d/x', 1);
    await a.update(op);
    localStorage.setItem('vlp_guest_wal:crashed', JSON.stringify([op]));    // its journal entry survived a crash
    const session = { getItem: () => 'crashed', setItem: () => {} };
    const b = createGuestStore({ idb: globalThis.indexedDB, locks: null, session });
    const final = await b.read();
    expect(final.stats.total).toBe(1);
    expect(final.attempts).toHaveLength(1);
  });
});

describe('K-59: browsers without IndexedDB never fall back to the racy pattern', () => {
  it('Web Locks only: exactly one tab writes; another keeps changes in memory, says so, and saves them when it becomes the writer', async () => {
    const locks = fakeLocks();
    const a = createGuestStore({ idb: null, locks });
    const b = createGuestStore({ idb: null, locks });
    expect(await a.init()).toBe('single-writer');
    expect(await b.init()).toBe('single-writer');
    await new Promise((r) => setTimeout(r, 0));
    const ra = await a.update(complete('w/a'));
    const rb = await b.update(complete('w/b'));
    expect([ra.persisted, rb.persisted, rb.reason]).toEqual([true, false, 'other-tab']);
    expect(Object.keys(JSON.parse(localStorage.getItem(GUEST_KEY)).progress)).toEqual(['w/a']);   // b wrote nothing
    const promoted = new Promise((resolve) => b.subscribe((ev) => ev.type === 'writer' && resolve(ev)));
    locks.release('vlp-guest-writer');                                                            // tab a closes
    const ev = await promoted;
    expect(ev.persisted).toBe(true);
    expect(Object.keys(JSON.parse(localStorage.getItem(GUEST_KEY)).progress).sort()).toEqual(['w/a', 'w/b']);
    expect((await b.update(complete('w/c'))).persisted).toBe(true);
  });

  it('no IndexedDB and no Web Locks: nothing is persisted and the reason is "unsupported"', async () => {
    const s = createGuestStore({ idb: null, locks: null });
    expect(await s.init()).toBe('memory');
    const r = await s.update(complete('m/x'));
    expect([r.persisted, r.reason, Object.keys(r.state.progress)]).toEqual([false, 'unsupported', ['m/x']]);
    expect(localStorage.getItem(GUEST_KEY)).toBeNull();
  });

  it('IndexedDB that refuses to open is not used (then Web Locks decide)', async () => {
    const broken = { open() { const r = {}; setTimeout(() => { r.error = new Error('denied'); r.onerror?.(); }); return r; } };
    expect(await createGuestStore({ idb: broken, locks: fakeLocks() }).init()).toBe('single-writer');
    expect(await createGuestStore({ idb: broken, locks: null }).init()).toBe('memory');
  });

  it('the student is told why changes are not saved', async () => {
    resetGuestStoreForTests({ idb: null, locks: null });
    let ctx;
    function Grab() { ctx = useProgress(); return null; }
    render(<MemoryRouter><AuthProvider><ProgressProvider><SaveStatusBanner /><Grab /></ProgressProvider></AuthProvider></MemoryRouter>);
    await waitFor(() => expect(ctx).toBeTruthy());
    await act(async () => { ctx.setStatus('sorting/bubble-sort', 'completed'); });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/no safe way to save guest progress/));
    expect(ctx.isCompleted('sorting/bubble-sort')).toBe(true);   // kept for this tab
  });
});

describe('K-59: the signed-in outbox (same root cause) keeps every unsent change', () => {
  it('two tabs adding changes at the same time: all kept, in order; removing one never touches the others', () => {
    const tab1 = Array.from({ length: 30 }, (_, i) => makeOp({ kind: 'attempt', lessonKey: 'o/a', questionId: `a${i}`, questionType: 'mcq', correct: true }));
    const tab2 = Array.from({ length: 30 }, (_, i) => makeOp({ kind: 'attempt', lessonKey: 'o/b', questionId: `b${i}`, questionType: 'mcq', correct: true }));
    // Interleave writes exactly as two tabs would (each tab only writes its own op's key).
    tab1.forEach((op, i) => { enqueueOp(7, op); enqueueOp(7, tab2[i]); });
    const ops = readOutbox(7);
    expect(ops).toHaveLength(60);
    expect(ops.filter((o) => o.lessonKey === 'o/a').map((o) => o.questionId)).toEqual(tab1.map((o) => o.questionId));   // per-tab order kept
    removeOp(7, tab1[0].id);
    expect(readOutbox(7)).toHaveLength(59);
    // Every op has its own key: there is no shared value to read-modify-write.
    let own = 0;
    for (let i = 0; i < localStorage.length; i += 1) if (localStorage.key(i).startsWith(outboxOpPrefix(7))) own += 1;
    expect(own).toBe(59);
  });

  it('a stale read in another tab cannot drop an op (no shared value): the pre-K-59 array could', () => {
    const op1 = makeOp({ kind: 'progress', key: 'p/1', status: 'completed' });
    const op2 = makeOp({ kind: 'progress', key: 'p/2', status: 'completed' });
    // Old format: tab 2 rewrites the array from its stale copy → op1 vanishes.
    const staleArray = [];
    localStorage.setItem(outboxKey(8), JSON.stringify([op1]));               // tab 1
    localStorage.setItem(outboxKey(8), JSON.stringify([...staleArray, op2])); // tab 2 (stale)
    // New format, same interleaving: each op is a separate key — nothing to overwrite.
    clearOutbox(8);
    enqueueOp(8, op1);
    enqueueOp(8, op2);
    expect(readOutbox(8).map((o) => o.key)).toEqual(['p/1', 'p/2']);
  });

  it('migrates an outbox saved in the old single-array format, idempotently', () => {
    const ops = [makeOp({ kind: 'progress', key: 'm/1', status: 'completed' }), makeOp({ kind: 'bookmark', key: 'm/2', on: true })];
    localStorage.setItem(outboxKey(9), JSON.stringify(ops));
    expect(readOutbox(9).map((o) => o.id)).toEqual(ops.map((o) => o.id));
    expect(localStorage.getItem(outboxKey(9))).toBeNull();
    expect(readOutbox(9)).toHaveLength(2);   // reading again changes nothing
  });

  it('coalescing keeps only the newest change per lesson and kind; ops made in the same millisecond keep their order', () => {
    const first = makeOp({ kind: 'progress', key: 'c/1', status: 'in_progress' });
    const second = { ...makeOp({ kind: 'progress', key: 'c/1', status: 'completed' }), createdAt: first.createdAt };   // same ms
    enqueueOp(10, first);
    enqueueOp(10, second);
    expect(readOutbox(10).map((o) => o.status)).toEqual(['completed']);
    const x = makeOp({ kind: 'attempt', lessonKey: 'c/2', questionId: 'x', questionType: 'mcq', correct: true });
    const y = { ...makeOp({ kind: 'attempt', lessonKey: 'c/2', questionId: 'y', questionType: 'mcq', correct: true }), createdAt: x.createdAt };
    enqueueOp(10, x); enqueueOp(10, y);
    expect(readOutbox(10).filter((o) => o.kind === 'attempt').map((o) => o.questionId)).toEqual(['x', 'y']);
  });
});
