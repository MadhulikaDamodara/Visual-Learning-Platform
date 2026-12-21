"""Cross-cutting security: CSRF guard, simple rate limiting, response headers."""
import threading
import time
from collections import defaultdict, deque

from flask import request

from .errors import ApiError

MUTATING = {"POST", "PUT", "PATCH", "DELETE"}

API_CSP = "default-src 'none'; frame-ancestors 'none'"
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

    Limitation (documented): counts are per process and reset on restart; a
    multi-process deployment would need a shared store such as Redis.
    """

    def __init__(self):
        self._hits = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key, limit, window_seconds):
        now = time.monotonic()
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] > window_seconds:
                q.popleft()
            if len(q) >= limit:
                retry = int(window_seconds - (now - q[0])) + 1
                raise ApiError(429, f"Too many attempts. Try again in {retry} seconds.")
            q.append(now)

    def reset(self, key):
        with self._lock:
            self._hits.pop(key, None)

    def clear(self):
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()


def client_ip():
    # Behind a reverse proxy configure werkzeug's ProxyFix so remote_addr is the real client.
    return request.remote_addr or "unknown"


def add_security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    if request.path.startswith("/api/"):
        response.headers.setdefault("Content-Security-Policy", API_CSP)
        response.headers.setdefault("Cache-Control", "no-store")
    else:
        response.headers.setdefault("Content-Security-Policy", SPA_CSP)
    return response
