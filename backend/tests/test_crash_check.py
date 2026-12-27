"""Crash-test protocol of tools/storage_check.py: every kill must happen inside a transaction proven open at that
moment; handshake failures, commits that win the race and missing hot journals fail the check; recovery is verified."""
import os
import random
import sqlite3
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import storage_check as sc  # noqa: E402

from app import db  # noqa: E402

# Misbehaving writers, derived from the real one so they differ in exactly one way.
NEVER_SIGNALS = "import time\ntime.sleep(30)\n"
CRASHES_AT_START = "raise RuntimeError('writer could not start')\n"
F_LINE = '    say(f"F {batch}")\n'
COMMITS_BEFORE_F = sc.CRASH_WRITER.replace(F_LINE, '    conn.execute("COMMIT")\n' + F_LINE)          # commit wins the race
SKIPS_COMMIT_REPLY = sc.CRASH_WRITER.replace('        say(f"C {batch}")\n', "")                       # never confirms


def run(tmp_path, mode="delete", rounds=2, **kw):
    path = tmp_path / f"crash-{mode}.sqlite3"
    db.migrate(path, mode)
    return path, sc.crash_test(path, mode, rounds, random.Random(1), **kw)


@pytest.mark.parametrize("mode", ["delete", "wal"])
def test_every_kill_is_inside_a_confirmed_open_transaction_and_recovery_is_exact(tmp_path, mode):
    path, r = run(tmp_path, mode, rounds=4)
    assert r["problems"] == [] and r["coverage_complete"]
    assert (r["attempted_kills"], r["confirmed_in_transaction_kills"], r["recoveries_verified"]) == (4, 4, 4)
    assert r["handshake_failures"] == 0 and r["kills_before_first_commit"] == 0
    assert r["partial_batches"] == 0 and r["lost_batches"] == 0
    assert r["committed_batches_confirmed"] == r["batches_present"] >= 4
    assert all(k["probe"] == "busy" for k in r["kill_details"])
    if mode == "delete":
        assert r["hot_journal_observations"] == 4                      # SQLite's own verdict, after every kill
        assert r["kills_with_uncommitted_pages_in_database_file"] == 4   # recovery had real work to do
        assert not Path(f"{path}-journal").exists()
    else:
        assert r["hot_journal_observations"] is None
        assert all(k["after_kill"] == "not_applicable" for k in r["kill_details"])
    conn = sqlite3.connect(path)
    assert conn.execute("SELECT committed FROM storage_check_crash_meta").fetchone()[0] == r["committed_batches_confirmed"]
    assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    conn.close()


@pytest.mark.parametrize("writer, expected", [
    (NEVER_SIGNALS, "expected B, got None"),
    (CRASHES_AT_START, "expected B, got None"),
    (SKIPS_COMMIT_REPLY, "expected C"),
])
def test_handshake_failures_fail_the_check(tmp_path, writer, expected):
    _, r = run(tmp_path, rounds=1, writer=writer, handshake_timeout=3)
    assert r["handshake_failures"] == 1 and r["confirmed_in_transaction_kills"] == 0
    assert not r["coverage_complete"]
    assert any("handshake failed" in p and expected in p for p in r["problems"]), r["problems"]


def test_a_writer_error_is_reported_with_its_traceback(tmp_path):
    _, r = run(tmp_path, rounds=1, writer=CRASHES_AT_START, handshake_timeout=3)
    assert any("writer could not start" in p for p in r["problems"])


def test_a_commit_that_wins_the_race_against_the_kill_is_detected(tmp_path):
    # The writer commits before reporting F: the probe finds no open transaction, SQLite sees no hot journal, and
    # the "uncommitted" batch is in the database. Each of the three is a separate failure.
    _, r = run(tmp_path, rounds=1, writer=COMMITS_BEFORE_F)
    assert r["confirmed_in_transaction_kills"] == 0 and not r["coverage_complete"]
    assert r["kill_details"][0]["probe"] == "free" and r["kill_details"][0]["after_kill"] == "not_hot"
    text = " | ".join(r["problems"])
    assert "not confirmed inside an open transaction" in text
    assert "did not see a hot journal" in text
    assert "recovery left the uncommitted batch (50 rows)" in text
    assert "never confirmed as committed" in text


def test_losing_the_journal_before_recovery_is_detected(tmp_path):
    # Storage that loses the rollback journal leaves uncommitted pages in the database file: the check must fail.
    _, r = run(tmp_path, rounds=1, after_kill=lambda p: os.remove(f"{p}-journal"))
    assert r["kill_details"][0]["after_kill"] == "hot" and r["kill_details"][0]["database_file_changed"]
    assert r["recoveries_verified"] == 0
    assert any("recovery left the uncommitted batch" in p or "crash table unreadable" in p for p in r["problems"]), r["problems"]


def test_hot_journal_verdict_comes_from_sqlite(tmp_path):
    # A non-empty journal next to a database nobody is writing is hot only if SQLite says so.
    path = tmp_path / "h.sqlite3"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE t (x)")
    conn.commit()
    conn.close()
    assert sc._journal_state_after_kill(path, "delete") == "not_hot"
    Path(f"{path}-journal").write_bytes(b"\0" * 1024)   # non-empty but zeroed header: not a hot journal for SQLite
    assert sc._journal_state_after_kill(path, "delete") == "not_hot"
    assert sc._journal_state_after_kill(path, "wal") == "not_applicable"


def test_probe_reports_free_and_busy(tmp_path):
    path = tmp_path / "p.sqlite3"
    a = sqlite3.connect(path, isolation_level=None)
    a.execute("CREATE TABLE t (x)")
    assert sc._probe_write_lock(path) == "free"
    a.execute("BEGIN IMMEDIATE")
    a.execute("INSERT INTO t VALUES (1)")
    assert sc._probe_write_lock(path) == "busy"
    a.execute("ROLLBACK")
    a.close()


def test_the_writer_never_commits_on_its_own_when_the_parent_disappears(tmp_path):
    path = tmp_path / "w.sqlite3"
    db.migrate(path, "delete")
    c = db.connect(path, "delete")
    c.execute("CREATE TABLE storage_check_crash (id INTEGER PRIMARY KEY, batch INTEGER NOT NULL, n INTEGER NOT NULL, "
              "filler TEXT NOT NULL)")
    c.execute("CREATE TABLE storage_check_crash_meta (id INTEGER PRIMARY KEY CHECK (id = 1), committed INTEGER NOT NULL)")
    c.execute("INSERT INTO storage_check_crash_meta VALUES (1, 0)")
    c.commit()
    c.close()
    w = sc._Writer(sc.CRASH_WRITER, path, "delete", 0)
    assert w.read(30) == "B 0"
    w.proc.stdin.close()                       # end of input instead of "commit"
    assert w.proc.wait(timeout=30) == 3        # exits without committing
    conn = sqlite3.connect(path)
    assert conn.execute("SELECT COUNT(*) FROM storage_check_crash").fetchone()[0] == 0
    assert conn.execute("SELECT committed FROM storage_check_crash_meta").fetchone()[0] == 0
    conn.close()


def test_full_storage_check_still_runs_twelve_kills_by_default():
    out = subprocess.run([sys.executable, str(Path(sc.__file__)), "--help"], capture_output=True, text=True, check=True).stdout
    assert "--crash-rounds" in out
    assert 'ap.add_argument("--crash-rounds", type=int, default=12)' in Path(sc.__file__).read_text()
