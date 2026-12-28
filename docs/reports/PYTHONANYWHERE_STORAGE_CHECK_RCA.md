# PythonAnywhere storage check: first results and root-cause investigation (2026-12-26)

**Status: PythonAnywhere is not approved for student data. Sign-ups stay closed.**

## What happened on the real account

| Run | Result |
|---|---|
| 1 | PASS |
| 2 (`--seed 2`) | **FAIL**: 1,037 requests, 1 failed. `POST /auth/register` returned 503 `busy`. Integrity check passed; no foreign-key problems, duplicate answers, partial transactions or lost transactions. SQLite 3.37.2, Python 3.13.1, rollback journal (`delete`). |

## Where the 503 came from (code at `ffd86d5`)

On the registration path, the only source of 503 `busy` is the shared rate limiter (`backend/app/security.py`, `SqliteLimiter.hit`):
- it opens its own connection with a **2-second** lock timeout;
- it writes one self-committing `INSERT … ON CONFLICT … RETURNING`.

At `ffd86d5` the limiter turned **every** SQLite operational error into 503 `busy`, and `ApiError`s are not logged. So neither the report nor any log could show whether the error was lock contention (`SQLITE_BUSY`) or a storage fault (for example `SQLITE_IOERR` or `SQLITE_PROTOCOL`).

## Local reproduction (approximation, not PythonAnywhere itself)

A scratch copy of `ffd86d5` was run with every `fsync` slowed by strace, to approximate slower network storage:

| Disk sync delay | Result (seed 2) | Real error behind the 503 |
|---|---|---|
| none | PASS, 1,130 requests | — |
| +10 ms | FAIL: **1,037 requests, 1 failed** (`POST /auth/register` 503) | `database is locked` after waiting ≈2.0 s |
| +30 ms | FAIL: 6 registration 503s, 3 other requests with 500 (10 s timeout) | `database is locked` |

- **Match:** the +10 ms run matches the real run 2 exactly. The workload is fixed by the seed, so the same student, the last to get the lock during the opening burst of 12 simultaneous sign-ups, failed in both.
- **Mechanism:**
  - in rollback-journal mode every write takes SQLite's single write lock;
  - slower commits hold it longer;
  - SQLite's lock waiting is not first-come first-served;
  - the limiter has the shortest timeout, so it is the first to give up.
- **Production impact:** the web app runs one worker with one thread, so it never has competing writers of its own.

**Conclusion:** most consistent with lock contention under the check's 12-writer stress on slower storage. **Not proven** for PythonAnywhere, because its error code was not recorded.

## Diagnostics added (`4.28.1`)

- **Classification:** `backend/app/dbdiag.py` classifies by SQLite result code, never by message text.
- **Responses:** the limiter returns 503 `busy` only for `SQLITE_BUSY` and `SQLITE_LOCKED`. Any other database error is logged and fails as a 500. Timeouts, retries and concurrency are unchanged.
- **Storage check report:** the `diagnostics` section records, for every failed request:
  - the server-side code, for example `"name": "SQLITE_BUSY", "category": "busy"`;
  - the request's elapsed time and the limiter's lock wait.

  It also records lock-wait and latency statistics, `crash_kills_before_first_commit`, SQLite compile options and the file-system type. With slowed sync the report now shows `SQLITE_BUSY` (code 5) with waits of 2.0–3.9 s (`docs/17_EVIDENCE/pythonanywhere/rca-slowed-fsync-10ms-report.json`).

## What would establish that the storage is safe

1. **Error codes:** runs with the new diagnostics. Any failure that is not `busy` or `locked` means the storage is not safe.
2. **Repeated passes:** several runs at different times and seeds, with no integrity, loss, partial-transaction or non-contention errors.
3. **Crash coverage:** `crash_kills_before_first_commit` well below the number of kills. If most writers die before committing, the crash test proved little.
4. **The real web-worker path:** a check through the deployed site, followed by an integrity check with the web app disabled. The console check never uses the web worker's machine.
5. **The storage type:** the file-system type, which the report now records.

Whether clean `busy` refusals under the 12-writer stress are acceptable for a one-worker site is the owner's decision. The pass rule has not been changed.

## Crash test corrected (`4.29.0`)

**The old method proved little on slow storage.** It killed each writer 50–600 ms after starting the process. Its first commit took about 185 ms on a normal disk and about 500 ms with slowed sync, so most kills hit Python start-up, before any transaction existed (11 of 12 in the slowed run). Whether a kill landed inside a transaction was never recorded.

**The new method proves every kill.**
- **Handshake:** each writer commits 1–3 batches, each only on the parent's explicit `commit` command. It then opens one more transaction, inserts rows and reports `F`. It never commits without the command, even if its input ends.
- **Before the kill:** the parent proves the transaction is open, because an independent `BEGIN IMMEDIATE` must fail with `SQLITE_BUSY`.
- **After the kill (rollback mode):** SQLite itself must report the journal hot. A read-only open fails with `SQLITE_READONLY_ROLLBACK` (776), which covers all of SQLite's hot-journal conditions.
- **After recovery:** the database must hold exactly the confirmed commits: the uncommitted batch gone, a commit counter equal to the confirmed commits, and `quick_check` ok.
- **Failing conditions:** handshake timeouts (60 s per message), unconfirmed kills and missing hot journals all fail the check.

**Report fields:** the report gives attempted kills, confirmed in-transaction kills, hot-journal observations, uncommitted pages in the database file, recoveries verified, committed, partial and lost batches separately, plus per-kill details.

**Measured locally, rollback mode, 12 kills:** 12 confirmed in-transaction, 12 hot journals, 12 with uncommitted pages in the database file, 12 recoveries verified. That holds on a normal disk and with sync slowed by 10 ms. The slowed run still fails overall, correctly, on 3 workload requests refused as `busy`.

**Still not covered:**
- kills during `COMMIT` itself, between the journal sync and its deletion;
- machine or power loss;
- recovery from a different machine;
- crashes while the workload is running.
