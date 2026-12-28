# Database and Data

**Engine:** SQLite 3 (Python standard library `sqlite3`). **Schema & migrations:** `backend/app/db.py`. **Tests:** `backend/tests/test_progress.py::test_database_constraints`, `test_app.py::test_migrations_are_idempotent`.

## 1. Entity-relationship diagram

```mermaid
erDiagram
  USERS ||--o{ PROGRESS : has
  USERS ||--o{ BOOKMARKS : has
  USERS ||--o{ ATTEMPTS : makes
  USERS ||--o{ ACTIVITY : generates
  USERS {
    INTEGER id PK
    TEXT email UK "COLLATE NOCASE"
    TEXT display_name
    TEXT password_hash "scrypt via werkzeug"
    INTEGER session_version "bumped on password change"
    TEXT created_at
  }
  PROGRESS {
    INTEGER user_id PK,FK
    TEXT lesson_key PK
    TEXT status "in_progress | completed"
    TEXT updated_at
  }
  BOOKMARKS {
    INTEGER user_id PK,FK
    TEXT lesson_key PK
    TEXT created_at
  }
  ATTEMPTS {
    INTEGER id PK
    INTEGER user_id FK
    TEXT lesson_key
    TEXT question_id
    TEXT question_type "mcq | predict-next | predict-output | find-error | trace | fill-line"
    TEXT client_id "idempotency key, unique per user (v2)"
    INTEGER correct "0/1"
    INTEGER hint_used "0/1"
    TEXT created_at
  }
  ACTIVITY {
    INTEGER id PK
    INTEGER user_id FK
    TEXT lesson_key
    TEXT event "viewed | completed"
    TEXT client_id "idempotency key, unique per user (v2)"
    TEXT created_at
  }
```

## 2. Tables

| Table | Key | Purpose | Notable constraints |
|---|---|---|---|
| `users` | `id` | Accounts | `email UNIQUE COLLATE NOCASE` (so `Ada@x.com` = `ada@x.com`) |
| `progress` | (`user_id`, `lesson_key`) | One status per lesson per user | `CHECK status IN (...)`; FK `ON DELETE CASCADE` |
| `bookmarks` | (`user_id`, `lesson_key`) | Saved lessons | composite PK makes bookmarking idempotent |
| `attempts` | `id` | Every practice answer | `CHECK` on `question_type`, `correct`, `hint_used`; index `(user_id, created_at DESC)` |
| `activity` | `id` | Learning history | `CHECK event IN (...)`; index `(user_id, created_at DESC)`; pruned to 1,000 rows per user |
| `execution_runs` (v4) | `id` (random) | Code-execution bookkeeping: in-flight runs, ownership, cancel | **No source, stdin or output columns** (tested); `CHECK status IN (...)`; FK `ON DELETE CASCADE`; purged after 24 h |
| `rate_limits` (v4) | (`key`, `window_start`) | Shared fixed-window rate limits for every process | `WITHOUT ROWID`; old windows purged |

**Why is `lesson_key` not a foreign key?** Lessons are defined in frontend code, not in the database. The API validates the key's format. Unknown-but-well-formed keys are harmless: the dashboard ignores keys that are not in the catalogue (tested in `summarize`).

## 3. Integrity mechanisms

| Mechanism | Where | Verified by |
|---|---|---|
| Foreign keys enforced | `PRAGMA foreign_keys = ON` on every connection | inserting an orphan row raises `IntegrityError` |
| Cascading delete | `ON DELETE CASCADE` | `test_delete_account_cascades` |
| CHECK constraints | status, question_type, event, booleans | invalid status insert raises `IntegrityError` |
| Case-insensitive unique email | `COLLATE NOCASE` | `test_duplicate_email_is_case_insensitive` |
| Transactions | `with db:` blocks; sync is all-or-nothing | `test_sync_is_atomic` |
| No downgrade of completion | `INSERT OR IGNORE` on visit, conditional upsert on sync | `test_viewing_starts_a_lesson_but_never_downgrades_a_completed_one` |
| Parameterised SQL only | every query uses `?` placeholders | `test_sql_injection_in_email_is_just_data`, code review |
| WAL journal mode | better read/write concurrency | — |

## 4. Migrations

`MIGRATIONS` is an ordered list of SQL scripts. On start-up, `migrate()` reads `PRAGMA user_version` and applies only the newer scripts, each in its own transaction, then sets `user_version`. Running it twice is a no-op (tested).

To change the schema, **append** a new script, for example:

```python
MIGRATIONS = [
    """ ...v1... """,
    """ALTER TABLE users ADD COLUMN avatar_url TEXT;""",   # v2
]
```

Never edit an existing migration: databases that already ran it would not see the change.

### Applied migrations

| Version | Content | Compatibility | Rollback |
|---|---|---|---|
| v1 | Initial schema (5 tables) | — | Delete the database |
| v2 (Batch 1) | `client_id` on `attempts` and `activity`; partial UNIQUE indexes `(user_id, client_id) WHERE client_id IS NOT NULL`; index `attempts(user_id, lesson_key)` for statistics | Nullable columns: existing rows get NULL; clients that send no `client_id` keep working (tested) | Back up, then drop the 3 indexes, `DROP COLUMN client_id` on both tables, `PRAGMA user_version = 1` (tested; needs SQLite ≥ 3.35). Roll back the code too. Exact SQL: [PROGRESS_PERSISTENCE.md §7](../03_SYSTEM_ARCHITECTURE/PROGRESS_PERSISTENCE.md#7-database-change-migration-v2) |

| v3 (Batch 5) | `attempts.question_type` also allows `'fill-line'`. SQLite cannot alter a `CHECK`, so the table is rebuilt in one transaction: create `attempts_new` with the new constraint, copy every row **with its id**, carry over the `AUTOINCREMENT` counter (ids are never reused; mastery relies on id order), drop the old table, rename, recreate the 3 indexes. The user foreign key (`ON DELETE CASCADE`) is unchanged | Existing rows unchanged (tested: identical rows, indexes, counter, `PRAGMA integrity_check` and `foreign_key_check`); unknown types are still rejected | Back up, then run `db.ROLLBACK_V3` (deletes `fill-line` answers, rebuilds with the v2 constraint, `user_version = 2`) with the previous code version. Tested, including re-applying v3 afterwards |
| v4 (Phase 3) | Adds `execution_runs` and `rate_limits` (see §2). No existing table is touched | Existing rows unchanged (tested on a populated v3 database) | Back up, then run `db.ROLLBACK_V4` (drops only these two tables, `user_version = 3`). Tested, including re-applying v4 afterwards |
| v5 (Phase 6) | `attempts.question_type` also allows `'write-code'` (coding exercises). Same tested rebuild as v3 | Existing rows, ids, indexes and counter unchanged | Back up, then `db.ROLLBACK_V5` (deletes `write-code` answers, `user_version = 4`). Tested |

**Several processes starting at once** (e.g. gunicorn workers): since Phase 3 each step takes the write lock first (`BEGIN IMMEDIATE`) and re-reads the version inside the transaction, so a step another process just applied is skipped. Switching a new database to WAL mode is retried briefly. Both are tested (`test_migrations_are_safe_when_several_processes_start_together`).

**Safe upgrade procedure:** stop the server, back up `vlp.sqlite3` (`sqlite3 vlp.sqlite3 ".backup pre-upgrade.sqlite3"`), start the new version (pending migrations run automatically, each in one transaction), and check `GET /api/health`. For v3 the rebuild copies the `attempts` table once; on a small classroom database this takes well under a second, but it briefly needs space for a second copy of the table.

## 5. Client-side data

| Store | Key | Shape |
|---|---|---|
| Guest progress (authoritative, K-59) | IndexedDB `vlp-progress` → store `guest` → key `state` | `{state, rev, applied: [last 1000 op ids]}`. Every change is one readwrite transaction (atomic across tabs) |
| Guest change journal (K-59) | `localStorage["vlp_guest_wal:<pageLoadId>"]` | Changes not yet committed by that page load; written only by that page; replayed by the next page if the owner is gone |
| Guest snapshot | `localStorage["vlp_guest_v1"]` | Snapshot of the IndexedDB state plus `rev` (first paint, `storage` event; never the base of a write; the sole store in browsers without IndexedDB): `{progress: {key: {status, updatedAt}}, bookmarks: {key: iso}, attempts: [...≤300], activity: [...≤100], stats: {total, correct, byLesson}}`. Changed only by read-modify-write; `stats` are running all-time totals (derived once for older data) |
| Unsent account changes (outbox) | `localStorage["vlp_outbox_v1:<userId>:<opId>"]` (one key per op since K-59; the old single array `vlp_outbox_v1:<userId>` is migrated on read) | Operations waiting for the server (Batch 1). Removed one by one as the server confirms them |
| Legacy prototype data | `localStorage["visualcs_progress"]` | `{key: true}` → migrated once into `vlp_guest_v1` as `completed`, then removed |

Corrupt `localStorage` JSON is ignored (fresh state) rather than crashing (tested).

## 6. Content data (in code)

| File | Content |
|---|---|
| `src/data/curriculum.js` | 27 topics, 134 subtopics (titles, levels, colours) |
| `src/data/lessonKeys.js` | Which subtopics are interactive (22) or reading (11) |
| `src/lessons/*.js` | 30 interactive lesson definitions (+ `complexity.js`, the Visualize-tab complexity specs) |
| `src/data/legacyContent.js` | 9 reading lessons migrated from the original prototype |

## 7. Backup and reset

- Backup: copy `vlp.sqlite3` while the app is stopped, or use `sqlite3 vlp.sqlite3 ".backup backup.sqlite3"` while it runs.
- Reset all data (development only): stop the server and delete the file. It is recreated on start.
