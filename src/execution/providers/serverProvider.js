/**
 * Server provider (Phase 3): C++ and Java through the VLP API (/api/execution). The browser
 * never talks to an execution engine directly and never learns its address or credentials
 * (SA-4): Flask validates, applies quotas and forwards the program to the engine.
 *
 * Availability comes from GET /api/execution/languages, so the UI can say why a language is
 * unavailable: no engine configured on this server (the default), sign in required, or the
 * engine is temporarily down. There is no fallback and no fake result.
 */
import { request as defaultRequest } from '../../api/client';
import { failure } from '../contract';

const REASONS = {
  not_configured: 'Not available on this server. Python still runs in your browser.',
  sign_in_required: 'Sign in to run C++ and Java.',
  provider_unavailable: 'Temporarily unavailable. Please try again shortly.',
};
const IDLE = Object.freeze({ status: 'idle', reason: '', runtime: '' });

function randomRunId() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');   // 32 chars, accepted by the API
}

/** Maps an API error to a result status the UI already knows. */
function resultForError(e) {
  const message = e?.message || 'The request failed.';
  switch (e?.status) {
    case 0: return failure('unavailable', 'Cannot reach the server.');
    case 401: return failure('unavailable', REASONS.sign_in_required);
    case 400: case 409: case 413: case 429: return failure('rejected', message);
    case 503: return failure('unavailable', message);
    default: return failure('internal_error', message);
  }
}

export function createServerProvider({ request = defaultRequest, newRunId = randomRunId } = {}) {
  const states = new Map();          // language → frozen state (stable references for useSyncExternalStore)
  const listeners = new Set();
  const requested = new Set();
  let catalogue = null;

  const set = (language, state) => {
    states.set(language, Object.freeze({ reason: '', runtime: '', ...state }));
    listeners.forEach((fn) => fn());
  };

  function load() {
    if (catalogue) return catalogue;
    catalogue = request('GET', '/execution/languages')
      .then((data) => {
        for (const lang of data?.languages ?? []) {
          set(lang.id, lang.available
            ? { status: 'ready', runtime: lang.runtime || '' }
            : { status: 'unavailable', reason: REASONS[lang.reason] || 'Not available.', runtime: lang.runtime || '' });
        }
        for (const language of requested) if (!states.has(language) || states.get(language).status === 'loading') {
          set(language, { status: 'unavailable', reason: 'Not available on this server.' });
        }
      })
      .catch(() => {
        catalogue = null;              // try again on the next prepare()
        for (const language of requested) set(language, { status: 'unavailable', reason: 'Cannot reach the server.' });
      });
    return catalogue;
  }

  return {
    id: 'server',
    getState(language) { return states.get(language) ?? IDLE; },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    prepare(language) {
      requested.add(language);
      if (!states.has(language)) set(language, { status: 'loading' });
      return load();
    },
    /** Forget cached availability (e.g. after signing in or out) and ask the server again. */
    reset() {
      catalogue = null;
      states.clear();
      listeners.forEach((fn) => fn());
    },
    async run({ language, source, stdin }, { signal } = {}) {
      const runId = newRunId();
      const onAbort = () => { request('POST', `/execution/runs/${runId}/cancel`, {}).catch(() => {}); };
      signal?.addEventListener('abort', onAbort, { once: true });
      try {
        const data = await request('POST', '/execution/runs', { language, source, stdin, run_id: runId });
        return data?.result ?? failure('internal_error', 'The server sent no result.');
      } catch (e) {
        if (signal?.aborted) return failure('cancelled', 'Stopped.');
        return resultForError(e);
      } finally {
        signal?.removeEventListener('abort', onAbort);
      }
    },
  };
}
