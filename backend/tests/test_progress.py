import sqlite3

import pytest

from app import progress as progress_module

KEY = "sorting/bubble-sort"


def attempt(**kw):
    base = {"lesson_key": KEY, "question_id": "bubble-mcq-1", "question_type": "mcq", "correct": True, "hint_used": False}
    base.update(kw)
    return base


@pytest.mark.parametrize("method,path", [
    ("get", "/me/state"), ("put", f"/me/progress/{KEY}"), ("delete", f"/me/progress/{KEY}"),
    ("put", f"/me/bookmarks/{KEY}"), ("post", "/me/attempts"), ("post", "/me/activity"), ("post", "/me/sync"), ("post", "/me/reset"),
])
def test_requires_login(api, method, path):
    assert getattr(api, method)(path).status_code == 401


def test_progress_lifecycle(api, user):
    assert api.put(f"/me/progress/{KEY}", {"status": "in_progress"}).status_code == 200
    assert api.put(f"/me/progress/{KEY}", {"status": "completed"}).status_code == 200
    assert api.put(f"/me/progress/{KEY}", {"status": "completed"}).status_code == 200  # idempotent
    s = api.get("/me/state").get_json()
    assert [p["status"] for p in s["progress"]] == ["completed"]
    assert [a["event"] for a in s["activity"]] == ["completed"]  # logged once, not twice
    assert api.delete(f"/me/progress/{KEY}").status_code == 200
    assert api.get("/me/state").get_json()["progress"] == []


@pytest.mark.parametrize("key", ["../etc/passwd", "Sorting/Bubble", "a/b/c", "x" * 90 + "/y", "a'; DROP TABLE users;--/x", "nokey"])
def test_invalid_lesson_keys_rejected(api, user, key):
    assert api.put(f"/me/progress/{key}", {"status": "completed"}).status_code in (400, 404)


def test_invalid_status_rejected(api, user):
    assert api.put(f"/me/progress/{KEY}", {"status": "done"}).status_code == 400
    assert api.put(f"/me/progress/{KEY}", {"status": None}).status_code == 400


def test_bookmarks_idempotent(api, user):
    assert api.put(f"/me/bookmarks/{KEY}").status_code == 200
    assert api.put(f"/me/bookmarks/{KEY}").status_code == 200
    assert len(api.get("/me/state").get_json()["bookmarks"]) == 1
    assert api.delete(f"/me/bookmarks/{KEY}").status_code == 200
    assert api.delete(f"/me/bookmarks/{KEY}").status_code == 200
    assert api.get("/me/state").get_json()["bookmarks"] == []


def test_attempts_stored_with_booleans(api, user):
    assert api.post("/me/attempts", attempt(correct=False, hint_used=True)).status_code == 201
    a = api.get("/me/state").get_json()["attempts"][0]
    assert a["correct"] is False and a["hint_used"] is True and a["question_type"] == "mcq"


@pytest.mark.parametrize("bad", [
    {"question_type": "essay"}, {"correct": "yes"}, {"correct": 1}, {"question_id": "has space"}, {"lesson_key": "bad key"}, {"hint_used": "no"},
])
def test_attempt_validation(api, user, bad):
    assert api.post("/me/attempts", attempt(**bad)).status_code == 400


def test_body_must_be_object(api, user):
    assert api.post("/me/attempts", ["not", "an", "object"]).status_code == 400


def test_viewing_starts_a_lesson_but_never_downgrades_a_completed_one(api, user):
    # Regression: opening a lesson before local state loaded used to overwrite 'completed'.
    api.put(f"/me/progress/{KEY}", {"status": "completed"})
    api.post("/me/activity", {"lesson_key": KEY, "event": "viewed"})
    api.post("/me/activity", {"lesson_key": "graphs/bfs", "event": "viewed"})
    statuses = {p["lesson_key"]: p["status"] for p in api.get("/me/state").get_json()["progress"]}
    assert statuses == {KEY: "completed", "graphs/bfs": "in_progress"}


def test_activity_only_accepts_viewed(api, user):
    assert api.post("/me/activity", {"lesson_key": KEY, "event": "viewed"}).status_code == 201
    assert api.post("/me/activity", {"lesson_key": KEY, "event": "completed"}).status_code == 400


def test_activity_is_bounded(api, user, monkeypatch):
    monkeypatch.setattr(progress_module, "MAX_ACTIVITY_STORED", 5)
    for _ in range(9):
        api.post("/me/activity", {"lesson_key": KEY, "event": "viewed"})
    assert len(api.get("/me/state").get_json()["activity"]) == 5


def test_sync_merges_guest_data(api, user):
    api.put("/me/progress/searching-algos/binary-search", {"status": "completed"})
    api.put("/me/bookmarks/dp/knapsack")
    r = api.post("/me/sync", {
        "progress": [
            {"lesson_key": "searching-algos/binary-search", "status": "in_progress"},  # must NOT downgrade
            {"lesson_key": KEY, "status": "completed"},
        ],
        "bookmarks": ["dp/knapsack", "graphs/bfs"],
        "attempts": [attempt(), attempt(correct=False)],
    })
    assert r.status_code == 200
    s = r.get_json()
    statuses = {p["lesson_key"]: p["status"] for p in s["progress"]}
    assert statuses == {"searching-algos/binary-search": "completed", KEY: "completed"}
    assert sorted(b["lesson_key"] for b in s["bookmarks"]) == ["dp/knapsack", "graphs/bfs"]
    assert len(s["attempts"]) == 2


def test_sync_is_atomic(api, user):
    r = api.post("/me/sync", {"progress": [{"lesson_key": KEY, "status": "completed"}], "attempts": [attempt(question_type="bad")]})
    assert r.status_code == 400
    assert api.get("/me/state").get_json()["progress"] == []  # nothing partially written


def test_sync_limits(api, user):
    r = api.post("/me/sync", {"bookmarks": [KEY] * 501})
    assert r.status_code == 413


def test_reset(api, user):
    api.put(f"/me/progress/{KEY}", {"status": "completed"})
    api.put(f"/me/bookmarks/{KEY}")
    api.post("/me/attempts", attempt())
    assert api.post("/me/reset").status_code == 200
    s = api.get("/me/state").get_json()
    assert s == {"progress": [], "bookmarks": [], "attempts": [], "activity": [],
                 "stats": {"total": 0, "correct": 0, "by_lesson": {}, "latest": {}}}


def test_users_cannot_see_each_others_data(api, make_api, user):
    api.put(f"/me/progress/{KEY}", {"status": "completed"})
    bob = make_api()
    assert bob.register(email="bob@example.com", name="Bob").status_code == 201
    s = bob.get("/me/state").get_json()
    assert s["progress"] == [] and s["bookmarks"] == []


def test_sql_injection_in_email_is_just_data(api, make_api):
    assert make_api().login(email="' OR '1'='1", password="x' OR '1'='1").status_code == 401
    r = api.register(email="o'brien@example.com", name="O'Brien")
    assert r.status_code == 201 and r.get_json()["user"]["display_name"] == "O'Brien"


def test_database_constraints(app):
    conn = sqlite3.connect(app.config["DATABASE"])
    conn.execute("PRAGMA foreign_keys = ON")
    with pytest.raises(sqlite3.IntegrityError):  # orphan row
        conn.execute("INSERT INTO progress (user_id, lesson_key, status, updated_at) VALUES (999, 'a/b', 'completed', 'now')")
    conn.execute("INSERT INTO users (email, display_name, password_hash, created_at) VALUES ('x@y.z', 'X', 'h', 'now')")
    with pytest.raises(sqlite3.IntegrityError):  # CHECK constraint
        conn.execute("INSERT INTO progress (user_id, lesson_key, status, updated_at) VALUES (1, 'a/b', 'done', 'now')")
    with pytest.raises(sqlite3.IntegrityError):  # UNIQUE email, case-insensitive
        conn.execute("INSERT INTO users (email, display_name, password_hash, created_at) VALUES ('X@Y.Z', 'X', 'h', 'now')")
