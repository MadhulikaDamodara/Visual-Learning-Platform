"""Consistent JSON errors: {"error": {"message": ..., "fields": {...}}}.
Internal errors are logged server-side and never expose stack traces."""
import sqlite3
import time

from flask import g, jsonify, request
from werkzeug.exceptions import HTTPException

from . import dbdiag


class ApiError(Exception):
    """An error the client may see. ``code`` is a stable machine-readable reason
    (e.g. "busy"); ``headers`` adds response headers such as Retry-After."""

    def __init__(self, status, message, fields=None, code=None, headers=None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = fields or {}
        self.code = code
        self.headers = headers or {}


def error_response(status, message, fields=None, code=None, headers=None):
    body = {"error": {"message": message}}
    if code:
        body["error"]["code"] = code
    if fields:
        body["error"]["fields"] = fields
    response = jsonify(body)
    response.status_code = status
    for name, value in (headers or {}).items():
        response.headers[name] = str(value)
    return response


def init_app(app):
    @app.before_request
    def _start_clock():
        g.vlp_started = time.monotonic()   # lets a database failure report how long the request had been running

    @app.errorhandler(ApiError)
    def handle_api_error(e):
        return error_response(e.status, e.message, e.fields, e.code, e.headers)

    @app.errorhandler(HTTPException)
    def handle_http(e):
        return error_response(e.code or 500, e.description if e.code != 500 else "Internal server error.")

    @app.errorhandler(Exception)
    def handle_unexpected(e):  # pragma: no cover - exercised via a forced error in tests
        if isinstance(e, sqlite3.Error):
            # The route pattern (not the URL), method and SQLite's result code: enough to tell lock contention from
            # an I/O, corruption or protocol fault, without request data.
            info = dbdiag.classify(e)
            started = g.get("vlp_started")
            dbdiag.emit({"component": "request", "method": request.method,
                         "route": request.url_rule.rule if request.url_rule else None,
                         "elapsed_ms": dbdiag.elapsed_ms(started) if started else None, **info}, dbdiag.level_for(info))
        app.logger.exception("Unhandled error: %s", e)
        return error_response(500, "Internal server error.")
