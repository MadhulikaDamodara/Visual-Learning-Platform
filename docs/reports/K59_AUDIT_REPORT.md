# K-59 — independent correctness and data-integrity audit

**Date:** 2026-12-22 · **Audited:** commit `24e4a26` (K-59). Fixes are in a separate local commit; evidence is in [`docs/17_EVIDENCE/k59-audit/`](../17_EVIDENCE/k59-audit/).
**Method:** line-by-line reading of the implementation (not the docs or tests), then fault injection.
- **Simulated:** jsdom + fake-indexeddb, a spec-conformant in-memory IndexedDB.
- **Real browser:** Chromium, production build, faults injected before the app loads.
- Each fix was verified by **sabotage**: remove the fix and its tests must fail.

## Code inspected

| File | Functions |
|---|---|
| `src/context/guestStore.js` | `applyGuestOp`, `createGuestStore` (journal add/done, lock + session claim), `openDb`, `writeSnapshot`, `idbGet`, `idbCommit`, `recoverJournals`, `becomeWriter`, `init`, `commit`, `snapshot`, `read`, `update`, `takeForSync`, `reset` |
| `src/context/ProgressContext.jsx` | source switch (guest ↔ user), `applyGuestResult`, `guestChange`, guest effect (read/subscribe), `storage` handler, `mutate`, `toggleBookmark`, `resetAll`, `loadFromServer`, `flush`, retry/visibility effects, `saveStatus` |
| `src/context/progressModel.js` | `newId`, `makeOp`, `applyOp`, `normalizeGuest`, `loadGuestState` (prototype migration), `readJson`/`writeJson`, `readOutbox`, `migrateLegacyOutbox`, `enqueueOp`, `removeOp`, `clearOutbox` |
| `src/context/AuthContext.jsx` | cross-tab sign-in behaviour (none: other tabs learn at their next load) |
| `src/components/SaveStatus.jsx` | guest and account save indicators and banners |

## Findings

| ID | Severity | Finding (in `24e4a26`) | Fix | Proof the fix is needed |
|---|---|---|---|---|
| **A1** | **High** | Replay protection kept only the **last 1,000 applied ids**. A crashed page's journal replayed after more than 1,000 later changes re-applied a change: a bookmark toggle flipped back, an answer counted twice | Per-page **sequence watermark**: each page numbers its changes; the record keeps, per journal, the highest number applied. Exact and unbounded. Watermarks of journals that no longer exist are pruned (safe: a journal key exists until its last change is cleaned up) | Unit test with 1,100 later changes; fails with the watermark disabled |
| **A2** | **High** | A **failed or aborted commit was never retried** in that page. The next successful commit replaced the screen without the change and **cleared the "not saved" warning**, and later changes committed *ahead* of it (order broken) | Commits are **retried in order** with backoff (250 ms → 30 s); later changes wait behind; the banner says "not saved" while failing and clears on success | Unit tests (aborted transactions, banner) and **real-browser E1**; 4 unit tests fail with the retry disabled |
| **O1** | **High** (pre-existing since Batch 1, signed-in) | Two signed-in tabs could both send the same queued change; a slow duplicate of an **older** change could reach the server after a newer one, so the account ended on the old value while the screen showed the new | The send loop holds a **Web Lock per account** (`vlp-outbox-send:<id>`): one tab sends at a time; each change is sent exactly once, in order | Deterministic two-tab unit test with network delays: with the lock, each change once and the server ends on the last action. **Negative control without locks reproduces the stale re-send** |
| **A7** | **Medium** | A change made **before the login check finished** vanished from the screen when the app switched to guest mode, because the snapshot did not contain uncommitted changes. Found by an intermittently failing new test | The snapshot carries the watermarks; `snapshot()` overlays this page's journaled, not-yet-committed changes (never twice) | Deterministic unit test (slow `/auth/me` + failing commit); fails with the overlay disabled |
| **A8** | **Medium** | Sign-in merge waited for this page's pending changes **forever** if guest storage kept failing, and a failed clean-up after a **successful** upload threw the result away | Bounded wait (3 s), then merge committed data **plus** journaled pending changes; clean-up failures keep the data for the next (idempotent) merge | Unit test: completes in < 2 s with every commit failing, and includes the pending change |
| **A3** | Medium | A connection closed by the browser (storage cleared, eviction) was never reopened: every later commit failed until a reload | `db.onclose` resets the connection; every retry reopens | Unit test (`InvalidStateError` injected) |
| **A5** | Medium | Journals of tabs that **closed while this page stayed open** were replayed only at the next page load | Open pages check for abandoned journals every 15 s and refresh the screen when something was replayed | Unit test with a tab "closing" mid-test |
| **A4** | Low (future-proofing) | `onblocked` while opening the database was treated as failure, which would push tabs into the fallback tier during a future schema upgrade | Wait for the open to complete | Unit test with an injected "blocked" event |
| **A6** | Low | If the synchronous journal write was refused (storage full), the UI still said "Saved in this browser" until the commit | `update()` reports whether the change is already durable; otherwise the indicator says **"Saving…"** until it commits | Unit test with the journal write refused |
| **T1** | Low (test quality) | The K-59 test "a replayed change is never applied twice" used a practice answer, which the model already de-duplicates by id, so it **did not test the store's protection** | Replaced by tests using a bookmark *toggle* (not idempotent) | They fail with the watermark disabled |

**No critical findings.** There was no path where an acknowledged guest change could be lost permanently in the IndexedDB tier: failed changes stayed in the journal. But A1, A2 and O1 could leave wrong data or a wrong "saved" message.

## Checked and found correct (no change)
- **Transactions:** each change is one readwrite transaction (`get` → `put` in the success callback; no `await` inside the transaction). `oncomplete` resolves, `onerror` and `onabort` reject; a synchronous `db.transaction()` throw rejects the promise.
- **Order within a page:** changes are chained on `last`. Journal replay runs in journal order, before this page's own changes at start-up.
- **Outbox IDs:** `crypto.randomUUID()`. Ordering is (`createdAt`, `seq`, `id`). Retries are idempotent (the server de-duplicates practice answers and visits by `client_id`; progress and bookmark writes are idempotent). Entries are removed after a confirmed send, and the reset clears all of them.
- **Migrations:**
  - existing `vlp_guest_v1` data and the prototype's `visualcs_progress` are imported into IndexedDB on the first change (tested);
  - old single-array outboxes are migrated to per-op keys idempotently (tested).
- **Sign-in while other tabs are still guests:** those tabs keep saving guest data (they learn about the sign-in at their next load). It is kept, because the merge empties the record only if unchanged, and it is merged at the next load.
- **Fallbacks:** no IndexedDB → single writer (Web Locks) or memory, never `localStorage` read-modify-write from several tabs. Verified in real Chromium (E3, E4).

## Remaining limitations (documented, not fixed)

| ID | Limitation | Why accepted |
|---|---|---|
| K-60 | Firefox, Edge and Safari are **not tested**; everything above is Chromium (real) or simulated | Browsers not available here; tests are prepared (`VLP_BROWSERS`) |
| K-61 | A crashed tab's change replayed later is applied **after** changes other tabs made in between | Window is now at most about 15 s (periodic recovery) |
| K-62 / K-64 | Without Web Locks (browsers before 2022): closed tabs' journals are not replayed, and the outbox send is not serialised. The negative control shows a stale re-send is possible | Cannot be coordinated safely without a lock; documented |
| K-65 | During an upgrade, a tab still running the **pre-K-59 code** writes only `vlp_guest_v1`, which the new code no longer treats as authoritative | Transitional: until that tab is reloaded |
| K-66 | A non-writer tab (no IndexedDB) does not see the writer's new changes until it becomes the writer | Display only; no data lost |
| K-67 | Pages hold Web Locks for their lifetime, which makes them ineligible for Chromium's back/forward cache | Performance only |

## Evidence

| Check | Result |
|---|---|
| Unit (Vitest) | **700 passed**, 2 skipped (+15: `k59-audit.test.jsx` 14, a strengthened `k59.test.jsx` case) |
| Backend (pytest) | 93 passed |
| Browser (Playwright, Chromium) | **98/98 in 5 of 5 full runs** (+5: `k59-audit.spec.js` 4, `k59-signed-in.spec.js` 1) |
| K-59 and audit specs × 5 | 50/50 |
| Signed-in two-tab spec × 3 | 3/3 |
| AU-02 × 80 | 80/80 |
| Lint, `npm audit`, build, listings | 0, 0, ✓, 117/117 |
| Coverage | lines 92.09 % (`guestStore.js` 96.7 %) |
| Sabotage | atomicity → 7 unit failures; journal → 2 unit + 2 browser; watermark → 2; retry → 4; overlay → 1 |
