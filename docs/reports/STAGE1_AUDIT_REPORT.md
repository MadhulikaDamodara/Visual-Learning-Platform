# Stage 1 Audit Report — Visual Learning Platform

**Date:** 2026-12-21 · **Audited state:** branch `feature/stage1-mvp` @ `3863ccc` (clean tree, 5 commits ahead of `main`, not pushed)
**Auditor's note:** I built Stage 1 myself, so this audit treats my own documentation as *claims to verify*, not as evidence. Every finding marked **Confirmed** was reproduced by an experiment against the running app or API (throw-away scripts and a separate database in the scratchpad). **No source code, documentation or git branches were modified.**

> **Resolution status (updated after Batch 5, 2026-12-22).** The findings below are kept exactly as audited.
>
> | Item | Status | Evidence |
> |---|---|---|
> | AU-01 Silent save failure | ✅ Fixed | `src/context/batch1.test.jsx`, `e2e/batch1.spec.js` |
> | AU-02 Guest tabs overwrite | ✅ **Fixed in K-59** (Batch 1 had only narrowed it; reproduced 1/80 on `9a86568`). Atomic IndexedDB transactions + write-ahead journal; outbox one key per op | `src/context/k59.test.jsx`, `e2e/k59.spec.js`, `docs/17_EVIDENCE/k59/` |
> | AU-03 Expired session | ✅ Fixed | same |
> | AU-04 Statistics beyond 300 | ✅ Fixed | same + `backend/tests/test_batch1.py` |
> | AU-16 No rollback/retry | ✅ Fixed | same |
> | AU-23 Failure-path tests | ✅ Added (23 unit, 15 API, 8 E2E) | `docs/17_EVIDENCE/batch1/` |
> | DOC-1 Overstated persistence claims | ✅ Corrected | `KNOWN_ISSUES.md`, `SECURITY_AUDIT.md`, final report, [PROGRESS_PERSISTENCE.md](../03_SYSTEM_ARCHITECTURE/PROGRESS_PERSISTENCE.md) |
> | AU-13 / DOC-5 POSIX-only scripts, Windows docs | ✅ Fixed (verified on Linux; Windows/macOS via CI once pushed) | `scripts/py.test.js`, `docs/17_EVIDENCE/batch2/` |
> | AU-05 Drawer focus | ✅ Fixed (also: closed drawer was still in the Tab order) | `src/components/batch2.test.jsx`, `e2e/batch2.spec.js` |
> | AU-06 Rate-limiter memory | ✅ Fixed | `backend/tests/test_batch2.py` |
> | AU-12 Guest reset | ✅ Added | `batch2.test.jsx`, `e2e/batch2.spec.js` |
> | AU-14 CI | ✅ Workflow added and validated (actionlint); ⛔ not run until pushed | `.github/workflows/ci.yml` |
> | AU-15 LICENSE | ✅ MIT added (owner's choice) | `LICENSE` |
> | DOC-7 TC-C9 column | ❎ **Finding was wrong** (trailing space only) | script check of all tables |
> | ED-01 Identical practice on every retake | ✅ Fixed: seeded random inputs for all 41 generated questions; options reshuffled per session | `src/practice/batch3.test.jsx` |
> | ED-02 Predict-next answerable by pattern matching | ✅ Fixed: misconception-based options in the tracer's own wording; no opening/closing narration or real later steps as options; ambiguous current steps rejected | same (wording-shape test) |
> | ED-03 One generic hint for all predict-next items | ✅ Fixed: hints quote the lesson's note for the current code line | same |
> | ED-08 Hand-written answers without checks | 🟡 Partly: 31 of 88 now computed by `check()` (was 15); the other 57 are 38 conceptual MCQs and 19 find-the-error items, manually reviewed (no errors found) | `lessons.test.js` (wrong-key test) |
> | ED-09 Heap sort best case | ✅ Fixed (best case O(n) with all-equal keys); also fixed an ambiguous heap sort option that relied on the same error | `batch3.test.jsx` |
> | AU-07 Core data structures without lessons | ✅ 8 interactive lessons added (hashing ×2, recursion ×2, strings ×2, heap ×2) | `src/lessons/{hashing,recursion,strings,heaps}.js`, `docs/17_EVIDENCE/batch4/` |
> | AU-08 Complexity not in the Visualize tab | ✅ Complexity strip with this input's work vs the formula, on all 30 lessons | `src/lessons/complexity.js`, `batch4.test.jsx` |
> | ED-04 Completion unrelated to mastery | ✅ Mastery (≥ 80 %, latest answer per question) shown separately; "Mark lesson complete" offered once mastered (completion stays the student's choice) | `src/lessons/batch5.test.jsx`, `backend/tests/test_batch5.py` |
> | ED-05 No comparison mode | ✅ `/compare` for the six sorts | `batch5.test.jsx`, `e2e/batch5.spec.js` |
> | ED-06 No predict mode in the visualizer | ✅ Optional "Predict before you step" | same |
> | ED-07 Text-only Learn tab, no prerequisites | ✅ Worked example from the real trace; prerequisite links | same |
> | ED-10 Uneven reading lessons | ✅ ≥ 3 questions each; minified listings rewritten (same output) | `docs/17_EVIDENCE/batch5/10-listings.txt` |
> | AU-09 No practical exercise | 🟡 Short-term done: verified fill-in-the-line in 23 lessons. Long-term (running student code) needs a decision | `scripts/build_fill_line_bank.py`, `docs/17_EVIDENCE/batch5/11-fill-bank.txt` |
> | Batch 5 | ⏸ Open — awaiting approval | — |

---

## 1. Verification of reported state

| Claim | Re-verified today | Result |
|---|---|---|
| 306 Vitest tests pass (2 skipped) | `npx vitest run` | ✅ reproduced |
| 60 pytest tests pass | `pytest -q` | ✅ reproduced |
| 31 Playwright tests pass | `CI=1 npx playwright test` (fresh servers) | ✅ reproduced |
| Lint clean, build splits chunks (76.8 kB initial gzip) | `eslint`, `npm run build` | ✅ reproduced |
| 22 interactive + 11 reading lessons; others labelled Planned | catalogue data | ✅ accurate |
| "Persists user data correctly", "no critical broken workflows" | experiments below | ❌ **not fully true**: AU-01…AU-04 |

**Bottom line:** the reported features exist and the test suites are green, but the suites cover only the happy paths of persistence. Four confirmed defects can silently lose or misreport a student's data, and the documentation does not mention them.

---

## 2. Summary by severity

| Severity | Count | IDs |
|---|---:|---|
| High | 3 | AU-01, AU-02, AU-03 |
| Medium | 6 | AU-04, AU-05, AU-07, AU-08, AU-09, AU-13 |
| Low | 13 | AU-06, AU-10, AU-11, AU-12, AU-14 … AU-22 |
| Testing gaps | 4 | AU-23 … AU-26 (AU-23 is the most important) |
| Documentation gaps | 7 | DOC-1 … DOC-7 |
| Educational improvements | 10 | ED-01 … ED-10 |

---

## 3. Confirmed defects (functional)

| ID | Sev. | Finding | Evidence | Impact | Recommended fix | Effort |
|---|---|---|---|---|---|---|
| **AU-01** | High | **Silent save failure.** When the API fails, the lesson page still shows "Completed"/"Bookmarked" and shows no warning (`syncError` is only displayed on the Dashboard). After a reload the change is gone. | Playwright: API mocked as 503 → button showed "Completed", no alert; after reload: not completed | Students believe progress is saved when it is not | Show a page-level toast/banner for `syncError`; roll back optimistic state on failure or queue and retry; add an E2E test with a failing API | M |
| **AU-02** | High | **Two guest tabs overwrite each other.** Each tab holds its own copy of progress and writes the whole object to `localStorage`. | Tab 1 completes Bubble Sort, tab 2 completes Merge Sort → only Merge Sort is stored | Lost progress for guests using several tabs | Listen to the `storage` event and merge; write per-change (read-modify-write) instead of whole-state overwrite; test with two pages | S–M |
| **AU-03** | High | **Expired session is not detected.** After the cookie is gone, the navbar still shows the user and saves fail silently (401s swallowed into `syncError`). | Cleared cookies, clicked Bookmark → still shown as logged in, no warning | Silent data loss after a 14-day expiry, a password change elsewhere, or a secret rotation | On 401 from any `/me` call: set `user = null`, show "Session expired — log in again", keep the unsaved change locally and replay it after login | M |
| **AU-04** | Medium | **Practice statistics are wrong after 300 answers.** `/api/me/state` returns only the newest 300 attempts; Dashboard accuracy and Practice's "All-time on this lesson" are computed from that slice. | 310 attempts (10 correct = 3.2%) → dashboard showed 0%; "all-time" showed 0 of 300 | Misleading evaluation for the most active students | Add a server-side aggregate endpoint (per-lesson totals/correct, overall accuracy via `GROUP BY`); rename the UI text or compute from aggregates | S |
| **AU-05** | Medium | **Phone/tablet "Contents" drawer has no focus management.** Focus stays behind the drawer; Tab moves through the page underneath. | Opened drawer → `activeElement` not inside; after 3× Tab focus on "Learn" tab | Keyboard and screen-reader users cannot use the drawer properly (axe does not detect this) | Move focus into the drawer on open, trap focus while open, restore it on close, mark the background `inert`; add an E2E check | S |
| **AU-06** | Low | **Rate-limiter memory is never released.** Keys (IP+email) are kept forever; only their timestamps are pruned. | 50,000 distinct keys → 50,000 retained | Slow memory growth over a long-running process (bounded per IP by the 50/15 min IP limit, but unbounded over time) | Delete empty deques when pruning, or a periodic sweep / LRU cap | S |

## 4. Missing features (against the brief's Stage 1 scope)

| ID | Sev. | Gap | Detail | Recommendation |
|---|---|---|---|---|
| **AU-07** | Medium | **Core data structures without interactive lessons.** The brief's Stage 1 includes "core data structures". | Hashing 0/4 lessons with content; Strings 0/5 interactive (3 reading); Recursion 0/4 (in the brief's DSA list); Heap topic 0/4 (only Heap Sort exists) | Add Hash Table (chaining + probing), Recursion/call stack, String palindrome/frequency, Min-heap/priority queue. The engine needs no change; ~1 lesson per day |
| **AU-08** | Medium | **Visualize tab does not show time/space complexity.** The brief: "Each visualization should display … time and space complexity." | Counters are shown; complexity is only in the Learn tab | Add a compact complexity strip next to the counters, with "this run: 10 comparisons vs n(n−1)/2 = 10" for the current input |
| **AU-09** | Medium | **No practical (code-writing) exercises.** The brief lists "practical exercises"; currently 🟨. | Only tracing / find-error | Short-term: "fill in the missing line" (choose/type the line) without execution. Long-term: run tests with Pyodide (in-browser Python, no server) or a self-hosted runner |
| AU-10 | Low | No password reset or email verification | Documented as known | Needs an email service; decide on provider |
| AU-11 | Low | Live "Run" is blocked (needs a self-hosted Piston) | Documented | Pyodide could give Python-only execution with no server |
| AU-12 | Low | No guest "reset progress" | Reset exists only on Profile (accounts) | Add a reset to the Dashboard for guests |

## 5. Educational quality

| ID | Finding | Evidence | Recommendation |
|---|---|---|---|
| **ED-01** | **Practice is identical on every retake** (same questions, option order and inputs), so students can memorise answers | Two generations compared → identical; all 21 trace questions use fixed inputs | Generate trace and predict-next questions from **random seeded inputs per attempt**; shuffle options per attempt; keep hand-written items as a pool and sample |
| **ED-02** | **"Predict the next step" items can be answered by pattern-matching** | Knapsack: only one option mentions "Item 2"; bubble sort: a distractor is the trace's opening sentence; BFS: a "wrong" option is the true step after next (ambiguous) | Use structured steps (operation type + operands) and build distractors from **misconceptions** (e.g. "swap without checking", wrong index, wrong pointer); exclude start/end messages and future steps of the same kind |
| ED-03 | All 22 predict-next questions share one generic hint | `generators.js` | Lesson-specific hints referencing the code line (`lineNotes[next.line]`) |
| ED-04 | "Mark complete" is manual and unrelated to mastery; "In progress" is set just by opening a lesson (the demo dashboard showed 6 "in progress" after browsing) | Code + dashboard screenshot | Define completion criteria (e.g. visited all tabs + ≥80% practice) and show "mastery" separately from "visited" |
| ED-05 | No algorithm comparison mode | — | Run the same input through 2 sorts side by side with counters; this directly serves "experiment with inputs" |
| ED-06 | No active "predict before you step" mode inside the visualizer | — | Optional quiz overlay: pause at key steps and ask what happens next (reuses the generators) |
| ED-07 | Learn tab is text-only (no diagrams or worked examples) and lessons have no prerequisite links (BFS ↔ Queue, Heap Sort ↔ Heap) | — | Embed a small static view of a worked example per section; add "Before this lesson" links |
| ED-08 | 73 of 88 hand-written answers (MCQ / find-error / predict-output) have no automated check | 88 hand-written, 15 with `check()` | Independent review pass (ideally by a second person/teacher); add `check()` where computable |
| ED-09 | Minor content imprecision: Heap Sort "best case O(n log n)". With all-equal keys, sift-down stops immediately, so it is O(n) | `src/lessons/sorting.js:807` | Reword to "O(n log n) (O(n) if all keys are equal)"; do a full content review |
| ED-10 | Reading lessons are of uneven quality: 1–2 quiz questions each (13 total); legacy Java/C++ is minified one-liners (e.g. Dijkstra) | `legacyContent.js` | Reformat the legacy code; add questions; or prioritise converting them to interactive lessons |

## 6. Technical weaknesses

| ID | Sev. | Finding | Recommendation |
|---|---|---|---|
| **AU-13** | Medium | **Developer scripts are POSIX-only**: `test:backend` uses `.venv/bin/python`; the Playwright web server uses `rm -f` and `backend/.venv/bin/python`; `verify:listings` uses `python3`. The README gives Windows setup steps, but these scripts will fail on Windows. Not tested on Windows. | Cross-platform Node scripts (`node scripts/run-backend-tests.mjs` that resolves `Scripts\python.exe` vs `bin/python`); delete the DB from Python instead of `rm` |
| AU-14 | Low | No CI pipeline, so tests are not enforced on PRs | Add a GitHub Actions workflow (Linux + Windows matrix for the scripts) — needs your repository |
| AU-15 | Low | No LICENSE file, although the README states MIT | Add `LICENSE` (your decision as owner) |
| AU-16 | Low | Optimistic updates have no rollback or retry (root cause of AU-01) | Small outbox queue in `ProgressContext` |
| AU-17 | Low | The lesson chunk (105 kB gzip) loads all 22 lessons + legacy content even for one lesson | Lazy-import per topic in `lessons/index.js` |
| AU-18 | Low | Visual state is conveyed to screen readers mainly via the step message; SVG views expose only node lists, and red/green marks may be hard for colour-blind users | Add text marks (e.g. "✓", "↔") or patterns; per-step `aria-describedby` summary of marked elements |
| AU-19 | Low | Activity log records every lesson open (deduped only when consecutive) | Dedupe per lesson per day |
| AU-20 | Low | Graphs are undirected only; fixed circular layout | Needed before topological sort / Dijkstra lessons |
| AU-21 | Low | Weak password policy (8 chars, letter + digit), no breached-password check | Raise to 10+, optional HIBP k-anonymity check |
| AU-22 | Low | No request logging / request IDs on the backend | Add access logging for operations |

## 7. Testing gaps

| ID | Gap | Why it matters | Recommendation |
|---|---|---|---|
| **AU-23** | **No failure-path tests**: API down mid-session, 401 after expiry, multiple tabs, >300 attempts, drawer focus | Exactly where AU-01…AU-05 were hiding | Add E2E tests using `page.route` to fail requests, two-page contexts and cookie clearing |
| AU-24 | Tests verify lesson *structure*, not factual *content* | ED-08, ED-09 | Content review checklist; more computed answers |
| AU-25 | Single browser (Chromium), emulated devices, no visual-regression, no load tests, never run on Windows | Platform blind spots | Firefox/WebKit Playwright projects (if installable), screenshot comparisons, CI Windows runner |
| AU-26 | Test effectiveness unknown (no mutation testing); branch coverage 74% | Coverage ≠ fault detection | Run a mutation tool (e.g. Stryker on `src/algorithms`, `src/engine`) once |

## 8. Documentation gaps

| ID | Finding | Recommendation |
|---|---|---|
| DOC-1 | **Docs overstate persistence quality.** `KNOWN_ISSUES.md`, `SECURITY_AUDIT.md` ("no open high or medium findings") and the final report do not mention AU-01…AU-06 | Add these findings to Known Issues and correct the final report's assessment |
| DOC-2 | Many docs hard-code numbers (test counts, question counts, sizes); they will drift | Generate a `docs/STATS.md` from a script, or reference the evidence logs instead of repeating numbers |
| DOC-3 | No dedicated content-authoring guide (lesson schema, writing style, question design, marker conventions); only MODULES §8–9 | `docs/CONTENT_AUTHORING.md` with a template lesson |
| DOC-4 | No machine-readable API spec | Optional `openapi.yaml` (17 endpoints) |
| DOC-5 | README Windows instructions untested and contradicted by POSIX-only scripts (AU-13) | Fix with AU-13 or mark as Linux/macOS-only |
| DOC-6 | Contribution record unfilled (owner input) | Owner to complete |
| DOC-7 | `TEST_CASES.md` row TC-C9 is missing a column (table formatting) | Trivial fix |

## 9. What is solid (verified, no action needed)

- The trace engine design: tracers are checked against independent oracles; all 99 code listings compile and run; markers, steps and notes are consistent in all 22 lessons.
- Backend security basics: password hashing, session versioning, CSRF guard, authorization isolation, parameterised SQL, error hygiene, security headers (60 tests, 99% coverage).
- Honest catalogue: there are no fake simulations or inflated counts in the UI.
- Accessibility basics on 11 pages (axe), responsive layout at 390/820 px, keyboard-operable player.
- A clean install builds and passes everything on Linux.

## 10. Proposed remediation plan (for your approval)

| Batch | Items | Est. effort | Outcome |
|---|---|---|---|
| **1 — Data integrity (recommended first)** | AU-01, AU-02, AU-03, AU-04, AU-16, AU-23 (+ DOC-1) | ~1–1.5 days | No silent data loss; failure paths tested; docs corrected |
| **2 — Portability & hygiene** | AU-13, AU-05, AU-06, AU-12, AU-15*, AU-14*, DOC-5, DOC-7 | ~0.5–1 day | Works on Windows; drawer accessible; CI ready (*needs your decision/repository) |
| **3 — Practice quality** | ED-01, ED-02, ED-03, ED-08 (computable parts), ED-09 | ~1–2 days | Randomised, misconception-based practice; content corrections |
| **4 — Stage 1 completeness** | AU-07 (hashing, recursion, strings, heap — ~8 lessons), AU-08 | ~5–8 days | Brief's "core data structures" covered; complexity in the visualizer |
| **5 — Learning experience** | ED-04, ED-05, ED-06, ED-07, ED-10, AU-09 short-term | ~4–6 days | Mastery-based completion, comparison mode, predict-mode, richer lessons |

Items needing **your** input: AU-15 (licence choice), AU-14 (CI on your repository), AU-10 (email provider), AU-11 (Pyodide vs self-hosted runner), DOC-6 (your contribution), and whether to push the branch first.

## 11. Not assessed

Pedagogical effectiveness with real students; Windows, macOS, Firefox and Safari behaviour (unavailable here); performance under concurrent load; manual screen-reader testing.
