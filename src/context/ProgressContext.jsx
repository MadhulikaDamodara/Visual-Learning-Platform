import { QUESTION_COUNTS } from '../data/lessonKeys';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';
import { describeLesson } from '../data/catalog';
import {
  GUEST_KEY, applyOp, applyOps, masteryFrom, clearOutbox, describeOp, emptyState, enqueueOp, fromServer, isEmptyState,
  isTransient, loadGuestState, makeOp, opLesson, outboxKey, readOutbox, removeKey, removeOp, retryDelay,
  toSyncPayload, updateGuestState,
} from './progressModel';

export { GUEST_KEY, loadGuestState };

/**
 * ONE shared store for learning progress, bookmarks, practice attempts,
 * activity history and practice statistics.
 *
 * Guests — data lives in localStorage (GUEST_KEY). Every change is a
 *   read-modify-write on the latest stored data, and changes made in other tabs
 *   arrive through the `storage` event, so tabs never overwrite each other (AU-02).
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

  const [state, setState] = useState(() => loadGuestState());
  const [loading, setLoading] = useState(false);
  const [outbox, setOutboxState] = useState([]);   // mirror of the persisted outbox for the current user
  const [phase, setPhase] = useState('idle');       // 'idle' | 'saving' | 'retrying'
  const [error, setError] = useState(null);         // { message } shown in the save banner
  const [storageOk, setStorageOk] = useState(true); // false if the browser refuses localStorage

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
      setState(loadGuestState());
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
      const guest = loadGuestState();
      const data = isEmptyState(guest) ? await api.state() : await api.sync(toSyncPayload(guest));
      if (!isEmptyState(guest)) removeKey(GUEST_KEY);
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

  /** Sends queued changes in order. Safe to call often: only one flush runs at a time. */
  const flush = useCallback(async () => {
    const uid = userRef.current?.id;
    if (!uid || flushingRef.current) return;
    flushingRef.current = true;
    clearTimeout(timerRef.current);
    timerRef.current = null;
    try {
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
    } finally {
      flushingRef.current = false;
    }
  }, [expire, loadFromServer, setOutbox]);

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

  // Changes made in OTHER tabs of this browser (AU-02).
  useEffect(() => {
    const onStorage = (e) => {
      const u = userRef.current;
      if (!u && (e.key === GUEST_KEY || e.key === null)) setState(loadGuestState());
      if (u && e.key === outboxKey(u.id)) {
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
      const { state: next, persisted } = updateGuestState((s) => applyOp(s, op));
      setState(next);
      setStorageOk(persisted);
      return;
    }
    setState((s) => applyOp(s, op));
    setOutbox(enqueueOp(uid, op));
    flush();
  }, [flush, setOutbox]);

  const setStatus = useCallback((key, status) => mutate({ kind: 'progress', key, status }), [mutate]);

  const toggleBookmark = useCallback((key) => {
    const current = userRef.current ? stateRef.current : loadGuestState();
    mutate({ kind: 'bookmark', key, on: !current.bookmarks[key] });
  }, [mutate]);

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
      const { state: next, persisted } = updateGuestState(() => emptyState());
      setState(next);
      setStorageOk(persisted);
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
  }, [expire, setOutbox]);

  const retryNow = useCallback(() => { failuresRef.current = 0; syncRef.current(); }, []);
  const dismissError = useCallback(() => setError(null), []);

  const value = useMemo(() => {
    const statusOf = (key) => state.progress[key]?.status ?? null;
    const isGuest = !userId;
    const saveStatus = isGuest
      ? (storageOk ? 'local' : 'local-unavailable')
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
      masteryOf: (key) => masteryFrom(state.stats.latest?.[key], QUESTION_COUNTS[key] ?? 0),
      isEmpty: isEmptyState(state) && !state.activity.length,
      // Save state (AU-01): 'local' | 'local-unavailable' | 'saved' | 'saving' | 'retrying'
      saveStatus,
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
  }, [state, loading, userId, storageOk, outbox, phase, error, dismissError, retryNow, setStatus, toggleBookmark, recordAttempt, recordVisit, resetAll]);

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}
