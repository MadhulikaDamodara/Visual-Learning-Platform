"""Consistent JSON errors: {"error": {"message": ..., "fields": {...}}}.
Internal errors are logged server-side and never expose stack traces."""
from flask import jsonify
from werkzeug.exceptions import HTTPException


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
    @app.errorhandler(ApiError)
    def handle_api_error(e):
        return error_response(e.status, e.message, e.fields, e.code, e.headers)

    @app.errorhandler(HTTPException)
    def handle_http(e):
        return error_response(e.code or 500, e.description if e.code != 500 else "Internal server error.")

    @app.errorhandler(Exception)
    def handle_unexpected(e):  # pragma: no cover - exercised via a forced error in tests
        app.logger.exception("Unhandled error: %s", e)
        return error_response(500, "Internal server error.")
