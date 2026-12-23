import { currentAnswers, masteryTotal } from '../data/lessonKeys';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';
import { describeLesson } from '../data/catalog';
import {
  GUEST_KEY, applyOp, applyOps, masteryFrom, clearOutbox, describeOp, emptyState, enqueueOp, fromServer, isEmptyState,
  isTransient, loadGuestState, makeOp, opLesson, outboxKey, outboxOpPrefix, readOutbox, removeOp, retryDelay,
  toSyncPayload,
} from './progressModel';
import { applyGuestOp, guestStore } from './guestStore';

export { GUEST_KEY, loadGuestState };

/**
 * ONE shared store for learning progress, bookmarks, practice attempts,
 * activity history and practice statistics.
 *
 * Guests — data lives in IndexedDB (guestStore.js, K-59). Every change is shown at once and
 *   committed as ONE atomic transaction, so simultaneous changes in several tabs never overwrite
 *   each other. A snapshot in localStorage (GUEST_KEY) gives the instant first paint, and its
 *   `storage` event tells other tabs to reload from IndexedDB.
 *
 * Signed-in users — data lives on the server. Every change is:
 *   1. applied to the screen immediately (optimistic),
 *   2. stored in a per-user OUTBOX in localStorage (survives reloads and crashes),
 *   3. sent to the API in order. Then:
 *      - success          → removed from the outbox ("Saved")
 *      - network/5xx/429  → kept and retried with backoff, on reconnect and on tab focus ("Not saved yet")
 *      - rejected (4xx)   → removed, server data reloaded so the change is rolled back, error shown
 *      - 401              → session expired: user is logged out, the outbox is KEPT and
 *                           sent after the same user logs in again (AU-01, AU-03, AU-16)
 *   Retries never duplicate data: progress/bookmark requests are idempotent and
 *   attempts/visits carry a client_id that the server stores only once.
 *   Unsent changes are re-applied on top of fresh server data after every load.
 */
const ProgressContext = createContext(null);

const lessonTitle = (key) => describeLesson(key)?.subtopic.title ?? key;
const sentence = (msg) => String(msg ?? '').replace(/[.\s]+$/, ''); // "Invalid key." → "Invalid key" (avoids "..")

function sendOp(op) {
  switch (op.kind) {
    case 'progress': return op.status ? api.setProgress(op.key, op.status) : api.clearProgress(op.key);
    case 'bookmark': return op.on ? api.addBookmark(op.key) : api.removeBookmark(op.key);
    case 'attempt':
      return api.addAttempt({
        lesson_key: op.lessonKey, question_id: op.questionId, question_type: op.questionType,
        correct: op.correct, hint_used: op.hintUsed, client_id: op.clientId,
      });
    case 'visit': return api.addActivity({ lesson_key: op.key, event: 'viewed', client_id: op.clientId });
    default: return Promise.resolve();
  }
}

export function ProgressProvider({ children }) {
  const { user, status: authStatus, expireSession } = useAuth();
  const userId = user?.id ?? null;

  const [state, setState] = useState(() => guestStore().snapshot());
  const [loading, setLoading] = useState(false);
  const [outbox, setOutboxState] = useState([]);   // mirror of the persisted outbox for the current user
  const [phase, setPhase] = useState('idle');       // 'idle' | 'saving' | 'retrying'
  const [error, setError] = useState(null);         // { message } shown in the save banner
  // Why guest changes are not being saved: null (they are) | 'storage' (browser refuses storage) |
  // 'other-tab' (another tab is the only writer, K-59) | 'unsupported' (no safe way to save).
  const [storageReason, setStorageReason] = useState(null);

  // Refs let stable callbacks read the latest values (React may run updaters later).
  const stateRef = useRef(state);
  const userRef = useRef(user);
  const outboxRef = useRef(outbox);
  useLayoutEffect(() => { stateRef.current = state; userRef.current = user; });
  const loadedRef = useRef(false);      // server data loaded for the current user
  const flushingRef = useRef(false);
  const failuresRef = useRef(0);
  const timerRef = useRef(null);
  const syncRef = useRef(() => {});

  const setOutbox = useCallback((ops) => { outboxRef.current = ops; setOutboxState(ops); }, []);

  // Switch data source (guest ↔ user) during render when the user changes.
  const source = authStatus === 'ready' ? (userId ?? 'guest') : null;
  const [loadedSource, setLoadedSource] = useState(null);
  if (source !== null && source !== loadedSource) {
    setLoadedSource(source);
    setPhase('idle');
    setError(null);
    if (source === 'guest') {
      setState(guestStore().snapshot());
      setOutboxState([]);
      setLoading(false);
    } else {
      setOutboxState(readOutbox(source));
      setLoading(true);
    }
  }

  const expire = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
    setPhase('idle');
    expireSession(userRef.current);
  }, [expireSession]);

  /** Loads the account's data (merging guest data first) and re-applies unsent changes. */
  const loadFromServer = useCallback(async () => {
    const uid = userRef.current?.id;
    if (!uid) return false;
    try {
      // Merge guest progress into the account; it is deleted only if no tab changed it meanwhile (K-59).
      const data = await guestStore().takeForSync((guest) => (guest ? api.sync(toSyncPayload(guest)) : api.state()));
      if (userRef.current?.id !== uid) return false;
      const ops = readOutbox(uid);
      setOutbox(ops);
      setState(applyOps(fromServer(data), ops));
      loadedRef.current = true;
      setError((err) => (err?.kind === 'load' ? null : err)); // the load problem is over; keep other messages
      return true;
    } catch (e) {
      if (e.status === 401) { expire(); return false; }
      if (userRef.current?.id === uid) {
        // Still show the changes that are waiting to be sent, so nothing "disappears" while offline.
        const ops = readOutbox(uid);
        setOutbox(ops);
        setState((s) => applyOps(s, ops));
        setError({ kind: 'load', message: `Could not load your saved progress (${sentence(e.message)}). Changes you make are kept on this device and will be saved when the server is reachable.` });
      }
      return false;
    } finally {
      if (userRef.current?.id === uid) setLoading(false);
    }
  }, [expire, setOutbox]);

  const sendQueued = useCallback(async (uid) => {
    {
      for (;;) {
        if (userRef.current?.id !== uid) break;            // user changed: never send under another account
        const ops = readOutbox(uid);
        setOutbox(ops);
        if (!ops.length) { setPhase('idle'); failuresRef.current = 0; break; }
        setPhase('saving');
        const op = ops[0];
        try {
          await sendOp(op);
          setOutbox(removeOp(uid, op.id));
          failuresRef.current = 0;
        } catch (e) {
          if (e.status === 401) { expire(); break; }
          if (isTransient(e)) {
            failuresRef.current += 1;
            setPhase('retrying');
            timerRef.current = setTimeout(() => { timerRef.current = null; syncRef.current(); }, retryDelay(failuresRef.current));
            break;
          }
          // Rejected by the server: drop it and roll back by reloading the server's data.
          setOutbox(removeOp(uid, op.id));
          setError({ kind: 'rejected', message: `Could not save — ${describeOp(op, lessonTitle)}: ${sentence(e.message)}. The change was undone.` });
          await loadFromServer();
        }
      }
    }
  }, [expire, loadFromServer, setOutbox]);

  /**
   * Sends queued changes in order. Safe to call often: only one flush runs at a time in this tab,
   * and — with Web Locks — only one tab of this browser sends an account's outbox at a time, so an
   * older change can never be re-sent by another tab after a newer one (K-59 audit O1).
   */
  const flush = useCallback(async () => {
    const uid = userRef.current?.id;
    if (!uid || flushingRef.current) return;
    flushingRef.current = true;
    clearTimeout(timerRef.current);
    timerRef.current = null;
    try {
      const locks = globalThis.navigator?.locks;
      if (locks?.request) await locks.request(`vlp-outbox-send:${uid}`, () => sendQueued(uid));
      else await sendQueued(uid);
    } finally {
      flushingRef.current = false;
    }
  }, [sendQueued]);

  const syncNow = useCallback(async () => {
    if (!userRef.current) return;
    if (!loadedRef.current) await loadFromServer();
    await flush();
    // The account data could not be loaded (and no retry is scheduled yet): try again later.
    if (userRef.current && !loadedRef.current && timerRef.current === null) {
      failuresRef.current += 1;
      timerRef.current = setTimeout(() => { timerRef.current = null; syncRef.current(); }, retryDelay(failuresRef.current));
    }
  }, [flush, loadFromServer]);
  useLayoutEffect(() => { syncRef.current = syncNow; });

  // Signed in: load server data, then send anything still in the outbox.
  useEffect(() => {
    if (authStatus !== 'ready' || !userId) return undefined;
    loadedRef.current = false;
    failuresRef.current = 0;
    syncRef.current();
    return () => { clearTimeout(timerRef.current); timerRef.current = null; };
  }, [userId, authStatus]);

  // Retry promptly when the connection returns or the student comes back to the tab.
  useEffect(() => {
    if (!userId) return undefined;
    const kick = () => { failuresRef.current = 0; syncRef.current(); };
    const onVisible = () => { if (document.visibilityState === 'visible' && outboxRef.current.length) kick(); };
    window.addEventListener('online', kick);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', kick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId]);

  // Guests: replace the instant snapshot with the authoritative data (K-59), and follow the
  // store when this tab becomes the single writer (browsers without IndexedDB).
  const guestInFlight = useRef(0);       // local guest changes shown but not yet committed
  const [guestUndurable, setGuestUndurable] = useState(0);   // shown, but not yet in persistent storage
  const applyGuestResult = useCallback(({ state: next, persisted, reason }) => {
    if (userRef.current) return;                                  // signed in meanwhile: not guest data any more
    setStorageReason(persisted ? null : reason);
    // Show committed data only when no newer local change is still in flight: the last commit
    // contains every earlier change (and other tabs' changes), so the screen never steps back.
    if (guestInFlight.current === 0) setState(next);
  }, []);
  /** A guest change (an op): journaled at once, shown at once, then committed atomically (K-59). */
  const guestChange = useCallback((op) => {
    guestInFlight.current += 1;
    const pending = guestStore().update(op);          // synchronous journal write happens here
    // Normally the journal write already made it durable. If not (storage full, or no IndexedDB
    // tier), say "Saving…" until it commits — never "saved" before it is (K-59 audit A6).
    const undurable = !pending.journaled;
    if (undurable) setGuestUndurable((n) => n + 1);
    setState((s) => applyGuestOp(s, op));
    return pending
      .finally(() => { if (undurable) setGuestUndurable((n) => n - 1); })
      .finally(() => { guestInFlight.current -= 1; })
      .then(applyGuestResult);
  }, [applyGuestResult]);
  useEffect(() => {
    if (source !== 'guest') return undefined;
    let live = true;
    guestStore().read().then((s) => { if (live && !userRef.current && guestInFlight.current === 0) setState(s); }).catch(() => {});
    const unsubscribe = guestStore().subscribe((ev) => {
      if (!live || userRef.current) return;
      if (ev.type === 'writer') applyGuestResult({ state: ev.state, persisted: ev.persisted, reason: 'storage' });
      if (ev.type === 'status') setStorageReason(ev.reason);       // a commit is failing / recovered (retried in order)
      if (ev.type === 'replayed') {                                 // another tab's abandoned changes were applied
        guestStore().read().then((s) => { if (live && !userRef.current && guestInFlight.current === 0) setState(s); }).catch(() => {});
      }
    });
    return () => { live = false; unsubscribe(); };
  }, [source, applyGuestResult]);

  // Changes made in OTHER tabs of this browser (AU-02, K-59).
  useEffect(() => {
    const onStorage = (e) => {
      const u = userRef.current;
      if (!u && (e.key === GUEST_KEY || e.key === null)) {
        // Another tab changed guest data. If a change of ours is in flight, its commit will include theirs.
        guestStore().read().then((s) => { if (!userRef.current && guestInFlight.current === 0) setState(s); }).catch(() => {});
      }
      if (u && (e.key === null || e.key === outboxKey(u.id) || e.key.startsWith(outboxOpPrefix(u.id)))) {
        const ops = readOutbox(u.id);
        const known = new Set(outboxRef.current.map((o) => o.id));
        const added = ops.filter((o) => !known.has(o.id));
        setOutbox(ops);
        if (added.length) setState((s) => applyOps(s, added));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [setOutbox]);

  /** Every change goes through here. */
  const mutate = useCallback((fields) => {
    const op = makeOp(fields);
    const uid = userRef.current?.id;
    if (!uid) {
      guestChange(op);
      return;
    }
    setState((s) => applyOp(s, op));
    setOutbox(enqueueOp(uid, op));
    flush();
  }, [flush, setOutbox, guestChange]);

  const setStatus = useCallback((key, status) => mutate({ kind: 'progress', key, status }), [mutate]);

  const toggleBookmark = useCallback((key) => {
    if (!userRef.current) {
      // Decided INSIDE the transaction from the committed value, so two tabs toggling at once
      // give a consistent result (K-59).
      guestChange(makeOp({ kind: 'bookmark-toggle', key }));
      return;
    }
    mutate({ kind: 'bookmark', key, on: !stateRef.current.bookmarks[key] });
  }, [mutate, guestChange]);

  const recordAttempt = useCallback((a) => mutate({
    kind: 'attempt', lessonKey: a.lessonKey, questionId: a.questionId, questionType: a.questionType,
    correct: Boolean(a.correct), hintUsed: Boolean(a.hintUsed),
  }), [mutate]);

  /** Opening a lesson starts it (never downgrades a completed lesson — the server decides for accounts). */
  const recordVisit = useCallback((key) => mutate({ kind: 'visit', key }), [mutate]);

  /** Deletes all progress. Not optimistic: it only clears the screen after the server confirmed. */
  const resetAll = useCallback(async () => {
    const uid = userRef.current?.id;
    if (!uid) {
      await guestChange(makeOp({ kind: 'reset' }));
      return true;
    }
    try {
      await api.resetProgress();
      clearOutbox(uid);
      setOutbox([]);
      setState(emptyState());
      return true;
    } catch (e) {
      if (e.status === 401) expire();
      else setError({ kind: 'reset', message: `Could not reset your progress: ${sentence(e.message)}. Nothing was deleted.` });
      return false;
    }
  }, [expire, setOutbox, guestChange]);

  const retryNow = useCallback(() => { failuresRef.current = 0; syncRef.current(); }, []);
  const dismissError = useCallback(() => setError(null), []);

  const value = useMemo(() => {
    const statusOf = (key) => state.progress[key]?.status ?? null;
    const isGuest = !userId;
    const saveStatus = isGuest
      ? (storageReason ? 'local-unavailable' : guestUndurable > 0 ? 'local-saving' : 'local')
      : outbox.length === 0 ? 'saved' : phase === 'retrying' ? 'retrying' : 'saving';
    return {
      ...state,
      loading,
      isGuest,
      statusOf,
      isCompleted: (key) => statusOf(key) === 'completed',
      isBookmarked: (key) => Boolean(state.bookmarks[key]),
      countCompleted: (topicId, subtopics) => subtopics.filter((s) => statusOf(`${topicId}/${s.id}`) === 'completed').length,
      lessonStats: (key) => state.stats.byLesson[key] ?? { total: 0, correct: 0 },
      // Mastery (ED-04): ≥ 80% of the lesson's questions answered correctly the last time they were answered.
      masteryOf: (key) => masteryFrom(currentAnswers(key, state.stats.latest?.[key]), masteryTotal(key)),
      /** Latest result (true/false) of one question or exercise, or undefined if never answered. */
      latestAnswer: (key, questionId) => state.stats.latest?.[key]?.[questionId],
      isEmpty: isEmptyState(state) && !state.activity.length,
      // Save state (AU-01): 'local' | 'local-unavailable' | 'saved' | 'saving' | 'retrying'
      saveStatus,
      storageReason,          // why guest changes are not saved (see above), or null
      pendingCount: outbox.length,
      isPending: (key) => outbox.some((o) => (o.kind === 'progress' || o.kind === 'bookmark') && opLesson(o) === key),
      error,
      dismissError,
      retryNow,
      setStatus,
      toggleBookmark,
      recordAttempt,
      recordVisit,
      resetAll,
    };
  }, [state, loading, userId, storageReason, guestUndurable, outbox, phase, error, dismissError, retryNow, setStatus, toggleBookmark, recordAttempt, recordVisit, resetAll]);

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}
