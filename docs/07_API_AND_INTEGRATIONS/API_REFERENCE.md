# API Reference

**Base URL:** `/api` (same origin as the frontend). **Format:** JSON. **Implementation:** `backend/app/`. **Tests:** `backend/tests/` (60 tests, 99% line coverage).

## Conventions

| Rule | Detail |
|---|---|
| Authentication | Cookie `vlp_session` (signed, HttpOnly, SameSite=Lax; Secure in production). Set by register/login. |
| CSRF header | Every `POST`/`PUT`/`PATCH`/`DELETE` must send `X-Requested-With: VLP`, otherwise **403**. |
| Body type | If a mutating request has a body it must be `Content-Type: application/json`, otherwise **415**. |
| Size limit | Request bodies over 512 KiB → **413**. |
| Errors | `{"error": {"message": "...", "code": "...", "fields": {"field": "message"}}}` (`fields` only for validation errors; `code` is a stable reason such as `rate_limited`, `busy`, `provider_unavailable`; 429/503 may add a `Retry-After` header). |
| Lesson key | `topic/subtopic`, lowercase letters/digits/hyphens, ≤ 80 chars, e.g. `sorting/bubble-sort`. Anything else → **400**. |
| Timestamps | ISO-8601 UTC with milliseconds, e.g. `2026-12-21T10:15:30.123Z`. |

Status codes used: 200, 201, 400, 401, 403, 404, 405, 409, 413, 415, 429, 500, 503.

---

## Health

### `GET /api/health`
Checks the app and the database. → `200 {"status": "ok", "database": "ok", "execution": "not_configured"}`. `execution` is `ok`, `unavailable` (engine failing) or `not_configured`; the app stays healthy either way.

---

## Authentication — `/api/auth`

### `POST /api/auth/register`
Body: `{"display_name": "Ada", "email": "ada@example.com", "password": "secret123"}`

| Rule | |
|---|---|
| display_name | 2–40 characters, no control characters |
| email | valid format, ≤ 254 chars; stored lower-case; unique (case-insensitive) |
| password | 8–128 chars, at least one letter and one digit |

→ `201 {"user": {"id", "email", "display_name", "created_at"}}` and logs the user in.
Errors: `400` (all invalid fields listed in `fields`), `409` email already registered, `429` more than 20 registrations per IP per hour.

### `POST /api/auth/login`
Body: `{"email", "password"}` → `200 {"user": {...}}`.
Errors: `401 "Invalid email or password."` (the same message for an unknown email and a wrong password; timing is equalised with a dummy hash), `429` after 10 failures per IP+email in 15 minutes (or 50 per IP).

### `POST /api/auth/logout`
→ `200 {"ok": true}`. Clears the session.

### `GET /api/auth/me`
→ `200 {"user": {...}}` or `200 {"user": null}` (never 401, so the SPA can call it on start-up).

### `PATCH /api/auth/profile` 🔒
Body: `{"display_name"}` → `200 {"user"}`.

### `POST /api/auth/password` 🔒
Body: `{"current_password", "new_password"}` → `200 {"ok": true}`. **All other sessions of this user are logged out** (session version bump). Errors: `400` wrong current password / weak new password, `429`.

### `DELETE /api/auth/account` 🔒
Body: `{"password"}` → `200 {"ok": true}`. Deletes the user and, by `ON DELETE CASCADE`, all their progress, bookmarks, attempts and activity.

---

## Learning data — `/api/me` (all 🔒 → `401` if not logged in)

### `GET /api/me/state`
```json
{
  "progress":  [{"lesson_key": "sorting/bubble-sort", "status": "completed", "updated_at": "..."}],
  "bookmarks": [{"lesson_key": "dp/knapsack", "created_at": "..."}],
  "attempts":  [{"lesson_key": "...", "question_id": "bubble-mcq-1", "question_type": "mcq", "correct": true, "hint_used": false, "created_at": "..."}],
  "activity":  [{"lesson_key": "...", "event": "viewed", "created_at": "..."}]
}
```
Attempts: newest 300. Activity: newest 100 (at most 1,000 are stored per user). Each attempt also includes `client_id` (or `null`).
`stats` holds **all-time** totals over every stored attempt (not just the 300 returned), computed in SQL:
```json
"stats": {"total": 310, "correct": 10, "by_lesson": {"sorting/bubble-sort": {"total": 310, "correct": 10}},
          "latest": {"sorting/bubble-sort": {"bubble-mcq-1": true, "sorting-bubble-sort-fill": false}}}
```
`stats.latest` (Batch 5, ED-04) is the **most recent** answer to each question of each lesson, over all stored attempts (one SQL query: the row with the highest `id` per `(lesson_key, question_id)`). The client uses it for mastery: a lesson is mastered when at least 80 % of its questions are `true`.

### `PUT /api/me/progress/<lesson_key>`
Body: `{"status": "in_progress" | "completed"}` → `200`. Upsert. Changing to `completed` logs one `completed` activity.

### `DELETE /api/me/progress/<lesson_key>`
→ `200 {"ok": true}`.

### `PUT /api/me/bookmarks/<lesson_key>` / `DELETE /api/me/bookmarks/<lesson_key>`
Idempotent add/remove → `200 {"lesson_key", "bookmarked": true|false}`.

### `POST /api/me/attempts`
Body: `{"lesson_key", "question_id", "question_type": "mcq"|"predict-next"|"predict-output"|"find-error"|"trace"|"fill-line", "correct": bool, "hint_used": bool, "client_id"?: string}` → `201 {"ok": true, "duplicate": bool}`.
`question_id`: 1–100 chars of `A-Z a-z 0-9 # / _ . -`. Booleans must be real JSON booleans.
`client_id` (optional, 8–64 chars of `A-Z a-z 0-9 _ -`): an **idempotency key**. Sending the same `client_id` again (e.g. a retry after a lost response) stores nothing new and returns `"duplicate": true`.

### `POST /api/me/activity`
Body: `{"lesson_key", "event": "viewed", "client_id"?: string}` → `201 {"ok": true, "duplicate": bool}`. `client_id` works as for attempts. Also creates an `in_progress` progress row **only if none exists**, so it never downgrades a completed lesson.

### `POST /api/me/sync`
Merges guest data from the browser into the account in **one transaction** and returns the full state (as `GET /state`).
Body: `{"progress": [{"lesson_key", "status"}], "bookmarks": ["key", ...], "attempts": [{...as above}]}`
Rules: `completed` always wins over `in_progress`; bookmarks are a union; attempts are appended (attempts with a `client_id` already stored are skipped, so repeating a sync is safe). One invalid item → `400` and **nothing** is written. Limits: 500 progress, 500 bookmarks, 1,000 attempts → otherwise `413`.

### `POST /api/me/reset`
Deletes the user's progress, bookmarks, attempts and activity → `200`.

---

## Example (curl)

```bash
curl -c jar -H 'X-Requested-With: VLP' -H 'Content-Type: application/json' \
  -d '{"display_name":"Ada","email":"ada@example.com","password":"secret123"}' \
  http://127.0.0.1:5000/api/auth/register
```

```bash
curl -b jar -X PUT -H 'X-Requested-With: VLP' -H 'Content-Type: application/json' \
  -d '{"status":"completed"}' http://127.0.0.1:5000/api/me/progress/sorting/bubble-sort
```

## External integrations

| Integration | Status |
|---|---|
| Google Fonts (Inter, Space Grotesk, JetBrains Mono) | Loaded by `index.html`. If unavailable, system fonts are used. |
| Piston code execution | **Optional, off by default.** The public instance (emkc.org) has returned HTTP 401 since 15 Feb 2026 (verified 2026-12-21). Set `VITE_PISTON_URL` to a self-hosted Piston server to show "Run" buttons. |
| AI services | None. The core platform needs no paid API. |

---

## Code execution — `/api/execution` (Phase 3)

Flask never runs code itself: it validates, applies quotas and forwards to the configured engine. **No engine is configured by default.**

### `GET /api/execution/languages`
Public. → `200 {"languages": [{"id": "cpp", "label": "C++", "where": "server", "available": false, "reason": "not_configured", "runtime": ""}, …], "limits": {"sourceBytes": 65536, "stdinBytes": 65536, "compileS": 10, "cpuS": 2, "wallS": 5, "memoryMb": 256, "outputChars": 65536}}`.
`reason` is one of `not_configured`, `provider_unavailable`, `sign_in_required`, or `null` when available.

### `POST /api/execution/runs` 🔒
Body `{"language": "cpp" | "java", "source": "…", "stdin": "…", "run_id"?: "[A-Za-z0-9_-]{22,64}"}`.
- Synchronous: it answers within compile + run limits + 5 s.
- `200 {"run_id": "…", "result": ExecutionResult}`, with the same fields as `src/execution/contract.js`.

| Status | `code` | When |
|---|---|---|
| 400 | `unsupported_language` / — | Unknown language, empty or oversize (64 KB UTF-8) source or stdin, NUL, invalid Unicode, bad `run_id` |
| 401 | — | Not signed in |
| 403 / 415 | — | Missing `X-Requested-With` / not JSON |
| 409 | `run_id_conflict` | `run_id` already used |
| 429 | `rate_limited` / `run_in_progress` | Per-IP or per-user quota; a run already in flight (+ `Retry-After`) |
| 503 | `execution_not_configured` | No engine on this server (no `Retry-After`: permanent) |
| 503 | `busy` / `provider_unavailable` | Queue full or wait exceeded; engine down, slow, broken or full (+ `Retry-After`) |

### `GET /api/execution/runs/<run_id>` 🔒
Owner only (another user's run is **404**). → `{"run_id", "language", "status": "queued|running|cancelling|finished|cancelled|failed|expired", "result": "<contract status>|null", "created_at", "finished_at"}`. It never includes source, input or output.

### `POST /api/execution/runs/<run_id>/cancel` 🔒
Owner only. → `{"run_id", "status"}`. A queued run is `cancelled` at once. A running one becomes `cancelling`, and the `POST /runs` call returns a `cancelled` result once the engine stops.
