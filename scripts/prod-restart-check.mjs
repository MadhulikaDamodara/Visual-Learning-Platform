/**
 * Deployment Phase 3: data survives a backend restart (production mode, behind the Netlify stand-in).
 * Registers a student, saves a bookmark, progress and a practice attempt, restarts the API process, then checks that
 * (1) the existing session cookie still works (persistent VLP_SECRET_KEY) and (2) a fresh login sees the same data.
 * Usage: node scripts/prod-restart-check.mjs   (needs dist/ built and backend/.venv)
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';

const SECRET = 'restart-check-proxy-secret';
const DB = 'test-results/prod-restart/vlp.sqlite3';
const env = { ...process.env, VLP_ENV: 'production', VLP_SECRET_KEY: 'restart-check-secret', VLP_DATABASE: `../${DB}`, VLP_PROXY_SIGNATURE_SECRET: SECRET, VLP_REQUIRE_PROXY_SIGNATURE: '1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const up = async (url) => { for (let i = 0; i < 60; i++) { try { if ((await fetch(url)).ok) return; } catch { /* starting */ } await sleep(250); } throw new Error(`not up: ${url}`); };
const api = () => spawn('backend/.venv/bin/gunicorn', ['wsgi:app', '--chdir', 'backend', '--workers', '2', '--bind', '127.0.0.1:5066'], { env, stdio: 'ignore' });
const stop = (p) => new Promise((r) => { p.once('exit', r); p.kill('SIGTERM'); });

rmSync('test-results/prod-restart', { recursive: true, force: true });
mkdirSync('test-results/prod-restart', { recursive: true });
const emu = spawn('node', ['scripts/netlify-emulator.mjs'], { env: { ...process.env, EMU_PORT: '8899', EMU_API_ORIGIN: 'http://127.0.0.1:5066', VLP_PROXY_SIGNATURE_SECRET: SECRET }, stdio: 'ignore' });
let server = api();
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
try {
  await up('http://127.0.0.1:5066/api/health'); await up('http://localhost:8899/');
  const H = { 'Content-Type': 'application/json', 'X-Requested-With': 'VLP' };
  const call = (path, opts = {}, cookie = '') => fetch(`http://localhost:8899/api${path}`, { ...opts, headers: { ...H, ...(cookie ? { Cookie: cookie } : {}), ...(opts.headers ?? {}) } });
  const email = `restart-${Date.now()}@example.com`;
  const reg = await call('/auth/register', { method: 'POST', body: JSON.stringify({ display_name: 'Restart Check', email, password: 'restart123' }) });
  const cookie = (reg.headers.get('set-cookie') ?? '').split(';')[0];
  check('register through the proxy', reg.status === 201, `cookie ${/vlp_session=/.test(cookie) ? 'set' : 'missing'}; attributes: ${(reg.headers.get('set-cookie') ?? '').split(';').slice(1).map((x) => x.trim().split('=')[0]).join(', ')}`);
  check('direct API access without the proxy is refused', (await fetch('http://127.0.0.1:5066/api/auth/me')).status === 403);
  check('bookmark saved', (await call('/me/bookmarks/sorting/bubble-sort', { method: 'PUT' }, cookie)).status === 200);
  check('progress saved', (await call('/me/progress/graphs/bfs', { method: 'PUT', body: JSON.stringify({ status: 'completed' }) }, cookie)).ok);
  check('practice attempt saved', (await call('/me/attempts', { method: 'POST', body: JSON.stringify({ lesson_key: 'dp/lcs', question_id: 'lcs-mcq-1', question_type: 'mcq', correct: true, hint_used: false }) }, cookie)).status === 201);
  const before = await (await call('/me/state', {}, cookie)).json();
  await stop(server);
  check('API process stopped', true);
  server = api();
  await up('http://127.0.0.1:5066/api/health');
  check('database file still on disk after restart', statSync(DB).size > 0, `${statSync(DB).size} bytes at ${DB}`);
  const meOld = await call('/auth/me', {}, cookie);
  check('existing session still valid after restart', meOld.status === 200 && (await meOld.json()).user?.email === email);
  const login = await call('/auth/login', { method: 'POST', body: JSON.stringify({ email, password: 'restart123' }) });
  const cookie2 = (login.headers.get('set-cookie') ?? '').split(';')[0];
  check('login after restart', login.status === 200);
  const after = await (await call('/me/state', {}, cookie2)).json();
  const keys = (list) => (list ?? []).map((x) => x.lesson_key).sort().join();
  check('bookmarks survived', keys(after.bookmarks) === keys(before.bookmarks) && keys(after.bookmarks).includes('sorting/bubble-sort'), keys(after.bookmarks));
  check('progress survived', (after.progress ?? []).some((p) => p.lesson_key === 'graphs/bfs' && p.status === 'completed'), JSON.stringify(after.progress));
  check('practice statistics survived', (after.stats?.total ?? 0) >= 1 && (after.stats?.total ?? -1) === (before.stats?.total ?? -2));
} catch (e) {
  check('restart check ran', false, e.message);
} finally {
  await stop(server); emu.kill('SIGTERM');
  mkdirSync('docs/17_EVIDENCE/deployment', { recursive: true });
  writeFileSync('docs/17_EVIDENCE/deployment/restart-persistence.json', JSON.stringify(results, null, 1));
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
}
