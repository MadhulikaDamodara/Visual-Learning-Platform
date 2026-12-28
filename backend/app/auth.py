"""Authentication: register, login, logout, profile, password change, account deletion.

Sessions use Flask's signed cookie (HttpOnly, SameSite=Lax, Secure in
production). The cookie stores the user id and the user's session_version;
changing the password bumps the version, which invalidates every other session.
"""
import sqlite3
from functools import wraps

from flask import Blueprint, current_app, g, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash

from . import validation as v
from .db import get_db, utcnow
from .errors import ApiError
from .security import client_ip, limiter

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

# A real hash of a random password, used to keep login timing similar whether
# or not the email exists (prevents user enumeration by timing).
_DUMMY_HASH = generate_password_hash("not-a-real-password-0")


def public_user(row):
    return {"id": row["id"], "email": row["email"], "display_name": row["display_name"], "created_at": row["created_at"]}


def load_current_user():
    """before_request hook: resolves session → g.user (or None)."""
    g.user = None
    uid = session.get("uid")
    if uid is None:
        return
    row = get_db().execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
    if row is None or row["session_version"] != session.get("sv"):
        session.clear()
        return
    g.user = row


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if g.get("user") is None:
            raise ApiError(401, "You need to log in.")
        return view(*args, **kwargs)
    return wrapped


def _start_session(row):
    session.clear()  # drop anything from before authentication
    session.permanent = True
    session["uid"] = row["id"]
    session["sv"] = row["session_version"]


@bp.post("/register")
def register():
    if not current_app.config.get("REGISTRATION_OPEN", True):
        raise ApiError(403, "New accounts can't be created on this site yet. You can still learn as a guest.")
    limiter.hit(f"register:{client_ip()}", limit=current_app.config["REGISTER_PER_IP_PER_HOUR"], window_seconds=3600)
    data = v.require_json_object(request.get_json(silent=True))
    fields = {}
    values = {}
    for name, fn in (("display_name", v.display_name), ("email", v.email), ("password", v.password)):
        try:
            values[name] = fn(data.get(name))
        except ApiError as e:
            fields.update(e.fields)
    if fields:
        raise ApiError(400, "Please fix the highlighted fields.", fields)
    db = get_db()
    try:
        with db:
            cur = db.execute(
                "INSERT INTO users (email, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)",
                (values["email"], values["display_name"], generate_password_hash(values["password"]), utcnow()),
            )
    except sqlite3.IntegrityError:
        raise ApiError(409, "An account with this email already exists.", {"email": "This email is already registered."}) from None
    row = db.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    _start_session(row)
    return jsonify({"user": public_user(row)}), 201


@bp.post("/login")
def login():
    data = v.require_json_object(request.get_json(silent=True))
    email = data.get("email") if isinstance(data.get("email"), str) else ""
    pw = data.get("password") if isinstance(data.get("password"), str) else ""
    email = email.strip().lower()
    key = f"login:{client_ip()}:{email}"
    limiter.hit(f"login-ip:{client_ip()}", limit=50, window_seconds=900)
    limiter.hit(key, limit=10, window_seconds=900)
    row = get_db().execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone() if email else None
    ok = check_password_hash(row["password_hash"] if row else _DUMMY_HASH, pw) and row is not None
    if not ok:
        raise ApiError(401, "Invalid email or password.")
    limiter.reset(key)
    _start_session(row)
    return jsonify({"user": public_user(row)})


@bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"ok": True})


@bp.get("/me")
def me():
    return jsonify({"user": public_user(g.user) if g.user else None})


@bp.patch("/profile")
@login_required
def update_profile():
    data = v.require_json_object(request.get_json(silent=True))
    name = v.display_name(data.get("display_name"))
    db = get_db()
    with db:
        db.execute("UPDATE users SET display_name = ? WHERE id = ?", (name, g.user["id"]))
    row = db.execute("SELECT * FROM users WHERE id = ?", (g.user["id"],)).fetchone()
    return jsonify({"user": public_user(row)})


@bp.post("/password")
@login_required
def change_password():
    data = v.require_json_object(request.get_json(silent=True))
    limiter.hit(f"password:{g.user['id']}", limit=10, window_seconds=900)
    current = data.get("current_password")
    if not isinstance(current, str) or not check_password_hash(g.user["password_hash"], current):
        raise ApiError(400, "Current password is incorrect.", {"current_password": "Current password is incorrect."})
    new = v.password(data.get("new_password"), field="new_password")
    db = get_db()
    with db:
        db.execute(
            "UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ?",
            (generate_password_hash(new), g.user["id"]),
        )
    row = db.execute("SELECT * FROM users WHERE id = ?", (g.user["id"],)).fetchone()
    _start_session(row)  # keep THIS session; all others are now invalid
    return jsonify({"ok": True})


@bp.delete("/account")
@login_required
def delete_account():
    data = v.require_json_object(request.get_json(silent=True))
    pw = data.get("password")
    if not isinstance(pw, str) or not check_password_hash(g.user["password_hash"], pw):
        raise ApiError(400, "Password is incorrect.", {"password": "Password is incorrect."})
    db = get_db()
    with db:
        db.execute("DELETE FROM users WHERE id = ?", (g.user["id"],))  # cascades to all user data
    session.clear()
    return jsonify({"ok": True})
