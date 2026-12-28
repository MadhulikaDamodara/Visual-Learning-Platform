#!/usr/bin/env python3
"""Phase 4 provider gate: runs the REAL execution engine through VLP's own API (validation, quotas,
normalisation) and measures it. Nothing here is mocked.

    VLP_EXEC_PROVIDER=judge0|piston VLP_EXEC_PROVIDER_URL=… [VLP_EXEC_PROVIDER_TOKEN=… VLP_EXEC_PROVIDER_ADMIN_TOKEN=…] \
        python scripts/provider_gate.py [--json out.json]

1. Every C++ and Java lesson listing (.listings/, exported by `npm run verify:listings`) is run on the
   engine and its stdout compared byte-for-byte with the same program compiled locally (g++ -std=c++17,
   javac/java), when those toolchains exist.
2. Latency (p50/p95) and throughput with 4 concurrent students.
3. The coding exercises: every C++/Java reference solution passes all tests; no starter does.
4. Stop: how long until a cancelled long-running program returns.
The live conformance suite (limits, isolation) is separate:
    VLP_CONFORMANCE_PROVIDERS=<engine> pytest backend/tests/test_conformance.py
"""
import argparse
import json
import os
import shutil
import statistics
import subprocess
import sys
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))
from app import create_app  # noqa: E402
from app.security import limiter  # noqa: E402

H = {"X-Requested-With": "VLP"}


def local_reference(language, path, workdir):
    """stdout of the listing compiled and run locally, or None if the toolchain is missing."""
    if language == "cpp":
        if not shutil.which("g++"):
            return None
        exe = Path(workdir) / "a.out"
        subprocess.run(["g++", "-std=c++17", "-O1", "-o", str(exe), str(path)], check=True, capture_output=True, timeout=120)
        return subprocess.run([str(exe)], capture_output=True, text=True, timeout=30).stdout
    if not shutil.which("javac"):
        return None
    subprocess.run(["javac", "-d", workdir, str(path)], check=True, capture_output=True, timeout=120)
    return subprocess.run(["java", "-cp", workdir, path.stem], capture_output=True, text=True, timeout=60).stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", help="write the measurements to this file")
    args = ap.parse_args()
    provider = os.environ.get("VLP_EXEC_PROVIDER", "")
    if provider not in ("judge0", "piston"):
        sys.exit("Set VLP_EXEC_PROVIDER=judge0|piston and VLP_EXEC_PROVIDER_URL (and tokens for Judge0).")
    listings = sorted((ROOT / ".listings").glob("*/*/*.*"))
    listings = [p for p in listings if p.suffix in (".cpp", ".java")]
    if not listings:
        sys.exit("No listings found: run `npm run verify:listings` first (it exports them to .listings/).")

    limiter.clear()
    with tempfile.TemporaryDirectory() as tmp:
        app = create_app({"TESTING": True, "DATABASE": str(Path(tmp) / "gate.sqlite3"), "SECRET_KEY": "gate",
                          "EXECUTION": {"provider": provider, "user_per_min": 100_000, "user_inflight": 4,
                                        "global_concurrency": 4, "queue_max": 100, "queue_wait_s": 60, "ip_per_min": 100_000}})
        client = app.test_client()
        assert client.post("/api/auth/register", json={"display_name": "Gate Runner", "email": "gate@example.com",
                                                        "password": "gate-pass-123"}, headers=H).status_code == 201
        langs = client.get("/api/execution/languages").get_json()["languages"]
        print("Languages:", ", ".join(f"{l['id']}={'ok' if l['available'] else l['reason']} ({l['runtime']})" for l in langs))
        lock = threading.Lock()

        def run(language, source, stdin="", run_id=None):
            body = {"language": language, "source": source, "stdin": stdin, **({"run_id": run_id} if run_id else {})}
            started = time.monotonic()
            with lock:   # Flask's test client is not thread-safe; give each call its own client instead
                c = app.test_client()
                c.set_cookie("vlp_session", client.get_cookie("vlp_session").value)
            r = c.post("/api/execution/runs", json=body, headers=H)
            return r.status_code, r.get_json(), time.monotonic() - started

        # 1. Listings
        results = []

        def check(path):
            language = "cpp" if path.suffix == ".cpp" else "java"
            with tempfile.TemporaryDirectory() as wd:
                try:
                    expected = local_reference(language, path, wd)
                except Exception as e:  # noqa: BLE001
                    expected = f"<local run failed: {e}>"
            code, body, seconds = run(language, path.read_text())
            result = (body or {}).get("result", {})
            ok = code == 200 and result.get("status") == "ok" and (expected is None or result.get("stdout") == expected)
            return {"listing": f"{path.parent.parent.name}/{language}", "http": code, "status": result.get("status"),
                    "identical": expected is not None and result.get("stdout") == expected, "ok": ok,
                    "seconds": round(seconds, 2), "engine_ms": result.get("timeMs"), "memory_kb": result.get("memoryKb"),
                    "detail": "" if ok else (result.get("compileOutput") or result.get("stderr") or (body or {}).get("error", {}).get("message", ""))[:300]}

        started = time.monotonic()
        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(check, listings))
        wall = time.monotonic() - started
        summary = {}
        for language in ("cpp", "java"):
            rows = [r for r in results if r["listing"].endswith("/" + language)]
            secs = sorted(r["seconds"] for r in rows)
            summary[language] = {"total": len(rows), "ok": sum(r["ok"] for r in rows), "identical": sum(r["identical"] for r in rows),
                                 "p50_s": round(statistics.median(secs), 2), "p95_s": round(secs[int(len(secs) * 0.95) - 1], 2),
                                 "max_s": max(secs)}
        for r in results:
            if not r["ok"]:
                print("FAIL", r["listing"], r["status"], r["detail"][:200])
        print(f"Listings: {json.dumps(summary)}; {len(results)} runs with 4 concurrent students in {wall:.1f} s "
              f"({len(results) / wall:.2f} runs/s)")

        # 2. Coding exercises: reference solutions must pass every test, starters must not
        data = json.loads((ROOT / "src/exercises/exercises.json").read_text())
        solutions = ROOT / "backend/tests/exercise_solutions"
        tokens = lambda text: (text or "").split()
        exercise_rows = []
        for ex in data["exercises"]:
            for language, ext in (("cpp", "cpp"), ("java", "java")):
                for kind, source in (("solution", (solutions / f"{ex['id']}.{ext}").read_text()), ("starter", ex["languages"][language]["starter"])):
                    passed = 0
                    for test in ex["tests"]:
                        code, body, _ = run(language, source, test["stdin"])
                        result = (body or {}).get("result", {})
                        passed += code == 200 and result.get("status") == "ok" and tokens(result.get("stdout")) == tokens(test["expected"])
                    exercise_rows.append({"exercise": ex["id"], "language": language, "kind": kind, "passed": passed, "tests": len(ex["tests"])})
        good = all(r["passed"] == r["tests"] for r in exercise_rows if r["kind"] == "solution") and \
            all(r["passed"] < r["tests"] for r in exercise_rows if r["kind"] == "starter")
        print(f"Exercises: {'OK' if good else 'FAILED'} — solutions pass all tests, starters do not: "
              + ", ".join(f"{r['exercise']}/{r['language']}/{r['kind']}={r['passed']}/{r['tests']}" for r in exercise_rows))

        # 3. Stop: a program that would run until its time limit
        long_cpp = "#include <thread>\n#include <chrono>\nint main(){ std::this_thread::sleep_for(std::chrono::seconds(60)); }\n"
        rid = "gatestop" + "x" * 20
        holder = {}
        t = threading.Thread(target=lambda: holder.update(r=run("cpp", long_cpp, run_id=rid)))
        t.start()
        time.sleep(1.0)
        with lock:
            c = app.test_client()
            c.set_cookie("vlp_session", client.get_cookie("vlp_session").value)
        stop_sent = time.monotonic()
        cancel = c.post(f"/api/execution/runs/{rid}/cancel", headers=H).get_json()
        t.join(timeout=120)
        code, body, total = holder["r"]
        stop = {"cancel_status": cancel.get("status"), "result": (body or {}).get("result", {}).get("status"),
                "seconds_after_stop": round(time.monotonic() - stop_sent, 2), "total_seconds": round(total, 2)}
        print("Stop:", json.dumps(stop))

    out = {"provider": provider, "languages": langs, "listings": summary, "throughput_runs_per_s": round(len(results) / wall, 2),
           "exercises_ok": good, "exercises": exercise_rows,
           "stop": stop, "failures": [r for r in results if not r["ok"]], "runs": results}
    if args.json:
        Path(args.json).write_text(json.dumps(out, indent=2))
    sys.exit(0 if all(r["ok"] for r in results) and good else 1)


if __name__ == "__main__":
    main()
