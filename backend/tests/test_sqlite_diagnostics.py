"""SQLite error diagnostics (app/dbdiag.py): classification by SQLite result code, the rate limiter's 503-only-for-
contention rule, request-level logging, and the storage check's diagnostics — without leaking sensitive values."""
import json
import logging
import sqlite3
import sys
from pathlib import Path

import pytest

from app import create_app, dbdiag
from app.security import SqliteLimiter, limiter

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import storage_check  # noqa: E402

H = {"X-Requested-With": "VLP"}
SECRET_KEY = "diag-test-secret-key-0123456789abcdef"
PROXY_SECRET = "diag-proxy-secret-0123456789abcdef"
PASSWORD = "Sup3rSecretPassw0rd"
EMAIL = "private.person@example.org"
CLIENT_IP = "198.51.100.77"


def coded(cls, code, message, name=None):
    """A sqlite3 exception carrying a result code, as Python 3.11+ raises them."""
    e = cls(message)
    e.sqlite_errorcode = code
    e.sqlite_errorname = name
    return e


# ------------------------------------------------------------------ classification by result code

def test_real_busy_locked_and_notadb_errors_are_classified_by_code(tmp_path):
    path = tmp_path / "c.sqlite3"
    a = sqlite3.connect(path, isolation_level=None)
    a.execute("CREATE TABLE t (x)")
    a.executemany("INSERT INTO t VALUES (?)", [(i,) for i in range(5)])
    a.execute("BEGIN EXCLUSIVE")
    b = sqlite3.connect(path, timeout=0, isolation_level=None)
    with pytest.raises(sqlite3.OperationalError) as busy:
        b.execute("INSERT INTO t VALUES (9)")
    a.execute("COMMIT")
    cur = a.execute("SELECT x FROM t")
    cur.fetchone()
    with pytest.raises(sqlite3.OperationalError) as locked:
        a.execute("DROP TABLE t")   # a statement on the same connection is still reading t
    cur.close()
    bad = tmp_path / "bad.sqlite3"
    bad.write_bytes(b"not a database" * 400)
    with pytest.raises(sqlite3.DatabaseError) as notadb:
        sqlite3.connect(bad).execute("SELECT 1 FROM sqlite_master").fetchall()
    a.close()
    b.close()
    assert dbdiag.classify(busy.value) | {"message": None} == {
        "category": "busy", "code": 5, "name": "SQLITE_BUSY", "primary": 5, "exception": "OperationalError", "message": None}
    assert (dbdiag.classify(locked.value)["category"], dbdiag.classify(locked.value)["primary"]) == ("locked", 6)
    assert (dbdiag.classify(notadb.value)["category"], dbdiag.classify(notadb.value)["code"]) == ("corrupt", 26)
    assert dbdiag.is_contention(dbdiag.classify(busy.value)) and dbdiag.is_contention(dbdiag.classify(locked.value))
    assert not dbdiag.is_contention(dbdiag.classify(notadb.value))


@pytest.mark.parametrize("code, category", [
    (5, "busy"), (517, "busy"),            # SQLITE_BUSY, SQLITE_BUSY_SNAPSHOT (extended)
    (6, "locked"), (262, "locked"),        # SQLITE_LOCKED, SQLITE_LOCKED_SHAREDCACHE
    (10, "io"), (266, "io"), (3850, "io"), (4618, "io"),   # IOERR, IOERR_READ, IOERR_LOCK, IOERR_SHMOPEN
    (11, "corrupt"), (267, "corrupt"), (26, "corrupt"),     # CORRUPT, CORRUPT_VTAB, NOTADB
    (15, "protocol"), (13, "full"), (14, "cantopen"), (8, "readonly"), (1, "sql_error"), (19, "other"),
])
def test_extended_codes_map_to_their_primary_category(code, category):
    info = dbdiag.classify(coded(sqlite3.OperationalError, code, "x"))
    assert (info["category"], info["primary"]) == (category, code & 0xFF)
    assert dbdiag.is_contention(info) is (category in ("busy", "locked"))


def test_the_message_never_decides_the_category():
    # An I/O error whose text says "locked" is an I/O error; a BUSY whose text says "disk I/O" is contention.
    assert dbdiag.classify(coded(sqlite3.OperationalError, 3850, "database is locked"))["category"] == "io"
    assert dbdiag.classify(coded(sqlite3.OperationalError, 5, "disk I/O error"))["category"] == "busy"
    assert dbdiag.classify(coded(sqlite3.DatabaseError, 11, "database is locked"))["category"] == "corrupt"


def test_without_a_result_code_the_error_is_unknown_never_contention():
    info = dbdiag.classify(sqlite3.OperationalError("database is locked"))   # Python 3.10 style: no code at all
    assert info["category"] == "unknown" and info["code"] is None and not dbdiag.is_contention(info)


# ------------------------------------------------------------------ rate limiter

class _FailingConn:
    def __init__(self, exc):
        self.exc = exc

    def execute(self, *a):
        raise self.exc

    def close(self):
        pass


@pytest.fixture
def make_app(tmp_path, monkeypatch):
    monkeypatch.setenv("VLP_SECRET_KEY", SECRET_KEY)
    apps = []

    def make(**extra):
        limiter.clear()
        app = create_app({"TESTING": True, "PROPAGATE_EXCEPTIONS": False, "DATABASE": str(tmp_path / "d.sqlite3"),
                          "SECRET_KEY": SECRET_KEY, "RATE_LIMIT_BACKEND": "sqlite", "PROXY_SIGNATURE_SECRET": PROXY_SECRET,
                          **extra})
        apps.append(app)
        return app
    yield make
    from app.security import RateLimiter
    limiter.use(RateLimiter())


def fail_limiter(monkeypatch, exc):
    monkeypatch.setattr(SqliteLimiter, "_connect", lambda self: _FailingConn(exc))


@pytest.mark.parametrize("exc", [
    coded(sqlite3.OperationalError, 5, "database is locked", "SQLITE_BUSY"),
    coded(sqlite3.OperationalError, 6, "database table is locked", "SQLITE_LOCKED"),
    sqlite3.OperationalError("database is locked"),   # no code (Python 3.10): previous behaviour kept
])
def test_limiter_contention_is_a_503_busy_as_before(make_app, monkeypatch, exc):
    c = make_app().test_client()
    fail_limiter(monkeypatch, exc)
    r = c.post("/api/auth/register", json={"display_name": "Ada", "email": "a@example.com", "password": "secret123"}, headers=H)
    assert r.status_code == 503
    assert r.get_json() == {"error": {"code": "busy", "message": "The server is busy. Please try again in a moment."}}
    assert r.headers["Retry-After"] == "2"


@pytest.mark.parametrize("exc, category", [
    (coded(sqlite3.OperationalError, 266, "disk I/O error", "SQLITE_IOERR_READ"), "io"),
    (coded(sqlite3.OperationalError, 3850, "disk I/O error", "SQLITE_IOERR_LOCK"), "io"),
    (coded(sqlite3.OperationalError, 15, "locking protocol", "SQLITE_PROTOCOL"), "protocol"),
    (coded(sqlite3.DatabaseError, 11, "database disk image is malformed", "SQLITE_CORRUPT"), "corrupt"),
    (coded(sqlite3.DatabaseError, 26, "file is not a database", "SQLITE_NOTADB"), "corrupt"),
])
def test_limiter_storage_faults_are_never_presented_as_busy(make_app, monkeypatch, caplog, exc, category):
    c = make_app().test_client()
    fail_limiter(monkeypatch, exc)
    with caplog.at_level(logging.WARNING, logger="vlp.sqlite"):
        r = c.post("/api/auth/register", json={"display_name": "Ada", "email": "a@example.com", "password": "secret123"}, headers=H)
    assert r.status_code == 500 and r.get_json() == {"error": {"message": "Internal server error."}}
    events = [rec.vlp_sqlite for rec in caplog.records if hasattr(rec, "vlp_sqlite")]
    limiter_events = [e for e in events if e["component"] == "rate_limiter"]
    assert limiter_events and limiter_events[0]["category"] == category
    assert limiter_events[0]["code"] == exc.sqlite_errorcode and "waited_ms" in limiter_events[0]
    assert any(rec.levelno == logging.ERROR and getattr(rec, "vlp_sqlite", {}).get("component") == "rate_limiter"
               for rec in caplog.records)


def test_limiter_reports_its_lock_wait_on_success(make_app):
    c = make_app().test_client()
    seen = []
    dbdiag.add_observer(seen.append)
    try:
        c.post("/api/auth/register", json={"display_name": "Ada", "email": "a@example.com", "password": "secret123"}, headers=H)
    finally:
        dbdiag.remove_observer(seen.append)
    hits = [e for e in seen if e["component"] == "rate_limiter" and e["operation"] == "hit"]
    assert hits and hits[0]["category"] == "ok" and hits[0]["limit_kind"] == "register"
    assert isinstance(hits[0]["waited_ms"], float) and hits[0]["timeout_ms"] == 2000


# ------------------------------------------------------------------ request-level failures

def test_a_database_fault_in_a_request_is_logged_with_route_and_code(make_app, monkeypatch, caplog):
    app = make_app()
    c = app.test_client()
    c.post("/api/auth/register", json={"display_name": "Ada", "email": "a@example.com", "password": "secret123"}, headers=H)
    import app.progress as progress

    class Conn:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def execute(self, *a):
            raise coded(sqlite3.OperationalError, 266, "disk I/O error", "SQLITE_IOERR_READ")
    monkeypatch.setattr(progress, "get_db", lambda: Conn())
    with caplog.at_level(logging.WARNING, logger="vlp.sqlite"):
        r = c.put("/api/me/bookmarks/sorting/bubble-sort", json={}, headers=H)
    assert r.status_code == 500
    event = next(rec.vlp_sqlite for rec in caplog.records if getattr(rec, "vlp_sqlite", {}).get("component") == "request")
    assert event["route"] == "/api/me/bookmarks/<path:lesson_key>" and event["method"] == "PUT"
    assert (event["category"], event["code"]) == ("io", 266) and event["elapsed_ms"] >= 0
    assert "bubble-sort" not in json.dumps(event)   # the route pattern, not the URL


# ------------------------------------------------------------------ nothing sensitive in logs

def test_logs_never_contain_passwords_secrets_cookies_emails_or_ips(make_app, monkeypatch, caplog):
    app = make_app()
    c = app.test_client()
    r = c.post("/api/auth/register", json={"display_name": "Private Person", "email": EMAIL, "password": PASSWORD},
               headers={**H, "X-Nf-Client-Connection-Ip": CLIENT_IP})
    cookie = c.get_cookie("vlp_session").value
    c.post("/api/auth/logout", json={}, headers=H)
    # Login goes through the limiter with a key containing the IP and the e-mail; make that write fail.
    fail_limiter(monkeypatch, coded(sqlite3.OperationalError, 5, "database is locked", "SQLITE_BUSY"))
    seen = []
    dbdiag.add_observer(seen.append)
    try:
        with caplog.at_level(logging.DEBUG):
            assert c.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD},
                          headers={**H, "X-Nf-Client-Connection-Ip": CLIENT_IP}).status_code == 503
            fail_limiter(monkeypatch, coded(sqlite3.OperationalError, 266, "disk I/O error", "SQLITE_IOERR_READ"))
            c.set_cookie("vlp_session", cookie)
            assert c.post("/api/auth/password", json={"current_password": PASSWORD, "new_password": PASSWORD + "x"},
                          headers=H).status_code == 500
    finally:
        dbdiag.remove_observer(seen.append)
    assert r.status_code == 201 and seen
    text = caplog.text + json.dumps(seen) + json.dumps([getattr(rec, "vlp_sqlite", None) for rec in caplog.records])
    for value in (PASSWORD, SECRET_KEY, PROXY_SECRET, cookie, EMAIL, "private.person", CLIENT_IP, "Private Person"):
        assert value not in text, value
    assert {e["limit_kind"] for e in seen if e.get("component") == "rate_limiter"} >= {"login-ip", "password"}


# ------------------------------------------------------------------ storage check diagnostics

def test_storage_check_records_the_server_side_cause_of_a_failed_request(tmp_path, monkeypatch):
    app = storage_check._make_app(tmp_path / "s.sqlite3", "delete")
    dbdiag.add_observer(storage_check._capture)
    try:
        fail_limiter(monkeypatch, coded(sqlite3.OperationalError, 5, "database is locked", "SQLITE_BUSY"))
        out = []
        storage_check._student(app, 0, 1, 3, 42, out)
    finally:
        dbdiag.remove_observer(storage_check._capture)
        from app.security import RateLimiter
        limiter.use(RateLimiter())
    led = out[0]
    assert led["errors"] and led["errors"][0].startswith("POST /auth/register -> 503")   # verdict unchanged: a failure
    f = led["failures"][0]
    assert (f["student"], f["status"], f["error_code"]) == ("w0-t1", 503, "busy")
    ev = f["server_events"][0]
    assert (ev["component"], ev["category"], ev["code"], ev["name"]) == ("rate_limiter", "busy", 5, "SQLITE_BUSY")
    diag = storage_check.diagnostics(out, {"kills_before_first_commit": 0}, tmp_path)
    assert diag["failed_requests"] == 1 and diag["failures_by_category"] == {"busy": 1}
    text = json.dumps(diag)
    for value in (storage_check.PASSWORD, "storage-check-secret", "@storage-check.example", "vlp_session"):
        assert value not in text, value


def test_storage_check_report_is_backward_compatible_and_free_of_sensitive_values(tmp_path):
    result = storage_check.run(tmp_path, "delete", processes=2, threads=2, rounds=10, crash_rounds=2, seed=5,
                               log=lambda *_: None)
    assert result["passed"], result["problems"]
    for key in ("tool", "started", "database", "journal_mode", "python", "sqlite", "host", "settings", "workload",
                "verification", "crash", "integrity_after_crashes", "cpu_seconds", "seconds", "problems", "passed"):
        assert key in result
    assert set(result["workload"]) == {"students", "requests", "failed_requests", "seconds"}
    assert {"kills", "committed_batches_confirmed", "partial_batches", "lost_batches"} <= set(result["crash"])
    d = result["diagnostics"]
    assert d["failed_requests"] == 0 and d["request_latency_ms"]["count"] == result["workload"]["requests"]
    assert d["rate_limiter_wait_ms"]["count"] == 4 and d["storage"]["fstype"]
    report = next(tmp_path.glob("storage-check-*-report.json")).read_text()
    for value in (storage_check.PASSWORD, "storage-check-secret", "@storage-check.example", "vlp_session"):
        assert value not in report, value


def test_storage_check_problem_text_names_students_not_email_addresses(tmp_path):
    path = tmp_path / "v.sqlite3"
    storage_check._make_app(path, "delete")
    led = {"email": "nobody@storage-check.example", "student": "w9-t9", "progress": {}, "bookmarks": [], "attempts": 0,
           "correct": 0}
    problems = storage_check.verify(path, "delete", [led])["problems"]
    assert problems and problems[0].startswith("w9-t9:") and "@" not in "".join(problems)
