"""Admission control for server runs (Phase 3, D5) — shared by every process via SQLite.

All checks happen inside one ``BEGIN IMMEDIATE`` transaction on ``execution_runs`` (migration
v4), so two processes can never both take the last slot:
  1. per-user runs in flight   → 429 run_in_progress
  2. global concurrent runs    → wait in a bounded FIFO queue (≤ queue_wait_s), else 503 busy
  3. queue length              → 503 busy
Rows hold no student content (no source, stdin or output). A row left queued/running by a
crashed request is expired after ``stale_after_s`` so it cannot hold a slot for ever.
"""
import random
import sqlite3
import time
from datetime import datetime, timedelta, timezone

from .. import dbdiag
from ..errors import ApiError

ACTIVE = ("queued", "running", "cancelling")
RUNNING = ("running", "cancelling")


class RunCancelled(Exception):
    """The student pressed Stop while the run was still waiting in the queue."""


def now_iso(delta_s=0.0):
    return (datetime.now(timezone.utc) + timedelta(seconds=delta_s)).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def _busy(retry=3):
    return ApiError(503, "Code execution is busy right now. Please try again in a few seconds.",
                    code="busy", headers={"Retry-After": retry})


class Admission:
    def __init__(self, db_path, cfg, clock=time.monotonic, sleep=time.sleep):
        self._path = db_path
        self._cfg = cfg
        self._clock = clock
        self._sleep = sleep

    def _connect(self):
        conn = sqlite3.connect(self._path, timeout=5, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA busy_timeout = 5000")
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _count(self, conn, where, args=()):
        return conn.execute(f"SELECT COUNT(*) FROM execution_runs WHERE {where}", args).fetchone()[0]

    def _expire_stale(self, conn):
        conn.execute(
            f"UPDATE execution_runs SET status = 'expired', result = 'internal_error', finished_at = ? "
            f"WHERE status IN {ACTIVE} AND created_at < ?",
            (now_iso(), now_iso(-self._cfg.stale_after_s)),
        )

    def admit(self, run_id, user_id, language, provider):
        """Returns when the run holds a slot (status 'running'). Raises ApiError or RunCancelled."""
        cfg = self._cfg
        conn = self._connect()
        try:
            try:
                conn.execute("BEGIN IMMEDIATE")
                self._expire_stale(conn)
                if self._count(conn, f"user_id = ? AND status IN {ACTIVE}", (user_id,)) >= cfg.user_inflight:
                    conn.execute("ROLLBACK")
                    raise ApiError(429, "Your previous program is still running. Wait for it to finish or stop it.",
                                   code="run_in_progress", headers={"Retry-After": 2})
                running = self._count(conn, f"status IN {RUNNING}")
                status = "running" if running < cfg.global_concurrency else "queued"
                if status == "queued" and self._count(conn, "status = 'queued'") >= cfg.queue_max:
                    conn.execute("ROLLBACK")
                    raise _busy(max(1, int(cfg.queue_wait_s)))
                now = now_iso()
                conn.execute(
                    "INSERT INTO execution_runs (id, user_id, language, provider, status, created_at, started_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (run_id, user_id, language, provider, status, now, now if status == "running" else None),
                )
                conn.execute("COMMIT")
            except sqlite3.IntegrityError:
                conn.execute("ROLLBACK")
                raise ApiError(409, "This run id is already in use.", code="run_id_conflict") from None
            except sqlite3.OperationalError as e:
                if conn.in_transaction:
                    conn.execute("ROLLBACK")
                info = dbdiag.classify(e)
                dbdiag.emit({"component": "admission", "operation": "admit", **info}, dbdiag.level_for(info))
                if dbdiag.is_contention(info) or info["category"] == "unknown":   # unknown: unsupported Python 3.10, as before
                    raise _busy() from None
                raise
            if status == "running":
                return
            self._wait_for_slot(conn, run_id)
        finally:
            conn.close()

    def _wait_for_slot(self, conn, run_id):
        cfg = self._cfg
        deadline = self._clock() + cfg.queue_wait_s
        while True:
            conn.execute("BEGIN IMMEDIATE")
            self._expire_stale(conn)
            row = conn.execute("SELECT status, created_at FROM execution_runs WHERE id = ?", (run_id,)).fetchone()
            if row is None or row["status"] != "queued":
                conn.execute("COMMIT")
                if row is not None and row["status"] == "cancelled":
                    raise RunCancelled()
                raise _busy()
            running = self._count(conn, f"status IN {RUNNING}")
            ahead = self._count(conn, "status = 'queued' AND (created_at < ? OR (created_at = ? AND id < ?))",
                                (row["created_at"], row["created_at"], run_id))
            if running + ahead < cfg.global_concurrency:
                conn.execute("UPDATE execution_runs SET status = 'running', started_at = ? WHERE id = ?", (now_iso(), run_id))
                conn.execute("COMMIT")
                return
            conn.execute("COMMIT")
            if self._clock() >= deadline:
                conn.execute("UPDATE execution_runs SET status = 'failed', result = 'unavailable', finished_at = ? "
                             "WHERE id = ? AND status = 'queued'", (now_iso(), run_id))
                raise _busy(max(1, int(cfg.queue_wait_s)))
            self._sleep(0.05 + random.random() * 0.1)  # noqa: S311 - jitter, not security

    def set_ref(self, run_id, ref):
        conn = self._connect()
        try:
            conn.execute("UPDATE execution_runs SET provider_ref = ? WHERE id = ?", (str(ref)[:200], run_id))
        finally:
            conn.close()

    def is_cancelling(self, run_id):
        conn = self._connect()
        try:
            row = conn.execute("SELECT status FROM execution_runs WHERE id = ?", (run_id,)).fetchone()
            return row is not None and row["status"] in ("cancelling", "cancelled")
        finally:
            conn.close()

    def finish(self, run_id, status, result):
        """Releases the slot. Returns True if the student stopped the run meanwhile."""
        conn = self._connect()
        try:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute("SELECT status FROM execution_runs WHERE id = ?", (run_id,)).fetchone()
            cancelled = row is not None and row["status"] in ("cancelling", "cancelled")
            if cancelled:
                status, result = "cancelled", "cancelled"
            conn.execute(
                f"UPDATE execution_runs SET status = ?, result = ?, finished_at = ? WHERE id = ? AND status IN {ACTIVE}",
                (status, result, now_iso(), run_id),
            )
            conn.execute("COMMIT")
            return cancelled
        finally:
            conn.close()

    def get(self, run_id, user_id):
        conn = self._connect()
        try:
            return conn.execute(
                "SELECT id, language, status, result, provider_ref, created_at, finished_at FROM execution_runs "
                "WHERE id = ? AND user_id = ?", (run_id, user_id)).fetchone()
        finally:
            conn.close()

    def cancel(self, run_id, user_id):
        """Returns the run's new status, or None if it does not exist / belongs to someone else.
        A queued run is cancelled at once; a running one becomes 'cancelling' and keeps its slot
        until the engine has actually stopped (so Stop cannot be used to bypass the limits)."""
        conn = self._connect()
        try:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute("SELECT status FROM execution_runs WHERE id = ? AND user_id = ?", (run_id, user_id)).fetchone()
            if row is None:
                conn.execute("ROLLBACK")
                return None
            status = row["status"]
            if status == "queued":
                status = "cancelled"
                conn.execute("UPDATE execution_runs SET status = 'cancelled', result = 'cancelled', finished_at = ? WHERE id = ?",
                             (now_iso(), run_id))
            elif status == "running":
                status = "cancelling"
                conn.execute("UPDATE execution_runs SET status = 'cancelling' WHERE id = ?", (run_id,))
            conn.execute("COMMIT")
            return status
        finally:
            conn.close()

    def purge(self, older_than_s=86_400):
        """Retention (D4): bookkeeping rows are kept 24 hours."""
        conn = self._connect()
        try:
            self._expire_stale(conn)
            return conn.execute(f"DELETE FROM execution_runs WHERE created_at < ? AND status NOT IN {ACTIVE}",
                                (now_iso(-older_than_s),)).rowcount
        finally:
            conn.close()
