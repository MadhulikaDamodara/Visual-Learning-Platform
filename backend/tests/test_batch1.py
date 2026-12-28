"""Batch 1 (data integrity) regression tests: AU-01, AU-04, AU-16 and migration v2."""
import sqlite3

import pytest

from app import db

KEY = "sorting/bubble-sort"


def attempt(i, correct, key=KEY, **kw):
    a = {"lesson_key": key, "question_id": f"q{i}", "question_type": "mcq", "correct": correct, "hint_used": False}
    a.update(kw)
    return a


# ── AU-04: statistics must cover ALL attempts, not the newest 300 ────────────
def test_stats_are_exact_beyond_the_300_attempt_window(api, user):
    for i in range(310):
        assert api.post("/me/attempts", attempt(i, i < 10)).status_code == 201   # 10 correct, 300 wrong
    for i in range(5):
        api.post("/me/attempts", attempt(1000 + i, True, key="graphs/bfs"))
    s = api.get("/me/state").get_json()
    assert len(s["attempts"]) == 300                                    # list is still capped …
    assert s["stats"]["total"] == 315 and s["stats"]["correct"] == 15  # … but the statistics are exact
    assert s["stats"]["by_lesson"][KEY] == {"total": 310, "correct": 10}
    assert s["stats"]["by_lesson"]["graphs/bfs"] == {"total": 5, "correct": 5}


def test_stats_are_per_user(api, make_api, user):
    api.post("/me/attempts", attempt(1, True))
    bob = make_api()
    bob.register(email="bob@example.com", name="Bob")
    assert bob.get("/me/state").get_json()["stats"] == {"total": 0, "correct": 0, "by_lesson": {}, "latest": {}}


# ── AU-16: retries must not create duplicates ────────────────────────────────
def test_retried_attempt_with_same_client_id_is_stored_once(api, user):
    a = attempt(1, True, client_id="c-0123456789abcdef")
    first = api.post("/me/attempts", a).get_json()
    second = api.post("/me/attempts", a).get_json()
    assert first == {"ok": True, "duplicate": False}
    assert second == {"ok": True, "duplicate": True}
    s = api.get("/me/state").get_json()
    assert s["stats"]["total"] == 1
    assert s["attempts"][0]["client_id"] == "c-0123456789abcdef"


def test_attempts_without_client_id_still_work(api, user):
    """Backward compatibility with clients that predate Batch 1."""
    api.post("/me/attempts", attempt(1, True))
    api.post("/me/attempts", attempt(1, True))
    assert api.get("/me/state").get_json()["stats"]["total"] == 2


def test_retried_visit_with_same_client_id_is_logged_once(api, user):
    body = {"lesson_key": KEY, "event": "viewed", "client_id": "v-0123456789abcdef"}
    assert api.post("/me/activity", body).get_json()["duplicate"] is False
    assert api.post("/me/activity", body).get_json()["duplicate"] is True
    assert len(api.get("/me/state").get_json()["activity"]) == 1


def test_same_client_id_for_different_users_is_independent(api, make_api, user):
    a = attempt(1, True, client_id="shared-client-id-01")
    api.post("/me/attempts", a)
    bob = make_api()
    bob.register(email="bob@example.com", name="Bob")
    assert bob.post("/me/attempts", a).get_json()["duplicate"] is False


def test_repeated_sync_is_idempotent(api, user):
    """If the sync response is lost the browser sends the same guest data again."""
    payload = {"progress": [{"lesson_key": KEY, "status": "completed"}], "bookmarks": [KEY],
               "attempts": [attempt(1, True, client_id="g-0123456789abcdef"), attempt(2, False, client_id="g-1123456789abcdef")]}
    api.post("/me/sync", payload)
    s = api.post("/me/sync", payload).get_json()
    assert s["stats"]["total"] == 2 and len(s["bookmarks"]) == 1 and len(s["progress"]) == 1


@pytest.mark.parametrize("bad", ["short", "has space 123456", "x" * 65, 12345678, "semi;colon-12345"])
def test_client_id_validation(api, user, bad):
    assert api.post("/me/attempts", attempt(1, True, client_id=bad)).status_code == 400
    assert api.post("/me/activity", {"lesson_key": KEY, "event": "viewed", "client_id": bad}).status_code == 400


def test_permanent_errors_are_4xx_and_transient_errors_are_distinguishable(api, user):
    """The browser decides retry vs rollback from the status code: invalid data is 400 (rollback)."""
    assert api.put(f"/me/progress/{KEY}", {"status": "bogus"}).status_code == 400


# ── Migration v2 ─────────────────────────────────────────────────────────────
def test_migration_v1_to_v2_preserves_existing_data(tmp_path):
    path = str(tmp_path / "old.sqlite3")
    conn = db.connect(path)
    conn.executescript("BEGIN;" + db.MIGRATIONS[0] + "PRAGMA user_version = 1;COMMIT;")   # a Stage 1 (v1) database
    conn.execute("INSERT INTO users (email, display_name, password_hash, created_at) VALUES ('a@b.co', 'A', 'h', 'now')")
    conn.execute("INSERT INTO attempts (user_id, lesson_key, question_id, question_type, correct, hint_used, created_at) "
                 "VALUES (1, 'a/b', 'q', 'mcq', 1, 0, 'now')")
    conn.execute("INSERT INTO activity (user_id, lesson_key, event, created_at) VALUES (1, 'a/b', 'viewed', 'now')")
    conn.commit()
    conn.close()
    assert db.migrate(path) == len(db.MIGRATIONS)   # v2 (and every later migration) applied
    conn = sqlite3.connect(path)
    assert conn.execute("SELECT question_id, client_id FROM attempts").fetchall() == [("q", None)]
    assert conn.execute("SELECT event, client_id FROM activity").fetchall() == [("viewed", None)]
    names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'index'")}
    assert {"idx_attempts_client", "idx_activity_client", "idx_attempts_user_lesson"} <= names


def test_documented_migration_v2_rollback_works(tmp_path):
    path = str(tmp_path / "rb.sqlite3")
    db.migrate(path)
    conn = sqlite3.connect(path)
    conn.executescript(db.ROLLBACK_V5)
    conn.executescript(db.ROLLBACK_V4)   # roll back newest first (v4 is execution bookkeeping only)
    conn.executescript(
        "DROP INDEX idx_attempts_client; DROP INDEX idx_activity_client; DROP INDEX idx_attempts_user_lesson;"
        "ALTER TABLE attempts DROP COLUMN client_id; ALTER TABLE activity DROP COLUMN client_id; PRAGMA user_version = 1;")
    cols = [r[1] for r in conn.execute("PRAGMA table_info(attempts)")]
    assert "client_id" not in cols and conn.execute("PRAGMA user_version").fetchone()[0] == 1
    conn.close()
    assert db.migrate(path) == len(db.MIGRATIONS)   # and it can be re-applied afterwards
