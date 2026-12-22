#!/usr/bin/env node
/**
 * SA-4 (Phase 3): no execution-engine URL, token or internal address may reach the browser.
 *
 * Builds the frontend into a temporary folder with dummy server-side settings in the
 * environment (as a careless deployment might have), then scans every built file for them
 * and for engine-specific strings. Exit code 1 on any finding. Cross-platform (Node only).
 *
 *   npm run scan:dist
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const DUMMIES = {
  VLP_EXEC_PROVIDER_URL: 'http://10.77.77.77:2358/sa4-provider-url',
  VLP_EXEC_PROVIDER_TOKEN: 'sa4-token-0f9e8d7c6b5a',
  VLP_SECRET_KEY: 'sa4-secret-key-1a2b3c4d',
};
const PATTERNS = [
  /\/api\/v2\/piston/i, /judge0/i, /X-Auth-Token/i, /X-Auth-User/i,
  /\b(?:10|127)\.\d{1,3}\.\d{1,3}\.\d{1,3}:\d{2,5}\b/, /\b192\.168\.\d{1,3}\.\d{1,3}\b/,
];

const out = mkdtempSync(join(tmpdir(), 'vlp-sa4-'));
try {
  const env = { ...process.env, ...DUMMIES };
  delete env.VITE_PISTON_URL;     // the legacy browser hook (removed in Phase 5) must stay unset
  const build = spawnSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'],
    { cwd: root, env, encoding: 'utf8' });
  if (build.status !== 0) {
    console.error(build.stdout, build.stderr);
    process.exit(2);
  }
  const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
  walk(out);
  const findings = [];
  for (const file of files) {
    if (/[\\/]pyodide[\\/]/.test(file)) continue;          // third-party runtime, not built from our source
    if (!/\.(js|mjs|css|html|json|map|txt)$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    for (const [name, value] of Object.entries(DUMMIES)) if (text.includes(value)) findings.push(`${file}: contains ${name}`);
    for (const re of PATTERNS) { const m = text.match(re); if (m) findings.push(`${file}: matches ${re} → "${m[0]}"`); }
  }
  if (findings.length) {
    console.error(`SA-4 FAILED — ${findings.length} finding(s):\n${findings.join('\n')}`);
    process.exit(1);
  }
  console.log(`SA-4 passed: ${files.length} built files scanned; no engine URL, token, secret or internal address found.`);
} finally {
  rmSync(out, { recursive: true, force: true });
}
