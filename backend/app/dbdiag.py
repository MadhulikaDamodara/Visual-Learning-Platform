"""SQLite error classification and diagnostics (storage-check investigation, 2026-12-26).

Why: a 503 "busy" used to be returned for *any* SQLite operational error in the rate limiter, so an I/O or locking-
protocol fault on network storage looked exactly like ordinary lock contention, and the original error was lost.

Classification uses SQLite's own result code (``sqlite_errorcode``, Python 3.11+), never the message text:
the primary code is ``code & 0xFF`` (extended codes such as SQLITE_IOERR_LOCK = 3850 or SQLITE_BUSY_SNAPSHOT = 517
keep their primary code in the low byte). Only SQLITE_BUSY and SQLITE_LOCKED are contention; everything else is a
database fault and must fail visibly. The project requires Python 3.11+ (README); Python 3.10 is not supported. Its
exceptions carry no code, so if the code ever runs there such errors are reported as "unknown" (never as
contention) and callers keep their pre-diagnostics behaviour: a harmless fallback, not a supported mode.

Diagnostic events never contain request bodies, cookies, secrets, e-mail addresses, IP addresses or rate-limit keys:
only the component, a coarse operation name, timings and SQLite's code, name and message (SQLite messages describe
the failure, e.g. "database is locked", and never contain bound parameter values).
"""
import logging
import time

log = logging.getLogger("vlp.sqlite")

SQLITE_ERROR, SQLITE_BUSY, SQLITE_LOCKED, SQLITE_READONLY = 1, 5, 6, 8
SQLITE_IOERR, SQLITE_CORRUPT, SQLITE_FULL, SQLITE_CANTOPEN, SQLITE_PROTOCOL, SQLITE_NOTADB = 10, 11, 13, 14, 15, 26

CATEGORIES = {
    SQLITE_BUSY: "busy", SQLITE_LOCKED: "locked",
    SQLITE_IOERR: "io", SQLITE_CORRUPT: "corrupt", SQLITE_NOTADB: "corrupt", SQLITE_PROTOCOL: "protocol",
    SQLITE_FULL: "full", SQLITE_CANTOPEN: "cantopen", SQLITE_READONLY: "readonly", SQLITE_ERROR: "sql_error",
}
CONTENTION = frozenset({"busy", "locked"})
MAX_MESSAGE = 200

_observers = []


def classify(exc):
    """{'category', 'code', 'name', 'primary', 'exception', 'message'} for a sqlite3 exception."""
    code = getattr(exc, "sqlite_errorcode", None)
    name = getattr(exc, "sqlite_errorname", None)
    info = {"exception": type(exc).__name__, "message": str(exc)[:MAX_MESSAGE]}
    if not isinstance(code, int) or isinstance(code, bool):
        return {"category": "unknown", "code": None, "name": None, "primary": None, **info}
    primary = code & 0xFF
    return {"category": CATEGORIES.get(primary, "other"), "code": code,
            "name": name if isinstance(name, str) else None, "primary": primary, **info}


def is_contention(info):
    return info["category"] in CONTENTION


def elapsed_ms(started):
    return round((time.monotonic() - started) * 1000, 1)


def add_observer(fn):
    """Registers fn(event) to receive every diagnostic event in this process (used by tools/storage_check.py)."""
    _observers.append(fn)


def remove_observer(fn):
    if fn in _observers:
        _observers.remove(fn)


def emit(event, level=None):
    """Passes `event` (a dict of safe values) to observers and, if `level` is given, logs it."""
    for fn in list(_observers):
        try:
            fn(dict(event))
        except Exception:  # an observer must never break a request
            log.exception("diagnostic observer failed")
    if level is not None:
        log.log(level, "sqlite %s", " ".join(f"{k}={event[k]!r}" for k in sorted(event)), extra={"vlp_sqlite": dict(event)})


def level_for(info):
    """Contention is expected under load (warning); anything else is a fault (error)."""
    if is_contention(info) or info["category"] == "unknown":
        return logging.WARNING
    return logging.ERROR
