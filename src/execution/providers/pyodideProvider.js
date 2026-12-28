/**
 * Browser Python provider (Phase 2): runs code in the sandboxed runner page
 * (public/runner/python.html), which runs Pyodide in a module Web Worker.
 *
 * Security model (see docs/03_SYSTEM_ARCHITECTURE/CODE_EXECUTION.md):
 *   - The iframe has sandbox="allow-scripts" and NO allow-same-origin → opaque origin "null":
 *     no access to VLP cookies, storage, DOM or authenticated APIs (SA-1).
 *   - The runner's CSP allows network access only to the Pyodide files (SA-2).
 *   - Every message from the runner is validated: source window, origin "null", type, exact
 *     shape, size and runId (SA-3, src/execution/protocol.js).
 *   - The app sends the runner only { runId, source, stdin, limits } — never user data.
 * There is deliberately NO fallback: if the sandbox cannot run, Python is "unsupported" here.
 */
import { failure, makeResult } from '../contract';
import { validateRunnerMessage } from '../protocol';
import { PYODIDE_VERSION, RUNNER_PAGE } from '../runtimeConfig';

/** Returns null if this browser has what the sandboxed runner needs, else a reason. */
export function sandboxSupportProblem(win = globalThis.window) {
  if (!win?.document) return 'Python runs only in a browser.';
  if (typeof win.Worker === 'undefined') return 'This browser does not support Web Workers, which the Python sandbox needs.';
  if (typeof win.WebAssembly !== 'object') return 'This browser does not support WebAssembly, which Python needs.';
  if (typeof win.MessageChannel === 'undefined') return 'This browser does not support MessageChannel, which the Python sandbox needs.';
  if (!('sandbox' in win.document.createElement('iframe'))) return 'This browser does not support sandboxed frames.';
  return null;
}

function randomRunId(win) {
  const bytes = new Uint8Array(16);
  win.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createPyodideProvider({
  win = globalThis.window,
  runnerUrl = `${RUNNER_PAGE}?v=${PYODIDE_VERSION}`,
  helloTimeoutMs = 20_000,
  backstopMs = 5_000,
  cancelGraceMs = 3_000,
} = {}) {
  let state = { status: 'idle', reason: '', runtime: '' };
  const listeners = new Set();
  let frame = null;
  let helloTimer = null;
  let pending = null;            // { runId, resolve, timer, cancelTimer, signal, onAbort }
  let waiters = [];
  let busy = false;              // set synchronously, so two quick run() calls cannot both start
  const stats = { accepted: 0, rejected: 0 };

  const setState = (next) => {
    state = { ...state, ...next };
    listeners.forEach((fn) => fn(state));
    if (['ready', 'failed', 'unsupported'].includes(state.status)) {
      const done = waiters; waiters = [];
      done.forEach((w) => w(state.status === 'ready'));
    }
  };

  function settle(result) {
    if (!pending) return;
    const p = pending; pending = null;
    clearTimeout(p.timer); clearTimeout(p.cancelTimer);
    p.signal?.removeEventListener('abort', p.onAbort);
    p.resolve(makeResult({ ...result, runtime: result.runtime || state.runtime }));
  }

  function onMessage(event) {
    const check = validateRunnerMessage(event, frame?.contentWindow);
    if (!check.ok) {
      // Count only messages that claim to be runner protocol messages (other scripts may use postMessage too).
      if (event.data && typeof event.data === 'object' && ['status', 'result'].includes(event.data.type)) stats.rejected += 1;
      return;
    }
    const m = check.message;
    if (m.type === 'status') {
      clearTimeout(helloTimer);
      stats.accepted += 1;
      setState({ status: m.state, reason: m.reason, runtime: m.runtime || state.runtime });
      return;
    }
    if (!pending || m.runId !== pending.runId) { stats.rejected += 1; return; }   // stale or forged runId
    stats.accepted += 1;
    settle(m.result);
  }

  function unmount() {
    clearTimeout(helloTimer);
    win.removeEventListener('message', onMessage);
    frame?.remove();
    frame = null;
  }

  function mount() {
    const problem = sandboxSupportProblem(win);
    if (problem) { setState({ status: 'unsupported', reason: problem }); return; }
    const f = win.document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts');       // never add allow-same-origin
    f.setAttribute('src', runnerUrl);
    f.setAttribute('title', 'Python runner (sandboxed)');
    f.setAttribute('aria-hidden', 'true');
    f.setAttribute('tabindex', '-1');
    f.setAttribute('referrerpolicy', 'no-referrer');
    f.className = 'execution-sandbox';
    frame = f;
    win.addEventListener('message', onMessage);
    setState({ status: 'loading', reason: '' });
    helloTimer = win.setTimeout(() => {
      if (state.status === 'loading' && frame === f) setState({ status: 'failed', reason: 'The Python sandbox did not respond. Check your connection and try again.' });
    }, helloTimeoutMs);
    win.document.body.appendChild(f);
  }

  function post(message) { frame?.contentWindow?.postMessage(message, '*'); }   // '*': the runner's origin is opaque

  function waitReady(signal) {
    if (state.status === 'ready') return Promise.resolve(true);
    if (state.status === 'failed' || state.status === 'unsupported') return Promise.resolve(false);
    return new Promise((resolve) => {
      const done = (ok) => { signal?.removeEventListener('abort', abort); resolve(ok); };
      const abort = () => { waiters = waiters.filter((w) => w !== done); resolve(null); };
      signal?.addEventListener('abort', abort, { once: true });
      waiters.push(done);
    });
  }

  function hardReset() { unmount(); setState({ status: 'idle', reason: '' }); mount(); }

  return {
    id: 'pyodide',
    stats,
    getState: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    prepare() { if (state.status === 'idle') mount(); },
    reset() {
      settle(failure('cancelled', 'Stopped.'));
      hardReset();
    },
    dispose() { settle(failure('cancelled', 'Stopped.')); unmount(); listeners.clear(); },

    async run(request, options) {
      if (busy) return failure('rejected', 'Another program is still running.');
      busy = true;
      try { return await runOnce(request, options); } finally { busy = false; }
    },
  };

  async function runOnce(request, { signal, limits }) {
      if (state.status === 'idle') mount();
      const ready = await waitReady(signal);
      if (ready === null || signal?.aborted) return failure('cancelled', 'Stopped.');
      if (!ready) return failure('unavailable', state.reason || 'Python is not available in this browser.');

      const runId = randomRunId(win);
      return new Promise((resolve) => {
        pending = { runId, resolve, signal };
        // Backstop: the runner enforces the limit itself; this only fires if the runner stops answering.
        pending.timer = win.setTimeout(() => {
          settle(failure('timeout', `Stopped after ${limits.timeMs / 1000} s (time limit).`));
          hardReset();
        }, limits.timeMs + backstopMs);
        pending.onAbort = () => {
          post({ type: 'cancel', runId });
          if (pending) {
            pending.cancelTimer = win.setTimeout(() => { settle(failure('cancelled', 'Stopped.')); hardReset(); }, cancelGraceMs);
          }
        };
        signal?.addEventListener('abort', pending.onAbort, { once: true });
        post({ type: 'run', runId, source: request.source, stdin: request.stdin, limits: { timeMs: limits.timeMs, outputChars: limits.outputChars } });
      });
  }
}
