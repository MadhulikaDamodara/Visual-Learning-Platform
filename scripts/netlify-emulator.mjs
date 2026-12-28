/**
 * Local stand-in for Netlify, used to test the production topology before deploying (Phase 3 of the deployment).
 * It serves dist/ with the rules Netlify would apply, read from the real files:
 *  - dist/_headers (written by scripts/netlify-postbuild.mjs), matched against the request path;
 *  - netlify.toml [[redirects]]: the /api proxy (target host replaced by EMU_API_ORIGIN, request signed like Netlify:
 *    X-Nf-Sign HS256 token with VLP_PROXY_SIGNATURE_SECRET, X-Nf-Client-Connection-Ip, X-Forwarded-For) and the
 *    SPA fallback (real files win).
 * Not a full Netlify implementation; behaviour that only the real host shows is verified after deployment.
 * Usage: EMU_PORT=8888 EMU_API_ORIGIN=http://127.0.0.1:5055 VLP_PROXY_SIGNATURE_SECRET=… node scripts/netlify-emulator.mjs
 */
import { createServer, request as httpRequest } from 'node:http';
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.EMU_PORT || 8888);
const API = new URL(process.env.EMU_API_ORIGIN || 'http://127.0.0.1:5055');
const SECRET = process.env.VLP_PROXY_SIGNATURE_SECRET || '';

// ── netlify.toml [[redirects]] (minimal parser for the keys this project uses) ──
const toml = readFileSync(join(ROOT, 'netlify.toml'), 'utf8');
const redirects = toml.split('[[redirects]]').slice(1).map((blk) => Object.fromEntries([...blk.matchAll(/^\s*(\w+)\s*=\s*(?:"([^"]*)"|(\S+))/gm)].map((m) => [m[1], m[2] ?? m[3]])));
const toRegex = (from) => new RegExp(`^${from.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '(.*)').replace(/:(\w+)/g, '([^/]+)')}$`);

// ── dist/_headers ──
const headerRules = readFileSync(join(DIST, '_headers'), 'utf8').split(/\n(?=\/)/).map((b) => b.trim()).filter((b) => b.startsWith('/')).map((b) => {
  const [path, ...lines] = b.split('\n');
  return { re: toRegex(path.trim()), headers: lines.map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]) };
});
function applyHeaders(res, path) {
  const merged = {};
  for (const r of headerRules) if (r.re.test(path)) for (const [k, v] of r.headers) merged[k] = merged[k] ? `${merged[k]}, ${v}` : v;   // Netlify joins duplicates
  for (const [k, v] of Object.entries(merged)) res.setHeader(k, v);
  return merged;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.zip': 'application/zip', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain', '.woff2': 'font/woff2' };
const b64 = (x) => Buffer.from(x).toString('base64url');
const sign = () => { const h = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' })); const p = b64(JSON.stringify({ iss: 'netlify', site_url: `http://localhost:${PORT}`, exp: Math.floor(Date.now() / 1000) + 60 })); return `${h}.${p}.${createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}`; };

function proxy(req, res, target) {
  const client = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  const headers = { ...req.headers, host: API.host, 'x-forwarded-for': [req.headers['x-forwarded-for'], client].filter(Boolean).join(', '), 'x-nf-client-connection-ip': client };
  if (SECRET) headers['x-nf-sign'] = sign();
  const up = httpRequest({ host: API.hostname, port: API.port, method: req.method, path: target, headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  up.on('error', () => { res.writeHead(502, { 'Content-Type': 'text/plain' }); res.end('Bad gateway (emulator)'); });
  req.pipe(up);
}

function serveFile(res, file, path) {
  applyHeaders(res, path);
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
  res.setHeader('Content-Length', statSync(file).size);
  res.end(readFileSync(file));
}

createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = decodeURIComponent(url.pathname);
  for (const r of redirects) {
    const m = path.match(toRegex(r.from));
    if (!m) continue;
    const isFile = (p) => { const f = normalize(join(DIST, p)); return f.startsWith(DIST) && existsSync(f) && statSync(f).isFile() ? f : null; };
    if (/^https?:/.test(r.to)) {
      if (!r.force && isFile(path)) break;
      const target = new URL(r.to.replace(':splat', m[1] ?? '')).pathname + url.search;
      return proxy(req, res, target);
    }
    const direct = isFile(path) || isFile(join(path, 'index.html'));
    if (direct && !r.force) return serveFile(res, direct, path);
    res.statusCode = Number(r.status || 200);
    return serveFile(res, join(DIST, r.to), path);
  }
  res.writeHead(404); res.end('Not found');
}).listen(PORT, () => console.log(`netlify-emulator on http://localhost:${PORT} → API ${API.origin}${SECRET ? ' (signed)' : ''}`));
