"""Per-user learning data: progress, bookmarks, practice attempts, activity, sync."""
from flask import Blueprint, g, jsonify, request

from . import validation as v
from .auth import login_required
from .db import get_db, utcnow
from .errors import ApiError

bp = Blueprint("progress", __name__, url_prefix="/api/me")

MAX_ATTEMPTS_RETURNED = 300
MAX_ACTIVITY_RETURNED = 100
MAX_ACTIVITY_STORED = 1000
SYNC_LIMITS = {"progress": 500, "bookmarks": 500, "attempts": 1000}


def _rows(cursor):
    return [dict(r) for r in cursor.fetchall()]


def user_state(db, user_id):
    progress = _rows(db.execute(
        "SELECT lesson_key, status, updated_at FROM progress WHERE user_id = ? ORDER BY updated_at DESC", (user_id,)))
    bookmarks = _rows(db.execute(
        "SELECT lesson_key, created_at FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC", (user_id,)))
    attempts = _rows(db.execute(
        "SELECT lesson_key, question_id, question_type, correct, hint_used, created_at, client_id FROM attempts "
        "WHERE user_id = ? ORDER BY id DESC LIMIT ?", (user_id, MAX_ATTEMPTS_RETURNED)))
    activity = _rows(db.execute(
        "SELECT lesson_key, event, created_at FROM activity WHERE user_id = ? ORDER BY id DESC LIMIT ?",
        (user_id, MAX_ACTIVITY_RETURNED)))
    for a in attempts:
        a["correct"] = bool(a["correct"])
        a["hint_used"] = bool(a["hint_used"])
    return {"progress": progress, "bookmarks": bookmarks, "attempts": attempts, "activity": activity,
            "stats": practice_stats(db, user_id)}


def practice_stats(db, user_id):
    """All-time practice totals computed in SQL (AU-04).

    The attempts list in the state response is capped, so statistics must never
    be derived from it; this aggregates every stored attempt."""
    by_lesson = {}
    total = correct = 0
    for r in db.execute(
            "SELECT lesson_key, COUNT(*) AS total, SUM(correct) AS correct FROM attempts "
            "WHERE user_id = ? GROUP BY lesson_key", (user_id,)):
        by_lesson[r["lesson_key"]] = {"total": r["total"], "correct": r["correct"] or 0}
        total += r["total"]
        correct += r["correct"] or 0
    # Mastery (ED-04): the most recent answer to every question, all-time.
    latest = {}
    for r in db.execute(
            "SELECT a.lesson_key, a.question_id, a.correct FROM attempts a JOIN ("
            "  SELECT MAX(id) AS id FROM attempts WHERE user_id = ? GROUP BY lesson_key, question_id"
            ") m ON a.id = m.id", (user_id,)):
        latest.setdefault(r["lesson_key"], {})[r["question_id"]] = bool(r["correct"])
    return {"total": total, "correct": correct, "by_lesson": by_lesson, "latest": latest}


def _log_activity(db, user_id, key, event, client_id=None):
    """Returns False if this client_id was already recorded (a retried request)."""
    cur = db.execute("INSERT OR IGNORE INTO activity (user_id, lesson_key, event, created_at, client_id) VALUES (?, ?, ?, ?, ?)",
                     (user_id, key, event, utcnow(), client_id))
    if cur.rowcount == 0:
        return False
    # Keep the table bounded per user.
    db.execute(
        "DELETE FROM activity WHERE user_id = ? AND id NOT IN "
        "(SELECT id FROM activity WHERE user_id = ? ORDER BY id DESC LIMIT ?)",
        (user_id, user_id, MAX_ACTIVITY_STORED))
    return True


def _set_progress(db, user_id, key, status, allow_downgrade=True):
    """Upsert. With allow_downgrade=False a 'completed' lesson is never set back to 'in_progress'."""
    if allow_downgrade:
        db.execute(
            "INSERT INTO progress (user_id, lesson_key, status, updated_at) VALUES (?, ?, ?, ?) "
            "ON CONFLICT(user_id, lesson_key) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at",
            (user_id, key, status, utcnow()))
    else:
        db.execute(
            "INSERT INTO progress (user_id, lesson_key, status, updated_at) VALUES (?, ?, ?, ?) "
            "ON CONFLICT(user_id, lesson_key) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at "
            "WHERE progress.status <> 'completed'",
            (user_id, key, status, utcnow()))


def _insert_attempt(db, user_id, a):
    """Validates and stores one attempt. A repeated client_id is ignored (idempotent retry).
    Returns True if a new row was stored."""
    values = (user_id, v.lesson_key(a.get("lesson_key")), v.question_id(a.get("question_id")),
              v.one_of(a.get("question_type"), v.QUESTION_TYPES, "question type"),
              int(v.boolean(a.get("correct"), "correct")), int(v.boolean(a.get("hint_used", False), "hint_used")),
              utcnow(), v.client_id(a.get("client_id")))
    cur = db.execute(
        "INSERT OR IGNORE INTO attempts (user_id, lesson_key, question_id, question_type, correct, hint_used, created_at, client_id) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)", values)
    return cur.rowcount == 1


@bp.get("/state")
@login_required
def state():
    return jsonify(user_state(get_db(), g.user["id"]))


@bp.put("/progress/<path:lesson_key>")
@login_required
def put_progress(lesson_key):
    key = v.lesson_key(lesson_key)
    data = v.require_json_object(request.get_json(silent=True))
    status = v.one_of(data.get("status"), v.STATUSES, "status")
    db = get_db()
    with db:
        prev = db.execute("SELECT status FROM progress WHERE user_id = ? AND lesson_key = ?", (g.user["id"], key)).fetchone()
        _set_progress(db, g.user["id"], key, status)
        if status == "completed" and (prev is None or prev["status"] != "completed"):
            _log_activity(db, g.user["id"], key, "completed")
    return jsonify({"lesson_key": key, "status": status})


@bp.delete("/progress/<path:lesson_key>")
@login_required
def delete_progress(lesson_key):
    key = v.lesson_key(lesson_key)
    db = get_db()
    with db:
        db.execute("DELETE FROM progress WHERE user_id = ? AND lesson_key = ?", (g.user["id"], key))
    return jsonify({"ok": True})


@bp.put("/bookmarks/<path:lesson_key>")
@login_required
def put_bookmark(lesson_key):
    key = v.lesson_key(lesson_key)
    db = get_db()
    with db:
        db.execute("INSERT OR IGNORE INTO bookmarks (user_id, lesson_key, created_at) VALUES (?, ?, ?)",
                   (g.user["id"], key, utcnow()))
    return jsonify({"lesson_key": key, "bookmarked": True})


@bp.delete("/bookmarks/<path:lesson_key>")
@login_required
def delete_bookmark(lesson_key):
    key = v.lesson_key(lesson_key)
    db = get_db()
    with db:
        db.execute("DELETE FROM bookmarks WHERE user_id = ? AND lesson_key = ?", (g.user["id"], key))
    return jsonify({"lesson_key": key, "bookmarked": False})


@bp.post("/attempts")
@login_required
def post_attempt():
    data = v.require_json_object(request.get_json(silent=True))
    db = get_db()
    with db:
        stored = _insert_attempt(db, g.user["id"], data)
    return jsonify({"ok": True, "duplicate": not stored}), 201


@bp.post("/activity")
@login_required
def post_activity():
    data = v.require_json_object(request.get_json(silent=True))
    key = v.lesson_key(data.get("lesson_key"))
    event = v.one_of(data.get("event"), {"viewed"}, "event")
    client_id = v.client_id(data.get("client_id"))
    db = get_db()
    with db:
        # Opening a lesson starts it — but must never downgrade a completed lesson.
        # Doing this on the server (INSERT OR IGNORE) avoids a client race where the
        # page opens before the account's progress has loaded.
        db.execute("INSERT OR IGNORE INTO progress (user_id, lesson_key, status, updated_at) VALUES (?, ?, 'in_progress', ?)",
                   (g.user["id"], key, utcnow()))
        stored = _log_activity(db, g.user["id"], key, event, client_id)
    return jsonify({"ok": True, "duplicate": not stored}), 201


@bp.post("/sync")
@login_required
def sync():
    """Merges guest data (from the browser) into the account, then returns the full state.
    Rules: 'completed' always wins over 'in_progress'; bookmarks are a union;
    attempts are appended. All-or-nothing: one invalid item rejects the whole sync."""
    data = v.require_json_object(request.get_json(silent=True))
    progress = data.get("progress", [])
    bookmarks = data.get("bookmarks", [])
    attempts = data.get("attempts", [])
    for name, items in (("progress", progress), ("bookmarks", bookmarks), ("attempts", attempts)):
        if not isinstance(items, list):
            raise ApiError(400, f"'{name}' must be a list.")
        if len(items) > SYNC_LIMITS[name]:
            raise ApiError(413, f"Too many {name} items (max {SYNC_LIMITS[name]}).")
    db = get_db()
    uid = g.user["id"]
    with db:  # single transaction
        for p in progress:
            if not isinstance(p, dict):
                raise ApiError(400, "Invalid progress item.")
            _set_progress(db, uid, v.lesson_key(p.get("lesson_key")), v.one_of(p.get("status"), v.STATUSES, "status"),
                          allow_downgrade=False)
        for key in bookmarks:
            db.execute("INSERT OR IGNORE INTO bookmarks (user_id, lesson_key, created_at) VALUES (?, ?, ?)",
                       (uid, v.lesson_key(key), utcnow()))
        for a in attempts:
            if not isinstance(a, dict):
                raise ApiError(400, "Invalid attempt item.")
            _insert_attempt(db, uid, a)
    return jsonify(user_state(db, uid))


@bp.post("/reset")
@login_required
def reset():
    db = get_db()
    uid = g.user["id"]
    with db:
        for table in ("progress", "bookmarks", "attempts", "activity"):
            db.execute(f"DELETE FROM {table} WHERE user_id = ?", (uid,))  # table names are constants, not input
    return jsonify({"ok": True})
