#!/usr/bin/env node
// Cross-platform runner for the Python parts of the project (Windows, macOS, Linux).
//
//   node scripts/py.mjs test [pytest args]   run the backend tests       (npm run test:backend)
//   node scripts/py.mjs e2e-server            fresh DB + Flask API for E2E (used by playwright.config.js)
//   node scripts/py.mjs listings              compile/run code listings   (npm run verify:listings)
//   node scripts/py.mjs fill-bank             rebuild the fill-in-the-line bank (npm run build:fill-bank)
//
// Python is chosen in this order: $VLP_PYTHON, the backend virtualenv
// (backend/.venv/Scripts/python.exe on Windows, backend/.venv/bin/python elsewhere),
// then — only for `listings`, which needs no backend packages — python3 / python / py -3 on PATH.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, rmSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';

export function venvPython(root = ROOT, platform = process.platform) {
  return platform === 'win32'
    ? join(root, 'backend', '.venv', 'Scripts', 'python.exe')
    : join(root, 'backend', '.venv', 'bin', 'python');
}

function works(cmd, args) {
  const r = spawnSync(cmd, [...args, '--version'], { stdio: 'ignore' });
  return r.status === 0;
}

/** Returns [command, ...prefixArgs] or null. */
export function findPython({ allowSystem = false, env = process.env } = {}) {
  if (env.VLP_PYTHON) return [env.VLP_PYTHON];
  const venv = venvPython();
  if (existsSync(venv)) return [venv];
  if (!allowSystem) return null;
  for (const candidate of [['python3'], ['python'], ['py', '-3']]) {
    if (works(candidate[0], candidate.slice(1))) return candidate;
  }
  return null;
}

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

const NO_VENV = `Backend virtualenv not found (${venvPython()}).
Create it first (see README "Quick start"):
  cd backend
  python -m venv .venv
  ${isWin ? '.venv\\Scripts\\python -m pip' : '.venv/bin/python -m pip'} install -r requirements-dev.txt
Or set VLP_PYTHON to a Python that has the backend requirements installed.`;

/** Run to completion, forwarding stdio and Ctrl+C; exits with the child's code. */
function run(cmd, args, options) {
  const child = spawn(cmd, args, { stdio: 'inherit', ...options });
  const forward = (sig) => child.kill(sig);
  process.on('SIGINT', forward);
  process.on('SIGTERM', forward);
  child.on('error', (err) => fail(`Could not start ${cmd}: ${err.message}`));
  child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}

export function removeDatabase(file) {
  // -journal too: a rollback journal left by a crash (VLP_SQLITE_JOURNAL_MODE=delete) would be replayed onto the
  // new database of the same name.
  for (const suffix of ['', '-wal', '-shm', '-journal']) rmSync(file + suffix, { force: true });
}

function main([command, ...rest]) {
  if (command === 'test') {
    const py = findPython() ?? fail(NO_VENV);
    return run(py[0], [...py.slice(1), '-m', 'pytest', '-q', ...rest], { cwd: join(ROOT, 'backend') });
  }
  if (command === 'e2e-server') {
    const py = findPython() ?? fail(NO_VENV);
    const db = resolve(ROOT, process.env.VLP_E2E_DB || 'test-results/e2e.sqlite3');
    mkdirSync(dirname(db), { recursive: true });
    removeDatabase(db);
    return run(py[0], [...py.slice(1), join('backend', 'run.py')], {
      cwd: ROOT,
      env: { ...process.env, VLP_SECRET_KEY: process.env.VLP_SECRET_KEY || 'e2e-secret', VLP_DATABASE: db },
    });
  }
  if (command === 'fill-bank') {
    const py = findPython({ allowSystem: true }) ?? fail('Python 3 not found. Install it or set VLP_PYTHON.');
    const exported = spawnSync(process.execPath, [join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--config', 'scripts/listings.config.js'], { cwd: ROOT, stdio: 'inherit' });
    if (exported.status !== 0) fail('Exporting the listings failed.');
    return run(py[0], [...py.slice(1), '-I', join('scripts', 'build_fill_line_bank.py')], { cwd: ROOT });
  }
  if (command === 'listings') {
    const py = findPython({ allowSystem: true }) ?? fail('Python 3 not found. Install it or set VLP_PYTHON.');
    return run(py[0], [...py.slice(1), '-I', join('scripts', 'verify_listings.py'), ...rest], { cwd: ROOT });
  }
  fail('Usage: node scripts/py.mjs <test | e2e-server | listings | fill-bank> [args]');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
