# Known Issues and Limitations

No automated test fails. Everything below is a scope limit, a deliberate trade-off, or something this environment could not verify.

## Phases 5–6 — editor, Try it, coding exercises: limitations

| ID | Limitation | Notes |
|---|---|---|
| K-82 | Exercise checks are practice-grade: tests and comparison are in the browser, so not secret or tamper-proof | Said in the UI; server-side grading is an extension point |
| K-83 | Checking a C++/Java solution uses one run per test (5–8), and accounts are limited to 20 runs a minute by default | `VLP_EXEC_USER_PER_MIN` |
| K-84 | Only 6 coding exercises so far | The format allows more without code changes |
| K-85 | CodeMirror adds a 200 kB (gzip) download the first time an editor opens | Lazy-loaded; a text area works meanwhile or if it fails |
| K-86 | ~~Intermittent Python runner browser-test failures~~ — **fixed in 4.14.0**: a race in the test helper (it could read the previous result while React was removing it) | Helper waits for the old result to disappear; 138/138 over 6 repeats |
| K-87 | Intermittent failure of the browser test "runtime state does not leak between runs' variables" (`e2e/python-execution.spec.js:153`): once in the Render-topology suite on 2026-12-27 it read an empty output 202 ms after the previous test restarted Python. Not caused by a code change (that run changed only the backend storage check, CI and docs) | Passed in the same round's development and PythonAnywhere suites, 5 of 5 repeats of its spec file and a full re-run (130/130). Open: the test probably needs to wait for the runtime to be ready after a restart, as K-86's helper does |

## Phase 4 — engine evaluation: limitations ([Phase 4 evaluation](../reports/PHASE4_PROVIDER_EVALUATION.md))

| ID | Limitation | Notes |
|---|---|---|
| K-76 | Piston was **not** run: it needs a pure cgroup v2 host, and its image couldn't be downloaded here | Gate prepared: CI job `provider-gate-piston` (after a push) or your Ubuntu 24.04 VM |
| K-77 | Judge0 1.13.1 needs a **cgroup v1** host (not Docker Desktop/WSL2 or current default distributions) and is unmaintained since 2024 (GCC 9.2, OpenJDK 13) | Pilot only; re-evaluate Piston for the long term |
| K-78 | Unmodified, Judge0 prints its secrets in its logs | **Fixed in `deploy/judge0/`** (start-script output filtered; measured 0); rotation script added. Still restrict `docker logs` access |
| K-79 | Neither engine can stop a running program: Stop answers at once, and the program ends at its time limit (≤ 5 s) | Updates K-74 |
| K-80 | On Judge0, a Java program whose public class isn't `Main` gets a launcher class appended; a stack trace therefore ends in `Main.main` | Line numbers unchanged |
| K-81 | About 1.4 s per run on Judge0 even for trivial programs (engine queueing and polling) | Measured on 4 vCPU |

## Phase 3 — server execution foundation: limitations

| ID | Limitation | Notes |
|---|---|---|
| K-68 | C++ and Java run only when an operator configures an engine (none by default) | Judge0 verified in Phase 4; see K-76…K-81 |
| K-69 | The mock provider and the conformance suite on the mock prove plumbing only, **not** isolation or limits | SA-7 is checked live in Phase 4 |
| K-70 | The circuit breaker is per process | Each worker learns separately that an engine is down (at most 5 failed calls each) |
| K-71 | The shared limiter and admission use SQLite: correct for many processes on **one** host, not across hosts | A Redis backend would be needed for several app hosts |
| K-72 | Fixed rate-limit windows allow up to twice the per-minute quota around a window boundary | Accepted; in-flight and global limits are exact |
| K-73 | Runs are synchronous: each holds a server thread for up to compile + run + 5 s | Bounded by global concurrency; use gunicorn `gthread` |
| K-74 | Stop does not abort the browser's request; the server returns a `cancelled` result once the engine stops | Honest result; an engine without cancel support stops at its time limit |
| K-75 | ~~The legacy `VITE_PISTON_URL` browser hook~~ | **Removed in Phase 5** |

## Phase 2 — browser Python execution: limitations

| ID | Limitation | Impact |
|---|---|---|
| K-50 | Verified in **Chromium only**. Firefox, Edge and WebKit tests are prepared (`VLP_BROWSERS`, CI job) but not run (they need installed browsers or a CI run after push approval). Real Safari needs a manual check | Do not claim support for other browsers yet. A browser that cannot run the sandbox shows "unsupported" (no unsafe fallback) |
| K-51 | The runner page is a preview at `/run/python`, not linked from navigation or lessons | Lesson integration and the editor come in Phases 5–6 |
| K-52 | First use downloads about 5.9 MB (Brotli); start-up about 2–3 s; restart after a timeout or Stop about 2 s | Slow connections will notice the first load. Files are cached for a year afterwards |
| K-53 | No per-run memory cap inside WebAssembly (only the browser's limit). A memory error restarts the runtime | One tab can use a lot of memory before `MemoryError` |
| K-54 | Imported modules and interpreter state persist between runs until a stop or restart (globals are fresh each run) | Rare surprises (e.g. a monkey-patched module); **Restart Python** gives a clean interpreter |
| K-55 | No soft interrupt: Stop and the time limit terminate the Worker | Partial output of a stopped program is not shown |
| K-56 | Top-level `await` and third-party packages (numpy, …) are not supported | Standard library only; intended for DSA practice |
| K-57 | Not a defence against browser vulnerabilities on the student's own machine | Stated in the security model |
| K-58 | Responses for `/pyodide/*` carry `Vary: Cookie` in Flask (the session is loaded on every request) | Browser caching works; shared caches (CDNs) may cache less effectively |

## Fixed: K-59 — guest two-tab data integrity (found during the Phase 2 regression)

| ID | Problem | Now | Evidence |
|---|---|---|---|
| K-59 | Guest progress could lose a change when two tabs saved at almost the same moment (one `localStorage` value updated by read-modify-write; tab processes keep their own, asynchronously synced copies). Batch 1's AU-02 fix had only narrowed the window. **The signed-in outbox had the same flaw** (one array per user): an unsent change dropped by a concurrent write was never sent | Guest data lives in IndexedDB; every change is ONE atomic readwrite transaction (serialised across tabs by the spec), first journaled synchronously so it survives an immediate reload or tab close, applied at most once. Bookmark toggles are decided inside the transaction. The outbox stores one key per op (nothing to overwrite). No fallback re-introduces the race (single-writer via Web Locks, or memory-only, with an explanation) | Same two-tab browser spec: **pre-fix build fails all 4 race scenarios** (lost bookmark, lost completion, 3 of 80 answers lost); **fixed build 60/60** over 10 repeats; AU-02 80/80; full suite 5/5 runs green. Unit tests fail when atomicity or the journal is sabotaged. `docs/17_EVIDENCE/k59/` |

### K-59 audit (fixed; see [K59_AUDIT_REPORT.md](../reports/K59_AUDIT_REPORT.md))

High: A1 replay protection capped at 1,000 ids; A2 a failed commit was never retried and the warning cleared too early; O1 two signed-in tabs could re-send an older change after a newer one. Medium: A7 a change made before the login check finished could vanish from the screen; A8 sign-in could wait forever on failing guest storage; A3 a closed connection was not reopened; A5 closed tabs' journals were replayed only at the next load. Low: A4, A6, T1. All fixed, with tests that fail when each fix is removed.

### Limitations after K-59

| ID | Limitation | Impact |
|---|---|---|
| K-60 | Verified in **Chromium only** (two real tabs, separate processes). IndexedDB and Web Locks are standard in current Firefox, Safari and Edge, but this fix was not run there | Same status as Phase 2's browser matrix |
| K-61 | A change journaled by a tab that crashed before committing is replayed later (by any open page within about 15 s, or at the next load); if another tab changed the same lesson in between, the replayed (older) change is applied after it | Very rare (crash within milliseconds of a change) |
| K-62 | Browsers without Web Locks only replay the same tab's previous page journal (not closed tabs' journals) | Only affects browsers older than 2022; a change made within milliseconds before closing such a tab can be lost |
| K-64 | Without Web Locks, the signed-in outbox can be sent by two tabs at once; a slow duplicate of an older change can reach the server last (shown by the negative control) | Browsers older than 2022 only |
| K-65 | During an upgrade, a tab still running the pre-K-59 code writes only `vlp_guest_v1`, which is no longer authoritative | Until that tab is reloaded |
| K-66 | Without IndexedDB, a non-writer tab does not see the writer's new changes until it becomes the writer | Display only |
| K-67 | Lifetime Web Locks make pages ineligible for Chromium's back/forward cache | Performance only |
| K-63 | Guest saving is now asynchronous (milliseconds). Tests and tools reading `vlp_guest_v1` directly must wait for the commit; the authoritative copy is IndexedDB | Documented in DATABASE.md |

## Fixed in Batch 1 (data integrity)

The Stage 1 audit (`docs/reports/STAGE1_AUDIT_REPORT.md`) found defects that the Stage 1 documentation did **not** list. These have been fixed, with regression tests:

| ID | Defect (Stage 1) | Now |
|---|---|---|
| AU-01 | A failed save showed "Completed" with no warning; lost on reload | Shown as "Not saved yet — will retry", kept on the device, retried, sent after reloads |
| AU-02 | Guest progress in two tabs overwrote each other | Read-modify-write + `storage` events. **Correction (Phase 2 regression):** this narrowed the race but did not close it — **fixed properly in K-59** (atomic IndexedDB transactions) |
| AU-03 | Expired session not detected; saves failed silently | 401 → logged out with explanation; unsaved changes kept and sent after re-login |
| AU-04 | Practice accuracy / all-time counts wrong beyond 300 answers | Server-side SQL totals |
| AU-16 | No rollback or retry | Backoff retries; rejected changes rolled back; idempotent `client_id` |

How it works: [PROGRESS_PERSISTENCE.md](../03_SYSTEM_ARCHITECTURE/PROGRESS_PERSISTENCE.md).

## Fixed in Batch 2 (portability and hygiene)

| ID | Problem (Stage 1) | Now |
|---|---|---|
| AU-13 / DOC-5 | `test:backend`, `verify:listings` and the Playwright API server used POSIX-only commands (`.venv/bin/python`, `rm -f`, `python3`, `./main`); README Windows steps untested | All run through Node (`scripts/py.mjs`), which finds `backend\.venv\Scripts\python.exe` on Windows; README gives Command Prompt and PowerShell steps. **Verified on Linux only**; the CI workflow runs them on Windows and macOS once pushed |
| AU-05 | Phone/tablet Contents drawer: focus stayed behind it, Tab reached the page underneath, and the **closed** drawer's links were still in the Tab order | Modal dialog: focus moves in, Tab is trapped, page behind is `inert`, Escape/backdrop/close restore focus; closed drawer is `visibility: hidden` |
| AU-06 | Rate-limiter keys were never released | Expired keys swept every 60 s; at most 100,000 keys (least recently used evicted) |
| AU-12 | Guests could not reset their progress | "Reset progress in this browser" on the Dashboard (with confirmation; all tabs follow) |
| AU-14 | No CI | `.github/workflows/ci.yml` (Linux, Windows, macOS). Validated with actionlint; **has not run** (branch not pushed) |
| AU-15 | README said MIT but there was no LICENSE file | `LICENSE` (MIT) added at the owner's request |
| DOC-7 | TC-C9 table row "missing a column" | **Audit finding was wrong**: the row had the right columns and only a trailing space, now removed |

## Fixed in Batch 3 (practice quality)

| ID | Problem (Stage 1) | Now |
|---|---|---|
| ED-01 | Every retake showed the same questions with the same inputs and option order | Each session has its own seed: the 41 generated questions (22 predict-next, 19 tracing) use new random inputs, and answer options are reshuffled. Same seed → same session (reproducible) |
| ED-02 | Predict-next options could be spotted by wording (opening narration as an option; only one option naming the right item; a real later step as a "wrong" option) | Wrong options come first from lesson-specific misconceptions written in the tracer's own wording (checked by a test), never from the opening/closing narration or from anything that really happens later; questions whose current step text repeats are rejected |
| ED-03 | One generic hint for all predict-next questions | Hints quote the lesson's own explanation of the current code line |
| ED-08 | 73 of 88 hand-written answers unchecked | 16 more answers are recomputed from the tracers (31 of 88 now). Numeric checks compare with the option marked correct, and a test confirms they reject a wrong key |
| ED-09 | Heap sort "best case O(n log n)" | Best case O(n) (all keys equal); the heap sort MCQ no longer offers "O(n) best case" as a wrong option |

## Fixed in Batch 4 (Stage 1 completeness)

| ID | Problem (Stage 1) | Now |
|---|---|---|
| AU-07 | Core data structures without interactive lessons (hashing 0, recursion 0, strings 0 interactive, heap topic 0) | 8 new interactive lessons: hash tables (chaining), collision handling (linear probing), recursion & the call stack, backtracking (subset sum), palindrome, frequency counting & anagrams, min-heap / priority queue, heapify. The palindrome and frequency-counting reading lessons were replaced (their quiz questions kept) |
| AU-08 | The Visualize tab did not show complexity | A complexity strip on every lesson: time, extra space, and this input's measured work against the formula |

## Fixed in Batch 5 (learning experience)

| ID | Problem (Stage 1) | Now |
|---|---|---|
| ED-04 | "Completed" was a manual click unrelated to practice; "in progress" meant only "opened" | Mastery (≥ 80 % of questions right on their latest answer) is shown separately in the header, practice summary and dashboard; "Mark lesson complete" is offered once mastered; "in progress" is labelled "opened, not completed" |
| ED-05 | No way to compare algorithms | `/compare`: two sorts in lockstep on one input, and a table for all six |
| ED-06 | No active prediction inside the visualizer | Optional "Predict before you step" mode with scoring |
| ED-07 | Learn tab text-only; no prerequisite links | Worked example from the real trace; "Before this lesson" / "Builds towards" links |
| ED-10 | Reading lessons had 1–2 questions; minified Java/C++ | ≥ 3 questions each (27 in total); Dijkstra, searching and binary-tree code rewritten readably (same output, verified) |
| AU-09 (short-term) | No practical code exercise | "Fill in the missing line" in 23 lessons; every wrong option was executed and changes the output |

## Limitations after Batch 5

| ID | Limitation | Impact |
|---|---|---|
| K-42 | Fill-in-the-line covers 23 of 30 lessons; 7 (linear search, sliding window, simple queue, singly linked list, tree traversals, hash tables, collision handling) had fewer than 2 verified wrong options per line, or only lines that repeat elsewhere in the listing | Those lessons have no fill-in-the-line question; 16 of the 57 lines have only 2 wrong options (3 choices) |
| K-43 | Fill-in-the-line options are proven wrong only on the lesson's own example input | A wrong option could still be right for other inputs in rare cases; it is never shown as the answer, but it is not "wrong for every input". Python only |
| K-44 | Students still cannot write and run their own code (AU-09 long-term) | Needs a decision: in-browser Python (Pyodide) or a self-hosted runner |
| K-45 | Mastery needs a lesson's question count in `QUESTION_COUNTS`; it is checked by a test, but adding questions without updating it fails the build | Intended: keeps mastery honest |
| K-46 | Worked-example snapshots of wide inputs are scaled down (to about 50 % for prefix sum and binary search on a phone) | Small but complete; the Visualize tab shows them full size |
| K-47 | Predict mode only asks where an honest wrong option exists (2 questions in a palindrome run, up to 31 in knapsack) | Uneven question density between lessons |
| K-48 | Comparison mode covers the six sorting algorithms only | Searching and graph comparisons are not built |
| K-49 | Upgrading an existing database runs migration v3, which rebuilds the `attempts` table | Back up first (see DATABASE.md); the rebuild needs space for a second copy of the table for a moment |

## Limitations after Batch 4

| ID | Limitation | Impact |
|---|---|---|
| K-39 | All 30 lessons load in one lazy chunk (148.7 kB gzip, +35 kB in Batch 4) | Slower first lesson open on slow connections; the home page is unaffected. Fix: split lessons per topic |
| K-40 | One intermittent E2E failure (AU-03 test) seen once in 5 full runs; likely a test race, mitigated | See TEST_EXECUTION_REPORT §8 |
| K-41 | ~~Still planned in the DSA catalogue~~ — **resolved in DSA milestone E (4.26.0)**: all 134 subtopics are interactive (112) or covered (22) | Resolved; asserted by `src/pages/pages.test.jsx` |

## Practice limitations (after Batch 3)

| ID | Limitation | Impact |
|---|---|---|
| K-35 | 38 conceptual MCQs and 19 find-the-error questions are hand-written (not computable) | Reviewed manually in Batch 3; no automated guarantee. A teacher's review is still recommended |
| K-36 | Concept MCQs are a fixed pool (only their option order changes) | A student can still memorise them. Batch 5 added fill-in-the-line questions (randomised line per session) but no new concept MCQs |
| K-37 | `fib-trace-1` can only vary n (6–12) | Repeats more often than other questions |
| K-38 | Some predict-next questions have 3 options instead of 4 when no further honest wrong option exists | Slightly easier to guess (about 1 in 10 sessions) |

## Persistence limitations (after Batch 1)

| ID | Limitation | Impact |
|---|---|---|
| K-30 | Unsent changes are stored in one browser | Lost if site data is cleared before they are sent, or if the student switches device while still offline |
| K-31 | Shared computers: a logged-out/expired user's unsent changes stay in that browser until they log in there again | Lesson keys and right/wrong results visible in browser storage (no credentials) |
| K-32 | Signed-in tabs see each other's already-saved changes only after a reload | Brief on-screen difference between tabs; server data correct |
| K-33 | Guest → account merge transfers at most the 300 stored guest attempts | Very active guests' older answers are not counted in account statistics |
| K-34 | Remaining audit items (Batch 5) are not addressed yet | See the audit report |

## Scope (not implemented)

| ID | Item | Status | Notes |
|---|---|---|---|
| K-01 | ~~101 of the 134 DSA subtopics have no content~~ | **Resolved (4.26.0)** | Every DSA subtopic is an interactive lesson or covered by one |
| K-02 | ~~11 "reading" lessons have no step-recorded visualization~~ | **Resolved (DSA batches 3b–3e)** | All were converted into interactive lessons |
| K-03 | DBMS, OS, Computer Networks, Mathematics, AI/ML subjects | Not implemented | Shown as "Planned" on the home page |
| K-04 | AI tutor (explanations, hints, recommendations) | Not implemented | No paid API used. Hints and explanations are authored per question |
| K-05 | Password reset / email verification | Not implemented | Needs an email service |
| K-06 | Teacher/classroom features, analytics beyond the personal dashboard | Not implemented | Stage 5 in the roadmap |
| K-07 | Live code execution | Optional, off | Needs a self-hosted Piston server (`VITE_PISTON_URL`). The public Piston API returns 401 since 15 Feb 2026 |

## Technical limitations

| ID | Limitation | Impact | Possible fix |
|---|---|---|---|
| K-10 | Rate limiter is in memory, per process (memory bounded since Batch 2) | Limits are per worker and reset on restart; above 100,000 active keys the least recently used are forgotten | Redis-backed limiter |
| K-11 | Cookie sessions cannot be revoked individually | A stolen cookie stays valid until expiry (14 days) or a password change | Server-side session table |
| K-12 | SQLite | Single-server deployments only | PostgreSQL; the SQL is portable |
| K-13 | Inputs are capped (e.g. ≤ 12 array elements, ≤ 8 graph nodes) | Larger inputs would be unreadable on screen | Intentional |
| K-14 | Graph layout is a fixed circle | Dense graphs can have crossing edges | Force-directed layout |
| K-15 | Lesson content lives in JS modules | Authoring needs a developer | JSON/CMS content pipeline |
| K-16 | Guest progress is per browser until sign-in | Expected | Sign in to sync |
| K-17 | Attempts list in `/state` is capped at 300 and activity at 100 | Older history is not shown (attempts are still stored) | Pagination endpoint |

## Verification gaps

| ID | Gap | Reason |
|---|---|---|
| K-20 | Only tested in Chromium | Firefox/Safari not installed here |
| K-21 | No manual screen-reader test | Automated axe scans + semantic HTML only |
| K-22 | No load testing | No infrastructure; latency measured on one machine |
| K-23 | HTTPS / reverse proxy not exercised | Not available in this environment |
| K-24 | Windows and macOS: setup steps and scripts | Not run here (Linux environment). The scripts are cross-platform by design and unit-tested for Windows paths; the CI workflow will run them on Windows and macOS once the branch is pushed |
| K-25 | Educational effectiveness | Needs real students and evaluation |
