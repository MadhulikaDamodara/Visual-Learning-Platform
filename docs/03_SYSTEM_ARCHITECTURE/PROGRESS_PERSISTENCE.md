# Progress Persistence, Retries and Session Expiry

**Purpose:** explain how a student's progress, bookmarks, practice answers and visits are saved, and what happens when saving fails.
**Introduced in:** Batch 1 (data-integrity remediation), fixing audit findings AU-01, AU-02, AU-03, AU-04 and AU-16.
**Code:** `src/context/progressModel.js` (pure logic), `src/context/ProgressContext.jsx` (state and sending), `src/components/SaveStatus.jsx` (what the student sees), `backend/app/progress.py`, `backend/app/db.py` (migration v2).
**Verification:** 23 unit tests (`src/context/batch1.test.jsx`), 15 API tests (`backend/tests/test_batch1.py`), 8 browser tests (`e2e/batch1.spec.js`).

## 1. What went wrong before (Stage 1 behaviour)

| Defect | Behaviour | Root cause |
|---|---|---|
| AU-01 | A failed save still showed "Completed"; after a reload the change was gone | Each change was sent once. On failure only a dashboard-only message was set; nothing was kept, retried or rolled back |
| AU-02 | A guest using two tabs lost progress | After every change, each tab wrote its **whole in-memory copy** to `localStorage`, overwriting the other tab's changes |
| AU-03 | After a session expired, the app still showed the user as logged in and every save failed silently | A 401 response was treated like any other error; the signed-in user was never cleared |
| AU-04 | Accuracy and "all-time" counts were wrong after 300 answers | Statistics were computed in the browser from the attempt list, which the API caps at the newest 300 |
| AU-16 | No rollback or retry | Same as AU-01 |

## 2. The model: every change is an operation

Each action a student takes becomes an **operation**:

| Operation | Created by | Sent as |
|---|---|---|
| `{kind:'progress', key, status}` | Mark complete / un-complete | `PUT` or `DELETE /api/me/progress/<key>` |
| `{kind:'bookmark', key, on}` | Bookmark button | `PUT` or `DELETE /api/me/bookmarks/<key>` |
| `{kind:'attempt', clientId, …}` | Answering a practice question | `POST /api/me/attempts` with `client_id` |
| `{kind:'visit', clientId, key}` | Opening a lesson | `POST /api/me/activity` with `client_id` |

One pure function, `applyOp(state, op)`, applies an operation to the data. The same function is used for guests, for showing a signed-in change immediately, and for re-applying unsent changes on top of fresh server data.

## 3. Signed-in students: the outbox

```mermaid
sequenceDiagram
  participant S as Student
  participant UI as ProgressContext
  participant O as Outbox (localStorage, per user)
  participant API as Flask API
  S->>UI: Mark complete
  UI->>UI: applyOp, shown at once
  UI->>O: enqueue op (coalesced per lesson)
  UI->>API: send oldest op
  alt 2xx
    API-->>UI: ok
    UI->>O: remove op ("Saved to your account")
  else network error, 408, 429 or 5xx
    API-->>UI: transient failure
    UI->>UI: keep op, show "Not saved yet - will retry"
    UI->>API: retry after 2 s, 5 s, 10 s, 30 s, then every 60 s, on reconnect, on tab focus, or on "Retry now"
  else 400, 403, 404, 409 or 413
    API-->>UI: rejected
    UI->>O: drop op
    UI->>API: GET /api/me/state (roll back to the server's data)
    UI->>S: "Could not save - ... The change was undone."
  else 401
    API-->>UI: session expired
    UI->>UI: log the user out, KEEP the outbox
    UI->>S: "Your session has expired ... N unsaved changes are kept"
  end
```

Key properties:

1. **Never silently "saved".** The lesson header shows **Saved to your account**, **Saving…** or **Not saved yet — will retry** for that lesson. A banner under the navbar explains any problem and offers **Retry now**.
2. **Kept across reloads and crashes.** The outbox lives in `localStorage` under `vlp_outbox_v1:<userId>`. After a reload, unsent changes are re-applied on top of whatever the server returns, or on top of the current view if the server cannot be reached, and are sent again.
3. **No duplicates.** Progress and bookmark requests are idempotent. Attempts and visits carry a browser-generated `client_id`, and the server stores each `client_id` only once per user (partial unique index, migration v2). If the server stored a request but the response was lost, the retry is recognised as a duplicate. Several offline changes to the same lesson are **coalesced**, so only the final state is sent.
4. **Order preserved.** Operations are sent one at a time, oldest first. Only one sender runs per tab. Two tabs sending the same operation is harmless because of point 3.
5. **Per user.** An outbox belongs to one user id and is never sent while a different user is signed in.

### Rollback

When the server rejects a change (a 4xx other than 401 and 429), the change cannot succeed by retrying. The operation is removed, the account data is re-read from the server, and any other unsent operations are re-applied on top. The screen then shows exactly what the server has, plus whatever is still waiting, and a message explains what was undone.

### Reset

"Reset all progress" is **not** optimistic. The screen is cleared only after the server confirms. If it fails, nothing is deleted and a message says so.

## 4. Expired sessions (401)

1. The first 401 from any `/api/me/*` request (or while loading the account) calls `expireSession`. The app now treats the student as logged out (`user = null`) and remembers `sessionExpired = { userId, displayName }`.
2. A banner says the session expired, how many changes are kept, and links to **Log in again**. The login page explains which account to use and returns the student to the page they were on.
3. Anything the student does meanwhile is saved as a guest in this browser.
4. After logging in **as the same user**: guest changes are merged (`POST /api/me/sync`), the account is loaded, the kept outbox is re-applied and sent. If a different user logs in, the first user's outbox is left untouched.

## 5. Guests: safe across tabs (rebuilt in K-59)

**Why the Batch 1 design was not enough.**
- Batch 1 did a read-modify-write on one `localStorage` value. Browsers keep a per-process copy of `localStorage` and sync it between tabs asynchronously, so two tabs saving within milliseconds could both read an old value; the later write dropped the other tab's change.
- Measured in Chromium with two tabs making 300 updates each: **22–31 % lost**.
- The same spec run against the pre-fix build lost bookmarks, completions and **3 of 80 practice answers** in the first round (`docs/17_EVIDENCE/k59/01-…`).
- Web Locks around `localStorage` happened to be exact in the same measurement, but nothing guarantees it, because the per-process copies are still synced asynchronously.

**Design (`src/context/guestStore.js`):**

```mermaid
flowchart LR
  C[Guest change in a tab] --> J["1. write-ahead journal<br/>localStorage vlp_guest_wal:&lt;pageLoadId&gt;<br/>(only this page writes it; synchronous)"]
  J --> T["2. ONE IndexedDB readwrite transaction<br/>read committed state → apply op → write<br/>(records the op id: never applied twice)"]
  T --> S["3. snapshot vlp_guest_v1 {…, rev}<br/>(first paint + storage event for other tabs)"]
  T --> D[4. remove the journal entry]
  R[Next page load] --> X["replay journals of gone pages<br/>(Web Locks: owner lock free)"] --> T
```

1. **Atomic across tabs.** IndexedDB (`vlp-progress` → `guest` → `state`) is the authoritative guest store, and every change is one readwrite transaction. By the IndexedDB specification, readwrite transactions on the same store never overlap, across all tabs, and each one reads committed data, so no change can be lost.
2. **Durable at once.** A transaction still running when the page unloads is aborted. So every change is first written **synchronously** to this page load's own journal key, which no other page writes (no shared read-modify-write).
   - The entry is removed after the commit.
   - Journals of pages that are gone (reload, closed tab, crash) are replayed by the next page. Web Locks tell whether the owner is gone: each page holds `vlp-guest-wal:<id>` for its lifetime, claimed when the store is created. Without Web Locks, only the same tab's previous page load (remembered in `sessionStorage`) is replayed.
   - Each page numbers its changes, and the record keeps, per journal, the highest number applied (a **watermark**), so a replay never applies a change twice, however long ago it was journaled (audit A1). Watermarks of finished journals are pruned.
   - A commit that fails is **retried in order** (250 ms → 30 s). Later changes wait behind it, and the banner says "not saved" until it succeeds (audit A2). A connection closed by the browser is reopened (A3).
   - Open pages also check every 15 s for journals of tabs that closed meanwhile (A5).
3. **Changes are data (ops).** Besides progress, bookmark, attempt and visit there are `bookmark-toggle` and `reset`. A toggle is decided **inside** the transaction from the committed value, so two tabs toggling at once stay consistent.
4. **Snapshot.** After each commit, `vlp_guest_v1` gets the new state plus a revision number. An older snapshot never overwrites a newer one, and any tab reading repairs a stale snapshot. It gives the instant first paint, and its `storage` event tells other tabs to reload from IndexedDB. It is never the base of a write. Existing guest data (any older format, including the prototype's) is imported into IndexedDB on the first change.
5. **No flicker.** Changes are shown immediately; a committed state replaces the screen only when none of this tab's changes is still in flight, because the last commit contains everything.
6. **Sign-in merge.** `takeForSync` waits up to 3 s for this page's own changes, then uploads the committed data plus any still-pending journaled changes (A8). It empties the data **only if no tab changed it meanwhile**; otherwise, or if the clean-up fails, the data is kept and merged again next time (the merge is idempotent).
7. **Never "saved" too early.** `snapshot()` overlays this page's journaled but uncommitted changes, so a change cannot disappear from the screen while it is being saved (A7). If the journal write itself was refused, the lesson indicator says "Saving…" until the commit (A6).

**Browsers without IndexedDB — never the racy pattern:**

| Available | Behaviour | Student sees |
|---|---|---|
| IndexedDB | As above | "Saved in this browser" |
| Web Locks only | One tab holds `vlp-guest-writer` and is the **only** writer of `vlp_guest_v1`. Other tabs keep changes in memory and save them when they become the writer (the lock is released when that tab closes) | Other tabs: "Another VLP tab is saving your guest progress…" |
| Neither | Nothing persisted | "This browser has no safe way to save guest progress…" |
| Storage refused | Kept in memory | "This browser is not allowing websites to store data…" |

**The signed-in outbox had the same flaw.**
- It was one array value under `vlp_outbox_v1:<userId>`, and the send loop re-reads it, so an op dropped by a concurrent write was **never sent**.
- Since K-59 each op has **its own key**, `vlp_outbox_v1:<userId>:<opId>`, written once and removed once, so there is no shared value to overwrite.
- Ops are ordered by (`createdAt`, `seq`, `id`).
- **One tab sends at a time** (Web Lock `vlp-outbox-send:<userId>`), so a slow duplicate of an older change can never reach the server after a newer one (audit O1). Without Web Locks the old behaviour remains (K-64).
- Coalescing removes only the superseded ops' own keys. If two tabs coalesce at once, at worst both ops are sent in order; requests are idempotent.
- Old single-array outboxes are migrated on read, idempotently.

## 6. Practice statistics

Totals come from SQL (`practice_stats()`: `COUNT(*)` and `SUM(correct)` grouped by lesson over **all** attempts) and are returned as `stats` in `GET /api/me/state` and `POST /api/me/sync`. The dashboard accuracy, the per-lesson results table and the "All-time on this lesson" line use these totals. The attempt list itself stays capped at the newest 300.
Guests keep running totals in their stored data. Guest data saved before Batch 1 gets its totals derived once from its attempt list.

## 7. Database change (migration v2)

```sql
ALTER TABLE attempts ADD COLUMN client_id TEXT;
ALTER TABLE activity ADD COLUMN client_id TEXT;
CREATE UNIQUE INDEX idx_attempts_client ON attempts (user_id, client_id) WHERE client_id IS NOT NULL;
CREATE UNIQUE INDEX idx_activity_client ON activity (user_id, client_id) WHERE client_id IS NOT NULL;
CREATE INDEX idx_attempts_user_lesson ON attempts (user_id, lesson_key);
```

- **Applied automatically** on start-up, in one transaction, only if `PRAGMA user_version` is 1.
- **Compatible:** existing rows get `client_id = NULL`, and older clients that send no `client_id` keep working (tested).
- **Rollback** (after a backup; tested):

```sql
DROP INDEX idx_attempts_client; DROP INDEX idx_activity_client; DROP INDEX idx_attempts_user_lesson;
ALTER TABLE attempts DROP COLUMN client_id; ALTER TABLE activity DROP COLUMN client_id;
PRAGMA user_version = 1;
```

Requires SQLite ≥ 3.35 for `DROP COLUMN` (this environment: 3.53.1). The Batch 1 frontend expects `client_id` support, so roll back the code together with the schema.

## 8. Remaining limitations

| Limitation | Effect |
|---|---|
| The outbox lives in one browser's storage | Unsent changes are lost if the student clears site data before they are sent, or switches device while offline |
| On a **shared computer**, a logged-out (or expired) user's unsent changes remain in that browser until they log in again there | Lesson keys and right/wrong results are visible to someone inspecting browser storage; no passwords or tokens are stored |
| Signed-in tabs show changes from other tabs only for operations still in the outbox; already-saved changes appear after a reload | Two tabs of the same account can briefly differ on screen; the server data is correct |
| Guest totals are not transferred as totals on sign-in | Only the (at most 300) stored guest attempts are merged; a guest with more than 300 answers keeps only the newest 300 in their account statistics |
| A permanently rejected change is undone, not retried | Correct for invalid data; the message explains it |
