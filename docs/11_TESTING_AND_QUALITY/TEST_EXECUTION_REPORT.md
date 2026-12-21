# Test Execution Report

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
