/**
 * Single source of truth for the browser Python runtime (Phase 2, AU-09 long-term).
 *
 * Used by the app (provider), by scripts/vite-plugin-pyodide.mjs (dev/preview/build) and
 * mirrored in backend/app/security.py for production — a contract test keeps the copies equal.
 */
export const PYODIDE_VERSION = '314.0.8';

/** Files Pyodide needs at runtime (self-hosted; no CDN). */
export const PYODIDE_FILES = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];

export const PYODIDE_PATH = `/pyodide/${PYODIDE_VERSION}/`;
export const RUNNER_PAGE = '/runner/python.html';
export const RUNNER_SCRIPT = '/runner/python-runner.js';

/**
 * Content-Security-Policy of the sandboxed runner page (and, by inheritance, its data: Worker).
 * `origin` is the app origin, e.g. "https://vlp.example". It is spelled out instead of 'self'
 * because the runner's own origin is opaque ("null").
 *
 * - default-src 'none'  → images, media, fonts, styles, frames, objects, manifests: all blocked
 * - script-src          → only the runner script and the versioned Pyodide files (+ WebAssembly)
 * - worker-src data:    → only the runner's own data: Worker
 * - connect-src         → fetch/XHR/WebSocket/EventSource/sendBeacon only to the Pyodide files
 * - form-action 'none', base-uri 'none'
 * - frame-ancestors     → only the app may embed it
 * - sandbox allow-scripts → opaque origin even if the page is opened directly
 */
export function runnerCsp(origin) {
  // One origin, or several (a static host may serve the same build from its main URL and a deploy URL).
  const origins = [].concat(origin);
  const each = (fn) => origins.map(fn).join(' ');
  return [
    "default-src 'none'",
    `script-src ${each((o) => `${o}${RUNNER_SCRIPT} ${o}${PYODIDE_PATH}`)} 'wasm-unsafe-eval'`,
    'worker-src data:',
    `connect-src ${each((o) => `${o}${PYODIDE_PATH}`)}`,
    "base-uri 'none'",
    "form-action 'none'",
    `frame-ancestors ${each((o) => o)}`,
    'sandbox allow-scripts',
  ].join('; ');
}

/** Headers for the runner page (besides the CSP). */
export const RUNNER_HEADERS = {
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-cache',
};

/** Headers for the versioned, immutable Pyodide files (fetched by the opaque-origin Worker → CORS needed). */
export const PYODIDE_ASSET_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Cross-Origin-Resource-Policy': 'cross-origin',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'public, max-age=31536000, immutable',
};

export const PYODIDE_CONTENT_TYPES = {
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.zip': 'application/zip',
  '.json': 'application/json',
};
