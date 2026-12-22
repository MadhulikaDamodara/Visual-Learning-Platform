"""SA-8: limits hold across processes. Two real server processes share one SQLite file, as two
gunicorn workers would. A negative control shows the in-memory limiter does NOT hold (which is
why production refuses it)."""
import http.cookiejar
import json
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
SERVER = """
import json, os, sys
sys.path.insert(0, {backend!r})
from app import create_app
app = create_app({{"TESTING": True, "DATABASE": os.environ["T_DB"], "SECRET_KEY": "shared-secret",
                  "RATE_LIMIT_BACKEND": os.environ["T_LIMITER"], "EXECUTION": json.loads(os.environ["T_EXEC"])}})
app.run(host="127.0.0.1", port=int(os.environ["T_PORT"]), threaded=True, use_reloader=False)
"""
HELLO = "// vlp-conformance:hello\n"


def _free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


@pytest.fixture
def servers(tmp_path):
    procs = []

    def start(limiter="sqlite", **execution):
        db = str(tmp_path / "shared.sqlite3")
        urls = []
        for _ in range(2):
            port = _free_port()
            env = {**os.environ, "T_DB": db, "T_PORT": str(port), "T_LIMITER": limiter,
                   "T_EXEC": json.dumps({"provider": "mock", **execution})}
            procs.append(subprocess.Popen([sys.executable, "-c", SERVER.format(backend=str(BACKEND))], env=env,
                                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
            urls.append(f"http://127.0.0.1:{port}")
        for url in urls:
            for _ in range(100):
                try:
                    urllib.request.urlopen(f"{url}/api/health", timeout=1)
                    break
                except OSError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("server did not start")
        return urls

    yield start
    for p in procs:
        p.terminate()
        p.wait(timeout=10)


class User:
    def __init__(self, base, email):
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        status, _ = self.call(base, "/api/auth/register", {"display_name": "Two Procs", "email": email, "password": "secret123"})
        assert status == 201

    def call(self, base, path, body):
        req = urllib.request.Request(base + path, data=json.dumps(body).encode(), method="POST",
                                     headers={"Content-Type": "application/json", "X-Requested-With": "VLP"})
        try:
            with self.opener.open(req, timeout=30) as res:
                return res.status, json.loads(res.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}")

    def run(self, base, source=HELLO):
        return self.call(base, "/api/execution/runs", {"language": "cpp", "source": source})


def _parallel(calls):
    out = [None] * len(calls)
    threads = [threading.Thread(target=lambda i=i, f=f: out.__setitem__(i, f())) for i, f in enumerate(calls)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=60)
    return out


def test_per_user_quota_is_exact_across_two_processes(servers):
    a, b = servers("sqlite", user_per_min=5, user_inflight=20, global_concurrency=50)
    ada = User(a, "ada@example.com")
    results = _parallel([lambda i=i: ada.run(a if i % 2 else b) for i in range(12)])
    codes = sorted(status for status, _ in results)
    assert codes.count(200) == 5 and codes.count(429) == 7


def test_negative_control_memory_limiter_multiplies_the_quota(servers):
    a, b = servers("memory", user_per_min=5, user_inflight=20, global_concurrency=50)
    ada = User(a, "ada@example.com")
    results = _parallel([lambda i=i: ada.run(a if i % 2 else b) for i in range(12)])
    assert [s for s, _ in results].count(200) == 10      # 5 per process: the reason production refuses "memory"


def test_one_run_in_flight_across_processes(servers):
    a, b = servers("sqlite")
    ada = User(a, "ada@example.com")
    slow, fast = _parallel([lambda: ada.run(a, "// vlp-mock:sleep=1000\n"), lambda: (time.sleep(0.3), ada.run(b))[1]])
    assert slow[0] == 200
    assert fast[0] == 429 and fast[1]["error"]["code"] == "run_in_progress"


def test_global_concurrency_across_processes(servers):
    a, b = servers("sqlite", global_concurrency=1, queue_max=0)
    ada, bob = User(a, "ada@example.com"), User(b, "bob@example.com")
    first, second = _parallel([lambda: ada.run(a, "// vlp-mock:sleep=1000\n"), lambda: (time.sleep(0.3), bob.run(b))[1]])
    assert first[0] == 200
    assert second[0] == 503 and second[1]["error"]["code"] == "busy"
