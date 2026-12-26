#!/usr/bin/env python3
"""One-time storage check for a new host (written for PythonAnywhere; works anywhere).

Run it on the host, from the backend folder, with the same Python environment and journal mode the web app uses:

    python tools/storage_check.py --dir ~/vlp-data --journal-mode delete

It creates its own database file next to where the real one will live (never the real database), so it tests the
same storage. Exit code 0 means every check passed; anything else means the storage must not be used for student
data with this configuration. Nothing is weakened or retried to make a check pass.

What it checks, all with the real application code (Flask test client, real SQL, real migrations):
  1. Concurrent use: several processes, each with several threads, act as students (register, progress, bookmarks,
     practice answers, lesson visits, sync, duplicate retries) on one shared database. Every response must succeed.
  2. Nothing lost or duplicated: after all writers stop, a fresh app instance ("restart") logs every student in
     and compares the stored data with a ledger of what the server confirmed.
  3. Crash safety: writer processes are killed (SIGKILL) in the middle of transactions; every transaction must be
     either fully present or fully absent afterwards (the rollback journal is recovered on the next open).
  4. SQLite's own checks: integrity_check, foreign_key_check, the schema version and the journal mode.

A JSON report is written next to the test database (or to --report). The test database is deleted when every check
passes (unless --keep) and kept for investigation when one fails.

The report's "diagnostics" section (added after the first PythonAnywhere run) records, for every failed request, the
server-side SQLite result code behind it (BUSY/LOCKED contention versus I/O, corruption or protocol faults; see
app/dbdiag.py), how long it ran and how long the rate limiter waited for the lock; plus latency and lock-wait
statistics, how many crash-test writers were killed before their first commit, SQLite's compile options and the
storage's file-system type. It never contains passwords, secrets, cookies, e-mail addresses or IP addresses: students
are identified as w<worker>-t<thread>. Diagnostics never change the verdict: any failed request is still a failure.
"""
import argparse
import json
import math
import multiprocessing as mp
import os
import platform
import random
import re
import resource
import signal
import sqlite3
import subprocess
import sys
import threading
import time
import traceback
from datetime import datetime, timezone
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

H = {"X-Requested-With": "VLP"}
LESSON_IN_PATH = re.compile(r"storage-check/lesson-\d+")
MOUNT_OPTIONS_KEPT = ("vers", "nfsvers", "proto", "lock", "nolock", "local_lock", "hard", "soft", "sync", "async",
                      "noac", "actimeo", "acregmin", "acregmax", "lookupcache", "ro", "rw", "relatime", "noatime")
_tls = threading.local()


def _capture(event):
    """dbdiag observer: collects the server-side events of the request running in this thread."""
    events = getattr(_tls, "events", None)
    if events is not None:
        events.append(event)


PASSWORD = "storage-check-password-2026"
LESSONS = [f"storage-check/lesson-{i}" for i in range(12)]


def _make_app(path, mode):
    os.environ.setdefault("VLP_SECRET_KEY", "storage-check-secret")   # only this test's own database uses it
    from app import create_app
    return create_app({
        "TESTING": True, "DATABASE": str(path), "SECRET_KEY": "storage-check-secret",
        "SQLITE_JOURNAL_MODE": mode, "RATE_LIMIT_BACKEND": "sqlite",   # the limiter's table is written concurrently too
        "REGISTER_PER_IP_PER_HOUR": 100000, "REGISTRATION_OPEN": True,
    })


# ---------------------------------------------------------------- 1. concurrent workload (one OS process each)

def _student(app, worker, thread, rounds, seed, out):
    rng = random.Random(seed)
    client = app.test_client()
    email = f"w{worker}-t{thread}-{seed}@storage-check.example"
    ledger = {"email": email, "student": f"w{worker}-t{thread}", "progress": {}, "bookmarks": set(), "attempts": 0,
              "correct": 0, "errors": [], "requests": 0, "latencies_ms": [], "limiter_waits_ms": [], "failures": []}

    def call(method, path, json=None, expect=(200, 201)):
        ledger["requests"] += 1
        _tls.events = []
        started = time.monotonic()
        r = client.open(f"/api{path}", method=method, json=json if json is not None else {}, headers=H)
        elapsed = round((time.monotonic() - started) * 1000, 1)
        events, _tls.events = _tls.events, None
        ledger["latencies_ms"].append(elapsed)
        ledger["limiter_waits_ms"] += [e["waited_ms"] for e in events
                                       if e.get("component") == "rate_limiter" and e.get("operation") == "hit"]
        if r.status_code not in expect:
            ledger["errors"].append(f"{method} {path} -> {r.status_code} {r.get_data(as_text=True)[:200]}")
            body = r.get_json(silent=True) or {}
            error = body.get("error") if isinstance(body, dict) else None
            ledger["failures"].append({
                "student": ledger["student"], "method": method, "path": LESSON_IN_PATH.sub("<lesson>", path),
                "status": r.status_code, "error_code": error.get("code") if isinstance(error, dict) else None,
                "elapsed_ms": elapsed,
                "server_events": [e for e in events if e.get("category") != "ok"],
                "rate_limiter_waits_ms": [e["waited_ms"] for e in events if e.get("component") == "rate_limiter"
                                          and e.get("operation") == "hit"],
            })
        return r

    if call("POST", "/auth/register", {"display_name": "Storage Check", "email": email, "password": PASSWORD}).status_code != 201:
        out.append(ledger)
        return
    serial = 0
    for rnd in range(rounds):
        key = rng.choice(LESSONS)
        action = rng.randrange(6)
        if action == 0:
            status = rng.choice(["in_progress", "completed"])
            if call("PUT", f"/me/progress/{key}", {"status": status}).status_code == 200:
                ledger["progress"][key] = status
        elif action == 1:
            if call("PUT", f"/me/bookmarks/{key}").status_code == 200:
                ledger["bookmarks"].add(key)
        elif action == 2:
            if call("DELETE", f"/me/bookmarks/{key}").status_code == 200:
                ledger["bookmarks"].discard(key)
        elif action == 3:
            serial += 1
            correct = rng.random() < 0.6
            body = {"lesson_key": key, "question_id": f"q{serial}", "question_type": "mcq", "correct": correct,
                    "hint_used": False, "client_id": f"sc-{worker}-{thread}-{seed}-{serial}"}
            r = call("POST", "/me/attempts", body, expect=(201,))
            if r.status_code == 201 and not r.get_json()["duplicate"]:
                ledger["attempts"] += 1
                ledger["correct"] += int(correct)
            # A retried request (same client_id) must be recognised and not stored twice.
            r2 = call("POST", "/me/attempts", body, expect=(201,))
            if r2.status_code == 201 and not r2.get_json()["duplicate"]:
                ledger["errors"].append(f"retried attempt {body['client_id']} was stored twice")
        elif action == 4:
            if call("POST", "/me/activity", {"lesson_key": key, "event": "viewed",
                                             "client_id": f"sv-{worker}-{thread}-{seed}-{rnd}"}, expect=(201,)).status_code == 201:
                ledger["progress"].setdefault(key, "in_progress")   # opening a lesson starts it, never downgrades
        else:
            items = []
            for _ in range(rng.randrange(1, 6)):
                serial += 1
                correct = rng.random() < 0.5
                items.append({"lesson_key": rng.choice(LESSONS), "question_id": f"q{serial}", "question_type": "trace",
                              "correct": correct, "hint_used": True, "client_id": f"ss-{worker}-{thread}-{seed}-{serial}"})
            sync_key = rng.choice(LESSONS)
            if call("POST", "/me/sync", {"progress": [{"lesson_key": sync_key, "status": "completed"}],
                                          "bookmarks": [sync_key], "attempts": items}).status_code == 200:
                ledger["progress"][sync_key] = "completed"
                ledger["bookmarks"].add(sync_key)
                ledger["attempts"] += len(items)
                ledger["correct"] += sum(int(i["correct"]) for i in items)
    ledger["bookmarks"] = sorted(ledger["bookmarks"])
    out.append(ledger)


def _worker(args):
    path, mode, worker, threads, rounds, seed = args
    try:
        app = _make_app(path, mode)
        from app import dbdiag
        dbdiag.add_observer(_capture)
        out = []
        ts = [threading.Thread(target=_student, args=(app, worker, t, rounds, seed * 1000 + worker * 10 + t, out))
              for t in range(threads)]
        for t in ts:
            t.start()
        for t in ts:
            t.join()
        return {"worker": worker, "students": out}
    except Exception:  # reported, never hidden
        return {"worker": worker, "students": [], "crash": traceback.format_exc()}


# ---------------------------------------------------------------- 3. crash safety (killed writers)

CRASH_WRITER = r"""
import sys, time
sys.path.insert(0, sys.argv[3])
from app import db
conn = db.connect(sys.argv[1], sys.argv[2])
conn.isolation_level = None
batch = int(sys.argv[4])
while True:
    conn.execute("BEGIN IMMEDIATE")
    for n in range(50):
        conn.execute("INSERT INTO storage_check_crash (batch, n, filler) VALUES (?, ?, ?)", (batch, n, "x" * 200))
        if n % 10 == 0:
            time.sleep(0.002)
    conn.execute("COMMIT")
    print(batch, flush=True)
    batch += 1
"""


def crash_test(path, mode, rounds, rng):
    from app import db
    conn = db.connect(path, mode)
    conn.execute("CREATE TABLE IF NOT EXISTS storage_check_crash (id INTEGER PRIMARY KEY, batch INTEGER NOT NULL, "
                 "n INTEGER NOT NULL, filler TEXT NOT NULL)")
    conn.commit()
    conn.close()
    reported, next_batch, problems, no_commit = set(), 0, [], 0
    for _ in range(rounds):
        proc = subprocess.Popen([sys.executable, "-c", CRASH_WRITER, str(path), mode, str(BACKEND), str(next_batch)],
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        time.sleep(rng.uniform(0.05, 0.6))
        proc.send_signal(signal.SIGKILL)
        stdout, stderr = proc.communicate()
        if stderr.strip() and "Traceback" in stderr:
            problems.append(f"writer failed before it was killed: {stderr.strip()[-300:]}")
        done = [int(x) for x in stdout.split()]
        no_commit += not done
        reported.update(done)
        next_batch = (max(done) + 1 if done else next_batch) + 1000   # fresh batch numbers for the next writer
    conn = db.connect(path, mode)   # opening after a kill recovers a hot rollback journal (delete mode)
    rows = conn.execute("SELECT batch, COUNT(*), COUNT(DISTINCT n) FROM storage_check_crash GROUP BY batch").fetchall()
    conn.close()
    present = {b for b, _, _ in rows}
    partial = [(b, c) for b, c, d in rows if c != 50 or d != 50]
    if partial:
        problems.append(f"partially stored transactions after a crash: {partial[:5]}")
    lost = sorted(reported - present)
    if lost:
        problems.append(f"transactions confirmed as committed are missing: {lost[:5]}")
    return {"kills": rounds, "committed_batches_confirmed": len(reported), "batches_present": len(present),
            "partial_batches": len(partial), "lost_batches": len(lost), "problems": problems,
            "kills_before_first_commit": no_commit}


# ---------------------------------------------------------------- 2 + 4. verification after a "restart"

def verify(path, mode, ledgers):
    from app import db
    problems = []
    app = _make_app(path, mode)   # a new app instance: migrations re-run (no-op) and data is read back fresh
    for led in ledgers:
        led = {**led, "student": led.get("student") or "a student"}   # problem text never uses the e-mail address
        client = app.test_client()
        r = client.post("/api/auth/login", json={"email": led["email"], "password": PASSWORD}, headers=H)
        if r.status_code != 200:
            problems.append(f"{led['student']}: login after restart failed ({r.status_code})")
            continue
        state = client.get("/api/me/state").get_json()
        progress = {p["lesson_key"]: p["status"] for p in state["progress"]}
        bookmarks = sorted(b["lesson_key"] for b in state["bookmarks"])
        if progress != led["progress"]:
            problems.append(f"{led['student']}: progress differs: stored {progress} expected {led['progress']}")
        if bookmarks != led["bookmarks"]:
            problems.append(f"{led['student']}: bookmarks differ: stored {bookmarks} expected {led['bookmarks']}")
        stats = state["stats"]
        if (stats["total"], stats["correct"]) != (led["attempts"], led["correct"]):
            problems.append(f"{led['student']}: practice totals stored {stats['total']}/{stats['correct']} "
                            f"expected {led['attempts']}/{led['correct']}")
    conn = sqlite3.connect(path)
    try:
        integrity = [r[0] for r in conn.execute("PRAGMA integrity_check").fetchall()]
        fk = conn.execute("PRAGMA foreign_key_check").fetchall()
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        actual_mode = conn.execute("PRAGMA journal_mode").fetchone()[0].lower()
        dup = conn.execute("SELECT COUNT(*) FROM (SELECT user_id, client_id FROM attempts WHERE client_id IS NOT NULL "
                           "GROUP BY user_id, client_id HAVING COUNT(*) > 1)").fetchone()[0]
    except sqlite3.DatabaseError as e:   # a damaged file can fail before integrity_check gets to report
        problems.append(f"the database could not be read: {e}")
        return {"integrity_check": [f"error: {e}"], "foreign_key_problems": None, "schema_version": None,
                "journal_mode": None, "duplicate_answers": None, "problems": problems}
    finally:
        conn.close()
    if integrity != ["ok"]:
        problems.append(f"integrity_check: {integrity[:5]}")
    if fk:
        problems.append(f"foreign_key_check found {len(fk)} problems")
    if version != len(db.MIGRATIONS):
        problems.append(f"schema version {version}, expected {len(db.MIGRATIONS)}")
    if actual_mode != mode:
        problems.append(f"journal mode is {actual_mode!r}, expected {mode!r}")
    if dup:
        problems.append(f"{dup} practice answers stored more than once")
    return {"integrity_check": integrity[:5], "foreign_key_problems": len(fk), "schema_version": version,
            "journal_mode": actual_mode, "duplicate_answers": dup, "problems": problems}


def _stats(values):
    if not values:
        return {"count": 0, "p50": None, "p95": None, "max": None}
    ordered = sorted(values)
    pick = lambda q: ordered[min(len(ordered) - 1, max(0, math.ceil(q * len(ordered)) - 1))]  # noqa: E731
    return {"count": len(ordered), "p50": pick(0.50), "p95": pick(0.95), "max": ordered[-1]}


def storage_info(directory):
    """File-system type and lock-related mount options of the folder under test (Linux; None elsewhere).
    Server addresses and other options are left out."""
    try:
        target = str(Path(directory).resolve())
        best = None
        for line in Path("/proc/self/mountinfo").read_text().splitlines():
            left, _, right = line.partition(" - ")
            fields, extra = left.split(), right.split()
            mount_point = fields[4].replace("\\040", " ")
            if (target == mount_point or target.startswith(mount_point.rstrip("/") + "/")) and \
                    (best is None or len(mount_point) > len(best[0])):
                best = (mount_point, extra[0], fields[5].split(",") + (extra[2].split(",") if len(extra) > 2 else []))
        if best is None:
            return {"fstype": None, "mount_options": []}
        kept = sorted({o for o in best[2] if o.split("=", 1)[0] in MOUNT_OPTIONS_KEPT})
        return {"fstype": best[1], "mount_options": kept}
    except (OSError, IndexError):
        return {"fstype": None, "mount_options": []}


def diagnostics(ledgers, crash, directory):
    """The report's diagnostics section (safe values only; see the module docstring)."""
    failures = [f for led in ledgers for f in led.get("failures", [])]
    by_category = {}
    for f in failures:
        cats = sorted({e.get("category") for e in f["server_events"]}) or ["no_database_error"]
        for c in cats:
            by_category[c] = by_category.get(c, 0) + 1
    conn = sqlite3.connect(":memory:")
    try:
        compile_options = [r[0] for r in conn.execute("PRAGMA compile_options")]
    finally:
        conn.close()
    return {
        "version": 1,
        "classification": "SQLite result code (sqlite_errorcode; primary = code & 0xFF); busy/locked = contention",
        "failed_requests": len(failures),
        "failures_by_category": by_category,
        "failures": failures[:200],
        "request_latency_ms": _stats([x for led in ledgers for x in led.get("latencies_ms", [])]),
        "rate_limiter_wait_ms": _stats([x for led in ledgers for x in led.get("limiter_waits_ms", [])]),
        "crash_kills_before_first_commit": crash.get("kills_before_first_commit") if crash else None,
        "sqlite_compile_options": compile_options,
        "storage": storage_info(directory),
    }


def integrity_only(path):
    """integrity_check + foreign_key_check of an existing database file (read-only)."""
    try:
        conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        try:
            integrity = [r[0] for r in conn.execute("PRAGMA integrity_check").fetchall()]
            fk = conn.execute("PRAGMA foreign_key_check").fetchall()
        finally:
            conn.close()
    except sqlite3.DatabaseError as e:   # unreadable or damaged: a failure, never an exception that hides the result
        return False, {"integrity_check": [f"error: {e}"], "foreign_key_problems": None}
    return integrity == ["ok"] and not fk, {"integrity_check": integrity[:5], "foreign_key_problems": len(fk)}


# ---------------------------------------------------------------- main

def run(directory, mode, processes, threads, rounds, crash_rounds, seed, keep=False, report=None, log=print):
    from app import db
    mode = db.parse_journal_mode(mode)
    directory = Path(directory).expanduser().resolve()
    directory.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = directory / f"storage-check-{stamp}-{os.getpid()}.sqlite3"
    if path.exists():
        raise SystemExit(f"{path} already exists; refusing to overwrite it.")
    rng = random.Random(seed)
    started = time.time()
    result = {"tool": "VLP storage check", "started": stamp, "database": str(path), "journal_mode": mode,
              "python": platform.python_version(), "sqlite": sqlite3.sqlite_version, "host": platform.node(),
              "settings": {"processes": processes, "threads": threads, "rounds": rounds, "crash_rounds": crash_rounds,
                           "seed": seed}}
    problems = []

    log(f"Storage check: {path}  (journal mode {mode}, SQLite {sqlite3.sqlite_version}, Python {platform.python_version()})")
    db.migrate(path, mode)   # create the schema once, as the web app does at start-up

    log(f"1/3 concurrent workload: {processes} processes x {threads} students x {rounds} rounds ...")
    t0 = time.time()
    with mp.get_context("spawn").Pool(processes) as pool:
        results = pool.map(_worker, [(str(path), mode, w, threads, rounds, seed) for w in range(processes)])
    ledgers = [s for r in results for s in r["students"]]
    crashes = [r["crash"] for r in results if r.get("crash")]
    errors = [e for led in ledgers for e in led["errors"]]
    requests = sum(led["requests"] for led in ledgers)
    problems += [f"worker crashed: {c[-400:]}" for c in crashes] + errors[:20]
    if len(ledgers) != processes * threads:
        problems.append(f"only {len(ledgers)} of {processes * threads} students finished")
    result["workload"] = {"students": len(ledgers), "requests": requests, "failed_requests": len(errors),
                          "seconds": round(time.time() - t0, 1)}
    log(f"    {requests} requests, {len(errors)} failed, {result['workload']['seconds']} s")

    log("2/3 restart and compare every student's data with what the server confirmed ...")
    result["verification"] = verify(path, mode, [led for led in ledgers if not led["errors"]] if ledgers else [])
    problems += result["verification"]["problems"]
    log(f"    integrity_check: {result['verification']['integrity_check'][0] if result['verification']['integrity_check'] else '?'}, "
        f"{len(result['verification']['problems'])} problems")

    log(f"3/3 crash safety: killing {crash_rounds} writers in the middle of transactions ...")
    result["crash"] = crash_test(path, mode, crash_rounds, rng)
    problems += result["crash"]["problems"]
    ok_after, after = integrity_only(path)
    result["integrity_after_crashes"] = after
    if not ok_after:
        problems.append(f"integrity after crashes: {after}")
    log(f"    {result['crash']['committed_batches_confirmed']} committed transactions confirmed, "
        f"{result['crash']['partial_batches']} partial, {result['crash']['lost_batches']} lost; "
        f"integrity_check: {after['integrity_check'][0]}")

    result["diagnostics"] = diagnostics(ledgers, result["crash"], directory)
    diag = result["diagnostics"]
    if diag["failed_requests"]:
        log(f"    failed requests by server-side cause: {diag['failures_by_category']}")
    log(f"    rate-limiter lock wait: max {diag['rate_limiter_wait_ms']['max']} ms, "
        f"p95 {diag['rate_limiter_wait_ms']['p95']} ms; storage: {diag['storage']['fstype']}")

    usage = resource.getrusage(resource.RUSAGE_SELF), resource.getrusage(resource.RUSAGE_CHILDREN)
    result["cpu_seconds"] = round(sum(u.ru_utime + u.ru_stime for u in usage), 1)
    result["seconds"] = round(time.time() - started, 1)
    result["problems"] = problems
    result["passed"] = not problems
    report_path = Path(report).expanduser() if report else directory / f"storage-check-{stamp}-report.json"
    report_path.write_text(json.dumps(result, indent=2))
    if result["passed"] and not keep:
        for suffix in ("", "-journal", "-wal", "-shm"):
            Path(f"{path}{suffix}").unlink(missing_ok=True)
    log("")
    if result["passed"]:
        log(f"PASS: every check passed ({result['seconds']} s, {result['cpu_seconds']} CPU s). Report: {report_path}")
    else:
        log(f"FAIL: {len(problems)} problem(s). Do not use this storage for student data with journal mode '{mode}'.")
        for p in problems[:15]:
            log(f"  - {p}")
        log(f"The test database was kept for investigation: {path}\nReport: {report_path}")
    return result


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dir", default="~/vlp-data", help="folder on the storage to test (where the real database will live)")
    ap.add_argument("--journal-mode", default=os.environ.get("VLP_SQLITE_JOURNAL_MODE", "delete"),
                    help="wal or delete (default: $VLP_SQLITE_JOURNAL_MODE, else delete)")
    ap.add_argument("--processes", type=int, default=4)
    ap.add_argument("--threads", type=int, default=3)
    ap.add_argument("--rounds", type=int, default=80)
    ap.add_argument("--crash-rounds", type=int, default=12)
    ap.add_argument("--seed", type=int, default=20261226)
    ap.add_argument("--keep", action="store_true", help="keep the test database even when every check passes")
    ap.add_argument("--report", help="where to write the JSON report")
    ap.add_argument("--check-only", metavar="DB", help="only run integrity_check and foreign_key_check on an existing "
                    "database file, read-only (stop the web app first; see the deployment guide)")
    a = ap.parse_args(argv)
    if a.check_only:
        ok, info = integrity_only(Path(a.check_only).expanduser())
        print(("PASS " if ok else "FAIL ") + json.dumps(info))
        return 0 if ok else 1
    if min(a.processes, a.threads, a.rounds) < 1 or a.crash_rounds < 0:
        ap.error("--processes, --threads and --rounds must be at least 1; --crash-rounds at least 0")
    result = run(a.dir, a.journal_mode, a.processes, a.threads, a.rounds, a.crash_rounds, a.seed, a.keep, a.report)
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
