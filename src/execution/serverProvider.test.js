/**
 * Phase 3 — the server provider (C++/Java through /api/execution) and its registry entries.
 * The API is mocked; nothing here claims a real engine works.
 */
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { createExecutionManager } from './ExecutionManager';
import { createServerProvider } from './providers/serverProvider';
import { getLanguage, languageList } from './languages';
import { STATUSES } from './contract';

const languagesReply = (cpp, java = cpp, runtime = '') => ({
  languages: [
    { id: 'cpp', label: 'C++', where: 'server', available: cpp === null, reason: cpp, runtime },
    { id: 'java', label: 'Java', where: 'server', available: java === null, reason: java, runtime },
  ],
});

function fakeApi(handlers) {
  const calls = [];
  const request = vi.fn(async (method, path, body) => {
    calls.push({ method, path, body });
    const handler = handlers[`${method} ${path.replace(/runs\/[^/]+\/cancel/, 'runs/:id/cancel')}`];
    if (!handler) throw new ApiError(404, 'Unknown endpoint.');
    return handler(body);
  });
  return { request, calls };
}

describe('registry', () => {
  it('registers C++ and Java for the server provider, Python stays in the browser', () => {
    expect(languageList().map((l) => [l.id, l.provider])).toEqual([['python', 'pyodide'], ['cpp', 'server'], ['java', 'server']]);
    expect(getLanguage('cpp').limits.sourceChars).toBe(65_536);
    expect(getLanguage('java').fileName).toBe('Main.java');
  });
});

describe('server provider availability', () => {
  it('no engine configured (the default): unavailable with an honest reason', async () => {
    const { request } = fakeApi({ 'GET /execution/languages': () => languagesReply('not_configured') });
    const p = createServerProvider({ request });
    expect(p.getState('cpp').status).toBe('idle');
    const loading = p.prepare('cpp');
    expect(p.getState('cpp').status).toBe('loading');
    await loading;
    expect(p.getState('cpp')).toMatchObject({ status: 'unavailable', reason: expect.stringMatching(/Not available on this server/) });
    expect(p.getState('java').status).toBe('unavailable');
  });

  it('guest: sign in required; signed in: ready (states are stable objects)', async () => {
    const reply = { current: languagesReply('sign_in_required') };
    const { request } = fakeApi({ 'GET /execution/languages': () => reply.current });
    const p = createServerProvider({ request });
    await p.prepare('cpp');
    expect(p.getState('cpp').reason).toMatch(/Sign in/);
    const listener = vi.fn();
    p.subscribe(listener);
    reply.current = languagesReply(null, null, 'GCC 13');
    p.reset();
    await p.prepare('cpp');
    expect(p.getState('cpp')).toMatchObject({ status: 'ready', runtime: 'GCC 13' });
    expect(p.getState('cpp')).toBe(p.getState('cpp'));
    expect(listener).toHaveBeenCalled();
  });

  it('server unreachable: unavailable, and the next prepare asks again', async () => {
    let up = false;
    const { request } = fakeApi({ 'GET /execution/languages': () => { if (!up) throw new ApiError(0, 'Cannot reach the server.'); return languagesReply(null); } });
    const p = createServerProvider({ request });
    await p.prepare('cpp');
    expect(p.getState('cpp')).toMatchObject({ status: 'unavailable', reason: 'Cannot reach the server.' });
    up = true;
    await p.prepare('cpp');
    expect(p.getState('cpp').status).toBe('ready');
  });
});

describe('server provider runs (through the ExecutionManager)', () => {
  const manager = (request) => createExecutionManager({ providers: { server: () => createServerProvider({ request, newRunId: () => 'a'.repeat(32) }) } });

  it('sends language, source, stdin and a run id; returns the normalised result', async () => {
    const { request, calls } = fakeApi({
      'POST /execution/runs': () => ({ run_id: 'a'.repeat(32), result: { status: 'ok', stdout: 'Hello, Ada!\n', exitCode: 0, extra: 'dropped' } }),
    });
    const r = await manager(request).run({ language: 'cpp', source: 'int main(){}', stdin: 'Ada\n' });
    expect(calls[0]).toEqual({ method: 'POST', path: '/execution/runs', body: { language: 'cpp', source: 'int main(){}', stdin: 'Ada\n', run_id: 'a'.repeat(32) } });
    expect(r).toMatchObject({ status: 'ok', stdout: 'Hello, Ada!\n', exitCode: 0, provider: 'server' });
    expect(r).not.toHaveProperty('extra');
  });

  it.each([
    [new ApiError(503, 'C++ and Java are not available on this server.', {}, 'execution_not_configured'), 'unavailable', /not available on this server/],
    [new ApiError(503, 'Code execution is temporarily unavailable.', {}, 'provider_unavailable'), 'unavailable', /temporarily/],
    [new ApiError(401, 'You need to log in.'), 'unavailable', /Sign in/],
    [new ApiError(429, 'Your previous program is still running.', {}, 'run_in_progress'), 'rejected', /still running/],
    [new ApiError(400, 'Invalid input.', { source: 'Must be at most 65,536 bytes.' }), 'rejected', /Invalid input/],
    [new ApiError(0, 'Cannot reach the server.'), 'unavailable', /Cannot reach/],
    [new ApiError(500, 'Internal server error.'), 'internal_error', /Internal/],
  ])('maps API error %# to a known status, never a fake success', async (error, status, message) => {
    const { request } = fakeApi({ 'POST /execution/runs': () => { throw error; } });
    const r = await manager(request).run({ language: 'java', source: 'class Main {}', stdin: '' });
    expect(STATUSES).toContain(r.status);
    expect(r.status).toBe(status);
    expect(r.message).toMatch(message);
  });

  it('Stop asks the server to cancel that run and reports "cancelled"', async () => {
    let finish;
    const { request, calls } = fakeApi({
      'POST /execution/runs': () => new Promise((_, reject) => { finish = reject; }),
      'POST /execution/runs/:id/cancel': () => { finish(new ApiError(0, 'aborted')); return { status: 'cancelling' }; },
    });
    const ctrl = new AbortController();
    const pending = manager(request).run({ language: 'cpp', source: 'int main(){for(;;);}', stdin: '' }, { signal: ctrl.signal });
    await Promise.resolve();
    ctrl.abort();
    const r = await pending;
    expect(r.status).toBe('cancelled');
    expect(calls.map((c) => c.path)).toEqual(['/execution/runs', `/execution/runs/${'a'.repeat(32)}/cancel`]);
  });

  it('client-side limits are checked before anything is sent', async () => {
    const { request } = fakeApi({});
    const r = await manager(request).run({ language: 'cpp', source: 'x'.repeat(65_537), stdin: '' });
    expect(r.status).toBe('rejected');
    expect(request).not.toHaveBeenCalled();
  });
});
