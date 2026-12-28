/**
 * Code drafts (Phase 5, D4): kept only in this browser's localStorage, never on the server.
 * One draft per editor and language. "Clear drafts" removes them all (shared computers).
 */
export const DRAFT_PREFIX = 'vlp_draft_v1:';
const MAX_DRAFT_CHARS = 65_536;

const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const keyFor = (scope, language) => `${DRAFT_PREFIX}${scope}:${language}`;

export function loadDraft(scope, language) {
  try { return store()?.getItem(keyFor(scope, language)) ?? null; } catch { return null; }
}

/** Saves a draft; an empty draft or one equal to the starter code removes it. Returns false if storage refused. */
export function saveDraft(scope, language, text, starter = '') {
  const s = store();
  if (!s) return false;
  try {
    if (!text || text === starter) s.removeItem(keyFor(scope, language));
    else s.setItem(keyFor(scope, language), text.slice(0, MAX_DRAFT_CHARS));
    return true;
  } catch { return false; }
}

export function draftCount() {
  const s = store();
  if (!s) return 0;
  let n = 0;
  for (let i = 0; i < s.length; i += 1) if (s.key(i)?.startsWith(DRAFT_PREFIX)) n += 1;
  return n;
}

export function clearAllDrafts() {
  const s = store();
  if (!s) return 0;
  const keys = [];
  for (let i = 0; i < s.length; i += 1) { const k = s.key(i); if (k?.startsWith(DRAFT_PREFIX)) keys.push(k); }
  keys.forEach((k) => s.removeItem(k));
  return keys.length;
}
