"""Flask application factory for the Visual Learning Platform API.

Configuration (environment variables):
  VLP_ENV           'development' (default) or 'production'
  VLP_SECRET_KEY    required in production; signs the session cookie
  VLP_DATABASE      path to the SQLite file (default: backend/instance/vlp.sqlite3)
  VLP_SQLITE_JOURNAL_MODE  'wal' (default; local disk) or 'delete' (rollback journal, for storage that may be a
                    network file system such as PythonAnywhere's; see app/db.py)
  VLP_REGISTRATION  'open' (default) or 'closed': whether new accounts can be created. Existing accounts can
                    always log in. Keep it closed on a new host until its storage check has passed.
  VLP_FRONTEND_DIST optional path to the built frontend (dist/) to serve the SPA from Flask
  VLP_RATE_LIMIT_BACKEND  'memory' (development default) or 'sqlite' (shared across processes;
                    the default and the only option allowed in production)
  VLP_TRUSTED_PROXIES     comma-separated proxy IPs/CIDRs whose X-Forwarded-For is believed
  VLP_REGISTER_PER_IP_PER_HOUR  sign-ups per IP per hour (default 20; raise it for a shared lab)
  VLP_PROXY_SIGNATURE_SECRET    secret shared with the Netlify signed proxy (X-Nf-Sign); when a request carries a
                    valid signature, Netlify's client-address header is used for rate limiting
  VLP_REQUIRE_PROXY_SIGNATURE   '1' = API requests (except /api/health) must carry a valid proxy signature
  VLP_EXEC_*        code execution settings (see app/execution/config.py and DEPLOYMENT.md)
"""
import logging
import os
import secrets
from datetime import timedelta
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from werkzeug.exceptions import NotFound

from . import auth, db, errors, execution, progress
from .security import RateLimiter, SqliteLimiter, add_security_headers, csrf_guard, limiter, parse_trusted_proxies, proxied_client_ip, proxy_guard, proxy_signed


def _positive_int(name, default):
    raw = os.environ.get(name)
    if raw is None:
        return default
    if not raw.isdigit() or int(raw) < 1:
        raise RuntimeError(f"{name} must be a positive whole number, got {raw!r}")
    return int(raw)


def _registration_open(raw):
    value = (raw or "open").strip().lower()
    if value not in ("open", "closed"):
        raise RuntimeError(f"VLP_REGISTRATION must be 'open' or 'closed', got {raw!r}")
    return value == "open"


def create_app(test_config=None):
    app = Flask(__name__, instance_relative_config=True)
    env = os.environ.get("VLP_ENV", "development")
    instance = Path(app.instance_path)

    secret = os.environ.get("VLP_SECRET_KEY")
    if not secret:
        if env == "production" and not (test_config or {}).get("TESTING"):
            raise RuntimeError("VLP_SECRET_KEY must be set in production.")
        secret = secrets.token_hex(32)
        app.logger.warning("VLP_SECRET_KEY not set — using a random key; sessions end when the server restarts.")

    app.config.update(
        SECRET_KEY=secret,
        DATABASE=os.environ.get("VLP_DATABASE", str(instance / "vlp.sqlite3")),
        SQLITE_JOURNAL_MODE=db.parse_journal_mode(os.environ.get("VLP_SQLITE_JOURNAL_MODE")),
        REGISTRATION_OPEN=_registration_open(os.environ.get("VLP_REGISTRATION")),
        FRONTEND_DIST=os.environ.get("VLP_FRONTEND_DIST"),
        SESSION_COOKIE_NAME="vlp_session",
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=env == "production",
        PERMANENT_SESSION_LIFETIME=timedelta(days=14),
        MAX_CONTENT_LENGTH=512 * 1024,  # reject very large request bodies
        JSON_SORT_KEYS=False,
        RATE_LIMIT_BACKEND=os.environ.get("VLP_RATE_LIMIT_BACKEND", "sqlite" if env == "production" else "memory"),
        TRUSTED_PROXIES=parse_trusted_proxies(os.environ.get("VLP_TRUSTED_PROXIES", "")),
        REGISTER_PER_IP_PER_HOUR=_positive_int("VLP_REGISTER_PER_IP_PER_HOUR", 20),
        PROXY_SIGNATURE_SECRET=os.environ.get("VLP_PROXY_SIGNATURE_SECRET") or None,
        REQUIRE_PROXY_SIGNATURE=os.environ.get("VLP_REQUIRE_PROXY_SIGNATURE", "") == "1",
    )
    if test_config:
        app.config.update(test_config)
    app.config["SQLITE_JOURNAL_MODE"] = db.parse_journal_mode(app.config["SQLITE_JOURNAL_MODE"])
    backend = app.config["RATE_LIMIT_BACKEND"]
    if backend not in ("memory", "sqlite"):
        raise RuntimeError("VLP_RATE_LIMIT_BACKEND must be 'memory' or 'sqlite'.")
    if backend == "memory" and env == "production":
        # Several worker processes would each count separately, multiplying every limit.
        raise RuntimeError("VLP_RATE_LIMIT_BACKEND=memory is not allowed in production; use 'sqlite'.")
    if app.config.get("REQUIRE_PROXY_SIGNATURE") and not app.config.get("PROXY_SIGNATURE_SECRET"):
        raise RuntimeError("VLP_REQUIRE_PROXY_SIGNATURE=1 needs VLP_PROXY_SIGNATURE_SECRET (the secret the site proxy signs with).")

    if not app.logger.handlers:
        logging.basicConfig(level=logging.INFO)

    Path(app.config["DATABASE"]).parent.mkdir(parents=True, exist_ok=True)
    db.migrate(app.config["DATABASE"], app.config["SQLITE_JOURNAL_MODE"])
    db.init_app(app)
    errors.init_app(app)
    limiter.use(SqliteLimiter(app.config["DATABASE"]) if backend == "sqlite" else RateLimiter())

    app.before_request(proxy_guard)
    app.before_request(csrf_guard)
    app.before_request(auth.load_current_user)
    app.after_request(add_security_headers)
    app.register_blueprint(auth.bp)
    app.register_blueprint(progress.bp)
    execution.init_app(app, env)

    @app.get("/api/health")
    def health():
        conn = db.get_db()
        conn.execute("SELECT 1").fetchone()
        # The app is healthy even when the execution engine is not (graceful degradation).
        # "proxy" says whether this request came through the signed site proxy and where the client address was
        # taken from (never the address itself) — used to verify a Netlify + Render deployment.
        _ip, source = proxied_client_ip()
        proxy = {"signed": proxy_signed(), "client_ip_source": source or "remote"}
        # "journal_mode" and "registration" let a new deployment be checked against its settings from outside.
        return jsonify({"status": "ok", "database": "ok", "journal_mode": db.journal_mode(conn),
                        "registration": "open" if app.config["REGISTRATION_OPEN"] else "closed",
                        "execution": app.extensions["vlp_execution"].health_label(), "proxy": proxy})

    dist = app.config.get("FRONTEND_DIST")
    if dist and Path(dist, "index.html").is_file():
        dist_path = str(Path(dist).resolve())

        @app.get("/", defaults={"path": ""})
        @app.get("/<path:path>")
        def spa(path):
            # Unknown API paths must stay JSON 404s, never the HTML app.
            if path == "api" or path.startswith("api/"):
                raise NotFound("Unknown API endpoint.")
            # Self-hosted Pyodide: correct types and the pre-compressed copy the browser accepts.
            if path.startswith("pyodide/"):
                return serve_pyodide_asset(dist_path, path)
            # Serve real static files; send index.html for client-side routes.
            if path and Path(dist_path, path).is_file():
                return send_from_directory(dist_path, path)
            return send_from_directory(dist_path, "index.html")

    return app


PYODIDE_TYPES = {".mjs": "text/javascript", ".wasm": "application/wasm", ".zip": "application/zip", ".json": "application/json"}


def serve_pyodide_asset(dist_path, path):
    """Serves dist/pyodide/<version>/<file>, preferring a pre-compressed .br/.gz copy (Phase 2)."""
    file = Path(dist_path, path)
    if not file.is_file() or file.suffix not in PYODIDE_TYPES:
        raise NotFound()
    accepted = {part.split(";")[0].strip() for part in request.headers.get("Accept-Encoding", "").lower().split(",")}
    for token, suffix in (("br", ".br"), ("gzip", ".gz")):
        if token in accepted and Path(f"{file}{suffix}").is_file():
            response = send_from_directory(dist_path, path + suffix, mimetype=PYODIDE_TYPES[file.suffix])
            response.headers["Content-Encoding"] = token
            response.headers["Vary"] = "Accept-Encoding"
            return response
    response = send_from_directory(dist_path, path, mimetype=PYODIDE_TYPES[file.suffix])
    response.headers["Vary"] = "Accept-Encoding"
    return response
