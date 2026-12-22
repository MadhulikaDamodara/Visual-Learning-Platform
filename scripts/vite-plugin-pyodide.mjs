/**
 * Self-hosted Pyodide for the browser Python runner (Phase 2). No extra dependency:
 *
 * - dev:     serves node_modules/pyodide/<file> at /pyodide/<version>/<file>
 * - build:   copies those files to dist/pyodide/<version>/ plus pre-compressed .br and .gz copies
 * - preview: serves dist/pyodide/... using the pre-compressed copy the browser accepts
 * - dev + preview: adds the runner page's security headers (CSP, frame rules) and the
 *   Pyodide files' CORS/caching headers. Production (Flask) sets the same headers.
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { brotliCompressSync, constants as zlib, gzipSync } from 'node:zlib';
import {
  PYODIDE_ASSET_HEADERS, PYODIDE_CONTENT_TYPES, PYODIDE_FILES, PYODIDE_PATH, PYODIDE_VERSION,
  RUNNER_HEADERS, runnerCsp,
} from '../src/execution/runtimeConfig.js';

const require = createRequire(import.meta.url);

function pyodideSourceDir() {
  const pkg = require.resolve('pyodide/package.json');
  const { version } = JSON.parse(readFileSync(pkg, 'utf8'));
  if (version !== PYODIDE_VERSION) {
    throw new Error(`pyodide ${version} is installed but ${PYODIDE_VERSION} is required (src/execution/runtimeConfig.js). Run npm ci.`);
  }
  return dirname(pkg);
}

/** Picks the best pre-compressed variant the client accepts. */
function pickEncoding(acceptEncoding, file) {
  const accepted = String(acceptEncoding || '').toLowerCase();
  if (/\bbr\b/.test(accepted) && existsSync(`${file}.br`)) return ['br', `${file}.br`];
  if (/\bgzip\b/.test(accepted) && existsSync(`${file}.gz`)) return ['gzip', `${file}.gz`];
  return [null, file];
}

function serveAsset(req, res, dir) {
  const name = decodeURIComponent(req.url.split('?')[0].slice(PYODIDE_PATH.length));
  if (!PYODIDE_FILES.includes(name)) { res.statusCode = 404; res.end('Not found'); return; }
  const [encoding, file] = pickEncoding(req.headers['accept-encoding'], join(dir, name));
  for (const [k, v] of Object.entries(PYODIDE_ASSET_HEADERS)) res.setHeader(k, v);
  res.setHeader('Content-Type', PYODIDE_CONTENT_TYPES[extname(name)] ?? 'application/octet-stream');
  res.setHeader('Vary', 'Accept-Encoding');
  if (encoding) res.setHeader('Content-Encoding', encoding);
  res.setHeader('Content-Length', statSync(file).size);
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file).pipe(res);
}

function middleware(assetDir) {
  return (req, res, next) => {
    const path = (req.url || '').split('?')[0];
    if (path.startsWith(PYODIDE_PATH)) return serveAsset(req, res, assetDir());
    if (path.startsWith('/pyodide/')) { res.statusCode = 404; res.end('Unknown Pyodide version'); return undefined; }
    if (path.startsWith('/runner/')) {
      const origin = `${req.socket?.encrypted ? 'https' : 'http'}://${req.headers.host}`;
      res.setHeader('Content-Security-Policy', runnerCsp(origin));
      for (const [k, v] of Object.entries(RUNNER_HEADERS)) res.setHeader(k, v);
    }
    return next();
  };
}

export function compressAssets(dir) {
  const sizes = {};
  for (const name of PYODIDE_FILES) {
    const file = join(dir, name);
    const raw = readFileSync(file);
    const gz = gzipSync(raw, { level: 9 });
    const br = brotliCompressSync(raw, { params: { [zlib.BROTLI_PARAM_QUALITY]: 9, [zlib.BROTLI_PARAM_SIZE_HINT]: raw.length } });
    // Keep a compressed copy only if it saves at least 5 % (python_stdlib.zip is already compressed).
    const worth = (c) => c.length < raw.length * 0.95;
    if (worth(gz)) writeFileSync(`${file}.gz`, gz);
    if (worth(br)) writeFileSync(`${file}.br`, br);
    sizes[name] = { raw: raw.length, gzip: worth(gz) ? gz.length : raw.length, br: worth(br) ? br.length : raw.length };
  }
  return sizes;
}

export default function pyodidePlugin() {
  let outDir = 'dist';
  let root = process.cwd();
  let command = 'serve';
  return {
    name: 'vlp-pyodide',
    configResolved(config) { outDir = config.build.outDir; root = config.root; command = config.command; },
    configureServer(server) { server.middlewares.use(middleware(pyodideSourceDir)); },
    configurePreviewServer(server) { server.middlewares.use(middleware(() => resolve(root, outDir, PYODIDE_PATH.slice(1)))); },
    closeBundle() {
      if (command !== 'build') return;   // only real builds (not the dev server or Vitest)
      const src = pyodideSourceDir();
      const dest = resolve(root, outDir, PYODIDE_PATH.slice(1));
      mkdirSync(dest, { recursive: true });
      for (const name of PYODIDE_FILES) writeFileSync(join(dest, name), readFileSync(join(src, name)));
      const sizes = compressAssets(dest);
      const mb = (n) => `${(n / 1e6).toFixed(2)} MB`;
      const total = Object.values(sizes).reduce((a, s) => ({ raw: a.raw + s.raw, gzip: a.gzip + s.gzip, br: a.br + s.br }), { raw: 0, gzip: 0, br: 0 });
      this.info?.(`Pyodide ${PYODIDE_VERSION}: ${mb(total.raw)} raw, ${mb(total.gzip)} gzip, ${mb(total.br)} brotli`);
      console.log(`[vlp-pyodide] Pyodide ${PYODIDE_VERSION} copied to ${PYODIDE_PATH}: ${mb(total.raw)} raw, ${mb(total.gzip)} gzip, ${mb(total.br)} brotli`);
    },
  };
}
