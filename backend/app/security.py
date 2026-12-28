"""Cross-cutting security: CSRF guard, rate limiting (memory or shared SQLite), client IP, headers."""
import base64
import hashlib
import hmac
import ipaddress
import json
import logging
import math
import re
import sqlite3
import threading
import time
from collections import OrderedDict, deque

from flask import current_app, request

from . import dbdiag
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
                raise ApiError(429, f"Too many attempts. Try again in {retry} seconds.",
                               code="rate_limited", headers={"Retry-After": retry})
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


class SqliteLimiter:
    """Fixed-window limiter shared by every process that uses the same SQLite file (Phase 3, D5).

    One atomic statement per hit (INSERT … ON CONFLICT … DO UPDATE … RETURNING), so
    concurrent processes can never both take the last slot. Table: ``rate_limits`` (migration v4).
    If the database stays locked past ``busy_timeout`` the request is refused (503), never let through.
    Only SQLite's BUSY/LOCKED result codes mean "locked" (see app/dbdiag.py); any other database error is logged and
    raised (500), so a storage fault is never presented as "busy". Each hit reports its lock wait to app/dbdiag.
    """

    def __init__(self, path, clock=time.time, busy_timeout=2.0):
        self._path = path
        self._clock = clock
        self._busy_timeout = busy_timeout

    def _connect(self):
        conn = sqlite3.connect(self._path, timeout=self._busy_timeout, isolation_level=None)
        conn.execute(f"PRAGMA busy_timeout = {int(self._busy_timeout * 1000)}")
        return conn

    def hit(self, key, limit, window_seconds):
        now = self._clock()
        window_start = int(now // window_seconds * window_seconds)
        # Only the part before the first ':' (e.g. "register", "login") — never the IP address or e-mail in the key.
        event = {"component": "rate_limiter", "operation": "hit", "limit_kind": key.split(":", 1)[0],
                 "timeout_ms": int(self._busy_timeout * 1000)}
        started = time.monotonic()
        try:
            conn = self._connect()
            try:
                count = conn.execute(
                    "INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1) "
                    "ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1 RETURNING count",
                    (key, window_start),
                ).fetchone()[0]
            finally:
                conn.close()
        except sqlite3.Error as e:
            info = dbdiag.classify(e)
            dbdiag.emit({**event, **info, "waited_ms": dbdiag.elapsed_ms(started)}, dbdiag.level_for(info))
            # "unknown" (no result code; only on unsupported Python 3.10): keep the previous answer rather than guess.
            if dbdiag.is_contention(info) or (info["category"] == "unknown" and isinstance(e, sqlite3.OperationalError)):
                raise ApiError(503, "The server is busy. Please try again in a moment.",
                               code="busy", headers={"Retry-After": 2}) from e
            raise
        dbdiag.emit({**event, "category": "ok", "waited_ms": dbdiag.elapsed_ms(started)})
        if count > limit:
            retry = max(1, int(window_start + window_seconds - now) + 1)
            raise ApiError(429, f"Too many attempts. Try again in {retry} seconds.",
                           code="rate_limited", headers={"Retry-After": retry})

    def _maintenance(self, sql, args=()):
        """Housekeeping statements; a missing table (database already removed) is not an error."""
        try:
            conn = self._connect()
            try:
                return conn.execute(sql, args).fetchone()
            finally:
                conn.close()
        except sqlite3.OperationalError as e:
            # Best effort, as before (e.g. the table is gone after a test removed the database), but never silent.
            info = dbdiag.classify(e)
            level = logging.DEBUG if info["category"] == "sql_error" else dbdiag.level_for(info)
            dbdiag.emit({"component": "rate_limiter", "operation": "maintenance", **info}, level)
            return None

    def reset(self, key):
        self._maintenance("DELETE FROM rate_limits WHERE key = ?", (key,))

    def purge(self, older_than_seconds=86_400):
        self._maintenance("DELETE FROM rate_limits WHERE window_start < ?", (int(self._clock() - older_than_seconds),))

    def clear(self):
        self._maintenance("DELETE FROM rate_limits")

    def __len__(self):
        row = self._maintenance("SELECT COUNT(DISTINCT key) FROM rate_limits")
        return row[0] if row else 0


class LimiterProxy:
    """The object every module imports as ``limiter``; ``create_app`` chooses its backend."""

    def __init__(self, backend):
        self.backend = backend

    def use(self, backend):
        self.backend = backend

    def hit(self, key, limit, window_seconds):
        return self.backend.hit(key, limit, window_seconds)

    def reset(self, key):
        return self.backend.reset(key)

    def clear(self):
        return self.backend.clear()

    def __len__(self):
        return len(self.backend)


limiter = LimiterProxy(RateLimiter())


def parse_trusted_proxies(value):
    """'10.0.0.1, 10.1.0.0/16' → list of networks. Invalid entries stop startup (never ignored)."""
    networks = []
    for part in (value or "").split(","):
        part = part.strip()
        if not part:
            continue
        try:
            networks.append(ipaddress.ip_network(part, strict=False))
        except ValueError as e:
            raise RuntimeError(f"VLP_TRUSTED_PROXIES: invalid address or network {part!r}") from e
    return networks


def _ip_in(addr, networks):
    try:
        ip = ipaddress.ip_address(addr)
    except ValueError:
        return False
    return any(ip in net for net in networks)


# ── Signed proxy (Netlify → Render deployment) ─────────────────────────────────
# The static site proxies /api/* to the backend with a "signed" rewrite: Netlify adds an X-Nf-Sign header, a JWS
# (HS256) signed with a secret only Netlify and this server know (VLP_PROXY_SIGNATURE_SECRET). A valid signature
# proves the request came through the site's proxy, so the client address Netlify reports can be believed.
PROXY_SIGN_HEADER = "X-Nf-Sign"
PROXY_CLIENT_IP_HEADER = "X-Nf-Client-Connection-Ip"


_B64URL_SEGMENT = re.compile(r"[A-Za-z0-9_-]+")
MAX_PROXY_TOKEN_LENGTH = 4096   # Netlify's token is a few hundred characters; anything far larger is not one


def _b64url_decode(part):
    """Strict base64url (RFC 7515, no padding): only the URL-safe alphabet, so nothing is silently discarded, and
    only the canonical encoding (unused trailing bits zero), so no two strings decode to the same bytes."""
    if not _B64URL_SEGMENT.fullmatch(part):
        raise ValueError("not a base64url segment")
    raw = base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))
    if base64.urlsafe_b64encode(raw).rstrip(b"=").decode() != part:
        raise ValueError("not the canonical base64url encoding")
    return raw


def _json_object(part):
    """A base64url segment that must decode to a JSON object (dict); anything else is malformed."""
    value = json.loads(_b64url_decode(part))
    if not isinstance(value, dict):
        raise ValueError("not a JSON object")
    return value


def verify_proxy_signature(token, secret, now=None):
    """True only if `token` is an HS256 JWS (compact form) signed with `secret`, whose header and payload are JSON
    objects, issued by Netlify ("iss": "netlify") and carrying an expiry ("exp", seconds since the epoch) that is a
    finite number in the future. A missing, malformed, non-numeric, non-finite or past "exp" is rejected. Any
    malformed input yields False, never an exception: the header is attacker-controlled."""
    if not isinstance(token, str) or not token or len(token) > MAX_PROXY_TOKEN_LENGTH or not secret:
        return False
    parts = token.split(".")
    if len(parts) != 3:
        return False
    header_b64, payload_b64, sig_b64 = parts
    try:
        header = _json_object(header_b64)
        signature = _b64url_decode(sig_b64)
    except (ValueError, RecursionError):   # includes binascii.Error, JSONDecodeError and UnicodeDecodeError
        return False
    if header.get("alg") != "HS256" or len(signature) != hashlib.sha256().digest_size:
        return False
    expected = hmac.new(secret.encode(), f"{header_b64}.{payload_b64}".encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(expected, signature):
        return False
    try:   # parsed only after the signature is proven
        payload = _json_object(payload_b64)
    except (ValueError, RecursionError):
        return False
    if payload.get("iss") != "netlify":
        return False
    exp = payload.get("exp")
    if isinstance(exp, bool) or not isinstance(exp, (int, float)):
        return False
    # Python integers are always finite and may exceed the float range (math.isfinite would raise OverflowError);
    # int/float comparison is exact. Only floats can be NaN or infinite.
    if isinstance(exp, float) and not math.isfinite(exp):
        return False
    return (time.time() if now is None else now) < exp


def proxy_signed():
    """Did this request come through the signed site proxy? (cached per request)"""
    from flask import g
    if "vlp_proxy_signed" not in g:
        g.vlp_proxy_signed = verify_proxy_signature(request.headers.get(PROXY_SIGN_HEADER), current_app.config.get("PROXY_SIGNATURE_SECRET"))
    return g.vlp_proxy_signed


def _valid_ip(value):
    try:
        return str(ipaddress.ip_address((value or "").strip()))
    except ValueError:
        return None


def proxied_client_ip():
    """(address, source) for a request that came through the signed proxy, else (None, None)."""
    if not proxy_signed():
        return None, None
    ip = _valid_ip(request.headers.get(PROXY_CLIENT_IP_HEADER))
    if ip:
        return ip, "x-nf-client-connection-ip"
    # Fallback: Netlify appends the client to X-Forwarded-For and the host's own proxy then appends Netlify's address.
    chain = [p.strip() for p in request.headers.get("X-Forwarded-For", "").split(",") if p.strip()]
    if len(chain) >= 2 and _valid_ip(chain[-2]):
        return _valid_ip(chain[-2]), "x-forwarded-for"
    return None, None


def proxy_guard():
    """With VLP_REQUIRE_PROXY_SIGNATURE, API requests must come through the signed site proxy (the health check,
    used by the host's monitor, is exempt). Stops anyone calling the backend's own URL directly to sidestep the
    site (and its client-address handling)."""
    if not current_app.config.get("REQUIRE_PROXY_SIGNATURE"):
        return None
    if not request.path.startswith("/api/") or request.path == "/api/health":
        return None
    if not proxy_signed():
        raise ApiError(403, "Requests must come through the website.")
    return None


def client_ip():
    """The client's address. X-Forwarded-For is used only when the request comes from a configured
    trusted proxy (VLP_TRUSTED_PROXIES); then the right-most address that is not a trusted proxy is
    the client. Anything else could be spoofed by the client and is ignored."""
    proxied, _source = proxied_client_ip()
    if proxied:
        return proxied
    remote = request.remote_addr or "unknown"
    trusted = current_app.config.get("TRUSTED_PROXIES") or []
    if not trusted or not _ip_in(remote, trusted):
        return remote
    chain = [p.strip() for p in request.headers.get("X-Forwarded-For", "").split(",") if p.strip()]
    for addr in reversed(chain):
        if not _ip_in(addr, trusted):
            try:
                return str(ipaddress.ip_address(addr))
            except ValueError:
                return remote
    return remote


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
