"""PythonAnywhere compatibility: configurable SQLite journal mode (VLP_SQLITE_JOURNAL_MODE), the registration switch
(VLP_REGISTRATION) and the one-time storage check (tools/storage_check.py).

The whole suite can also run in rollback-journal mode:  VLP_SQLITE_JOURNAL_MODE=delete python -m pytest tests
"""
import sqlite3
import sys
import threading
from pathlib import Path

import pytest

from app import create_app, db
from app.security import limiter

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import storage_check  # noqa: E402

H = {"X-Requested-With": "VLP"}


def make(path, mode="delete", **extra):
    limiter.clear()
    return create_app({"TESTING": True, "DATABASE": str(path), "SECRET_KEY": "test-secret", "SQLITE_JOURNAL_MODE": mode, **extra})


def register(client, email="ada@example.com"):
    return client.post("/api/auth/register", json={"display_name": "Ada", "email": email, "password": "secret123"}, headers=H)


def file_mode(path):
    conn = sqlite3.connect(path)
    try:
        return conn.execute("PRAGMA journal_mode").fetchone()[0]
    finally:
        conn.close()


# ------------------------------------------------------------------ setting

def test_default_is_wal_and_unchanged(tmp_path, monkeypatch):
    monkeypatch.delenv("VLP_SQLITE_JOURNAL_MODE", raising=False)
    app = create_app({"TESTING": True, "DATABASE": str(tmp_path / "a.sqlite3"), "SECRET_KEY": "x"})
    assert app.config["SQLITE_JOURNAL_MODE"] == "wal"
    assert app.test_client().get("/api/health").get_json()["journal_mode"] == "wal"
    assert file_mode(tmp_path / "a.sqlite3") == "wal"


@pytest.mark.parametrize("raw, mode", [("delete", "delete"), ("DELETE", "delete"), (" wal ", "wal"), ("", "wal")])
def test_environment_variable(tmp_path, monkeypatch, raw, mode):
    monkeypatch.setenv("VLP_SQLITE_JOURNAL_MODE", raw)
    app = create_app({"TESTING": True, "DATABASE": str(tmp_path / "b.sqlite3"), "SECRET_KEY": "x"})
    assert app.config["SQLITE_JOURNAL_MODE"] == mode
    assert file_mode(tmp_path / "b.sqlite3") == mode


@pytest.mark.parametrize("raw", ["memory", "off", "truncate", "wal2", "delete;", "1"])
def test_unknown_mode_refuses_to_start(tmp_path, monkeypatch, raw):
    monkeypatch.setenv("VLP_SQLITE_JOURNAL_MODE", raw)
    with pytest.raises(RuntimeError, match="VLP_SQLITE_JOURNAL_MODE"):
        create_app({"TESTING": True, "DATABASE": str(tmp_path / "c.sqlite3"), "SECRET_KEY": "x"})


def test_a_mode_sqlite_refuses_is_an_error_not_a_silent_fallback():
    class Conn:   # SQLite keeps the old mode when it cannot use the requested one (e.g. WAL without shared memory)
        closed = False

        def execute(self, sql):
            class R:
                def fetchone(self):
                    return ["delete"]
            return R()

        def close(self):
            self.closed = True

    conn = Conn()
    with pytest.raises(RuntimeError, match="could not use journal_mode=wal"):
        db._set_journal_mode(conn, "/some/file.sqlite3", "wal")
    assert conn.closed


# ------------------------------------------------------------------ rollback-journal mode end to end

def test_delete_mode_leaves_no_wal_files_and_reports_itself(tmp_path):
    path = tmp_path / "d.sqlite3"
    app = make(path)
    c = app.test_client()
    assert register(c).status_code == 201
    assert c.put("/api/me/bookmarks/sorting/bubble-sort", json={}, headers=H).status_code == 200
    assert c.get("/api/health").get_json()["journal_mode"] == "delete"
    assert file_mode(path) == "delete"
    assert not Path(f"{path}-wal").exists() and not Path(f"{path}-shm").exists()
    assert not Path(f"{path}-journal").exists()   # deleted after each committed transaction


def test_existing_wal_database_is_converted_both_ways_with_data_kept(tmp_path):
    path = tmp_path / "e.sqlite3"
    c = make(path, "wal").test_client()
    register(c)
    c.put("/api/me/bookmarks/graphs/bfs", json={}, headers=H)
    assert file_mode(path) == "wal"
    c2 = make(path, "delete").test_client()
    assert c2.post("/api/auth/login", json={"email": "ada@example.com", "password": "secret123"}, headers=H).status_code == 200
    assert [b["lesson_key"] for b in c2.get("/api/me/state").get_json()["bookmarks"]] == ["graphs/bfs"]
    assert file_mode(path) == "delete"
    make(path, "wal")
    assert file_mode(path) == "wal"


def test_migrations_from_empty_rerun_and_rollback_in_delete_mode(tmp_path):
    path = tmp_path / "f.sqlite3"
    assert db.migrate(path, "delete") == len(db.MIGRATIONS)
    assert db.migrate(path, "delete") == len(db.MIGRATIONS)   # second run is a no-op
    conn = db.connect(path, "delete")
    conn.executescript(db.ROLLBACK_V5)
    assert db.schema_version(conn) == 4
    conn.close()
    assert db.migrate(path, "delete") == len(db.MIGRATIONS)
    assert file_mode(path) == "delete"


def test_auth_progress_bookmarks_practice_and_restart_in_delete_mode(tmp_path):
    path = tmp_path / "g.sqlite3"
    c = make(path).test_client()
    assert register(c).status_code == 201
    assert c.put("/api/me/progress/sorting/bubble-sort", json={"status": "completed"}, headers=H).status_code == 200
    assert c.put("/api/me/bookmarks/trees/avl-tree", json={}, headers=H).status_code == 200
    body = {"lesson_key": "sorting/bubble-sort", "question_id": "q1", "question_type": "mcq", "correct": True,
            "hint_used": False, "client_id": "client-0001"}
    assert c.post("/api/me/attempts", json=body, headers=H).get_json()["duplicate"] is False
    assert c.post("/api/me/attempts", json=body, headers=H).get_json()["duplicate"] is True   # retry not stored twice
    assert c.post("/api/auth/logout", json={}, headers=H).status_code == 200
    assert c.get("/api/auth/me").get_json()["user"] is None
    assert c.post("/api/auth/login", json={"email": "ada@example.com", "password": "secret123"}, headers=H).status_code == 200
    cookie = c.get_cookie("vlp_session").value

    restarted = make(path).test_client()   # a new app on the same file and secret: the worker restarted
    restarted.set_cookie("vlp_session", cookie)
    me = restarted.get("/api/auth/me").get_json()["user"]
    assert me and me["email"] == "ada@example.com"   # the session survives the restart
    state = restarted.get("/api/me/state").get_json()
    assert {p["lesson_key"]: p["status"] for p in state["progress"]} == {"sorting/bubble-sort": "completed"}
    assert [b["lesson_key"] for b in state["bookmarks"]] == ["trees/avl-tree"]
    assert (state["stats"]["total"], state["stats"]["correct"]) == (1, 1)


def test_concurrent_threads_lose_nothing_in_delete_mode(tmp_path):
    path = tmp_path / "h.sqlite3"
    app = make(path, REGISTER_PER_IP_PER_HOUR=1000)
    errors, users, n = [], 8, 25

    def student(i):
        c = app.test_client()
        if register(c, f"s{i}@example.com").status_code != 201:
            errors.append(f"register {i}")
            return
        for k in range(n):
            r = c.post("/api/me/attempts", json={"lesson_key": "sorting/bubble-sort", "question_id": f"q{k}",
                                                 "question_type": "mcq", "correct": k % 2 == 0, "hint_used": False,
                                                 "client_id": f"client-{i}-{k:04d}"}, headers=H)
            if r.status_code != 201:
                errors.append(f"attempt {i}/{k}: {r.status_code}")
            if c.put(f"/api/me/bookmarks/lessons/l{k % 5}", json={}, headers=H).status_code != 200:
                errors.append(f"bookmark {i}/{k}")

    threads = [threading.Thread(target=student, args=(i,)) for i in range(users)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert errors == []
    conn = sqlite3.connect(path)
    assert conn.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] == users * n
    assert conn.execute("SELECT COUNT(*) FROM bookmarks").fetchone()[0] == users * 5
    assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    conn.close()


# ------------------------------------------------------------------ the one-time storage check

@pytest.mark.parametrize("mode", ["delete", "wal"])
def test_storage_check_passes_on_local_disk(tmp_path, mode):
    result = storage_check.run(tmp_path, mode, processes=2, threads=2, rounds=15, crash_rounds=3, seed=7, log=lambda *_: None)
    assert result["passed"], result["problems"]
    assert result["workload"]["failed_requests"] == 0 and result["workload"]["students"] == 4
    assert result["crash"]["partial_batches"] == 0 and result["crash"]["lost_batches"] == 0
    assert result["verification"]["journal_mode"] == mode
    assert not list(tmp_path.glob("storage-check-*.sqlite3"))   # removed after a pass
    assert len(list(tmp_path.glob("storage-check-*-report.json"))) == 1


def test_storage_check_reports_data_that_does_not_match_what_the_server_confirmed(tmp_path):
    path = tmp_path / "i.sqlite3"
    c = make(path).test_client()
    register(c, "x@example.com")
    c.post("/api/auth/login", json={"email": "x@example.com", "password": "secret123"}, headers=H)
    # The ledger claims a bookmark the server never stored: verification must flag it, not pass.
    led = {"email": "x@example.com", "progress": {}, "bookmarks": ["graphs/bfs"], "attempts": 0, "correct": 0}
    original = storage_check.PASSWORD
    storage_check.PASSWORD = "secret123"
    try:
        result = storage_check.verify(path, "delete", [led])
    finally:
        storage_check.PASSWORD = original
    assert any("bookmarks differ" in p for p in result["problems"])


def test_storage_check_detects_a_damaged_file(tmp_path):
    path = tmp_path / "j.sqlite3"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT)")
    conn.executemany("INSERT INTO t (v) VALUES (?)", [("x" * 500,) for _ in range(400)])
    conn.execute("CREATE INDEX t_v ON t (v)")
    conn.commit()
    conn.close()
    assert storage_check.integrity_only(path)[0] is True
    data = bytearray(path.read_bytes())
    for i in range(4096 * 3, 4096 * 3 + 2000):   # overwrite part of a b-tree page
        data[i] = 0xA5
    path.write_bytes(bytes(data))
    ok, info = storage_check.integrity_only(path)
    assert ok is False and info["integrity_check"] != ["ok"]


def test_storage_check_never_reuses_an_existing_file(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_check.os, "getpid", lambda: 1)
    fixed = storage_check.datetime(2026, 1, 1, tzinfo=storage_check.timezone.utc)

    class Fixed(storage_check.datetime):
        @classmethod
        def now(cls, tz=None):
            return fixed

    monkeypatch.setattr(storage_check, "datetime", Fixed)
    (tmp_path / "storage-check-20260101T000000Z-1.sqlite3").write_text("someone's data")
    with pytest.raises(SystemExit, match="refusing to overwrite"):
        storage_check.run(tmp_path, "delete", 1, 1, 1, 0, 1, log=lambda *_: None)
    assert (tmp_path / "storage-check-20260101T000000Z-1.sqlite3").read_text() == "someone's data"


# ------------------------------------------------------------------ registration switch

def test_registration_closed_blocks_new_accounts_but_not_logins(tmp_path):
    path = tmp_path / "k.sqlite3"
    register(make(path).test_client())   # an account created while registration was open
    c = make(path, REGISTRATION_OPEN=False).test_client()
    r = register(c, "new@example.com")
    assert r.status_code == 403 and "can't be created" in r.get_json()["error"]["message"]
    assert c.post("/api/auth/login", json={"email": "ada@example.com", "password": "secret123"}, headers=H).status_code == 200
    assert c.get("/api/health").get_json()["registration"] == "closed"
    conn = sqlite3.connect(path)
    assert conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 1
    conn.close()


@pytest.mark.parametrize("raw, is_open", [("open", True), ("closed", False), ("CLOSED", False), ("", True)])
def test_registration_environment_variable(tmp_path, monkeypatch, raw, is_open):
    monkeypatch.setenv("VLP_REGISTRATION", raw)
    assert create_app({"TESTING": True, "DATABASE": str(tmp_path / "l.sqlite3"), "SECRET_KEY": "x"}).config["REGISTRATION_OPEN"] is is_open


def test_registration_unknown_value_refuses_to_start(tmp_path, monkeypatch):
    monkeypatch.setenv("VLP_REGISTRATION", "maybe")
    with pytest.raises(RuntimeError, match="VLP_REGISTRATION"):
        create_app({"TESTING": True, "DATABASE": str(tmp_path / "m.sqlite3"), "SECRET_KEY": "x"})
