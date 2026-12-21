"""Flask application factory for the Visual Learning Platform API.

Configuration (environment variables):
  VLP_ENV           'development' (default) or 'production'
  VLP_SECRET_KEY    required in production; signs the session cookie
  VLP_DATABASE      path to the SQLite file (default: backend/instance/vlp.sqlite3)
  VLP_FRONTEND_DIST optional path to the built frontend (dist/) to serve the SPA from Flask
"""
import logging
import os
import secrets
from datetime import timedelta
from pathlib import Path

from flask import Flask, jsonify, send_from_directory
from werkzeug.exceptions import NotFound

from . import auth, db, errors, progress
from .security import add_security_headers, csrf_guard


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
        FRONTEND_DIST=os.environ.get("VLP_FRONTEND_DIST"),
        SESSION_COOKIE_NAME="vlp_session",
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=env == "production",
        PERMANENT_SESSION_LIFETIME=timedelta(days=14),
        MAX_CONTENT_LENGTH=512 * 1024,  # reject very large request bodies
        JSON_SORT_KEYS=False,
    )
    if test_config:
        app.config.update(test_config)

    if not app.logger.handlers:
        logging.basicConfig(level=logging.INFO)

    Path(app.config["DATABASE"]).parent.mkdir(parents=True, exist_ok=True)
    db.migrate(app.config["DATABASE"])
    db.init_app(app)
    errors.init_app(app)

    app.before_request(csrf_guard)
    app.before_request(auth.load_current_user)
    app.after_request(add_security_headers)
    app.register_blueprint(auth.bp)
    app.register_blueprint(progress.bp)

    @app.get("/api/health")
    def health():
        db.get_db().execute("SELECT 1").fetchone()
        return jsonify({"status": "ok", "database": "ok"})

    dist = app.config.get("FRONTEND_DIST")
    if dist and Path(dist, "index.html").is_file():
        dist_path = str(Path(dist).resolve())

        @app.get("/", defaults={"path": ""})
        @app.get("/<path:path>")
        def spa(path):
            # Unknown API paths must stay JSON 404s, never the HTML app.
            if path == "api" or path.startswith("api/"):
                raise NotFound("Unknown API endpoint.")
            # Serve real static files; send index.html for client-side routes.
            if path and Path(dist_path, path).is_file():
                return send_from_directory(dist_path, path)
            return send_from_directory(dist_path, "index.html")

    return app
