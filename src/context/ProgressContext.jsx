import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

/**
 * ONE shared store for learning progress, bookmarks, practice attempts and
 * activity history. (The original prototype gave every component its own copy
 * of progress, so the sidebar did not update when a lesson was completed.)
 *
 * Guests: data lives in localStorage under GUEST_KEY.
 * Signed-in users: data lives in the Flask/SQLite backend. Guest data is merged
 * into the account at sign-in (POST /api/me/sync) and then cleared locally.
 */
export const GUEST_KEY = 'vlp_guest_v1';
const LEGACY_KEY = 'visualcs_progress'; // original prototype's format: { "topic/sub": true }
const MAX_LOCAL_ATTEMPTS = 300;
const MAX_LOCAL_ACTIVITY = 100;

export const EMPTY_STATE = Object.freeze({ progress: {}, bookmarks: {}, attempts: [], activity: [] });

const now = () => new Date().toISOString();

export function loadGuestState(storage = globalThis.localStorage) {
  let state = { progress: {}, bookmarks: {}, attempts: [], activity: [] };
  try {
    const raw = storage?.getItem(GUEST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = {
        progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
        bookmarks: parsed.bookmarks && typeof parsed.bookmarks === 'object' ? parsed.bookmarks : {},
        attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
        activity: Array.isArray(parsed.activity) ? parsed.activity : [],
      };
    }
    // One-time migration from the prototype's storage format.
    const legacy = storage?.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy);
      for (const [key, done] of Object.entries(old || {})) {
        if (done && !state.progress[key]) state.progress[key] = { status: 'completed', updatedAt: now() };
      }
      storage.removeItem(LEGACY_KEY);
      storage.setItem(GUEST_KEY, JSON.stringify(state));
    }
  } catch {
    // Corrupt storage must never break the app; start fresh.
  }
  return state;
}

const isEmpty = (s) => !Object.keys(s.progress).length && !Object.keys(s.bookmarks).length && !s.attempts.length;

/** Converts the API's state payload into the client shape. */
function fromServer(data) {
  const progress = {};
  for (const p of data.progress ?? []) progress[p.lesson_key] = { status: p.status, updatedAt: p.updated_at };
  const bookmarks = {};
  for (const b of data.bookmarks ?? []) bookmarks[b.lesson_key] = b.created_at;
  const attempts = (data.attempts ?? []).map((a) => ({
    lessonKey: a.lesson_key, questionId: a.question_id, questionType: a.question_type,
    correct: Boolean(a.correct), hintUsed: Boolean(a.hint_used), createdAt: a.created_at,
  }));
  const activity = (data.activity ?? []).map((a) => ({ lessonKey: a.lesson_key, event: a.event, createdAt: a.created_at }));
  return { progress, bookmarks, attempts, activity };
}

function toSyncPayload(s) {
  return {
    progress: Object.entries(s.progress).map(([lesson_key, v]) => ({ lesson_key, status: v.status })),
    bookmarks: Object.keys(s.bookmarks),
    attempts: s.attempts.map((a) => ({
      lesson_key: a.lessonKey, question_id: a.questionId, question_type: a.questionType,
      correct: a.correct, hint_used: a.hintUsed,
    })),
  };
}

const ProgressContext = createContext(null);

export function ProgressProvider({ children }) {
  const { user, status: authStatus } = useAuth();
  const [state, setState] = useState(() => loadGuestState());
  const [syncError, setSyncError] = useState('');
  const [loading, setLoading] = useState(false);
  const userId = user?.id ?? null;
  // Latest committed state, for decisions that must be made synchronously in event handlers
  // (React may run state-updater functions later, so they cannot report back what they decided).
  const stateRef = useRef(state);
  useLayoutEffect(() => { stateRef.current = state; });

  // Which data source the current state belongs to: 'guest' or a user id.
  // When it changes we switch source during render (React's pattern for
  // "adjusting state when a prop changes") instead of in an effect.
  const source = authStatus === 'ready' ? (userId ?? 'guest') : null;
  const [loadedSource, setLoadedSource] = useState(null);
  if (source !== null && source !== loadedSource) {
    setLoadedSource(source);
    if (source === 'guest') {
      setState(loadGuestState());
      setLoading(false);
    } else {
      setLoading(true);
    }
  }

  // Signed in: fetch the account's data (merging any guest data first).
  useEffect(() => {
    if (authStatus !== 'ready' || !userId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const guest = loadGuestState();
        const data = isEmpty(guest) ? await api.state() : await api.sync(toSyncPayload(guest));
        if (!isEmpty(guest)) localStorage.removeItem(GUEST_KEY);
        if (!cancelled) { setState(fromServer(data)); setSyncError(''); }
      } catch (e) {
        if (!cancelled) setSyncError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [userId, authStatus]);

  // Persist guest data (never while signed in or before auth has resolved).
  useEffect(() => {
    if (loadedSource !== 'guest') return;
    try { localStorage.setItem(GUEST_KEY, JSON.stringify(state)); } catch { /* storage full or disabled */ }
  }, [state, loadedSource]);

  const remote = useCallback(async (fn) => {
    if (!userId) return;
    try { await fn(); setSyncError(''); } catch (e) { setSyncError(`Could not save to your account: ${e.message}`); }
  }, [userId]);

  const setStatus = useCallback((key, status) => {
    setState((s) => {
      const progress = { ...s.progress };
      if (status) progress[key] = { status, updatedAt: now() };
      else delete progress[key];
      const activity = status === 'completed'
        ? [{ lessonKey: key, event: 'completed', createdAt: now() }, ...s.activity].slice(0, MAX_LOCAL_ACTIVITY)
        : s.activity;
      return { ...s, progress, activity };
    });
    remote(() => (status ? api.setProgress(key, status) : api.clearProgress(key)));
  }, [remote]);

  const toggleBookmark = useCallback((key) => {
    const adding = !stateRef.current.bookmarks[key];
    setState((s) => {
      const bookmarks = { ...s.bookmarks };
      if (adding) bookmarks[key] = now();
      else delete bookmarks[key];
      return { ...s, bookmarks };
    });
    remote(() => (adding ? api.addBookmark(key) : api.removeBookmark(key)));
  }, [remote]);

  const recordAttempt = useCallback((attempt) => {
    const a = { ...attempt, createdAt: now() };
    setState((s) => ({ ...s, attempts: [a, ...s.attempts].slice(0, MAX_LOCAL_ATTEMPTS) }));
    remote(() => api.addAttempt({
      lesson_key: a.lessonKey, question_id: a.questionId, question_type: a.questionType,
      correct: a.correct, hint_used: a.hintUsed,
    }));
  }, [remote]);

  /** Called when a lesson page opens: logs a visit and marks the lesson "in progress" if new.
   *  For signed-in users the server decides "if new" atomically (it never downgrades a
   *  completed lesson), because local state may not have loaded from the server yet. */
  const recordVisit = useCallback((key) => {
    setState((s) => {
      const progress = s.progress[key] ? s.progress : { ...s.progress, [key]: { status: 'in_progress', updatedAt: now() } };
      const last = s.activity[0];
      const activity = last && last.lessonKey === key && last.event === 'viewed'
        ? s.activity
        : [{ lessonKey: key, event: 'viewed', createdAt: now() }, ...s.activity].slice(0, MAX_LOCAL_ACTIVITY);
      return { ...s, progress, activity };
    });
    remote(() => api.addActivity({ lesson_key: key, event: 'viewed' }));
  }, [remote]);

  const resetAll = useCallback(async () => {
    setState({ progress: {}, bookmarks: {}, attempts: [], activity: [] });
    await remote(() => api.resetProgress());
  }, [remote]);

  const value = useMemo(() => {
    const statusOf = (key) => state.progress[key]?.status ?? null;
    return {
      ...state,
      loading,
      syncError,
      isGuest: !userId,
      statusOf,
      isCompleted: (key) => statusOf(key) === 'completed',
      isBookmarked: (key) => Boolean(state.bookmarks[key]),
      countCompleted: (topicId, subtopics) => subtopics.filter((s) => statusOf(`${topicId}/${s.id}`) === 'completed').length,
      setStatus,
      toggleBookmark,
      recordAttempt,
      recordVisit,
      resetAll,
    };
  }, [state, loading, syncError, userId, setStatus, toggleBookmark, recordAttempt, recordVisit, resetAll]);

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}
