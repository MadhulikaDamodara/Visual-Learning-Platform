/**
 * Guest progress storage that is safe with several tabs open (K-59).
 *
 * The problem: guest progress used to be ONE localStorage value updated by read-modify-write.
 * Browsers keep a per-process copy of localStorage and sync it between tabs asynchronously, so
 * two tabs saving at almost the same moment could each read an old value and the later write
 * silently dropped the other tab's change. (Measured in Chromium: two tabs × 300 updates lost
 * 22–31 % of them.) Read-modify-write on localStorage is not atomic, with or without locks.
 *
 * The fix — three tiers, chosen once per page, never silently falling back to the racy pattern:
 *
 *  'idb'            IndexedDB is the authoritative store. Every change is ONE readwrite
 *                   transaction (read → apply → write). The spec runs overlapping readwrite
 *                   transactions one at a time across all tabs, and each sees committed data,
 *                   so no change can be lost between tabs.
 *                   Durability: a transaction still running when the page unloads is aborted, so
 *                   every change is FIRST written synchronously to this page load's own journal
 *                   (a localStorage key no other page writes — no shared read-modify-write). The
 *                   entry is removed after commit. Journals left by pages that are gone (reload,
 *                   closed tab, crash) are replayed by the next page; the record keeps the ids of
 *                   applied changes, so a replay never applies a change twice.
 *                   A revision-stamped SNAPSHOT is written to localStorage (GUEST_KEY) after each
 *                   commit: instant first paint + the `storage` event other tabs listen to. It is
 *                   never the base of a write.
 *  'single-writer'  No IndexedDB, but Web Locks: one tab holds an exclusive lifetime lock and is
 *                   the ONLY tab that writes the localStorage value (synchronously, as before).
 *                   Other tabs keep their changes in memory, say so, and save them when they
 *                   become the writer.
 *  'memory'         Neither exists: nothing is persisted, and the student is told.
 *
 * Changes are DATA (ops), not functions, so they can be journaled and replayed:
 * progress / bookmark / attempt / visit (as in progressModel) plus 'bookmark-toggle' (decided
 * inside the transaction from the committed value) and 'reset'.
 */
import {
  GUEST_KEY, applyOp, emptyState, isEmptyState, loadGuestState, newId, normalizeGuest, readJson, removeKey, writeGuestSnapshot, writeJson,
} from './progressModel';

const DB_NAME = 'vlp-progress';
const STORE = 'guest';
const RECORD = 'state';
const WRITER_LOCK = 'vlp-guest-writer';
export const JOURNAL_PREFIX = 'vlp_guest_wal:';
const JOURNAL_LOCK = (id) => `vlp-guest-wal:${id}`;
const SESSION_JOURNAL = 'vlp_guest_wal_id';
const APPLIED_KEEP = 1000;   // ids of recently applied changes kept for idempotent replay

/** Applies one guest change (an op) to a state. */
export function applyGuestOp(state, op) {
  if (op.kind === 'reset') return emptyState();
  if (op.kind === 'bookmark-toggle') return applyOp(state, { ...op, kind: 'bookmark', on: !state.bookmarks[op.key] });
  return applyOp(state, op);
}

const reqDone = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });

function storageKeys() {
  try {
    const ls = globalThis.localStorage;
    const keys = [];
    for (let i = 0; i < ls.length; i += 1) keys.push(ls.key(i));
    return keys.filter(Boolean);
  } catch { return []; }
}

export function createGuestStore({ idb = globalThis.indexedDB, locks = globalThis.navigator?.locks, session = globalThis.sessionStorage } = {}) {
  let tierPromise = null;
  let tier = null;
  let dbPromise = null;
  let isWriter = false;
  let memoryState = null;
  let pending = [];                 // single-writer: ops made while not the writer, in order
  let disposed = false;             // a replaced store (tests) must not write any more
  let last = Promise.resolve();     // this page's changes, in order
  const listeners = new Set();
  const emit = (event) => listeners.forEach((fn) => fn(event));

  // ── This page load's journal (only this page writes this key) ──
  const journalId = newId();
  const journalKey = `${JOURNAL_PREFIX}${journalId}`;
  const useJournal = Boolean(idb?.open);
  const journal = () => { const j = readJson(journalKey, []); return Array.isArray(j) ? j : []; };
  const journalAdd = (op) => { if (useJournal && !disposed) writeJson(journalKey, [...journal(), op]); };
  const journalDone = (id) => {
    if (!useJournal || disposed) return;
    const rest = journal().filter((o) => o.id !== id);
    if (rest.length) writeJson(journalKey, rest); else removeKey(journalKey);
  };
  // Claimed synchronously at creation, before this page can journal anything:
  //  - the journal lock, held for the page's lifetime, so no other tab treats this journal as abandoned;
  //  - (no Web Locks) the tab-scoped record of the previous page load, whose journal is known to be abandoned.
  let previousJournal = null;
  if (useJournal) {
    if (locks?.request) locks.request(JOURNAL_LOCK(journalId), () => new Promise(() => {})).catch(() => {});
    try { previousJournal = session?.getItem?.(SESSION_JOURNAL) ?? null; session?.setItem?.(SESSION_JOURNAL, journalId); } catch { /* ignore */ }
  }

  function openDb() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = idb.open(DB_NAME, 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => { db.close(); dbPromise = null; };
          resolve(db);
        };
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('IndexedDB is blocked'));
      });
      dbPromise.catch(() => { dbPromise = null; });
    }
    return dbPromise;
  }

  /** Writes the snapshot unless a newer revision is already there (snapshots may arrive out of order). */
  function writeSnapshot(state, rev) {
    if (disposed) return true;
    const current = readJson(GUEST_KEY, null);
    if (current && typeof current.rev === 'number' && current.rev >= rev) return true;
    return writeGuestSnapshot({ ...state, rev });
  }

  async function idbGet() {
    const db = await openDb();
    const rec = await reqDone(db.transaction(STORE, 'readonly').objectStore(STORE).get(RECORD));
    return rec ? { state: normalizeGuest(rec.state), rev: rec.rev, applied: rec.applied ?? [] } : null;
  }

  /** ONE atomic transaction: read the committed value, apply the op (once), write. */
  async function idbCommit(op) {
    const db = await openDb();
    const out = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      let result = null;
      const get = store.get(RECORD);
      get.onsuccess = () => {
        const rec = get.result;
        // First change ever in this browser: import the existing snapshot (and prototype data).
        const base = rec ? normalizeGuest(rec.state) : loadGuestState();
        const applied = rec?.applied ?? [];
        if (applied.includes(op.id)) { result = { state: base, rev: rec.rev }; return; }   // replay of an applied change
        const next = applyGuestOp(base, op);
        result = { state: next, rev: (rec?.rev ?? 0) + 1 };
        store.put({ state: next, rev: result.rev, applied: [...applied, op.id].slice(-APPLIED_KEEP) }, RECORD);
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    });
    writeSnapshot(out.state, out.rev);
    return out;
  }

  /** Replays journals of page loads that are gone (their journal lock is free). */
  async function recoverJournals() {
    const others = storageKeys().filter((k) => k.startsWith(JOURNAL_PREFIX) && k !== journalKey);
    const replay = async (key) => {
      const ops = readJson(key, []);
      for (const op of Array.isArray(ops) ? ops : []) if (op?.id && op?.kind) await idbCommit(op);
      removeKey(key);
    };
    if (locks?.request) {
      for (const key of others) {
        const id = key.slice(JOURNAL_PREFIX.length);
        // ifAvailable: granted only if no live page owns that journal.
        await locks.request(JOURNAL_LOCK(id), { ifAvailable: true }, async (lock) => { if (lock) await replay(key); }).catch(() => {});
      }
    } else if (previousJournal && others.includes(`${JOURNAL_PREFIX}${previousJournal}`)) {
      // No Web Locks: only this tab's previous page load is known to be gone (e.g. a reload).
      await replay(`${JOURNAL_PREFIX}${previousJournal}`);
    }
  }

  function becomeWriter() {
    locks.request(WRITER_LOCK, { mode: 'exclusive' }, () => new Promise(() => {
      isWriter = true;
      const ops = pending; pending = [];
      let next = loadGuestState();
      for (const op of ops) next = applyGuestOp(next, op);
      const persisted = ops.length ? writeGuestSnapshot(next) : true;
      memoryState = null;
      emit({ type: 'writer', state: next, persisted });
    })).catch(() => {});
  }

  /** Decides the tier once and, for IndexedDB, replays left-over journals. */
  function init() {
    if (!tierPromise) {
      tierPromise = (async () => {
        if (idb?.open) {
          try {
            await openDb();
            await recoverJournals().catch(() => {});
            return 'idb';
          } catch { /* e.g. storage disabled: try the next tier */ }
        }
        if (locks?.request) { becomeWriter(); return 'single-writer'; }
        return 'memory';
      })().then((t) => { tier = t; if (t !== 'idb') removeKey(journalKey); return t; });
    }
    return tierPromise;
  }

  async function commit(op) {
    const t = await init();
    if (t === 'idb') {
      try {
        const { state } = await idbCommit(op);
        journalDone(op.id);
        return { state, persisted: true, reason: null };
      } catch {
        // Not committed (the journal entry stays and is replayed later). Keep it on screen, say so.
        memoryState = applyGuestOp(memoryState ?? loadGuestState(), op);
        return { state: memoryState, persisted: false, reason: 'storage' };
      }
    }
    if (t === 'single-writer' && isWriter) {
      const next = applyGuestOp(loadGuestState(), op);   // the only tab that writes this value
      const persisted = writeGuestSnapshot(next);
      return { state: next, persisted, reason: persisted ? null : 'storage' };
    }
    memoryState = applyGuestOp(memoryState ?? loadGuestState(), op);
    if (t === 'single-writer') { pending.push(op); return { state: memoryState, persisted: false, reason: 'other-tab' }; }
    return { state: memoryState, persisted: false, reason: 'unsupported' };
  }

  return {
    /** For tests and diagnostics. */
    tier: () => tier,
    journalKey,
    dispose() { disposed = true; listeners.clear(); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    init,

    /** Instant, synchronous best guess (the snapshot) — corrected by read(). */
    snapshot() { return memoryState ?? loadGuestState(); },

    /** The authoritative guest state (after replaying left-over journals). Repairs a stale snapshot. */
    async read() {
      const t = await init();
      await last;
      if (t === 'idb') {
        const rec = await idbGet();
        if (!rec) return loadGuestState();
        writeSnapshot(rec.state, rec.rev);
        return rec.state;
      }
      return memoryState ?? loadGuestState();
    },

    /**
     * Applies one change, atomically with respect to every other tab. The change is journaled
     * synchronously before this returns, so it survives an immediate reload or close.
     * Resolves { state, persisted, reason } — reason: null | 'other-tab' | 'unsupported' | 'storage'.
     */
    update(op) {
      const change = op.id ? op : { ...op, id: newId() };
      journalAdd(change);
      const p = last.then(() => commit(change));
      last = p.catch(() => {});
      return p;
    },

    /**
     * Sign-in merge: waits for this page's own changes, hands the guest data to `send` (which
     * uploads it), then empties it ONLY if no tab changed it in the meantime; otherwise it is kept
     * and merged again next time (the merge is idempotent). Resolves with send()'s result.
     */
    async takeForSync(send) {
      const t = await init();
      await last;
      if (t !== 'idb') {
        const guest = memoryState ?? loadGuestState();
        const result = await send(isEmptyState(guest) ? null : guest);
        if (!isEmptyState(guest) && (t === 'memory' || isWriter)) { removeKey(GUEST_KEY); memoryState = null; pending = []; }
        return result;
      }
      const rec = await idbGet();
      const guest = rec?.state ?? loadGuestState();
      const result = await send(isEmptyState(guest) ? null : guest);
      if (!isEmptyState(guest)) {
        const db = await openDb();
        const emptied = await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE, 'readwrite');
          const store = tx.objectStore(STORE);
          const get = store.get(RECORD);
          let done = false;
          get.onsuccess = () => {
            const current = get.result;
            if ((current?.rev ?? 0) === (rec?.rev ?? 0)) {
              // Empty it, keeping the revision increasing so snapshots stay ordered.
              store.put({ state: emptyState(), rev: (current?.rev ?? 0) + 1, applied: current?.applied ?? [] }, RECORD);
              done = true;
            }
          };
          tx.oncomplete = () => resolve(done);
          tx.onerror = () => reject(tx.error);
        });
        if (emptied) removeKey(GUEST_KEY);
      }
      return result;
    },

    /** Resets guest data (a change like any other). */
    reset() { return this.update({ kind: 'reset' }); },
  };
}

// The app's store (one per page). Tests replace it with resetGuestStoreForTests().
let instance = createGuestStore();
export const guestStore = () => instance;
export function resetGuestStoreForTests(options) { instance.dispose(); instance = createGuestStore(options); return instance; }
