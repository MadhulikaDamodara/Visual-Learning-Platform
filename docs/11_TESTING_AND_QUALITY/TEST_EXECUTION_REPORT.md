# Test Execution Report

> **Latest run: code-execution Phase 4, 2026-12-23 — see [§14](#14-code-execution-phase-4-run).** §13 records Phase 3, §12 the K-59 audit, §11 the K-59 remediation, §10 code-execution Phase 2, §9 Batch 5, §8 Batch 4, §7 Batch 3, §6 Batch 2, §5 Batch 1; sections 1–4 record the Stage 1 run. That run was green, but the later audit showed its tests did not cover failure paths (AU-23).

**Date of final run:** 2026-12-21 · **Branch:** `feature/stage1-mvp` · **Environment:** see [Testing strategy §3](TESTING_STRATEGY.md#3-test-environments)
**Raw logs:** [`docs/17_EVIDENCE/final-run/`](../17_EVIDENCE/final-run/)

## 1. Summary

| Suite | Command | Result | Log |
|---|---|---|---|
| Clean install | `rm -rf node_modules && npm ci` | ✅ success | `00-npm-ci.txt` |
| npm audit | `npm audit` | ✅ 0 vulnerabilities | `01-npm-audit.txt` |
| ESLint | `npx eslint .` | ✅ 0 problems | `02-eslint.txt` |
| Vitest (unit/component) | `npx vitest run` | ✅ **306 passed**, 2 skipped (intentional), 0 failed — 7 files | `03-vitest.txt` |
| Frontend coverage | `vitest --coverage` | Lines **85.83%**, statements 81.60%, functions 81.19%, branches 74.03% | `04-vitest-coverage.txt` |
| pytest (API) | `pytest -v` | ✅ **60 passed**, 0 failed | `05-pytest.txt` |
| Backend coverage | `coverage run -m pytest` | **99%** of 443 statements (6 missed) | `06-pytest-coverage.txt` |
| pip-audit | `pip-audit -r requirements.txt` | ✅ no known vulnerabilities | `07-pip-audit.txt` |
| Production build | `npm run build` | ✅ initial JS 236.2 kB (76.8 kB gzip); lesson chunk 361.3 kB (105.4 kB gzip) | `08-build.txt` |
| Playwright (E2E + responsive + a11y) | `CI=1 npx playwright test` (fresh servers & DB) | ✅ **31 passed**, 0 failed | `09-playwright.txt` |
| Code listings | `python3 scripts/verify_listings.py` | ✅ **99/99** compile and run | `10-code-listings.txt` |

**Stability:** after fixing defect D-12, the full Playwright suite passed in **5 consecutive runs** (3 during the fix, 1 after the scroll fix, 1 final with `CI=1`).

**The two skipped Vitest tests** are deliberate: the "every recorded state is a permutation of the input" invariant does not apply to insertion sort and merge sort, which copy values while shifting/merging exactly as the real algorithms do. The skip is documented in `sorting.test.js`.

## 2. Coverage notes

- Frontend files with the lowest unit coverage (`Navbar`, `Home`, `DSAHome`, `Profile`, the auth pages) are exercised by the Playwright journeys, which Vitest coverage does not count.
- Backend lines not covered (6): defensive branches such as the generic `Exception` handler body and the "chunked transfer" CSRF branch.

## 3. Defects found and fixed during Stage 1

Each defect has a test that fails without the fix (or a reproducible measurement, where noted).

| ID | Severity | Defect | Found by | Fix | Regression test |
|---|---|---|---|---|---|
| D-01 | Critical | `npm ci` fails on a fresh clone (Vite 8 vs plugin-react 4 peer conflict) | Baseline | Upgrade to `@vitejs/plugin-react` 6, Vite 8.4 | TC-A1 (clean `npm ci` in final run) |
| D-02 | Critical | Quiz crashed the whole app (blank page) when changing lessons mid-quiz | Baseline browser test | Lesson views keyed by route; `ErrorBoundary` | e2e "regression: switching lessons mid-practice…" |
| D-03 | Major | No 404 route; unknown URLs rendered blank | Baseline | `NotFound` route and lesson-level not-found | e2e "unknown routes" |
| D-04 | Major | Sidebar did not update after "Mark complete" (each component had its own progress copy) | Baseline | Single `ProgressContext` | context test + e2e |
| D-05 | Minor | Sorting speed changes ignored mid-run (stale closure) | Code review | New `usePlayer` re-schedules on speed change | `usePlayer` test |
| D-06 | Major | 94 lessons showed a fake "Operation 1–4" simulation; UI claimed "134 interactive subtopics" | Baseline | Removed `GenericSim`; honest Interactive/Reading/Planned statuses | e2e "reading and planned lessons are labelled honestly" |
| D-07 | Major | Unusable on phones (fixed 272 px sidebar) | Baseline screenshot | Responsive layout, drawer sidebar, mobile menu | e2e responsive |
| D-08 | Major | Code editor kept the previous lesson's code | Baseline | Keyed components | covered by lesson navigation tests |
| D-09 | Minor | BST "Deleted 999" for a value not in the tree | Baseline | New BST tracer reports "not found" | `traceBstOps` random-ops test |
| D-10 | Minor | After deleting an account, user landed on /login instead of home (React Router v7 transition race) | E2E | Guard Profile while leaving | e2e profile test |
| D-11 | Minor | Keyboard shortcuts did nothing after clicking the visualization (stage not focusable) | E2E | Focusable stage `role="group"` with instructions | e2e keyboard test |
| D-12 | **Critical (data loss)** | Opening a lesson before account data loaded could overwrite "completed" with "in_progress" | Flaky E2E, root-caused | Server-side `INSERT OR IGNORE` on visit; client no longer sends `in_progress` | pytest `test_viewing_starts_a_lesson_but_never_downgrades…` + e2e |
| D-13 | Major | Legacy listings: Ford-Fulkerson & palindrome C++ did not compile; Dijkstra examples used different graphs per language | `verify_listings.py` | Added includes; same graph everywhere | 99/99 listings |
| D-14 | Minor | Page jumped while stepping (`scrollIntoView` scrolled the window) | Screenshot review | Scroll only the code box | e2e "stepping never scrolls the page" (116 px → 0 px measured) |
| D-15 | Minor (perf) | Initial JS 179.8 kB gzip (all lesson content on the home page) | Build output | Lazy `LessonPage`, light `lessonKeys.js` | measured 76.8 kB |
| D-16 | Major (a11y) | Contrast failures, `aria-label` on role-less divs, links distinguishable only by colour, brand label mismatch | axe-core | Darker colours, `ProgressBar` with `role="progressbar"`, underlined inline links | e2e a11y (11 pages) |
| D-17 | Major | "Run" sent code to a public API that now returns 401, shown as "Network error" | Baseline probe | Runner off unless `VITE_PISTON_URL` is set; HTTP errors reported properly | CodePanel test (no Run button by default) |
| D-18 | Major | CSRF guard rejected body-less DELETE requests (bookmark removal would fail) | Code review | Require JSON only when a body exists | pytest bookmark/progress delete tests |
| D-19 | Minor | API catch-all route turned 405 into 404 | pytest | Removed catch-all; JSON 404 via error handler | pytest `test_wrong_method_is_json_405` |
| D-20 | Cosmetic | Linked-list "head" label clipped | Screenshot review | Layout offset | visual check |
| D-21 | Minor | State synchronised through effects in 5 places (extra renders) | ESLint React Hooks 7 | Render-time adjustments / derived state | lint clean |
| D-22 | Minor (content) | Bubble Sort complexity table mixed rows and columns; animation lacked the early exit the lesson taught | Content review | Rewritten content; tracer implements early exit | `bubble sort stops after one pass on sorted input` |

## 4. Open issues

None of the open issues is a failing test. They are limitations of scope or environment; see [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## 5. Batch 1 (data integrity) run

**Raw logs:** [`docs/17_EVIDENCE/batch1/`](../17_EVIDENCE/batch1/)

| Suite | Result | Change vs Stage 1 | Log |
|---|---|---|---|
| Clean install / npm audit | ✅ success / 0 vulnerabilities | — | `00`, `01` |
| ESLint | ✅ 0 problems | — | `02` |
| Vitest | ✅ **329 passed**, 2 skipped (intentional), 0 failed — 8 files | +23 (`src/context/batch1.test.jsx`); 2 existing tests updated for the new data shape | `03` |
| Frontend coverage | Lines **87.58%**, statements 83.60%, functions 83.56%, branches 75.71% | was 85.83% lines | `04` |
| pytest | ✅ **75 passed**, 0 failed | +15 (`backend/tests/test_batch1.py`); `test_reset` updated for the `stats` field | `05` |
| Backend coverage | **99%** of 464 statements (6 missed) | — | `06` |
| Production build | ✅ initial JS 246.1 kB (79.7 kB gzip, +3.0 kB); lesson chunk 360.9 kB (105.3 kB gzip) | outbox logic and save indicators | `07` |
| Playwright | ✅ **39 passed**, 0 failed — then **2 more full runs, 39/39 each** | +8 (`e2e/batch1.spec.js`) | `08`, `09` |
| Original audit reproductions (A–D) re-run unchanged | ✅ all now behave correctly | — | below |
| Code listings | not re-run (no listing changed) | — | — |

### Original reproductions, re-run against the fixed build

| Audit scenario | Before (Stage 1) | After (Batch 1) |
|---|---|---|
| A. Two guest tabs each complete a lesson | only `merge-sort` stored | both `bubble-sort` and `merge-sort` stored |
| B. API failing, Mark complete, reload | "Completed", no warning; **lost** after reload | banner + "Not saved yet — will retry"; after recovery and reload: **still completed** (saved on the server) |
| C. Cookie cleared, Bookmark | navbar still showed the user; no warning | navbar shows logged out; "Your session has expired … 1 unsaved change is kept …" |
| D. 310 attempts, 10 correct | accuracy 0%, "0 of 300" | API `stats`: 310 total, 10 correct (3.2%); dashboard shows 3% and "310 answers"; lesson shows "10 correct of 310 attempts" |

### Defects found by the new tests during Batch 1 development (fixed before completion)

| ID | Defect in the new code | Found by | Fix |
|---|---|---|---|
| D-23 | Error text doubled the period ("Invalid lesson key.. The change …") | unit test (rollback) | `sentence()` trims trailing punctuation |
| D-24 | After a reload while the server was down, unsent changes were kept but **not shown** | unit test (reload) | re-apply the outbox when the account cannot be loaded |
| D-25 | The load-error banner had no **Retry now** and stayed after the server recovered | E2E (reload while offline) | errors tagged by kind; load errors clear on success; retry offered |

## 6. Batch 2 (portability and hygiene) run

**Date:** 2026-12-22 · **Raw logs:** [`docs/17_EVIDENCE/batch2/`](../17_EVIDENCE/batch2/) · **Environment:** Linux only (Windows/macOS will be exercised by CI once the branch is pushed)

| Suite | Result | Change vs Batch 1 | Log |
|---|---|---|---|
| Clean install / npm audit | ✅ success / 0 vulnerabilities | — | `00`, `01` |
| ESLint | ✅ 0 problems | now also lints `scripts/`, `e2e/` and the configs | `02` |
| Vitest | ✅ **339 passed**, 2 skipped (intentional), 0 failed — 10 files | +10 (`scripts/py.test.js` 3, `src/components/batch2.test.jsx` 7) | `03` |
| Frontend coverage | Lines **87.26%**, statements 83.39%, functions 83.79%, branches 75.55% | ≈ unchanged | `04` |
| pytest (via the new `npm run test:backend`) | ✅ **80 passed**, 0 failed | +5 (`backend/tests/test_batch2.py`) | `05` |
| Backend coverage | **99%** of 488 statements (5 missed); `security.py` 100% | — | `06` |
| Production build | ✅ initial JS 247.1 kB (80.0 kB gzip, +0.3 kB); lesson chunk 362.1 kB (105.7 kB gzip) | drawer focus management, guest reset | `07` |
| Playwright (API started by `scripts/py.mjs`) | ✅ **41 passed**, 0 failed — repeated: **41/41** | +2 (`e2e/batch2.spec.js`) | `08`, `09` |
| Code listings (via the new `npm run verify:listings`) | ✅ **99/99** | runner changed | `10` |
| CI workflow | ✅ actionlint: no problems · ⛔ not run on GitHub (not pushed) | new | `11` |

**Regression proof.** With the Stage 1/Batch 1 versions of `Sidebar.jsx`, `LessonPage.jsx` and `app.css` restored, the new drawer E2E test fails at its first check ("Tab 1 reached the hidden drawer"), and the new rate-limiter tests fail against the old `RateLimiter`. Both pass with the fixes.

**Harness note (not a product defect).** Starting a second Playwright run within about a second of the previous one can fail with Vite's own message "Found another Vite preview process for this project": the previous run's `vite preview` has not exited yet. Waiting a few seconds avoids it; CI runs once per job and is unaffected. The `vite preview` command was not changed in Batch 2.

**Audit correction.** DOC-7 ("TC-C9 missing a column") was a false positive: every table in the docs was checked by script and has consistent column counts. The row only had a trailing space, now removed.

## 7. Batch 3 (practice quality) run

**Date:** 2026-12-22 · **Raw logs:** [`docs/17_EVIDENCE/batch3/`](../17_EVIDENCE/batch3/)

| Suite | Result | Change vs Batch 2 | Log |
|---|---|---|---|
| Clean install / npm audit | ✅ success / 0 vulnerabilities | — | `00`, `01` |
| ESLint | ✅ 0 problems | — | `02` |
| Vitest | ✅ **392 passed**, 2 skipped (intentional), 0 failed — 11 files | +53: `src/practice/batch3.test.jsx` (31), new per-lesson wrong-key test in `lessons.test.js` (22) | `03` |
| Frontend coverage | Lines **89.39%**, statements 86.80%, functions 88.49%, branches 79.20% | was 87.26% lines | `04` |
| pytest | ✅ **80 passed** | unchanged | `05` |
| Production build | ✅ initial JS 247.1 kB (80.0 kB gzip, unchanged); lesson chunk 392.2 kB (113.7 kB gzip, +8.0 kB) | misconception generators live in the lesson modules | `07` |
| Playwright | ✅ **41 passed**, repeated **41/41** | trace test now reads the random input from the prompt | `08`, `09` |
| Code listings | not re-run (no listing changed) | — | — |

### Defects found by the new tests during Batch 3 development (fixed before completion)

| ID | Defect in the new code | Found by | Fix |
|---|---|---|---|
| D-26 | A queue option read "front element undefined" (used the queue after the removal) | wording-shape test | use the contents before the operation |
| D-27 | When the current step's text occurred twice in a trace, "what happens next" had two answers, and a wrong option could be a real later step | ambiguity test | reject such inputs (the generator retries) |
| D-28 | Traversal options were visits of earlier nodes with shorter output lists, so the right one could be spotted by length | manual review of generated questions | offer only same-length wrong visits for that question |
| D-29 | DFS option said "finishing undefined" (wrong variable) | manual review | per-step-type misconception functions |

### Content corrections (ED-09)

| Where | Before | After |
|---|---|---|
| Heap sort, complexity table | Best case O(n log n) | Best case O(n) when all keys are equal; Θ(n log n) for distinct keys |
| Heap sort, `heap-mcq-3` | "O(n) best case" offered as a *wrong* advantage — but it is true for equal keys, so the item was ambiguous | replaced with "Fewer comparisons on average" (false: heap sort makes more) |

The remaining complexity tables of all 22 lessons and all 19 find-the-error items were reviewed by reading them; no other errors were found. This is a single reviewer's check, not a substitute for a teacher's review.

## 8. Batch 4 (Stage 1 completeness) run

**Date:** 2026-12-22 · **Raw logs:** [`docs/17_EVIDENCE/batch4/`](../17_EVIDENCE/batch4/)

| Suite | Result | Change vs Batch 3 | Log |
|---|---|---|---|
| Clean install / npm audit | ✅ success / 0 vulnerabilities | — | `00`, `01` |
| ESLint | ✅ 0 problems | — | `02` |
| Vitest | ✅ **538 passed**, 2 skipped, 0 failed — 16 files | +146: 4 tracer test files (21), `batch4.test.jsx` (39), lesson integrity and practice tests now cover 30 lessons, complexity-bound test (30) | `03` |
| Frontend coverage | Lines **91.48%**, statements 89.33%, functions 91.13%, branches 81.90% | was 89.39% lines | `04` |
| pytest | ✅ **80 passed** | unchanged | `05` |
| Production build | ✅ initial JS 247.2 kB (80.0 kB gzip, unchanged); **lesson chunk 514.5 kB (148.7 kB gzip, +35.0 kB)** | 8 lessons, 4 views | `07` |
| Playwright | ✅ **51 passed** (+10: `e2e/batch4.spec.js` 4, 6 new a11y pages); 5 full runs: 4 × 51/51, 1 × 50/51 (see below) | — | `08`, `09` |
| Code listings | ✅ **117/117** compile and run (24 new; 6 removed with the 2 converted reading lessons) | — | `10` |

**Intermittent failure.** In one of five full Playwright runs the Batch 1 expired-session test (AU-03) failed; its output was not captured. It then passed 15/15 on its own and in the other full runs. The most likely cause is a race in the test: the page's own "record visit" request could still be in flight when the test cleared the cookies. The test now waits for network idle first (no product code changed), and the following full run passed 51/51. Running Batch 1 with `--repeat-each=5` fails from the third repeat on for a different, expected reason: more than 20 registrations per hour from one IP hit the server's rate limit.

**Visual check.** Screenshots of all eight new visualizations were reviewed (chaining, probing, call stack, backtracking, palindrome, anagram, min-heap, heapify); no layout problems found.

### Defects found while building Batch 4 (fixed before completion)

| ID | Defect in the new work | Found by | Fix |
|---|---|---|---|
| D-30 | A probing distractor invented a key value (7777) | code review | use "holds k — found it" instead |
| D-31 | Two heap find-the-error questions claimed failures that do not happen (`i // 2` never breaks a heap for ≤ 6 values; top-down heapify does not break [3, 2, 1]) | brute-force search over all permutations | replaced with a real crash (one-element `extract_min`) and a verified counter-example ([2, 3, 4, 1]), now tested |
| D-32 | A backtracking distractor claimed "sum = 9 > 10" | generated-question review | removed (the prune branch is never a plausible wrong option) |
| D-33 | Wording test treated quoted letters and the rare "duplicate insert" message as unknown wording | wording test | normalise quoted characters; learn wording from presets too (and add a "duplicate insert" preset) |

## 9. Batch 5 (learning experience) run

**Date:** 2026-12-22 · **Raw logs:** [`docs/17_EVIDENCE/batch5/`](../17_EVIDENCE/batch5/)

| Suite | Result | Change vs Batch 4 | Log |
|---|---|---|---|
| Clean install / npm audit | ✅ success / 0 vulnerabilities | — | `00`, `01` |
| ESLint | ✅ 0 problems | — | `02` |
| Vitest | ✅ **617 passed**, 2 skipped, 0 failed — 17 files | +79: `batch5.test.jsx` (77: prerequisites, worked examples, mastery, predict-mode fairness for all 30 lessons, comparison, fill-in-the-line bank, client–server contract), mastery/`latest` tests in the context suites | `03` |
| Frontend coverage | Lines **91.63 %**, statements 89.27 %, functions 91.02 %, branches 82.70 % | was 91.48 % lines | `04` |
| pytest | ✅ **88 passed** | +8 (`test_batch5.py`: latest answer per question, per user, beyond the 300-attempt window, in sync; migration v3 keeps rows/ids/indexes/counter, keeps the foreign key, documented rollback; `fill-line` answers saved through the API) | `05` |
| Production build | ✅ initial JS 249.7 kB (80.8 kB gzip, +0.8 kB); lessons now in a shared chunk: `lessons` 126.6 kB + `LessonPage` 30.0 kB gzip (156.6 kB to open a lesson, +7.9 kB); `ComparePage` 2.4 kB gzip | — | `07` |
| Playwright | ✅ **63 passed**, twice (+12: `e2e/batch5.spec.js` 10, 2 new accessibility pages) | — | `08`, `09` |
| Code listings | ✅ **117/117** (6 legacy listings reformatted, same output) | — | `10` |
| Fill-in-the-line bank | ✅ rebuilt from scratch: 57 lines for 23 lessons, byte-identical to the committed bank | new | `11` |
| CI workflow | ✅ actionlint: no problems (new step: bank reproducibility) | — | `12` |

**Visual check.** Screenshots of the worked example, predict mode, comparison page, fill-in-the-line question and mastery badge were reviewed. Two layout defects were found and fixed (D-38, D-39 below). After the fix, a browser script checked the worked example of all 30 lessons at 1280 px and 390 px: nothing is cut off.

**Proof that the new tests catch the defects.** With the old markup restored, the comparison-table test fails (the count is hidden behind its bar) and the worked-example clipping test fails on collision handling. With the old id and type list restored, both contract tests fail, and the signed-in E2E save test fails against the old server rule.

### Defects found while building Batch 5 (fixed before completion)

| ID | Defect in the new work | Found by | Fix |
|---|---|---|---|
| D-34 | Predict mode crashed on the stack lesson (a step without an `op` variable) | predict-mode test over all 30 lessons | guard in the stack misconception builder |
| D-35 | Old guest attempts without a question id produced an `"undefined"` question in mastery | unit test | such attempts are skipped when deriving `latest` |
| D-36 | First fill-in-the-line options included implausible or equivalent lines: undefined names, attribute typos, double negations, `not a == b` (same as `a != b`), `-0` | review of generated samples | options that raise `NameError`/`AttributeError`/`UnboundLocalError` are rejected; no `not` on comparisons; no `-0` |
| D-37 | The fill-in-the-line answer was visible when the same line appears twice in a listing (merge sort `a[k] = left[i]`) | unit test | only lines that occur once are used (builder and generator) |
| D-38 | Comparison table: the comparison count was hidden behind its bar | screenshot review | the number is drawn above the bar; E2E checks hit-testing |
| D-40 | **Signed-in students' fill-in-the-line answers were rejected by the server** (400): the API's type list and the database `CHECK` allowed only the 5 old types. They would never have been saved or counted towards mastery. Guests were unaffected, which is why the browser tests (all guest) missed it | review of the database documentation, confirmed by a new API test | migration v3 (table rebuild, tested with rollback); `fill-line` added to the API's list; E2E test as a signed-in student |
| D-41 | The fill-in-the-line question id (`fill:<lesson>`) contained `:`, which the server's id rule rejects | the new API test (after D-40 was fixed) | id is now `<topic>-<subtopic>-fill` (allowed characters, and unique across lessons as the existing uniqueness test requires); a contract test reads the server's id rule and type list and checks every question the app can produce (interactive and reading lessons), and that the API and database allow the same types |
| D-39 | Worked-example snapshots were cut off (collision handling slots 5–6, knapsack's last row) and could not be scrolled | screenshot review, then a browser script over 30 lessons | snapshots are scaled down to fit; E2E checks three lessons |

## 10. Code execution Phase 2 (Python in the browser) run

**Date:** 2026-12-22 · **Raw logs:** [`docs/17_EVIDENCE/phase2/`](../17_EVIDENCE/phase2/)

| Suite | Result | Change vs Batch 5 | Log |
|---|---|---|---|
| Clean install / npm audit | ✅ success / 0 vulnerabilities (with `pyodide@314.0.8`) | +1 runtime dependency | `00`, `01` |
| ESLint | ✅ 0 problems (now also lints `public/runner/`) | — | `02` |
| Vitest | ✅ **662 passed**, 2 skipped — 18 files | +45 (`src/execution/execution.test.jsx`) | `03` |
| Frontend coverage | Lines **91.67 %**, statements 89.20 %, functions 90.30 %, branches 83.29 %; `src/execution` 93.93 % lines (the runner script is covered by the browser tests, not Vitest) | was 91.63 % lines | `04` |
| pytest | ✅ **93 passed** | +5 (`test_execution_assets.py`) | `05` |
| Production build | ✅ initial JS 249.88 kB (80.85 kB gzip, **+0.07 kB**); runner page chunk 13.16 kB (4.94 kB gzip), lazy; Pyodide 13.53 MB raw → 6.43 MB gzip / 5.92 MB Brotli, downloaded only on `/run/python` | — | `07` |
| Playwright (Chromium) | 🟡 **87 tests; 5 full runs: 3 × 87/87, 2 × 86/87.** The failure is the pre-existing Batch 1 AU-02 test (K-59), reproduced on the commit before Phase 2. **All 23 Python execution tests passed in all 5 runs** | +24 (`e2e/python-execution.spec.js` 23, `/run/python` accessibility scan 1) | `08`, `09`–`09d` |
| Code listings | ✅ 117/117 | — | `10` |
| Firefox / Edge / WebKit | ⏳ **not run** (prepared) | — | — |

**How "nothing got out" was measured (SA-1/SA-2):**
- **Detectors:** a separate canary HTTP server, plus the browser's request log with each request's outcome.
- **Positive controls:** both detectors *do* see requests made by the unsandboxed app page.
- **Finding:** Chromium lists some blocked attempts in the request log before blocking them. The test therefore requires every such attempt to have **failed with reason `csp`** and the canary server to have received **0 requests**. It does not assume "no attempt".

### Defects found while building Phase 2 (fixed before completion)

| ID | Defect in the new work | Found by | Fix |
|---|---|---|---|
| P2-D1 | Two quick `run()` calls could both start (the busy check came before an `await`) | unit test | Synchronous busy flag |
| P2-D2 | Output without a final newline (`print(x, end="")`) was lost (stdout not flushed) | e2e | Flush stdout and stderr after every run |
| P2-D3 | After the output limit, text still buffered in Python **leaked into the next run's output** | e2e (checking the run after the flood) | The writer throws once to stop the program, then discards the remainder |
| P2-D4 | Memory stayed allocated after a `MemoryError` (WebAssembly never shrinks) | test review | Runtime restarts after `memory_limit` |
| P2-D5 | A failed runtime download left "Starting Python…" for 90 s (Pyodide does not reject) | e2e | Worker reports start-up errors at once (about 3 s) |
| P2-D6 | Failed state showed the same message twice; stdin box misaligned with its label | screenshot review | Reason replaces the generic message; column alignment |

## 11. K-59 (multi-tab data integrity) run

**Date:** 2026-12-22 · **Raw logs:** [`docs/17_EVIDENCE/k59/`](../17_EVIDENCE/k59/)

| Suite | Result | Change vs Phase 2 | Log |
|---|---|---|---|
| Clean install / npm audit | ✅ / 0 vulnerabilities (+ `fake-indexeddb@6.2.9`, dev only) | +1 dev dependency | `00`, `04` |
| ESLint | ✅ 0 problems | — | `05` |
| Vitest | ✅ **685 passed**, 2 skipped — 19 files | +23 (`k59.test.jsx`); 4 existing tests adapted to asynchronous commits (same assertions, now awaited; "other tab" is a second independent store) | `06` |
| Coverage | Lines **91.94 %** (was 91.67 %) | — | `07` |
| pytest | ✅ 93 passed | — | `08` |
| Build / listings | ✅ / 117/117 | — | `09`, `10` |
| **Reproduction** (pre-fix build `2c9f46c`, same spec) | ❌ **4/4 race scenarios fail**: bookmark lost, completion lost, 77 of 80 answers kept, AU-02 failed in round 3 | — | `01` |
| K-59 spec, fixed build | ✅ **60/60** (6 tests × 10 repeats) | new | `02` |
| AU-02 test | ✅ **80/80** (before: 79/80) | — | `03` |
| Playwright full suite | ✅ **93/93 in 5 of 5 runs** (Phase 2: 2 of 5 runs had a failure) | +6 (`e2e/k59.spec.js`) | `11-run1`…`run5` |

**Sabotage checks (the tests detect the bug, not just pass):**
- A non-atomic store (read in one transaction, write in another) fails 7 unit tests, including every concurrency test.
- With the journal disabled, 2 unit tests fail, and both browser durability tests fail (reload in round 1, tab close in round 3).
- The unit harness's negative control loses updates by design.

### Defects found while building K-59 (fixed before completion)

| ID | Defect in the new work | Found by | Fix |
|---|---|---|---|
| K59-D1 | Changes made just before a reload were lost, because the IndexedDB transaction is aborted on unload (`guest.spec` "persists for guests") | full browser suite | Synchronous per-page write-ahead journal, replayed by the next page; applied-id list prevents double application |
| K59-D2 | Registering right after a guest change could merge data without that change | full browser suite (`account.spec`) | `takeForSync` waits for this page's own changes |
| K59-D3 | An older committed state could briefly replace a newer optimistic one (screen stepping back) | unit test | A commit replaces the screen only when no local change is in flight |
| K59-D4 | Unit race tests stopped overlapping once each tab's changes were queued, so they no longer detected a sabotaged store | sabotage check | Seeded random start times and four tabs; re-verified with the sabotage |
| K59-D5 | Late commits from a previous test leaked into the next test's storage | unit test | Replaced stores become inert; storage cleared before each test |

## 12. K-59 audit run

**Date:** 2026-12-22 · **Raw logs:** [`docs/17_EVIDENCE/k59-audit/`](../17_EVIDENCE/k59-audit/) · **Findings:** [K59_AUDIT_REPORT.md](../reports/K59_AUDIT_REPORT.md)

| Suite | Result | Change vs K-59 | Log |
|---|---|---|---|
| Clean install / npm audit / lint | ✅ / 0 / 0 | — | `00`–`02` |
| Vitest | ✅ **700 passed**, 2 skipped — 20 files | +15 | `03` |
| Coverage | lines **92.09 %** (`guestStore.js` 96.71 %) | was 91.94 % | `04` |
| pytest | ✅ 93 | — | `05` |
| Build / listings | ✅ / 117/117 | — | `06`, `07` |
| Playwright full suite (Chromium) | ✅ **98/98 in 5 of 5 runs** | +5 | `08-run1`…`run5` |
| K-59 + fault-injection specs × 5 | ✅ 50/50 | — | `09` |
| Signed-in two-tab spec × 3 | ✅ 3/3 | new | `10` |
| AU-02 × 80 | ✅ 80/80 | — | `11` |

**Simulated vs real:** the 14 `k59-audit.test.jsx` tests are simulated (jsdom + fake-indexeddb); the 5 `k59-audit.spec.js` / `k59-signed-in.spec.js` tests are real Chromium. Firefox, Edge and Safari: not run.

**Sabotage results:** watermark removed → 2 unit failures; in-order retry removed → 4; snapshot overlay removed → 1 (A7). Earlier, atomicity → 7 and journal → 2 unit + 2 browser.

## 13. Code execution Phase 3 run

**Date:** 2026-12-22 · **Raw logs:** [`docs/17_EVIDENCE/phase3/`](../17_EVIDENCE/phase3/)

| Suite | Result | Change vs K-59 audit | Log |
|---|---|---|---|
| Clean install / npm audit / lint | ✅ / 0 / 0 | — | `00`–`02` |
| Vitest | ✅ **714 passed**, 2 skipped — 21 files | +14 | `03` |
| Coverage | lines 92.07 % | was 92.09 % | `04` |
| pytest | ✅ **205 passed** | +112 | `05` |
| pip-audit | ✅ no known vulnerabilities | new | `06` |
| Build / SA-4 scan / listings | ✅ / ✅ / 117/117 | scan new | `07`–`09` |
| Playwright full suite (Chromium) | ✅ **99/99 in 3 of 3 runs** | +1 | `10-run1`…`run3` |
| Phase 3 backend tests × 3 | ✅ 60/60 each | new | `11` |

**Changed existing tests (no assertion weakened):**
- `test_auth.py::test_health` now expects the new `execution` field;
- three migration tests apply `ROLLBACK_V4` first (newest first) and expect the current schema version instead of a hard-coded 3.

**Defects found by the new tests and fixed:**
- Concurrent start-up migrations failed with "table already exists". Reproduced deterministically; the old code fails the test.
- Switching a new database to WAL mode failed with "database is locked" when another process held a lock.

## 14. Code execution Phase 4 run

**Date:** 2026-12-23 · **Raw logs:** [`docs/17_EVIDENCE/phase4/`](../17_EVIDENCE/phase4/) · **Evaluation:** [PHASE4_PROVIDER_EVALUATION.md](../reports/PHASE4_PROVIDER_EVALUATION.md)

| Suite | Result | Log |
|---|---|---|
| Live conformance, Judge0 (+ mock) | ✅ 78 passed (26 Judge0, 26 mock, 26 fixture compiles) | `01` |
| Listings on Judge0 | ✅ 39/39 C++ and 39/39 Java, byte-identical to local | `02` |
| Access, sandbox, degradation, limits, hosting | see files | `03`–`07` |
| npm audit / lint / pip-audit / build / SA-4 scan / listings | ✅ 0 / 0 / 0 / ✓ / ✓ / 117/117 | `10`, `11`, `14`–`17` |
| Vitest | ✅ 714 passed, 2 skipped | `12` |
| pytest | ✅ **234 passed** (+29: 26 adapter tests, 3 start-up checks) | `13` |
| Playwright (Chromium) | ✅ 99/99 in 2 of 2 runs | `18-run1`, `run2` |

**Changed existing test:** `test_config_defaults_env_and_invalid_values` used `judge0` as an example of an unknown provider. It now uses `hosted-api`; the same check, since `judge0` is now valid.

**Defects found live and fixed:**
- the memory cap unit (256,000 KB vs 262,144);
- SIGXFSZ reported as a runtime error;
- Java listings not named `Main`;
- the compile step limited by the run caps;
- a secrets file with mode 600 unreadable in the containers;
- stopped runs left stored in Judge0.
