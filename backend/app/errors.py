"""Consistent JSON errors: {"error": {"message": ..., "fields": {...}}}.
Internal errors are logged server-side and never expose stack traces."""
from flask import jsonify
from werkzeug.exceptions import HTTPException


class ApiError(Exception):
    def __init__(self, status, message, fields=None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = fields or {}


def error_response(status, message, fields=None):
    body = {"error": {"message": message}}
    if fields:
        body["error"]["fields"] = fields
    return jsonify(body), status


def init_app(app):
    @app.errorhandler(ApiError)
    def handle_api_error(e):
        return error_response(e.status, e.message, e.fields)

    @app.errorhandler(HTTPException)
    def handle_http(e):
        return error_response(e.code or 500, e.description if e.code != 500 else "Internal server error.")

    @app.errorhandler(Exception)
    def handle_unexpected(e):  # pragma: no cover - exercised via a forced error in tests
        app.logger.exception("Unhandled error: %s", e)
        return error_response(500, "Internal server error.")
