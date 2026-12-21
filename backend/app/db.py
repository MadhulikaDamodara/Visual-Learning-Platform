"""SQLite access: one connection per request, versioned schema migrations.

Why sqlite3 directly (no ORM)? The schema is small, the standard library is
enough, and every query is visible and parameterised — which keeps SQL
injection impossible by construction (no string-built SQL anywhere).
"""
import sqlite3
from datetime import datetime, timezone

from flask import current_app, g

# Each migration is applied once, in order. Add new ones to the END only.
MIGRATIONS = [
    # v1 — initial schema
    """
    CREATE TABLE users (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        email           TEXT    NOT NULL UNIQUE COLLATE NOCASE,
        display_name    TEXT    NOT NULL,
        password_hash   TEXT    NOT NULL,
        session_version INTEGER NOT NULL DEFAULT 1,
        created_at      TEXT    NOT NULL
    );

    CREATE TABLE progress (
        user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        lesson_key TEXT    NOT NULL,
        status     TEXT    NOT NULL CHECK (status IN ('in_progress', 'completed')),
        updated_at TEXT    NOT NULL,
        PRIMARY KEY (user_id, lesson_key)
    );

    CREATE TABLE bookmarks (
        user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        lesson_key TEXT    NOT NULL,
        created_at TEXT    NOT NULL,
        PRIMARY KEY (user_id, lesson_key)
    );

    CREATE TABLE attempts (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        lesson_key    TEXT    NOT NULL,
        question_id   TEXT    NOT NULL,
        question_type TEXT    NOT NULL CHECK (question_type IN ('mcq', 'predict-next', 'predict-output', 'find-error', 'trace')),
        correct       INTEGER NOT NULL CHECK (correct IN (0, 1)),
        hint_used     INTEGER NOT NULL DEFAULT 0 CHECK (hint_used IN (0, 1)),
        created_at    TEXT    NOT NULL
    );
    CREATE INDEX idx_attempts_user_time ON attempts (user_id, created_at DESC);

    CREATE TABLE activity (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        lesson_key TEXT    NOT NULL,
        event      TEXT    NOT NULL CHECK (event IN ('viewed', 'completed')),
        created_at TEXT    NOT NULL
    );
    CREATE INDEX idx_activity_user_time ON activity (user_id, created_at DESC);
    """,
]


def utcnow():
    """ISO-8601 UTC timestamp with milliseconds, e.g. 2026-12-21T10:15:30.123Z."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def connect(path):
    conn = sqlite3.connect(path, detect_types=0, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def get_db():
    if "db" not in g:
        g.db = connect(current_app.config["DATABASE"])
    return g.db


def close_db(_exc=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def schema_version(conn):
    return conn.execute("PRAGMA user_version").fetchone()[0]


def migrate(path):
    """Applies pending migrations inside a transaction each. Safe to run repeatedly."""
    conn = connect(path)
    try:
        current = schema_version(conn)
        for version, sql in enumerate(MIGRATIONS, start=1):
            if version <= current:
                continue
            # One transaction per migration: either the whole step applies or none of it.
            conn.executescript("BEGIN;" + sql + f"PRAGMA user_version = {version};COMMIT;")
        return schema_version(conn)
    finally:
        conn.close()


def init_app(app):
    app.teardown_appcontext(close_db)
