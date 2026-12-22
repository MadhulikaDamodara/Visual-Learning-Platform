// Phase 2 (browser Python execution): contract, message validation (SA-3), manager,
// provider (with a simulated runner) and page states. Real Pyodide runs in e2e/python-execution.spec.js.
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MAX_TEXT, STATUSES, makeResult } from './contract';
import { MAX_MESSAGE_CHARS, validateRunnerMessage } from './protocol';
import { createExecutionManager } from './ExecutionManager';
import { createPyodideProvider, sandboxSupportProblem } from './providers/pyodideProvider';
import { PYODIDE_ASSET_HEADERS, PYODIDE_VERSION, RUNNER_HEADERS, runnerCsp } from './runtimeConfig';
import { LANGUAGES } from './languages';
import PythonRunnerPage from '../pages/PythonRunnerPage';

const ROOT = resolvePath(__dirname, '../..');
const read = (p) => readFileSync(resolvePath(ROOT, p), 'utf8');

const okResult = (extra = {}) => ({ status: 'ok', stdout: 'hi\n', stderr: '', compileOutput: '', exitCode: 0, timeMs: 3, truncated: false, ...extra });

describe('ExecutionResult contract', () => {
  it('fills every field with the right type', () => {
    const r = makeResult({ status: 'ok', stdout: 'x' });
    expect(r).toEqual({ status: 'ok', stdout: 'x', stderr: '', compileOutput: '', exitCode: null, timeMs: null, memoryKb: null, truncated: false, provider: '', runtime: '', message: '' });
  });
  it('turns unknown statuses and bad types into safe values', () => {
    const r = makeResult({ status: 'pwned', stdout: 42, exitCode: '3', timeMs: NaN, truncated: 'yes', message: { a: 1 } });
    expect(r.status).toBe('internal_error');
    expect([r.stdout, r.exitCode, r.timeMs, r.truncated, r.message]).toEqual(['', null, null, false, '']);
  });
  it('clips oversized text', () => {
    expect(makeResult({ status: 'ok', stdout: 'a'.repeat(MAX_TEXT + 10) }).stdout).toHaveLength(MAX_TEXT);
  });
  it('lists the statuses every provider may return', () => {
    expect(STATUSES).toEqual(['ok', 'compile_error', 'runtime_error', 'timeout', 'memory_limit', 'output_limit', 'cancelled', 'unavailable', 'rejected', 'internal_error']);
  });
});

describe('runner message validation (SA-3)', () => {
  const runner = { name: 'runner window' };
  const ev = (data, over = {}) => ({ source: runner, origin: 'null', data, ...over });
  const result = (r = okResult(), extra = {}) => ({ type: 'result', runId: 'abc123', result: r, ...extra });

  it('accepts well-formed status and result messages from the runner', () => {
    expect(validateRunnerMessage(ev({ type: 'status', state: 'ready', reason: '', runtime: 'Python 3.14' }), runner).ok).toBe(true);
    expect(validateRunnerMessage(ev(result()), runner).ok).toBe(true);
    expect(validateRunnerMessage(ev(result(okResult({ message: 'Stopped.' }))), runner).ok).toBe(true);
  });
  it.each([
    ['another window', ev(result(), { source: { other: true } }), 'source'],
    ['no runner yet', ev(result()), 'source', null],
    ['an origin other than the opaque sandbox', ev(result(), { origin: 'http://localhost:4173' }), 'origin'],
    ['a string', ev('{"type":"result"}'), 'shape'],
    ['an array', ev([1, 2]), 'shape'],
    ['a class instance', ev(new (class X { constructor() { this.type = 'status'; } })()), 'shape'],
    ['an unknown type', ev({ type: 'eval', code: '1' }), 'type'],
    ['an extra key', ev(result(okResult(), { extra: 1 })), 'shape'],
    ['an extra result key', ev(result(okResult({ html: '<b>' }))), 'shape'],
    ['a missing result key', ev(result((({ stderr: _omit, ...r }) => r)(okResult()))), 'shape'],
    ['a wrong value type', ev(result(okResult({ exitCode: '0' }))), 'shape'],
    ['a non-boolean truncated', ev(result(okResult({ truncated: 'no' }))), 'shape'],
    ['an invalid status', ev(result(okResult({ status: 'success' }))), 'shape'],
    ['an invalid runId', ev({ ...result(), runId: '../../x' }), 'shape'],
    ['an invalid state', ev({ type: 'status', state: 'pwned', reason: '', runtime: '' }), 'shape'],
    ['an oversized field', ev(result(okResult({ stdout: 'a'.repeat(MAX_TEXT + 1) }))), 'shape'],
    ['an oversized message', ev(result(okResult({ stdout: 'a'.repeat(MAX_TEXT), stderr: 'b'.repeat(MAX_TEXT), compileOutput: 'c'.repeat(MAX_TEXT), message: 'd'.repeat(2000) }), { pad: 'x'.repeat(MAX_MESSAGE_CHARS) })), 'size'],
  ])('rejects %s', (_name, event, reason, win = runner) => {
    const check = validateRunnerMessage(event, win);
    expect(check).toEqual({ ok: false, reason });
  });
});

describe('ExecutionManager', () => {
  const fakeProvider = (impl) => ({ id: 'fake', getState: () => ({ status: 'ready', reason: '', runtime: 'Fake 1.0' }), subscribe: () => () => {}, prepare: vi.fn(), reset: vi.fn(), run: vi.fn(impl) });

  it('creates providers lazily and normalises their results', async () => {
    const factory = vi.fn(() => fakeProvider(async () => okResult()));
    const m = createExecutionManager({ providers: { pyodide: factory } });
    expect(factory).not.toHaveBeenCalled();
    const r = await m.run({ language: 'python', source: 'print(1)', stdin: '' });
    expect(factory).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ status: 'ok', stdout: 'hi\n', provider: 'fake', runtime: 'Fake 1.0' });
  });
  it('rejects unknown languages and oversized input without calling a provider', async () => {
    const p = fakeProvider(async () => okResult());
    const m = createExecutionManager({ providers: { pyodide: () => p } });
    expect((await m.run({ language: 'cobol', source: '', stdin: '' })).status).toBe('unavailable');
    expect((await m.run({ language: 'python', source: 'x'.repeat(LANGUAGES.python.limits.sourceChars + 1), stdin: '' })).status).toBe('rejected');
    expect((await m.run({ language: 'python', source: '', stdin: 'x'.repeat(LANGUAGES.python.limits.stdinChars + 1) })).status).toBe('rejected');
    expect((await m.run({ language: 'python', source: 1, stdin: '' })).status).toBe('rejected');
    expect(p.run).not.toHaveBeenCalled();
  });
  it('turns provider exceptions into internal_error and honours an aborted signal', async () => {
    const m = createExecutionManager({ providers: { pyodide: () => fakeProvider(async () => { throw new Error('boom'); }) } });
    const r = await m.run({ language: 'python', source: '', stdin: '' });
    expect(r.status).toBe('internal_error');
    expect(r.message).toContain('boom');
    const ctrl = new AbortController(); ctrl.abort();
    expect((await m.run({ language: 'python', source: '', stdin: '' }, { signal: ctrl.signal })).status).toBe('cancelled');
  });
  it('reports a missing provider as unavailable', () => {
    const m = createExecutionManager({ providers: {} });
    expect(m.getState('python').status).toBe('unavailable');
  });
});

describe('Pyodide provider (simulated runner)', () => {
  let win;
  // jsdom lacks HTMLIFrameElement#sandbox (every real browser has it); the provider feature-detects it.
  if (!('sandbox' in document.createElement('iframe'))) {
    Object.defineProperty(HTMLIFrameElement.prototype, 'sandbox', { configurable: true, get() { return this.getAttribute('sandbox'); } });
  }
  beforeEach(() => {
    vi.useFakeTimers();
    win = {
      document, crypto: window.crypto, WebAssembly: {}, Worker: function Worker() {}, MessageChannel: function MessageChannel() {},
      setTimeout: (...a) => setTimeout(...a), addEventListener: (...a) => window.addEventListener(...a), removeEventListener: (...a) => window.removeEventListener(...a),
    };
  });
  afterEach(() => { vi.useRealTimers(); document.querySelectorAll('iframe').forEach((f) => f.remove()); });

  const frameOf = () => document.querySelector('iframe.execution-sandbox');
  const fromRunner = (data, over = {}) => act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, origin: 'null', source: frameOf().contentWindow, ...over }));
  });
  const limits = { timeMs: 1000, outputChars: 100 };

  it('creates the iframe with sandbox="allow-scripts" only, never allow-same-origin', () => {
    const p = createPyodideProvider({ win });
    p.prepare();
    const f = frameOf();
    expect(f.getAttribute('sandbox')).toBe('allow-scripts');
    expect(f.getAttribute('src')).toBe(`/runner/python.html?v=${PYODIDE_VERSION}`);
    expect(f.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(p.getState().status).toBe('loading');
  });

  it('reports unsupported browsers and creates no iframe (no fallback)', async () => {
    const p = createPyodideProvider({ win: { ...win, Worker: undefined } });
    const r = await p.run({ source: 'print(1)', stdin: '' }, { limits });
    expect(p.getState().status).toBe('unsupported');
    expect(r.status).toBe('unavailable');
    expect(frameOf()).toBeNull();
    expect(sandboxSupportProblem({ ...win, WebAssembly: undefined })).toMatch(/WebAssembly/);
  });

  it('fails clearly if the runner never answers', async () => {
    const p = createPyodideProvider({ win, helloTimeoutMs: 500 });
    p.prepare();
    await act(async () => { vi.advanceTimersByTime(600); });
    expect(p.getState()).toMatchObject({ status: 'failed', reason: expect.stringMatching(/did not respond/) });
  });

  it('runs once ready, accepting only the result with the current runId from the runner', async () => {
    const p = createPyodideProvider({ win });
    p.prepare();
    const post = vi.spyOn(frameOf().contentWindow, 'postMessage');
    await fromRunner({ type: 'status', state: 'ready', reason: '', runtime: 'Python 3.14.2' });
    const promise = p.run({ source: 'print("hi")', stdin: '' }, { limits });
    await act(async () => {});
    const sent = post.mock.calls.at(-1);
    expect(sent[1]).toBe('*');
    expect(Object.keys(sent[0]).sort()).toEqual(['limits', 'runId', 'source', 'stdin', 'type']);   // nothing else leaves the app
    const { runId } = sent[0];
    await fromRunner({ type: 'result', runId: 'f'.repeat(32), result: okResult({ stdout: 'forged\n' }) });   // wrong runId
    await act(() => { window.dispatchEvent(new MessageEvent('message', { data: { type: 'result', runId, result: okResult({ stdout: 'forged\n' }) }, origin: 'null', source: window })); });
    await fromRunner({ type: 'result', runId, result: okResult({ stdout: 'forged\n' }) }, { origin: window.location.origin });
    await fromRunner({ type: 'result', runId, result: okResult({ stdout: 'real\n' }) });
    const r = await promise;
    expect(r).toMatchObject({ status: 'ok', stdout: 'real\n', runtime: 'Python 3.14.2' });
    expect(p.stats.rejected).toBe(3);
  });

  it('times out with a backstop and replaces the runner if it stops answering', async () => {
    const p = createPyodideProvider({ win, backstopMs: 200 });
    p.prepare();
    const first = frameOf();
    await fromRunner({ type: 'status', state: 'ready', reason: '', runtime: '' });
    const promise = p.run({ source: 'while True: pass', stdin: '' }, { limits });
    await act(async () => {});
    await act(async () => { vi.advanceTimersByTime(1300); });
    expect((await promise).status).toBe('timeout');
    expect(frameOf()).not.toBe(first);
    expect(p.getState().status).toBe('loading');
  });

  it('cancels through the runner, then hard-resets if the runner does not confirm', async () => {
    const p = createPyodideProvider({ win, cancelGraceMs: 300 });
    p.prepare();
    const post = vi.spyOn(frameOf().contentWindow, 'postMessage');
    await fromRunner({ type: 'status', state: 'ready', reason: '', runtime: '' });
    const ctrl = new AbortController();
    const promise = p.run({ source: 'while True: pass', stdin: '' }, { limits: { ...limits, timeMs: 10_000 }, signal: ctrl.signal });
    await act(async () => {});
    const { runId } = post.mock.calls.at(-1)[0];
    ctrl.abort();
    expect(post.mock.calls.at(-1)[0]).toEqual({ type: 'cancel', runId });
    await act(async () => { vi.advanceTimersByTime(400); });
    expect((await promise).status).toBe('cancelled');
  });

  it('refuses a second run while one is in progress and reports a failed runtime', async () => {
    const p = createPyodideProvider({ win });
    p.prepare();
    await fromRunner({ type: 'status', state: 'ready', reason: '', runtime: '' });
    p.run({ source: 'x', stdin: '' }, { limits });
    expect((await p.run({ source: 'y', stdin: '' }, { limits })).status).toBe('rejected');
    p.dispose();
    const q = createPyodideProvider({ win });
    q.prepare();
    await fromRunner({ type: 'status', state: 'failed', reason: 'Python could not start: blocked', runtime: '' });
    expect(await q.run({ source: 'x', stdin: '' }, { limits })).toMatchObject({ status: 'unavailable', message: 'Python could not start: blocked' });
  });
});

describe('Python runner page states', () => {
  const managerWith = (initial, runImpl = async () => makeResult(okResult())) => {
    let state = initial;
    let listener = () => {};
    return {
      getState: () => state, subscribe: (_l, fn) => { listener = fn; return () => {}; }, prepare: vi.fn(), reset: vi.fn(),
      run: vi.fn(runImpl), push: (s) => act(() => { state = s; listener(s); }),
    };
  };
  const renderPage = (manager) => render(<MemoryRouter><PythonRunnerPage manager={manager} /></MemoryRouter>);

  it('shows loading, then ready, and prepares the runtime on open', () => {
    const m = managerWith({ status: 'loading', reason: '', runtime: '' });
    renderPage(m);
    expect(screen.getByRole('status')).toHaveTextContent(/Starting Python/);
    expect(m.prepare).toHaveBeenCalledWith('python');
    m.push({ status: 'ready', reason: '', runtime: 'Python 3.14.2 (Pyodide 314.0.8)' });
    expect(screen.getByRole('status')).toHaveTextContent('Python is ready. · Python 3.14.2 (Pyodide 314.0.8)');
  });

  it('shows a failure with Retry, and an unsupported browser with Run disabled (no fallback)', () => {
    const m = managerWith({ status: 'failed', reason: 'Python could not start: network error', runtime: '' });
    const { unmount } = renderPage(m);
    expect(screen.getByRole('status')).toHaveTextContent('Python could not start: network error');
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    expect(m.reset).toHaveBeenCalledWith('python');
    expect(screen.getByRole('button', { name: /^Run$/ })).toBeDisabled();
    unmount();
    renderPage(managerWith({ status: 'unsupported', reason: 'This browser does not support Web Workers.', runtime: '' }));
    expect(screen.getByRole('note')).toHaveTextContent(/cannot provide one/);
    expect(screen.getByRole('button', { name: /^Run$/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Restart Python/ })).toBeDisabled();
  });

  it.each([
    [okResult({ stdout: '' }), ['Finished', '(no output)']],
    [okResult({ status: 'compile_error', stdout: '', compileOutput: 'SyntaxError: invalid syntax\n', exitCode: null }), ['Syntax error', 'SyntaxError: invalid syntax']],
    [okResult({ status: 'runtime_error', stdout: 'before\n', stderr: 'ZeroDivisionError\n', exitCode: 1 }), ['Error while running', 'exit code 1', 'before', 'ZeroDivisionError']],
    [okResult({ status: 'output_limit', truncated: true }), ['Output limit reached', 'Output was cut off']],
    [okResult({ status: 'timeout', stdout: '', exitCode: null, timeMs: null, message: 'Stopped after 10 s (time limit).' }), ['Time limit reached', 'Stopped after 10 s']],
  ])('renders a %# result', async (res, texts) => {
    const m = managerWith({ status: 'ready', reason: '', runtime: '' }, async () => makeResult(res));
    renderPage(m);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Run$/ })); });
    const box = document.querySelector('.run-result');
    texts.forEach((t) => expect(box).toHaveTextContent(t));
    expect(m.run).toHaveBeenCalledWith({ language: 'python', source: LANGUAGES.python.starter, stdin: LANGUAGES.python.sampleStdin }, expect.anything());
  });

  it('Stop aborts the running program', async () => {
    let seen;
    const m = managerWith({ status: 'ready', reason: '', runtime: '' }, (_req, { signal }) => new Promise((res) => { seen = signal; signal.addEventListener('abort', () => res(makeResult({ status: 'cancelled' }))); }));
    renderPage(m);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Run$/ })); });
    expect(screen.getByRole('button', { name: /Stop/ })).toBeEnabled();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Stop/ })); });
    expect(seen.aborted).toBe(true);
    expect(document.querySelector('.run-result')).toHaveTextContent('Stopped');
  });
});

describe('runner policy is identical in the frontend and in Flask (contract)', () => {
  const py = read('backend/app/security.py');

  it('same CSP for the same origin', () => {
    const template = [...py.match(/RUNNER_CSP_TEMPLATE = \(([\s\S]*?)\n\)/)[1].matchAll(/"([^"]*)"/g)].map((m) => m[1]).join('');
    const origin = 'https://vlp.example';
    expect(template.replaceAll('{origin}', origin).replaceAll('{version}', PYODIDE_VERSION)).toBe(runnerCsp(origin));
  });
  it('same headers and the same pinned Pyodide version everywhere', () => {
    const dict = (name) => Object.fromEntries([...py.match(new RegExp(`${name} = \\{([\\s\\S]*?)\\n\\}`))[1].matchAll(/"([^"]+)": "([^"]*)"/g)].map((m) => [m[1], m[2]]));
    expect(dict('RUNNER_HEADERS')).toEqual(RUNNER_HEADERS);
    expect(dict('PYODIDE_ASSET_HEADERS')).toEqual(PYODIDE_ASSET_HEADERS);
    expect(py).toContain(`PYODIDE_VERSION = "${PYODIDE_VERSION}"`);
    expect(JSON.parse(read('package.json')).dependencies.pyodide).toBe(PYODIDE_VERSION);
    expect(JSON.parse(read('node_modules/pyodide/package.json')).version).toBe(PYODIDE_VERSION);
  });
  it('the CSP blocks every network channel except the Pyodide files', () => {
    const csp = runnerCsp('https://vlp.example');
    expect(csp).toMatch(/^default-src 'none';/);
    expect(csp).toContain("connect-src https://vlp.example/pyodide/314.0.8/;");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain('sandbox allow-scripts');
    expect(csp).not.toMatch(/'unsafe-eval'|'unsafe-inline'|allow-same-origin|\*/);
  });
  it('no code path adds allow-same-origin to the sandbox', () => {
    for (const file of ['src/execution/providers/pyodideProvider.js', 'public/runner/python-runner.js', 'public/runner/python.html']) {
      expect(read(file).replace(/never add allow-same-origin|NO allow-same-origin/g, '')).not.toMatch(/allow-same-origin/);
    }
  });
});
