# Project Decisions (ADR log)

| # | Date | Decision | Alternatives | Rationale | Decided by |
|---|---|---|---|---|---|
| 1 | 2026-12-21 | Build from the GitHub code (no other local version exists) | Wait for an unpushed version | Owner: "No, build from GitHub" | Owner |
| 2 | 2026-12-21 | Read-only synced code; "Run" only with a self-hosted Piston | Keep the public Piston API; Pyodide in-browser | Public Piston returns 401 (verified); the brief asks for synchronized code, not execution; avoids sending code to third parties | Recommended plan; owner approved the plan without changes |
| 3 | 2026-12-21 | Stage 1 = 22 complete lessons; others labelled Reading/Planned | Thin content for all 134 | The brief prefers a strong, complete DSA experience; no fake content | Recommended plan (approved) |
| 4 | 2026-12-21 | Work on local branch `feature/stage1-mvp`; no push without approval | Push to main | The brief forbids pushing without approval; the session has read-only access | Owner brief |
| 5 | 2026-12-21 | Trace-recording engine replacing live animations | Patch the old animations | Step-back and code sync are impossible without recorded states | Engineering |
| 6 | 2026-12-21 | Upgrade React Router 6 → 7 | Stay on 6 | v6 has unpatched high-severity advisories; the API used is unchanged | Engineering |
| 7 | 2026-12-21 | Keep 11 prototype lessons as "Reading"; delete the unused data files after migrating their content | Delete; or keep files unused | Preserve existing work without dead code | Engineering |
| 8 | 2026-12-21 | Keep 4 prototype sandboxes (array, stack, linked list, hashing) for relevant reading/planned lessons; drop the sorting/searching/BST animations | Delete all | They work and add value where no tracer exists; the dropped ones are superseded | Engineering |
| 9 | 2026-12-21 | Raw `sqlite3` with versioned migrations | SQLAlchemy/Alembic | Small schema; explicit SQL; no extra dependencies | Engineering |
| 10 | 2026-12-21 | Signed-cookie sessions + session version | JWT; server sessions | HttpOnly protects against XSS theft; simple; supports "log out other devices" | Engineering |
| 11 | 2026-12-21 | CSRF via custom header + JSON + SameSite=Lax | Synchronizer tokens | Equivalent protection for a JSON API with no CORS; less client code | Engineering |
| 12 | 2026-12-21 | Guest mode with merge on sign-in | Require login to learn | Lower barrier; meets "continue across sessions"; account gives "across devices" | Engineering |
| 13 | 2026-12-21 | "Opening a lesson" handled server-side with INSERT OR IGNORE | Client-side "if new" check | Fixes the D-12 data-loss race at its root | Engineering |
| 14 | 2026-12-21 | Lazy-load lesson pages; `lessonKeys.js` for the catalogue | One bundle | −57% initial JS; a test keeps the key list in sync | Engineering |
| 15 | 2026-12-21 | Input caps (≤12 array values, ≤8 graph nodes, etc.) | Unlimited | Visual readability; bounded trace size | Engineering |
| 16 | 2026-12-21 | Practice answers generated from tracers or verified by `check()` | Hand-written only | Prevents answer-key errors | Engineering |
| 17 | 2026-12-21 | Batch 1: persistent per-user **outbox** in `localStorage` with in-order sending and backoff | Retry in memory only; service worker / IndexedDB queue | Survives reloads and crashes with no new dependency; small and testable | Owner approved Batch 1; design by engineering |
| 18 | 2026-12-21 | Retry transient errors (0/408/429/5xx); **roll back** permanent 4xx by reloading server data | Retry everything; drop silently | Retrying invalid data can never succeed; reloading is the simplest correct rollback | Engineering |
| 19 | 2026-12-21 | Idempotency through browser-generated `client_id` + partial UNIQUE index (migration v2) | Server-side de-duplication by content/time | Exact, cheap, backward compatible (nullable) | Engineering |
| 20 | 2026-12-21 | On 401: log out, keep the outbox, replay after re-login as the same user | Discard pending changes; keep the user "logged in" | No silent loss; never sends one user's changes as another | Engineering |
| 21 | 2026-12-21 | Statistics aggregated in SQL and returned with the state | Paginate all attempts to the browser | Exact and constant-size response | Engineering |
| 22 | 2026-12-21 | Guests: read-modify-write + `storage` events | `BroadcastChannel`; locking | Standard, works in all browsers, fixes lost updates | Engineering |
| 23 | 2026-12-22 | Batch 2: one Node runner (`scripts/py.mjs`) for all Python-backed scripts | `cross-env`/`rimraf` packages; separate `.cmd` and `.sh` scripts | No new dependency; one place that knows the venv layout; unit-testable | Owner approved Batch 2; design by engineering |
| 24 | 2026-12-22 | Drawer as a modal dialog using the native `inert` attribute and a small focus trap | A focus-trap library; `aria-hidden` on siblings | `inert` blocks focus, clicks and the accessibility tree in one attribute; no dependency | Engineering |
| 25 | 2026-12-22 | Rate limiter: periodic sweep + LRU cap | Delete on every prune; Redis | Bounded memory with minimal change; Redis stays the multi-process recommendation | Engineering |
| 26 | 2026-12-22 | CI on GitHub Actions with a Linux/Windows/macOS matrix, read-only permissions, no secrets | No CI; Linux only | Windows support can only be proven on Windows; least-privilege workflow | Engineering (runs only after the owner pushes) |
| 27 | 2026-12-22 | MIT licence (`LICENSE`), copyright holder "Damodara Lakshmi Madhulika" (from the original commits; confirmed by the owner) | Other licences | Matches the original README; chosen by the owner | **Owner** |
| 28 | 2026-12-22 | Batch 3: seeded per-session randomness (mulberry32) for practice | `Math.random`; fixed question banks | Reproducible sessions for tests and bug reports; no dependency | Owner approved Batch 3; design by engineering |
| 29 | 2026-12-22 | Misconception distractors written per lesson in the tracer's wording, enforced by a wording-shape test | Generic distractors from the trace only; a distractor library | Only lesson-specific errors are plausible; the test stops wording from giving answers away | Engineering |
| 30 | 2026-12-22 | Keep question order and ids fixed; randomise inputs and option order only | Sampling/shuffling questions | Lessons go from concepts to tracing to debugging on purpose; attempt history stays comparable | Engineering |
| 31 | 2026-12-22 | Find-the-error items reviewed manually, not executed | A Python harness running each buggy and fixed snippet | Needs per-item fix lines and harness code; deferred to keep the batch focused | Engineering (open) |
| 32 | 2026-12-22 | Batch 4 lessons chosen to fill the brief's "core data structures": hashing ×2, recursion ×2, strings ×2, heap ×2 | Fewer lessons in more depth; other topics (tries, graphs) | Matches the audit's AU-07 list; each topic gets a basic and a follow-up lesson | Owner approved Batch 4; selection by engineering |
| 33 | 2026-12-22 | Convert the palindrome and frequency-counting reading lessons instead of keeping both versions | Keep the reading version alongside | One lesson per subtopic; quiz questions carried over | Engineering |
| 34 | 2026-12-22 | Complexity specs in one file keyed by lesson, verified by a test | A field in each lesson file | One place to review all claims; every claim is checked against measured counters | Engineering |
| 35 | 2026-12-22 | Accept a larger lesson chunk for now and document per-topic splitting | Split now | Splitting changes how lessons load (async per topic); kept out of this batch's scope | Engineering (open) |
