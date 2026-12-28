// Chooses where Netlify proxies /api/* (deployment: Render by default, PythonAnywhere optionally).
//
// netlify.toml names the Render service. A Netlify site that should use another backend (for example the free
// PythonAnywhere set-up) sets the site environment variable VLP_API_ORIGIN, e.g. https://<username>.pythonanywhere.com,
// and this script — run first in the build command — rewrites only the target of the /api/* redirect in the
// build's copy of netlify.toml. Netlify reads [[redirects]] after the build command, so the change applies to that
// deploy; signed proxy redirects are only supported in netlify.toml (not _redirects), which is why the file is
// edited rather than a _redirects rule added. Without VLP_API_ORIGIN nothing is changed (the Render set-up).
//
// The value must be an https origin with nothing else (no path, query, credentials or port). Anything else fails the
// build instead of quietly falling back to Render. The /api/* rule must still be signed with VLP_PROXY_SIGNATURE_SECRET.
//
// Usage: node scripts/netlify-api-target.mjs [--file netlify.toml] [--dry-run]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SIGNED_LINE = 'signed = "VLP_PROXY_SIGNATURE_SECRET"';

export function parseOrigin(raw) {
  const value = String(raw ?? '').trim();
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`VLP_API_ORIGIN is not a URL: ${JSON.stringify(value)}`);
  }
  if (url.protocol !== 'https:') throw new Error('VLP_API_ORIGIN must start with https://');
  if (url.username || url.password) throw new Error('VLP_API_ORIGIN must not contain a user name or password');
  if (url.port) throw new Error('VLP_API_ORIGIN must not contain a port');
  if (url.pathname !== '/' || url.search || url.hash || /[?#]/.test(value)) {
    throw new Error('VLP_API_ORIGIN must be only the origin, e.g. https://example.pythonanywhere.com (no path)');
  }
  if (value.replace(/\/$/, '').toLowerCase() !== url.origin) throw new Error(`VLP_API_ORIGIN must be written as ${url.origin}`);
  return url.origin;
}

// Returns { text, from, to } with the /api/* rule's target replaced; throws if the rule is not exactly as expected.
export function applyApiTarget(toml, origin) {
  const blocks = toml.split(/(?=^\[\[redirects\]\]\s*$)/m);
  const api = blocks.filter((b) => /^\s*from\s*=\s*"\/api\/\*"\s*$/m.test(b));
  if (api.length !== 1) throw new Error(`netlify.toml must contain exactly one [[redirects]] rule from "/api/*" (found ${api.length})`);
  const block = api[0];
  const targets = [...block.matchAll(/^(\s*to\s*=\s*")(https:\/\/[^"/]+)(\/api\/:splat")\s*$/gm)];
  if (targets.length !== 1) throw new Error('the /api/* rule must have exactly one target of the form "https://<host>/api/:splat"');
  for (const required of [SIGNED_LINE, 'status = 200', 'force = true']) {
    if (!block.split('\n').some((line) => line.trim() === required)) throw new Error(`the /api/* rule must keep: ${required}`);
  }
  const from = targets[0][2];
  const to = origin ?? from;
  const updated = block.replace(targets[0][0], `${targets[0][1]}${to}${targets[0][3]}`);
  return { text: toml.replace(block, updated), from, to };
}

function main(argv) {
  const file = argv.includes('--file') ? argv[argv.indexOf('--file') + 1] : 'netlify.toml';
  const dryRun = argv.includes('--dry-run');
  const raw = process.env.VLP_API_ORIGIN;
  const toml = readFileSync(file, 'utf8');
  if (!raw || !raw.trim()) {
    const { from } = applyApiTarget(toml, null);   // still validates the rule
    console.log(`netlify-api-target: /api/* → ${from} (default in ${file}; VLP_API_ORIGIN not set)`);
    return;
  }
  const origin = parseOrigin(raw);
  const { text, from, to } = applyApiTarget(toml, origin);
  if (!dryRun) {
    writeFileSync(file, text);
    if (applyApiTarget(readFileSync(file, 'utf8'), null).from !== to) throw new Error('netlify.toml was not updated');
  }
  console.log(`netlify-api-target: /api/* → ${to} (was ${from}; signed with VLP_PROXY_SIGNATURE_SECRET)${dryRun ? ' [dry run]' : ''}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(`netlify-api-target: ${e.message}`);
    process.exit(1);
  }
}
