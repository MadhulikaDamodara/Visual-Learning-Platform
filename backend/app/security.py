"""Cross-cutting security: CSRF guard, simple rate limiting, response headers."""
import threading
import time
from collections import OrderedDict, deque

from flask import request

from .errors import ApiError

MUTATING = {"POST", "PUT", "PATCH", "DELETE"}

API_CSP = "default-src 'none'; frame-ancestors 'none'"

# ── Sandboxed Python runner (Phase 2) ───────────────────────────────────────
# Mirrors src/execution/runtimeConfig.js (runnerCsp, RUNNER_HEADERS, PYODIDE_ASSET_HEADERS);
# src/execution/execution.test.jsx fails if the two copies differ.
PYODIDE_VERSION = "314.0.8"
RUNNER_CSP_TEMPLATE = (
    "default-src 'none'; "
    "script-src {origin}/runner/python-runner.js {origin}/pyodide/{version}/ 'wasm-unsafe-eval'; "
    "worker-src data:; "
    "connect-src {origin}/pyodide/{version}/; "
    "base-uri 'none'; "
    "form-action 'none'; "
    "frame-ancestors {origin}; "
    "sandbox allow-scripts"
)
RUNNER_HEADERS = {
    "X-Frame-Options": "SAMEORIGIN",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-cache",
}
PYODIDE_ASSET_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "public, max-age=31536000, immutable",
}


def runner_csp(origin):
    return RUNNER_CSP_TEMPLATE.format(origin=origin, version=PYODIDE_VERSION)
SPA_CSP = (
    "default-src 'self'; script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; "
    "connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
)


def csrf_guard():
    """State-changing API requests must be same-origin JSON with our custom header.

    Browsers cannot attach a custom header (or a JSON content type) to a
    cross-site request without a CORS pre-flight, and this API never answers
    pre-flights, so a malicious site cannot make the browser send an
    authenticated mutating request. Combined with SameSite=Lax cookies.
    """
    if request.method not in MUTATING or not request.path.startswith("/api/"):
        return None
    if request.headers.get("X-Requested-With") != "VLP":
        raise ApiError(403, "Missing or invalid X-Requested-With header.")
    has_body = bool(request.content_length) or "chunked" in request.headers.get("Transfer-Encoding", "")
    if has_body and not request.is_json:
        raise ApiError(415, "Content-Type must be application/json.")
    return None


class RateLimiter:
    """Sliding-window limiter kept in process memory.

    Memory is bounded (AU-06): every ``sweep_every`` seconds, keys with no hits
    left inside their window are deleted, and at most ``max_keys`` keys are kept
    (the least recently used key is evicted first).

    Limitation (documented): counts are per process and reset on restart; a
    multi-process deployment would need a shared store such as Redis.
    """

    def __init__(self, max_keys=100_000, sweep_every=60.0, clock=time.monotonic):
        self._hits = OrderedDict()  # key -> (deque of timestamps, window_seconds)
        self._lock = threading.Lock()
        self._clock = clock
        self._max_keys = max_keys
        self._sweep_every = sweep_every
        self._next_sweep = clock() + sweep_every

    @staticmethod
    def _prune(q, window_seconds, now):
        while q and now - q[0] > window_seconds:
            q.popleft()

    def _sweep(self, now):
        for key in [k for k, (q, window) in self._hits.items() if not q or now - q[-1] > window]:
            del self._hits[key]
        self._next_sweep = now + self._sweep_every

    def hit(self, key, limit, window_seconds):
        now = self._clock()
        with self._lock:
            if now >= self._next_sweep:
                self._sweep(now)
            q, _ = self._hits.get(key, (None, None))
            if q is None:
                q = deque()
            self._prune(q, window_seconds, now)
            if len(q) >= limit:
                self._hits[key] = (q, window_seconds)
                self._hits.move_to_end(key)
                retry = int(window_seconds - (now - q[0])) + 1
                raise ApiError(429, f"Too many attempts. Try again in {retry} seconds.")
            q.append(now)
            self._hits[key] = (q, window_seconds)
            self._hits.move_to_end(key)
            while len(self._hits) > self._max_keys:
                self._hits.popitem(last=False)

    def reset(self, key):
        with self._lock:
            self._hits.pop(key, None)

    def clear(self):
        with self._lock:
            self._hits.clear()

    def __len__(self):
        with self._lock:
            return len(self._hits)


limiter = RateLimiter()


def client_ip():
    # Behind a reverse proxy configure werkzeug's ProxyFix so remote_addr is the real client.
    return request.remote_addr or "unknown"


def add_security_headers(response):
    if request.path.startswith("/runner/"):
        # The runner is embedded by the app itself (so not DENY) and is sandboxed by its own CSP.
        # Behind a TLS proxy, configure ProxyFix so request.scheme is "https".
        response.headers["Content-Security-Policy"] = runner_csp(f"{request.scheme}://{request.host}")
        response.headers.update(RUNNER_HEADERS)
        return response
    if request.path.startswith("/pyodide/") and response.status_code in (200, 304):
        response.headers.update(PYODIDE_ASSET_HEADERS)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    if request.path.startswith("/api/"):
        response.headers.setdefault("Content-Security-Policy", API_CSP)
        response.headers.setdefault("Cache-Control", "no-store")
    else:
        response.headers.setdefault("Content-Security-Policy", SPA_CSP)
    return response
