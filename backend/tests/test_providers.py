"""Phase 4 — Judge0 and Piston adapters against FAKE engines (run in CI without Docker).

These check the adapters' HTTP handling and status mapping only. Real behaviour was measured live:
Judge0 1.13.1 in docs/17_EVIDENCE/phase4/ (conformance 26/26, 78/78 listings); Piston could NOT be
run (it requires a cgroup v2 host), so the Piston fakes reproduce responses from Piston's source
(api/src/job.js, api/v2.js) and are NOT evidence that Piston works.
"""
import base64
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

from app.execution.config import Limits
from app.execution.contract import make_result
from app.execution.providers import ExecutionRequest, ProviderError, RunContext, load_provider
from app.execution.config import load_config
from app.execution.providers.judge0 import Judge0Provider, java_launcher
from app.execution.providers.piston import PistonProvider

b64 = lambda s: base64.b64encode(s.encode()).decode()


class Engine:
    """A tiny programmable HTTP server: routes[(method, path_prefix)] = fn(body, path, headers) -> (status, json)."""

    def __init__(self):
        self.routes, self.calls = {}, []
        engine = self

        class Handler(BaseHTTPRequestHandler):
            def _handle(self):
                n = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(n)) if n else None
                engine.calls.append((self.command, self.path, dict(self.headers), body))
                for (method, prefix), fn in engine.routes.items():
                    if method == self.command and self.path.startswith(prefix):
                        status, payload = fn(body, self.path, self.headers)
                        break
                else:
                    status, payload = 404, {"error": "no route"}
                data = json.dumps(payload).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            do_GET = do_POST = do_DELETE = _handle

            def log_message(self, *a):
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"


@pytest.fixture
def engine():
    e = Engine()
    yield e
    e.server.shutdown()


def ctx(seconds=10, cancelled=lambda: False, refs=None):
    return RunContext(deadline=time.monotonic() + seconds, on_ref=(refs.append if refs is not None else (lambda r: None)), cancelled=cancelled)


# ── Judge0 ───────────────────────────────────────────────────────────────────
def judge0(engine, statuses, final, delete_status=200):
    polls = iter(statuses)
    engine.routes[("POST", "/submissions")] = lambda b, p, h: (201, {"token": "tok-1"})
    engine.routes[("GET", "/submissions/tok-1")] = lambda b, p, h: (200, {"status_id": next(polls, 3)})
    engine.routes[("DELETE", "/submissions/tok-1")] = lambda b, p, h: (delete_status, final if delete_status == 200 else {"error": "x"})
    return Judge0Provider(engine.url, "authn", "authz", poll_s=0.01)


def test_judge0_submits_limits_polls_then_reads_and_deletes(engine):
    p = judge0(engine, [1, 2, 3], {"status_id": 3, "stdout": b64("hi\n"), "exit_code": 0, "time": "0.012", "memory": 3100})
    refs = []
    r = make_result(p.run(ExecutionRequest("cpp", "int main(){}", "in"), Limits(), ctx(refs=refs)))
    assert (r["status"], r["stdout"], r["exitCode"], r["timeMs"], r["memoryKb"], r["runtime"]) == ("ok", "hi\n", 0, 12, 3100, "GCC 9.2.0")
    method, path, headers, body = engine.calls[0]
    assert (method, headers["X-Auth-Token"]) == ("POST", "authn") and "wait=false" in path
    assert {k: body[k] for k in ("language_id", "cpu_time_limit", "wall_time_limit", "memory_limit", "max_processes_and_or_threads", "enable_network")} == \
        {"language_id": 54, "cpu_time_limit": 2, "wall_time_limit": 5, "memory_limit": 262144, "max_processes_and_or_threads": 64, "enable_network": False}
    assert base64.b64decode(body["stdin"]).decode() == "in" and refs == ["tok-1"]
    delete = [c for c in engine.calls if c[0] == "DELETE"][0]
    assert delete[2]["X-Judge0-User"] == "authz"                     # read + delete with the admin token (retention)


@pytest.mark.parametrize("final, status", [
    ({"status_id": 5}, "timeout"),
    ({"status_id": 6, "compile_output": b64("error: x")}, "compile_error"),
    ({"status_id": 8}, "output_limit"),
    ({"status_id": 11, "exit_code": 153}, "output_limit"),           # measured: SIGXFSZ reported as NZEC 153
    ({"status_id": 11, "exit_code": 1, "stderr": b64("Exception in thread main")}, "runtime_error"),
    ({"status_id": 11, "exit_code": 1, "stderr": b64("java.lang.OutOfMemoryError: Java heap space")}, "memory_limit"),
    ({"status_id": 7, "memory": 262000}, "memory_limit"),
    ({"status_id": 13}, "internal_error"),
    ({"status_id": 99}, "internal_error"),
])
def test_judge0_status_mapping(engine, final, status):
    p = judge0(engine, [3], final)
    assert make_result(p.run(ExecutionRequest("cpp", "x"), Limits(), ctx()))["status"] == status


def test_judge0_falls_back_to_get_when_delete_is_disabled(engine):
    p = judge0(engine, [3], {}, delete_status=403)
    engine.routes[("GET", "/submissions/tok-1")] = lambda b, pa, h: (200, {"status_id": 3, **({"stdout": b64("ok")} if "stdout" in pa else {})})
    assert p.run(ExecutionRequest("cpp", "x"), Limits(), ctx())["stdout"] == "ok"


def test_judge0_stop_and_deadline(engine):
    p = judge0(engine, [2] * 10_000, {})
    assert p.run(ExecutionRequest("cpp", "x"), Limits(), ctx(cancelled=lambda: True))["status"] == "cancelled"
    with pytest.raises(ProviderError) as e:
        p.run(ExecutionRequest("cpp", "x"), Limits(), ctx(seconds=0.3))
    assert e.value.reason == "timeout"


def test_judge0_engine_errors_become_provider_errors(engine):
    engine.routes[("POST", "/submissions")] = lambda b, p, h: (422, {"memory_limit": ["too big"]})
    with pytest.raises(ProviderError) as e:
        Judge0Provider(engine.url, "a").run(ExecutionRequest("cpp", "x"), Limits(), ctx())
    assert e.value.reason == "bad_response" and "too big" not in str(e.value)


def test_judge0_cleanup_deletes_only_old_finished_submissions(engine):
    engine.routes[("GET", "/submissions?")] = lambda b, p, h: (200, {"submissions": [
        {"token": "old-done", "status_id": 5, "created_at": "2020-01-01T00:00:00.000Z"},
        {"token": "old-running", "status_id": 2, "created_at": "2020-01-01T00:00:00.000Z"},
        {"token": "new-done", "status_id": 3, "created_at": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())}]})
    engine.routes[("DELETE", "/submissions/")] = lambda b, p, h: (200, {})
    assert Judge0Provider(engine.url, "a", "z").cleanup() == 1
    assert [c[1].split("?")[0] for c in engine.calls if c[0] == "DELETE"] == ["/submissions/old-done"]


def test_java_launcher_keeps_line_numbers_and_leaves_main_alone():
    src = "import java.util.*;\n\npublic final class BubbleSort {\n  public static void main(String[] a) {}\n}\n"
    out = java_launcher(src)
    assert out.splitlines()[:5] == ["import java.util.*;", "", "final class BubbleSort {", "  public static void main(String[] a) {}", "}"]
    assert out.rstrip().endswith("BubbleSort.main(args); } }")
    assert java_launcher("public class Main { }") == "public class Main { }"
    assert java_launcher("class Helper {}\npublic class Main { }") == "class Helper {}\npublic class Main { }"


# ── Piston (fake reproducing Piston's documented responses; real Piston NOT verified) ──
RUNTIMES = [{"language": "c++", "version": "10.2.0", "aliases": ["cpp", "g++"]}, {"language": "c++", "version": "9.4.0", "aliases": []},
            {"language": "java", "version": "15.0.2", "aliases": []}, {"language": "python", "version": "3.12.0", "aliases": []}]


def piston(engine, response):
    engine.routes[("GET", "/api/v2/runtimes")] = lambda b, p, h: (200, RUNTIMES)
    engine.routes[("POST", "/api/v2/execute")] = lambda b, p, h: (200, response)
    return PistonProvider(engine.url)


def test_piston_discovers_newest_runtime_and_sends_limits(engine):
    p = piston(engine, {"run": {"stdout": "hi\n", "stderr": "", "code": 0, "signal": None, "status": None, "wall_time": 15, "memory": 4_000_000}})
    assert [(l.id, l.runtime) for l in p.languages()] == [("cpp", "C++ 10.2.0"), ("java", "Java 15.0.2")]
    r = make_result(p.run(ExecutionRequest("java", "public class X {}", "in"), Limits(), ctx()))
    assert (r["status"], r["stdout"], r["timeMs"]) == ("ok", "hi\n", 15)
    body = [c for c in engine.calls if c[0] == "POST"][0][3]
    assert (body["language"], body["version"], body["files"][0]["name"], body["stdin"]) == ("java", "15.0.2", "Main.java", "in")
    assert (body["run_timeout"], body["run_cpu_time"], body["run_memory_limit"]) == (5000, 2000, 256 * 1024 * 1024)


@pytest.mark.parametrize("response, status", [
    ({"compile": {"code": 1, "output": "error: x", "status": None}, "run": {}}, "compile_error"),
    ({"compile": {"code": None, "status": "TO"}, "run": {}}, "timeout"),
    ({"run": {"code": None, "status": "TO", "signal": "SIGKILL"}}, "timeout"),
    ({"run": {"code": None, "status": "OL", "stdout": "x" * 100}}, "output_limit"),
    ({"run": {"code": 1, "status": "RE", "stderr": "boom"}}, "runtime_error"),
    ({"run": {"code": None, "status": "SG", "signal": "SIGKILL", "memory": 260 * 1024 * 1024}}, "memory_limit"),
    ({"run": {"code": None, "status": "XX"}}, "internal_error"),
])
def test_piston_status_mapping(engine, response, status):
    assert make_result(piston(engine, response).run(ExecutionRequest("cpp", "x"), Limits(), ctx()))["status"] == status


def test_piston_java_compile_errors_are_compile_errors(engine):
    response = {"run": {"code": 1, "status": None, "stderr": "Main.java:3: error: cannot find symbol\nerror: compilation failed\n"}}
    r = make_result(piston(engine, response).run(ExecutionRequest("java", "x"), Limits(), ctx()))
    assert r["status"] == "compile_error" and "cannot find symbol" in r["compileOutput"]


def test_piston_unreachable_or_missing_runtime(engine):
    engine.routes[("GET", "/api/v2/runtimes")] = lambda b, p, h: (200, [])
    with pytest.raises(ProviderError):
        PistonProvider(engine.url).run(ExecutionRequest("cpp", "x"), Limits(), ctx())
    assert PistonProvider("http://127.0.0.1:9").languages() == []


def test_real_providers_need_their_settings():
    with pytest.raises(RuntimeError):
        load_provider(load_config(env={"VLP_EXEC_PROVIDER": "judge0", "VLP_EXEC_PROVIDER_URL": "http://x"}), "development")
    assert isinstance(load_provider(load_config(env={"VLP_EXEC_PROVIDER": "piston", "VLP_EXEC_PROVIDER_URL": "http://x"}), "production"), PistonProvider)
    j = load_provider(load_config(env={"VLP_EXEC_PROVIDER": "judge0", "VLP_EXEC_PROVIDER_URL": "http://x", "VLP_EXEC_PROVIDER_TOKEN": "t"}), "production")
    assert isinstance(j, Judge0Provider)
