"""Input validation. The server is the authority: the frontend validates for
convenience, but every request is checked again here."""
import re

from .errors import ApiError

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
LESSON_KEY_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*$")
QUESTION_ID_RE = re.compile(r"^[A-Za-z0-9#/_.-]{1,100}$")
CONTROL_RE = re.compile(r"[\x00-\x1f\x7f]")

QUESTION_TYPES = {"mcq", "predict-next", "predict-output", "find-error", "trace"}
STATUSES = {"in_progress", "completed"}
EVENTS = {"viewed", "completed"}


def require_json_object(data):
    if not isinstance(data, dict):
        raise ApiError(400, "Request body must be a JSON object.")
    return data


def email(value):
    if not isinstance(value, str):
        raise ApiError(400, "Enter a valid email address.", {"email": "Enter a valid email address."})
    v = value.strip().lower()
    if len(v) > 254 or not EMAIL_RE.match(v):
        raise ApiError(400, "Enter a valid email address.", {"email": "Enter a valid email address."})
    return v


def display_name(value):
    if not isinstance(value, str):
        raise ApiError(400, "Name must be 2–40 characters.", {"display_name": "Name must be 2–40 characters."})
    v = value.strip()
    if not 2 <= len(v) <= 40 or CONTROL_RE.search(v):
        raise ApiError(400, "Name must be 2–40 characters.", {"display_name": "Name must be 2–40 characters."})
    return v


def password(value, field="password"):
    if not isinstance(value, str) or not 8 <= len(value) <= 128:
        raise ApiError(400, "Password must be 8–128 characters.", {field: "Password must be 8–128 characters."})
    if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
        msg = "Password needs at least one letter and one number."
        raise ApiError(400, msg, {field: msg})
    return value


def lesson_key(value):
    if not isinstance(value, str) or len(value) > 80 or not LESSON_KEY_RE.match(value):
        raise ApiError(400, "Invalid lesson key.")
    return value


def question_id(value):
    if not isinstance(value, str) or not QUESTION_ID_RE.match(value):
        raise ApiError(400, "Invalid question id.")
    return value


def one_of(value, allowed, label):
    if value not in allowed:
        raise ApiError(400, f"Invalid {label}.")
    return value


def boolean(value, label):
    if not isinstance(value, bool):
        raise ApiError(400, f"'{label}' must be true or false.")
    return value
