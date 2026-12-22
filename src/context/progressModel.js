/**
 * Pure data logic for learning progress (no React). Used by ProgressContext.
 *
 * Every change a student makes is described as an OPERATION ("op"):
 *   { kind: 'progress', key, status }            status: 'in_progress' | 'completed' | null (clear)
 *   { kind: 'bookmark', key, on }                on: true (add) | false (remove)
 *   { kind: 'attempt',  clientId, lessonKey, questionId, questionType, correct, hintUsed }
 *   { kind: 'visit',    clientId, key }
 * plus { id, createdAt }.
 *
 * The same `applyOp` updates guest data, shows signed-in changes immediately
 * (optimistic UI), and re-applies still-unsent changes on top of fresh server
 * data, so the UI never "forgets" a change that has not reached the server yet.
 */

export const GUEST_KEY = 'vlp_guest_v1';
export const LEGACY_KEY = 'visualcs_progress'; // original prototype's format: { "topic/sub": true }
export const OUTBOX_PREFIX = 'vlp_outbox_v1:';
export const MAX_LOCAL_ATTEMPTS = 300;
export const MAX_LOCAL_ACTIVITY = 100;

const now = () => new Date().toISOString();

/** Random id accepted by the server's client_id rule ([A-Za-z0-9_-]{8,64}). */
export function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export const emptyStats = () => ({ total: 0, correct: 0, byLesson: {}, latest: {} });
export const emptyState = () => ({ progress: {}, bookmarks: {}, attempts: [], activity: [], stats: emptyStats() });

/** All-time totals from a list of attempts (used for guests and for migrating old guest data). */
export function statsFromAttempts(attempts) {
  const stats = emptyStats();
  for (const a of attempts) { // newest first: the first answer seen per question is its latest
    if (a.questionId) { // very old guest data has no question ids
      const l = (stats.latest[a.lessonKey] ??= {});
      if (!(a.questionId in l)) l[a.questionId] = Boolean(a.correct);
    }
    const s = (stats.byLesson[a.lessonKey] ??= { total: 0, correct: 0 });
    s.total++;
    stats.total++;
    if (a.correct) { s.correct++; stats.correct++; }
  }
  return stats;
}

// ── Applying operations ─────────────────────────────────────────────────────
export function applyOp(state, op) {
  switch (op.kind) {
    case 'progress': {
      const progress = { ...state.progress };
      const wasCompleted = progress[op.key]?.status === 'completed';
      if (op.status) progress[op.key] = { status: op.status, updatedAt: op.createdAt ?? now() };
      else delete progress[op.key];
      const activity = op.status === 'completed' && !wasCompleted
        ? [{ lessonKey: op.key, event: 'completed', createdAt: op.createdAt ?? now() }, ...state.activity].slice(0, MAX_LOCAL_ACTIVITY)
        : state.activity;
      return { ...state, progress, activity };
    }
    case 'bookmark': {
      const bookmarks = { ...state.bookmarks };
      if (op.on) bookmarks[op.key] = bookmarks[op.key] ?? op.createdAt ?? now();
      else delete bookmarks[op.key];
      return { ...state, bookmarks };
    }
    case 'attempt': {
      // Already known (e.g. the server stored it but the response was lost)? Don't count it twice.
      if (op.clientId && state.attempts.some((a) => a.clientId === op.clientId)) return state;
      const a = {
        clientId: op.clientId, lessonKey: op.lessonKey, questionId: op.questionId, questionType: op.questionType,
        correct: Boolean(op.correct), hintUsed: Boolean(op.hintUsed), createdAt: op.createdAt ?? now(),
      };
      const stats = { ...state.stats, byLesson: { ...state.stats.byLesson } };
      const lesson = { ...(stats.byLesson[a.lessonKey] ?? { total: 0, correct: 0 }) };
      lesson.total++;
      stats.total++;
      if (a.correct) { lesson.correct++; stats.correct++; }
      stats.byLesson[a.lessonKey] = lesson;
      stats.latest = { ...(state.stats.latest ?? {}), [a.lessonKey]: { ...(state.stats.latest?.[a.lessonKey] ?? {}), [a.questionId]: a.correct } };
      return { ...state, attempts: [a, ...state.attempts].slice(0, MAX_LOCAL_ATTEMPTS), stats };
    }
    case 'visit': {
      const progress = state.progress[op.key]
        ? state.progress
        : { ...state.progress, [op.key]: { status: 'in_progress', updatedAt: op.createdAt ?? now() } };
      const last = state.activity[0];
      const activity = last && last.lessonKey === op.key && last.event === 'viewed'
        ? state.activity
        : [{ lessonKey: op.key, event: 'viewed', createdAt: op.createdAt ?? now() }, ...state.activity].slice(0, MAX_LOCAL_ACTIVITY);
      return { ...state, progress, activity };
    }
    default:
      return state;
  }
}

export const applyOps = (state, ops) => ops.reduce(applyOp, state);

/** Creates an operation with its id and timestamp. */
export function makeOp(fields) {
  const clientId = fields.kind === 'attempt' || fields.kind === 'visit' ? (fields.clientId ?? newId()) : undefined;
  return { ...fields, ...(clientId ? { clientId } : {}), id: clientId ?? newId(), createdAt: now() };
}

/** The lesson an operation belongs to. */
export const opLesson = (op) => op.key ?? op.lessonKey;

// ── Server payload conversion ───────────────────────────────────────────────
export function fromServer(data) {
  const progress = {};
  for (const p of data.progress ?? []) progress[p.lesson_key] = { status: p.status, updatedAt: p.updated_at };
  const bookmarks = {};
  for (const b of data.bookmarks ?? []) bookmarks[b.lesson_key] = b.created_at;
  const attempts = (data.attempts ?? []).map((a) => ({
    clientId: a.client_id ?? undefined, lessonKey: a.lesson_key, questionId: a.question_id, questionType: a.question_type,
    correct: Boolean(a.correct), hintUsed: Boolean(a.hint_used), createdAt: a.created_at,
  }));
  const activity = (data.activity ?? []).map((a) => ({ lessonKey: a.lesson_key, event: a.event, createdAt: a.created_at }));
  const s = data.stats;
  const stats = s ? { total: s.total, correct: s.correct, byLesson: { ...s.by_lesson }, latest: s.latest ?? statsFromAttempts(attempts).latest } : statsFromAttempts(attempts);
  return { progress, bookmarks, attempts, activity, stats };
}

export function toSyncPayload(s) {
  return {
    progress: Object.entries(s.progress).map(([lesson_key, v]) => ({ lesson_key, status: v.status })),
    bookmarks: Object.keys(s.bookmarks),
    attempts: s.attempts.map((a) => ({
      lesson_key: a.lessonKey, question_id: a.questionId, question_type: a.questionType,
      correct: a.correct, hint_used: a.hintUsed, ...(a.clientId ? { client_id: a.clientId } : {}),
    })),
  };
}

export const isEmptyState = (s) => !Object.keys(s.progress).length && !Object.keys(s.bookmarks).length && !s.attempts.length;

// ── Storage helpers (localStorage, with an in-memory fallback) ──────────────
const memory = new Map(); // used only when localStorage is unavailable (e.g. disabled by the browser)

function storage() {
  try {
    const ls = globalThis.localStorage;
    return ls && typeof ls.getItem === 'function' ? ls : null;
  } catch {
    return null;
  }
}

export function readJson(key, fallback) {
  try {
    const ls = storage();
    const raw = ls ? ls.getItem(key) : memory.get(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback; // corrupt data must never break the app
  }
}

/** Returns true if the value was written to persistent storage. */
export function writeJson(key, value) {
  const raw = JSON.stringify(value);
  try {
    const ls = storage();
    if (ls) { ls.setItem(key, raw); return true; }
  } catch {
    /* quota exceeded / disabled: fall through */
  }
  memory.set(key, raw);
  return false;
}

export function removeKey(key) {
  try { storage()?.removeItem(key); } catch { /* ignore */ }
  memory.delete(key);
}

// ── Guest data ──────────────────────────────────────────────────────────────
export function loadGuestState() {
  const parsed = readJson(GUEST_KEY, null);
  const state = emptyState();
  if (parsed && typeof parsed === 'object') {
    if (parsed.progress && typeof parsed.progress === 'object') state.progress = parsed.progress;
    if (parsed.bookmarks && typeof parsed.bookmarks === 'object') state.bookmarks = parsed.bookmarks;
    if (Array.isArray(parsed.attempts)) state.attempts = parsed.attempts;
    if (Array.isArray(parsed.activity)) state.activity = parsed.activity;
    // Guest data saved before Batch 1 has no stats: derive them once from the attempts.
    state.stats = parsed.stats && typeof parsed.stats.total === 'number' ? parsed.stats : statsFromAttempts(state.attempts);
    // Guest data saved before Batch 5 has no per-question results: derive them from the attempts.
    if (!state.stats.latest) state.stats = { ...state.stats, latest: statsFromAttempts(state.attempts).latest };
  }
  // One-time migration from the original prototype's format.
  const legacy = readJson(LEGACY_KEY, null);
  if (legacy && typeof legacy === 'object') {
    for (const [key, done] of Object.entries(legacy)) {
      if (done && !state.progress[key]) state.progress[key] = { status: 'completed', updatedAt: now() };
    }
    removeKey(LEGACY_KEY);
    writeJson(GUEST_KEY, state);
  }
  return state;
}

/**
 * Read-modify-write of guest data (AU-02). Every change is applied to the
 * LATEST stored data, not to this tab's possibly outdated copy, so two tabs
 * cannot overwrite each other's changes.
 * Returns { state, persisted }.
 */
export function updateGuestState(fn) {
  const next = fn(loadGuestState());
  const persisted = writeJson(GUEST_KEY, next);
  return { state: next, persisted };
}

// ── Outbox: signed-in changes not yet confirmed by the server ───────────────
export const outboxKey = (userId) => `${OUTBOX_PREFIX}${userId}`;

export function readOutbox(userId) {
  const ops = readJson(outboxKey(userId), []);
  return Array.isArray(ops) ? ops : [];
}

/**
 * Adds an op. Progress, bookmark and visit ops for the same lesson are
 * COALESCED (only the latest matters), so retries never replay outdated changes.
 */
export function enqueueOp(userId, op) {
  const coalesce = op.kind === 'progress' || op.kind === 'bookmark' || op.kind === 'visit';
  const ops = readOutbox(userId).filter((o) => !(coalesce && o.kind === op.kind && opLesson(o) === opLesson(op)));
  ops.push(op);
  writeJson(outboxKey(userId), ops);
  return ops;
}

export function removeOp(userId, id) {
  const ops = readOutbox(userId).filter((o) => o.id !== id);
  writeJson(outboxKey(userId), ops);
  return ops;
}

export function clearOutbox(userId) {
  removeKey(outboxKey(userId));
}

/** Network problems, timeouts, rate limits and server errors are worth retrying. */
export const isTransient = (e) => e?.status === 0 || e?.status === 408 || e?.status === 429 || e?.status >= 500;

/** Retry delays in milliseconds: 2 s, 5 s, 10 s, 30 s, then every 60 s. */
export const RETRY_DELAYS = [2000, 5000, 10000, 30000, 60000];
export const retryDelay = (failures) => RETRY_DELAYS[Math.min(failures, RETRY_DELAYS.length) - 1] ?? RETRY_DELAYS[0];

/** Human-readable description of an op for messages. */
export function describeOp(op, titleOf = (k) => k) {
  const lesson = titleOf(opLesson(op));
  switch (op.kind) {
    case 'progress': return op.status === 'completed' ? `marking “${lesson}” complete` : `updating “${lesson}”`;
    case 'bookmark': return op.on ? `bookmarking “${lesson}”` : `removing the bookmark on “${lesson}”`;
    case 'attempt': return `saving your practice answer in “${lesson}”`;
    case 'visit': return `recording your visit to “${lesson}”`;
    default: return 'saving a change';
  }
}

// ── Mastery (Stage 1 audit ED-04) ───────────────────────────────────────────
export const MASTERY_THRESHOLD = 0.8;

/**
 * Mastery of one lesson from the most recent answer to each of its questions.
 * `total` = number of questions in the lesson. Mastered when at least 80% of them
 * were last answered correctly — independent of opening the lesson or "Mark complete".
 */
export function masteryFrom(latest, total) {
  const answers = Object.values(latest ?? {});
  const correct = Math.min(total, answers.filter(Boolean).length);
  const needed = Math.ceil(MASTERY_THRESHOLD * total);
  return { total, answered: Math.min(total, answers.length), correct, needed, mastered: total > 0 && correct >= needed };
}
