"""Batch 5 regression tests: latest answer per question for mastery (ED-04) and schema v3 for fill-line answers (AU-09)."""
import sqlite3

from app import db

KEY = "sorting/bubble-sort"


def attempt(q, correct, key=KEY):
    return {"lesson_key": key, "question_id": q, "question_type": "mcq", "correct": correct, "hint_used": False}


def test_latest_answer_per_question_wins(api, user):
    for q, ok in [("q1", False), ("q2", True), ("q1", True), ("q2", False), ("q3", True)]:
        assert api.post("/me/attempts", attempt(q, ok)).status_code == 201
    latest = api.get("/me/state").get_json()["stats"]["latest"]
    assert latest == {KEY: {"q1": True, "q2": False, "q3": True}}


def test_latest_is_per_lesson_and_per_user(api, make_api, user):
    api.post("/me/attempts", attempt("q1", True))
    api.post("/me/attempts", attempt("q1", False, key="graphs/bfs"))
    bob = make_api()
    bob.register(email="bob@example.com", name="Bob")
    bob.post("/me/attempts", attempt("q1", False))
    assert api.get("/me/state").get_json()["stats"]["latest"] == {KEY: {"q1": True}, "graphs/bfs": {"q1": False}}
    assert bob.get("/me/state").get_json()["stats"]["latest"] == {KEY: {"q1": False}}


def test_latest_counts_answers_older_than_the_300_attempt_window(api, user):
    api.post("/me/attempts", attempt("early", True))
    for i in range(310):
        api.post("/me/attempts", attempt(f"later-{i % 5}", i % 2 == 0, key="graphs/bfs"))
    stats = api.get("/me/state").get_json()["stats"]
    assert stats["latest"][KEY] == {"early": True}  # still known although no longer in the attempts list
    assert len(stats["latest"]["graphs/bfs"]) == 5


def test_sync_reports_latest_too(api, user):
    r = api.post("/me/sync", {"progress": [], "bookmarks": [], "attempts": [attempt("q9", True)]})
    assert r.get_json()["stats"]["latest"] == {KEY: {"q9": True}}


# ── Migration v3: 'fill-line' answers (AU-09) ────────────────────────────────
V2_TYPES = ("mcq", "predict-next", "predict-output", "find-error", "trace")


def _v2_database(path):
    conn = db.connect(path)
    for version, sql in enumerate(db.MIGRATIONS[:2], start=1):
        conn.executescript("BEGIN;" + sql + f"PRAGMA user_version = {version};COMMIT;")
    conn.execute("INSERT INTO users (email, display_name, password_hash, created_at) VALUES ('a@b.co', 'A', 'h', 'now')")
    for i, t in enumerate(V2_TYPES):
        conn.execute("INSERT INTO attempts (user_id, lesson_key, question_id, question_type, correct, hint_used, created_at, client_id) "
                     "VALUES (1, 'a/b', ?, ?, ?, 0, ?, ?)", (f"q{i}", t, i % 2, f"t{i}", f"c{i}"))
    conn.execute("DELETE FROM attempts WHERE question_id = 'q4'")   # the highest id was used once: it must never be reused
    conn.commit()
    return conn


def test_migration_v2_to_v3_keeps_rows_ids_indexes_and_counter(tmp_path):
    path = str(tmp_path / "v2.sqlite3")
    conn = _v2_database(path)
    before = conn.execute("SELECT * FROM attempts ORDER BY id").fetchall()
    conn.close()
    assert db.migrate(path) == len(db.MIGRATIONS)   # v3 and every later migration
    conn = sqlite3.connect(path)
    assert conn.execute("SELECT * FROM attempts ORDER BY id").fetchall() == [tuple(r) for r in before]
    names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'attempts'")}
    assert {"idx_attempts_user_time", "idx_attempts_client", "idx_attempts_user_lesson"} <= names
    assert conn.execute("SELECT name FROM sqlite_master WHERE name = 'attempts_new'").fetchone() is None
    conn.execute("INSERT INTO attempts (user_id, lesson_key, question_id, question_type, correct, created_at) "
                 "VALUES (1, 'a/b', 'f', 'fill-line', 1, 'now')")
    assert conn.execute("SELECT id FROM attempts WHERE question_id = 'f'").fetchone()[0] == 6   # 5 was used before: not reused
    try:
        conn.execute("INSERT INTO attempts (user_id, lesson_key, question_id, question_type, correct, created_at) "
                     "VALUES (1, 'a/b', 'x', 'essay', 1, 'now')")
        raise AssertionError("unknown question types must still be rejected")
    except sqlite3.IntegrityError:
        pass
    assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    conn.close()


def test_migration_v3_keeps_the_user_foreign_key(tmp_path):
    path = str(tmp_path / "fk.sqlite3")
    _v2_database(path).close()
    db.migrate(path)
    conn = db.connect(path)
    conn.execute("DELETE FROM users WHERE id = 1")   # ON DELETE CASCADE still removes the user's attempts
    assert conn.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] == 0
    conn.close()


def test_documented_migration_v3_rollback_works(tmp_path):
    path = str(tmp_path / "rb3.sqlite3")
    _v2_database(path).close()
    db.migrate(path)
    conn = sqlite3.connect(path)
    conn.execute("INSERT INTO attempts (user_id, lesson_key, question_id, question_type, correct, created_at) "
                 "VALUES (1, 'a/b', 'f', 'fill-line', 1, 'now')")
    conn.commit()
    conn.executescript(db.ROLLBACK_V5)
    conn.executescript(db.ROLLBACK_V4)   # newest first
    conn.executescript(db.ROLLBACK_V3)
    assert conn.execute("PRAGMA user_version").fetchone()[0] == 2
    assert conn.execute("SELECT COUNT(*) FROM attempts WHERE question_type = 'fill-line'").fetchone()[0] == 0
    assert conn.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] == 4
    conn.close()
    assert db.migrate(path) == len(db.MIGRATIONS)   # and v3 (and v4) can be re-applied afterwards


def test_fill_line_answers_are_saved_through_the_api(api, user):
    r = api.post("/me/attempts", {"lesson_key": "sorting/bubble-sort", "question_id": "sorting-bubble-sort-fill",
                                  "question_type": "fill-line", "correct": True, "hint_used": False, "client_id": "c-fill-1"})
    assert r.status_code in (200, 201), r.get_json()
    s = api.get("/me/state").get_json()
    assert s["stats"]["latest"]["sorting/bubble-sort"] == {"sorting-bubble-sort-fill": True}
    bad = api.post("/me/attempts", {"lesson_key": "sorting/bubble-sort", "question_id": "x", "question_type": "essay",
                                    "correct": True, "hint_used": False})
    assert bad.status_code == 400
