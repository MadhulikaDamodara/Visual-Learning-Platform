"""Phase 3 — server execution foundation: API, auth, validation, quotas, cancel, degradation,
retention, migration v4, shared limiter, trusted proxies, SA-5 and SA-13.

Engine behaviour comes from the mock provider (executes nothing) or a test-only HTTP provider
talking to a local fake server. Nothing here claims a real engine works (that is Phase 4).
"""
import ast
import http.server
import json
import logging
import re
import socket
import sqlite3
import threading
import time
from pathlib import Path

import pytest

from app import create_app, db
from app.execution import contract
from app.execution.admission import now_iso
from app.execution.config import load_config
from app.execution.providers import ExecutionProvider, LanguageInfo, ProviderError, http_json
from app.security import SqliteLimiter, limiter
from conftest import H, Api

ROOT = Path(__file__).resolve().parents[2]
HELLO = "// vlp-conformance:hello\nint main() {}\n"


def sleepy(ms):
    return f"// vlp-mock:sleep={ms}\nint main() {{}}\n"


def make(tmp_path, name="e.sqlite3", **execution):
    limiter.clear()
    cfg = {"TESTING": True, "DATABASE": str(tmp_path / name), "SECRET_KEY": "test-secret"}
    if execution is not None:
        cfg["EXECUTION"] = execution
    return create_app(cfg)


def client(app, email="ada@example.com"):
    api = Api(app.test_client())
    assert api.register(email=email).status_code == 201
    return api


def run(api, source=HELLO, language="cpp", stdin="", **extra):
    return api.post("/execution/runs", {"language": language, "source": source, "stdin": stdin, **extra})


def rows(app):
    conn = sqlite3.connect(app.config["DATABASE"])
    conn.row_factory = sqlite3.Row
    try:
        return [dict(r) for r in conn.execute("SELECT * FROM execution_runs ORDER BY created_at")]
    finally:
        conn.close()


# ── Contract ─────────────────────────────────────────────────────────────────
def test_contract_matches_the_javascript_copy():
    js = (ROOT / "src/execution/contract.js").read_text()
    statuses = re.search(r"export const STATUSES = \[(.*?)\];", js, re.S).group(1)
    assert tuple(re.findall(r"'([a-z_]+)'", statuses)) == contract.STATUSES
    assert int(re.search(r"export const MAX_TEXT = (\d+);", js).group(1)) == contract.MAX_TEXT
    body = re.search(r"export function makeResult\(partial = \{\}\) \{.*?return \{(.*?)\};", js, re.S).group(1)
    assert tuple(re.findall(r"^\s+(\w+)[,:]", body, re.M)) == contract.FIELDS
    assert tuple(contract.make_result({})) == contract.FIELDS


def test_make_result_normalises_untrusted_engine_output():
    r = contract.make_result({"status": "weird", "stdout": b"ok \xff", "exitCode": True, "timeMs": float("nan"),
                              "stderr": "e" * 70_000, "runtime": 5})
    assert r["status"] == "internal_error" and r["stdout"] == "ok \ufffd"
    assert r["exitCode"] is None and r["timeMs"] is None and r["runtime"] == ""
    assert len(r["stderr"]) == contract.MAX_TEXT and r["truncated"] is True


# ── Configuration and startup checks ─────────────────────────────────────────
def test_config_defaults_env_and_invalid_values():
    cfg = load_config(env={})
    assert (cfg.provider, cfg.user_inflight, cfg.user_per_min, cfg.global_concurrency, cfg.queue_max, cfg.ip_per_min) == ("none", 1, 20, 4, 20, 300)
    assert (cfg.limits.source_bytes, cfg.limits.cpu_s, cfg.limits.wall_s, cfg.limits.memory_mb, cfg.limits.network) == (65_536, 2, 5, 256, False)
    cfg = load_config(env={"VLP_EXEC_USER_PER_MIN": "50", "VLP_EXEC_QUEUE_WAIT_S": "1.5", "VLP_EXEC_MEMORY_MB": "512"})
    assert (cfg.user_per_min, cfg.queue_wait_s, cfg.limits.memory_mb) == (50, 1.5, 512)
    for env in ({"VLP_EXEC_USER_PER_MIN": "lots"}, {"VLP_EXEC_GLOBAL_CONCURRENCY": "0"}, {"VLP_EXEC_PROVIDER": "hosted-api"},
                {"VLP_EXEC_WALL_S": "999"}):
        with pytest.raises(RuntimeError):
            load_config(env=env)


@pytest.mark.parametrize("env, test_config", [
    ({"VLP_ENV": "production", "VLP_SECRET_KEY": "s"}, {"EXECUTION": {"provider": "mock"}}),
    ({"VLP_ENV": "production", "VLP_SECRET_KEY": "s", "VLP_RATE_LIMIT_BACKEND": "memory"}, {}),
    ({"VLP_TRUSTED_PROXIES": "not-an-ip"}, {}),
    ({"VLP_REGISTER_PER_IP_PER_HOUR": "-3"}, {}),
    ({"VLP_EXEC_PROVIDER": "judge0"}, {}),                                                         # no URL
    ({"VLP_EXEC_PROVIDER": "judge0", "VLP_EXEC_PROVIDER_URL": "http://127.0.0.1:2358"}, {}),       # no token
    ({"VLP_EXEC_PROVIDER": "piston", "VLP_EXEC_PROVIDER_URL": "ftp://engine"}, {}),                # bad URL
    ({"VLP_RATE_LIMIT_BACKEND": "redis"}, {}),
])
def test_unsafe_configuration_stops_startup(tmp_path, monkeypatch, env, test_config):
    for k, val in env.items():
        monkeypatch.setenv(k, val)
    with pytest.raises(RuntimeError):
        create_app({"DATABASE": str(tmp_path / "x.sqlite3"), **test_config})


def test_production_defaults_to_the_shared_limiter(tmp_path, monkeypatch):
    monkeypatch.setenv("VLP_ENV", "production")
    monkeypatch.setenv("VLP_SECRET_KEY", "s")
    create_app({"DATABASE": str(tmp_path / "p.sqlite3")})
    assert isinstance(limiter.backend, SqliteLimiter)


# ── No-provider mode (the default; the supported Windows set-up) ─────────────
def test_no_provider_mode(tmp_path):
    app = make(tmp_path)
    guest = Api(app.test_client())
    langs = guest.get("/execution/languages").get_json()["languages"]
    assert [(l["id"], l["available"], l["reason"]) for l in langs] == [("cpp", False, "not_configured"), ("java", False, "not_configured")]
    assert guest.get("/health").get_json()["execution"] == "not_configured"
    assert run(guest).status_code == 401
    api = client(app)
    r = run(api)
    assert r.status_code == 503 and r.get_json()["error"]["code"] == "execution_not_configured"
    assert "Retry-After" not in r.headers                     # permanent, not "try again"
    assert api.put("/me/progress/sorting/bubble-sort", {"status": "completed"}).status_code == 200   # rest of the app works
    assert rows(app) == []


# ── API with the mock provider ───────────────────────────────────────────────
def test_languages_report_sign_in_and_availability(tmp_path):
    app = make(tmp_path, provider="mock")
    guest = Api(app.test_client())
    data = guest.get("/execution/languages").get_json()
    assert {l["id"]: l["reason"] for l in data["languages"]} == {"cpp": "sign_in_required", "java": "sign_in_required"}
    assert data["limits"]["sourceBytes"] == 65_536 and "url" not in json.dumps(data).lower()
    api = client(app)
    assert all(l["available"] for l in api.get("/execution/languages").get_json()["languages"])


def test_run_returns_a_normalised_result_and_stores_no_content(tmp_path):
    app = make(tmp_path, provider="mock")
    api = client(app)
    r = run(api, stdin="secret input")
    assert r.status_code == 200
    body = r.get_json()
    assert body["result"]["status"] == "ok" and body["result"]["stdout"] == "Hello, VLP!\n"
    assert set(body["result"]) == set(contract.FIELDS) and body["result"]["provider"] == "mock"
    (row,) = rows(app)
    assert row["status"] == "finished" and row["result"] == "ok" and row["id"] == body["run_id"]
    assert "Hello" not in json.dumps(row) and "secret input" not in json.dumps(row) and "int main" not in json.dumps(row)
    status = api.get(f"/execution/runs/{body['run_id']}").get_json()
    assert status["status"] == "finished" and "source" not in status and "stdout" not in status


def test_unknown_fixture_is_rejected_not_faked(tmp_path):
    api = client(make(tmp_path, provider="mock"))
    result = run(api, source="int main() { return 0; }").get_json()["result"]
    assert result["status"] == "rejected" and "no real engine" in result["message"]


def test_authentication_ownership_and_csrf(tmp_path):
    app = make(tmp_path, provider="mock")
    ada = client(app)
    run_id = run(ada).get_json()["run_id"]
    bob = client(app, email="bob@example.com")
    assert bob.get(f"/execution/runs/{run_id}").status_code == 404                  # SA-9: not 403
    assert bob.post(f"/execution/runs/{run_id}/cancel").status_code == 404
    assert bob.get("/execution/runs/" + "x" * 22).get_json() == bob.get(f"/execution/runs/{run_id}").get_json()
    assert ada.get("/execution/runs/short").status_code == 404
    no_header = ada.c.post("/api/execution/runs", json={"language": "cpp", "source": HELLO})
    assert no_header.status_code == 403
    form = ada.c.post("/api/execution/runs", data="language=cpp", headers={**H, "Content-Type": "application/x-www-form-urlencoded"})
    assert form.status_code == 415
    ada.post("/auth/logout")
    assert run(ada).status_code == 401


@pytest.mark.parametrize("payload, field", [
    ({"language": "python", "source": "print(1)"}, "language"),
    ({"language": "rust", "source": HELLO}, "language"),
    ({"language": 7, "source": HELLO}, "language"),
    ({"language": "cpp", "source": "   "}, "source"),
    ({"language": "cpp", "source": 42}, "source"),
    ({"language": "cpp", "source": "a\x00b"}, "source"),
    ({"language": "cpp", "source": "x" * 101}, "source"),
    ({"language": "cpp", "source": HELLO, "stdin": "y" * 51}, "stdin"),
    ({"language": "cpp", "source": HELLO, "stdin": ["x"]}, "stdin"),
    ({"language": "cpp", "source": HELLO, "run_id": "../../etc"}, "run_id"),
])
def test_input_validation(tmp_path, payload, field):
    api = client(make(tmp_path, provider="mock", source_bytes=100, stdin_bytes=50))
    r = api.post("/execution/runs", payload)
    assert r.status_code == 400 and field in r.get_json()["error"]["fields"]


def test_invalid_unicode_and_non_object_bodies(tmp_path):
    api = client(make(tmp_path, provider="mock"))
    raw = api.c.post("/api/execution/runs", data='{"language": "cpp", "source": "\\ud800"}', headers={**H, "Content-Type": "application/json"})
    assert raw.status_code == 400 and "source" in raw.get_json()["error"]["fields"]
    assert api.post("/execution/runs", ["cpp"]).status_code == 400


# ── Quotas and admission ─────────────────────────────────────────────────────
def test_per_user_rate_limit(tmp_path):
    api = client(make(tmp_path, provider="mock", user_per_min=3))
    assert [run(api).status_code for _ in range(4)] == [200, 200, 200, 429]
    r = run(api)
    assert r.get_json()["error"]["code"] == "rate_limited" and int(r.headers["Retry-After"]) >= 1


def _parallel(*calls):
    out = [None] * len(calls)

    def go(i, fn):
        out[i] = fn()
    threads = [threading.Thread(target=go, args=(i, fn)) for i, fn in enumerate(calls)]
    for t in threads:
        t.start()
        time.sleep(0.05)
    for t in threads:
        t.join(timeout=30)
    return out


def test_one_run_in_flight_per_user(tmp_path):
    app = make(tmp_path, provider="mock")
    a1 = client(app)
    a2 = Api(app.test_client())
    a2.login()
    first, second = _parallel(lambda: run(a1, sleepy(400)), lambda: run(a2, HELLO))
    assert first.status_code == 200
    assert second.status_code == 429 and second.get_json()["error"]["code"] == "run_in_progress"
    assert run(a2).status_code == 200                            # slot released afterwards


def test_global_concurrency_without_queue_is_busy(tmp_path):
    app = make(tmp_path, provider="mock", global_concurrency=1, queue_max=0)
    ada, bob = client(app), client(app, "bob@example.com")
    first, second = _parallel(lambda: run(ada, sleepy(400)), lambda: run(bob))
    assert first.status_code == 200
    assert second.status_code == 503 and second.get_json()["error"]["code"] == "busy" and "Retry-After" in second.headers


def test_queued_run_waits_for_a_free_slot(tmp_path):
    app = make(tmp_path, provider="mock", global_concurrency=1, queue_max=5, queue_wait_s=3)
    ada, bob = client(app), client(app, "bob@example.com")
    first, second = _parallel(lambda: run(ada, sleepy(300)), lambda: run(bob))
    assert first.status_code == 200 and second.status_code == 200
    assert second.get_json()["result"]["status"] == "ok"


def test_queue_wait_is_bounded(tmp_path):
    app = make(tmp_path, provider="mock", global_concurrency=1, queue_max=5, queue_wait_s=0.3)
    ada, bob = client(app), client(app, "bob@example.com")
    first, second = _parallel(lambda: run(ada, sleepy(1500)), lambda: run(bob))
    assert first.status_code == 200
    assert second.status_code == 503 and second.get_json()["error"]["code"] == "busy"
    assert sorted(r["status"] for r in rows(app)) == ["failed", "finished"]


def test_stale_slots_from_crashed_requests_expire(tmp_path):
    app = make(tmp_path, provider="mock", queue_wait_s=0)
    api = client(app)
    conn = sqlite3.connect(app.config["DATABASE"])
    conn.execute("INSERT INTO execution_runs (id, user_id, language, provider, status, created_at) VALUES (?, 1, 'cpp', 'mock', 'running', ?)",
                 ("s" * 22, now_iso(-3600)))
    conn.commit()
    conn.close()
    assert run(api).status_code == 200                           # the crashed row no longer blocks the user
    assert {r["id"]: r["status"] for r in rows(app)}["s" * 22] == "expired"


def test_an_unexpected_provider_crash_releases_the_slot(tmp_path):
    app = make(tmp_path, provider="mock")
    api = client(app)

    class Boom(ExecutionProvider):
        name = "boom"
        def languages(self):
            return [LanguageInfo("cpp", "C++")]
        def run(self, request, limits, ctx):
            raise ValueError("unexpected")
    app.extensions["vlp_execution"].provider = Boom()
    r = run(api)
    assert r.status_code == 500 and r.get_json() == {"error": {"message": "Internal server error."}}
    assert rows(app)[0]["status"] == "failed"
    assert run(api).status_code == 500                           # not 429: the slot was released


# ── Cancel ───────────────────────────────────────────────────────────────────
def test_cancel_a_running_program(tmp_path):
    app = make(tmp_path, provider="mock")
    a1 = client(app)
    a2 = Api(app.test_client())
    a2.login()
    run_id = "r" * 22

    def cancel_soon():
        time.sleep(0.25)
        return a2.post(f"/execution/runs/{run_id}/cancel")
    result, cancelled = _parallel(lambda: run(a1, sleepy(5000), run_id=run_id), cancel_soon)
    assert cancelled.get_json()["status"] == "cancelling"
    assert result.status_code == 200 and result.get_json()["result"]["status"] == "cancelled"
    assert rows(app)[0]["status"] == "cancelled"


def test_cancelling_keeps_the_slot_until_the_engine_stops(tmp_path):
    app = make(tmp_path, provider="mock")

    class Stubborn(ExecutionProvider):               # ignores Stop for 400 ms, like a slow engine
        name = "stubborn"
        def languages(self):
            return [LanguageInfo("cpp", "C++")]
        def run(self, request, limits, ctx):
            time.sleep(0.4)
            return {"status": "ok", "stdout": "done"}
    app.extensions["vlp_execution"].provider = Stubborn()
    a1 = client(app)
    a2 = Api(app.test_client())
    a2.login()

    def cancel_then_run():
        time.sleep(0.1)
        assert a2.post(f"/execution/runs/{'k' * 22}/cancel").get_json()["status"] == "cancelling"
        return run(a2)
    first, second = _parallel(lambda: run(a1, run_id="k" * 22), cancel_then_run)
    assert second.status_code == 429                              # Stop cannot be used to bypass the limit
    assert first.get_json()["result"]["status"] == "cancelled"


def test_stop_message_is_honest_when_the_engine_cannot_kill_the_program(tmp_path):
    app = make(tmp_path, provider="mock")

    class NoKill(ExecutionProvider):          # like Judge0/Piston: Stop cannot end the program early
        name = "nokill"
        def languages(self):
            return [LanguageInfo("cpp", "C++")]
        def run(self, request, limits, ctx):
            time.sleep(0.6)
            return {"status": "ok", "stdout": "finished anyway"}
    app.extensions["vlp_execution"].provider = NoKill()
    a1 = client(app)
    a2 = Api(app.test_client())
    a2.login()

    def stop_soon():
        time.sleep(0.2)
        return a2.post(f"/execution/runs/{'n' * 22}/cancel")
    result, _ = _parallel(lambda: run(a1, run_id="n" * 22), stop_soon)
    body = result.get_json()["result"]
    assert body["status"] == "cancelled" and "may keep running" in body["message"] and body["stdout"] == ""


def test_cancel_a_queued_run(tmp_path):
    app = make(tmp_path, provider="mock", global_concurrency=1, queue_wait_s=5)
    ada, bob = client(app), client(app, "bob@example.com")

    def bob_cancels():
        time.sleep(0.3)
        return bob.post(f"/execution/runs/{'q' * 22}/cancel")
    _, queued, cancel = _parallel(lambda: run(ada, sleepy(1500)), lambda: run(bob, run_id="q" * 22), bob_cancels)
    assert cancel.get_json()["status"] == "cancelled"
    assert queued.status_code == 200 and queued.get_json()["result"]["status"] == "cancelled"


def test_reused_run_id_is_a_conflict(tmp_path):
    app = make(tmp_path, provider="mock")
    api = client(app)
    assert run(api, run_id="d" * 22).status_code == 200
    r = run(api, run_id="d" * 22)
    assert r.status_code == 409 and r.get_json()["error"]["code"] == "run_id_conflict"


# ── Graceful degradation (SA-11) ─────────────────────────────────────────────
def test_engine_failure_is_a_503_without_details_and_trips_the_breaker(tmp_path):
    app = make(tmp_path, provider="mock", breaker_failures=2, breaker_cooldown_s=30)
    api = client(app)
    for _ in range(2):
        r = run(api, source="// vlp-mock:fail=unreachable\n")
        assert r.status_code == 503 and r.get_json()["error"]["code"] == "provider_unavailable"
        assert int(r.headers["Retry-After"]) >= 5 and "mock failure" not in r.get_data(as_text=True)
    r = run(api)                                                  # breaker open: no engine call at all
    assert r.status_code == 503 and int(r.headers["Retry-After"]) >= 1
    assert {l["reason"] for l in api.get("/execution/languages").get_json()["languages"]} == {"provider_unavailable"}
    assert {k: v for k, v in api.get("/health").get_json().items() if k not in ("proxy", "journal_mode", "registration")} == {"status": "ok", "database": "ok", "execution": "unavailable"}
    assert api.put("/me/bookmarks/sorting/bubble-sort").status_code == 200                # the app keeps working
    assert [r["status"] for r in rows(app)] == ["failed", "failed"]


class FakeEngine(http.server.BaseHTTPRequestHandler):
    mode = "ok"
    seen_tokens = []

    def do_POST(self):  # noqa: N802
        FakeEngine.seen_tokens.append(self.headers.get("X-Auth-Token"))
        if FakeEngine.mode == "slow":
            time.sleep(2)
        if FakeEngine.mode == "500":
            self.send_response(500)
            self.end_headers()
            return
        if FakeEngine.mode == "busy":
            self.send_response(503)
            self.end_headers()
            return
        body = b"not json" if FakeEngine.mode == "malformed" else json.dumps({"stdout": "from engine\n", "code": 0}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class HttpTestProvider(ExecutionProvider):
    """Test-only adapter: exercises http_json, timeouts and error mapping like a real Phase 4 adapter would."""
    name = "http-test"

    def __init__(self, url, token):
        self.url, self.token = url, token

    def languages(self):
        return [LanguageInfo("cpp", "C++", "fake")]

    def run(self, request, limits, ctx):
        data = http_json("POST", self.url, body={"code": request.source, "stdin": request.stdin},
                         headers={"X-Auth-Token": self.token}, timeout=0.5)
        return {"status": "ok", "stdout": data["stdout"], "exitCode": data["code"]}


@pytest.fixture
def fake_engine():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), FakeEngine)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    FakeEngine.seen_tokens.clear()
    yield f"http://127.0.0.1:{server.server_address[1]}/run"
    server.shutdown()


def _closed_port_url():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return f"http://127.0.0.1:{port}/run"


@pytest.mark.parametrize("mode", ["refused", "slow", "500", "busy", "malformed"])
def test_engine_down_slow_broken_or_full_maps_to_503_and_logs_no_secrets(tmp_path, fake_engine, caplog, mode):
    token = "tok-SA13-do-not-log-7f3a"
    app = make(tmp_path, provider="mock")
    url = _closed_port_url() if mode == "refused" else fake_engine
    app.extensions["vlp_execution"].provider = HttpTestProvider(url, token)
    FakeEngine.mode = mode
    api = client(app)
    with caplog.at_level(logging.DEBUG):
        r = run(api, source="int main() { /* SOURCE-MARKER */ }", stdin="STDIN-MARKER")
    assert r.status_code == 503 and r.get_json()["error"]["code"] == "provider_unavailable" and "Retry-After" in r.headers
    text = r.get_data(as_text=True)
    assert "127.0.0.1" not in text and token not in text and "Traceback" not in text
    logs = caplog.text
    assert token not in logs and "SOURCE-MARKER" not in logs and "STDIN-MARKER" not in logs and url not in logs
    assert "reason=" in logs                                     # the failure itself is logged


def test_http_adapter_success_path(tmp_path, fake_engine):
    app = make(tmp_path, provider="mock")
    app.extensions["vlp_execution"].provider = HttpTestProvider(fake_engine, "tok")
    FakeEngine.mode = "ok"
    r = run(client(app))
    assert r.get_json()["result"]["stdout"] == "from engine\n" and FakeEngine.seen_tokens == ["tok"]


def test_http_json_error_mapping(fake_engine):
    FakeEngine.mode = "500"
    with pytest.raises(ProviderError) as e:
        http_json("POST", fake_engine, body={}, timeout=1)
    assert e.value.reason == "bad_response" and "127.0.0.1" not in str(e.value)


# ── Retention, schema and migration v4 ───────────────────────────────────────
def test_schema_has_no_student_content_columns(tmp_path):
    app = make(tmp_path)
    conn = sqlite3.connect(app.config["DATABASE"])
    cols = {r[1] for r in conn.execute("PRAGMA table_info(execution_runs)")} | {r[1] for r in conn.execute("PRAGMA table_info(rate_limits)")}
    conn.close()
    assert not cols & {"source", "code", "stdin", "stdout", "stderr", "output", "compile_output"}


def test_purge_keeps_recent_and_active_rows(tmp_path):
    app = make(tmp_path, provider="mock")
    client(app)
    conn = sqlite3.connect(app.config["DATABASE"])
    for rid, status, age in [("o" * 22, "finished", 90_000), ("n" * 22, "finished", 60), ("a" * 22, "running", 60)]:
        conn.execute("INSERT INTO execution_runs (id, user_id, language, provider, status, created_at) VALUES (?, 1, 'cpp', 'mock', ?, ?)",
                     (rid, status, now_iso(-age)))
    conn.commit()
    conn.close()
    assert app.extensions["vlp_execution"].admission.purge() == 1
    assert sorted(r["id"][0] for r in rows(app)) == ["a", "n"]


def test_deleting_an_account_deletes_its_runs(tmp_path):
    app = make(tmp_path, provider="mock")
    api = client(app)
    run(api)
    assert api.delete("/auth/account", {"password": "secret123"}).status_code == 200
    assert rows(app) == []


def _v3_database(path):
    conn = db.connect(path)
    for version, sql in enumerate(db.MIGRATIONS[:3], start=1):
        conn.executescript("BEGIN;" + sql + f"PRAGMA user_version = {version};COMMIT;")
    conn.execute("INSERT INTO users (email, display_name, password_hash, created_at) VALUES ('a@b.co', 'A', 'h', 'now')")
    conn.execute("INSERT INTO progress VALUES (1, 'a/b', 'completed', 'now')")
    conn.execute("INSERT INTO attempts (user_id, lesson_key, question_id, question_type, correct, created_at) VALUES (1, 'a/b', 'q', 'fill-line', 1, 'now')")
    conn.commit()
    return conn


def test_migration_v4_and_documented_rollback(tmp_path):
    path = str(tmp_path / "v3.sqlite3")
    conn = _v3_database(path)
    before = [conn.execute(f"SELECT * FROM {t}").fetchall() for t in ("users", "progress", "attempts")]
    conn.close()
    assert db.migrate(path) == len(db.MIGRATIONS)
    conn = sqlite3.connect(path)
    assert [conn.execute(f"SELECT * FROM {t}").fetchall() for t in ("users", "progress", "attempts")] == [list(map(tuple, b)) for b in before]
    conn.executescript(db.ROLLBACK_V5)                            # newest first
    conn.executescript(db.ROLLBACK_V4)
    tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    assert conn.execute("PRAGMA user_version").fetchone()[0] == 3 and not tables & {"execution_runs", "rate_limits"}
    assert [conn.execute(f"SELECT * FROM {t}").fetchall() for t in ("users", "progress", "attempts")] == [list(map(tuple, b)) for b in before]
    conn.close()
    assert db.migrate(path) == len(db.MIGRATIONS)                 # and v4 (and v5) can be re-applied


def test_migrations_are_safe_when_several_processes_start_together(tmp_path):
    """Found by the two-process tests: workers starting at once raced on the migration. Made
    deterministic: another connection holds the write lock while 4 migrations start, so all of
    them read the old version before any can write."""
    path = str(tmp_path / "race.sqlite3")
    blocker = sqlite3.connect(path, isolation_level=None, check_same_thread=False)
    blocker.execute("BEGIN IMMEDIATE")          # a brand-new database, not yet in WAL mode
    results, errors = [], []

    def go():
        try:
            results.append(db.migrate(path))
        except Exception as e:  # noqa: BLE001 - recorded for the assertion
            errors.append(repr(e))
    threads = [threading.Thread(target=go) for _ in range(4)]
    for t in threads:
        t.start()
    time.sleep(0.5)                      # every migrate() has read the version and is waiting for the lock
    blocker.execute("COMMIT")
    blocker.close()
    for t in threads:
        t.join(timeout=30)
    assert errors == [] and results == [len(db.MIGRATIONS)] * 4


def test_failed_migration_step_rolls_back_completely(tmp_path, monkeypatch):
    path = str(tmp_path / "bad.sqlite3")
    monkeypatch.setattr(db, "MIGRATIONS", [*db.MIGRATIONS, "CREATE TABLE extra (x INTEGER); INSERT INTO missing VALUES (1);"])
    with pytest.raises(sqlite3.OperationalError):
        db.migrate(path)
    conn = sqlite3.connect(path)
    assert conn.execute("PRAGMA user_version").fetchone()[0] == len(db.MIGRATIONS) - 1
    assert conn.execute("SELECT name FROM sqlite_master WHERE name = 'extra'").fetchone() is None
    conn.close()


# ── Shared SQLite limiter and trusted proxies ────────────────────────────────
def test_sqlite_limiter_counts_exactly_and_rolls_over(tmp_path):
    path = str(tmp_path / "l.sqlite3")
    db.migrate(path)
    now = [1_000_000.0]
    lim = SqliteLimiter(path, clock=lambda: now[0])
    for _ in range(3):
        lim.hit("k", 3, 60)
    with pytest.raises(Exception) as e:
        lim.hit("k", 3, 60)
    assert e.value.status == 429 and 1 <= e.value.headers["Retry-After"] <= 61
    lim.hit("other", 3, 60)                                        # keys are independent
    now[0] += 60
    lim.hit("k", 3, 60)                                            # new window
    lim.reset("k")
    assert len(lim) == 1
    now[0] += 2 * 86_400
    lim.purge()
    assert len(lim) == 0


def test_auth_limits_unchanged_on_the_sqlite_backend(tmp_path):
    limiter.clear()
    app = create_app({"TESTING": True, "DATABASE": str(tmp_path / "a.sqlite3"), "SECRET_KEY": "s", "RATE_LIMIT_BACKEND": "sqlite"})
    assert isinstance(limiter.backend, SqliteLimiter)
    api = client(app)
    codes = [api.login(password="wrong-password").status_code for _ in range(11)]
    assert codes[:10] == [401] * 10 and codes[10] == 429


def _register(app, email, xff=None):
    headers = {**H, **({"X-Forwarded-For": xff} if xff else {})}
    return app.test_client().post("/api/auth/register", json={"display_name": "Lab Student", "email": email, "password": "secret123"}, headers=headers)


def test_forwarded_for_is_ignored_unless_from_a_trusted_proxy(tmp_path):
    app = make(tmp_path)
    app.config["REGISTER_PER_IP_PER_HOUR"] = 1
    assert _register(app, "a@x.co", "198.51.100.1").status_code == 201
    assert _register(app, "b@x.co", "198.51.100.2").status_code == 429   # spoofed header ignored: same IP


def test_trusted_proxy_chain_resolves_the_real_client(tmp_path):
    app = make(tmp_path)
    app.config.update(REGISTER_PER_IP_PER_HOUR=1, TRUSTED_PROXIES=[__import__("ipaddress").ip_network("127.0.0.0/8"),
                                                                   __import__("ipaddress").ip_network("10.0.0.0/8")])
    assert _register(app, "a@x.co", "198.51.100.1, 10.0.0.5").status_code == 201   # lab A behind two proxies
    assert _register(app, "b@x.co", "198.51.100.2").status_code == 201             # lab B: its own bucket
    assert _register(app, "c@x.co", "203.0.113.9, 198.51.100.2").status_code == 429  # client-supplied left entry ignored
    assert _register(app, "d@x.co", "garbage").status_code == 201                  # unparsable → proxy address bucket


def test_register_limit_is_configurable(tmp_path, monkeypatch):
    monkeypatch.setenv("VLP_REGISTER_PER_IP_PER_HOUR", "2")
    app = make(tmp_path)
    assert [_register(app, f"{i}@x.co").status_code for i in range(3)] == [201, 201, 429]


# ── SA-5: Flask never executes code ──────────────────────────────────────────
FORBIDDEN_MODULES = {"subprocess", "pty", "multiprocessing", "ctypes"}
FORBIDDEN_CALLS = {"eval", "exec", "compile", "__import__"}
FORBIDDEN_OS = {"system", "popen", "execv", "execve", "execl", "execlp", "execvp", "spawnl", "spawnv", "fork", "posix_spawn"}


def test_backend_app_contains_no_code_execution_primitives():
    problems = []
    for path in (ROOT / "backend/app").rglob("*.py"):
        tree = ast.parse(path.read_text(), str(path))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                problems += [f"{path.name}: import {a.name}" for a in node.names if a.name.split(".")[0] in FORBIDDEN_MODULES]
            elif isinstance(node, ast.ImportFrom) and (node.module or "").split(".")[0] in FORBIDDEN_MODULES:
                problems.append(f"{path.name}: from {node.module}")
            elif isinstance(node, ast.Call):
                f = node.func
                if isinstance(f, ast.Name) and f.id in FORBIDDEN_CALLS:
                    problems.append(f"{path.name}:{node.lineno} {f.id}()")
                if isinstance(f, ast.Attribute) and f.attr in FORBIDDEN_OS and isinstance(f.value, ast.Name) and f.value.id == "os":
                    problems.append(f"{path.name}:{node.lineno} os.{f.attr}()")
    assert problems == []
