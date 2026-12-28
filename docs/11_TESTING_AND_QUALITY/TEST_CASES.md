# Test Cases

This document lists the **key test cases** in the required format. The complete list of automated tests is in the raw logs: Stage 1 (399 tests: 308 Vitest, 60 pytest, 31 Playwright) under [`docs/17_EVIDENCE/final-run/`](../17_EVIDENCE/final-run/), after Batch 1 (445 tests: 331 Vitest, 75 pytest, 39 Playwright) under [`docs/17_EVIDENCE/batch1/`](../17_EVIDENCE/batch1/), after Batch 2 (462 tests: 341 Vitest, 80 pytest, 41 Playwright) under [`docs/17_EVIDENCE/batch2/`](../17_EVIDENCE/batch2/), and after Batch 3 (515 tests: 394 Vitest, 80 pytest, 41 Playwright) under [`docs/17_EVIDENCE/batch3/`](../17_EVIDENCE/batch3/), after Batch 4 (671 tests: 540 Vitest, 80 pytest, 51 Playwright) under [`docs/17_EVIDENCE/batch4/`](../17_EVIDENCE/batch4/), after Batch 5 (770 tests: 619 Vitest, 88 pytest, 63 Playwright) under [`docs/17_EVIDENCE/batch5/`](../17_EVIDENCE/batch5/), and after Phase 2 of code execution (844 tests: 664 Vitest, 93 pytest, 87 Playwright) under [`docs/17_EVIDENCE/phase2/`](../17_EVIDENCE/phase2/). Sections I–N cover Batches 1–5 and Phase 2; all other sections were re-run green in the Phase 2 run (their Stage 1 counts, e.g. "22 lessons", are historical — the same checks now run on all 30).

Legend: ✅ Pass · ❌ Fail · ⛔ Blocked. **Issue** refers to the defect IDs in the [execution report](TEST_EXECUTION_REPORT.md#3-defects-found-and-fixed-during-stage-1).

## A. Installation and build

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-A1 | Fresh clone installs | No `node_modules` | `npm ci` | Exit 0 | Installed, 0 vulnerabilities | ✅ | final-run/00, 01 | D-01 |
| TC-A2 | Production build | Installed | `npm run build` | `dist/` with split chunks | 4 files, initial JS 76.8 kB gz | ✅ | final-run/08 | D-15 |
| TC-A3 | Lint clean | — | `npm run lint` | 0 problems | 0 problems | ✅ | final-run/02 | — |
| TC-A4 | Backend starts and migrates | Empty DB path | `create_app()` | Schema v1, `/api/health` ok | ok | ✅ | pytest `test_health`, `test_migrations_are_idempotent` | — |

## B. Visualization engine

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-B1 | Step forward/back | Bubble sort, default input | 2× forward, 1× back | Step 3 then step 2; message "Compare a[0]=5 and a[1]=1" | As expected | ✅ | e2e "visualizer: step forward/back…" | — |
| TC-B2 | Code line sync across languages | Bubble sort | Step to a compare step; switch to Python | Highlighted line contains `if a[j] > a[j + 1]:` | As expected | ✅ | same + `CodePanel` unit test | — |
| TC-B3 | Play / pause / speed | Speed 4× | Play 800 ms, pause, wait 600 ms | Step number unchanged after pause | Unchanged | ✅ | e2e; `usePlayer` fake-timer tests | — |
| TC-B4 | Speed change applies mid-run | Playing | setSpeed(4) | Next step after BASE_DELAY/4 | As expected | ✅ | `usePlayer` test | D-05 |
| TC-B5 | Invalid custom input | Bubble sort | `3, x, 1` | Alert `"x" is not a whole number`; no crash | As expected | ✅ | e2e + Visualizer test | — |
| TC-B6 | Valid custom input | Bubble sort | `9 7 8`, jump to end | "Sorted: [7, 8, 9]" | As expected | ✅ | e2e | — |
| TC-B7 | Lesson-specific validation | Binary search | `5, 1, 9` | Alert "needs the array sorted" | As expected | ✅ | e2e + unit | — |
| TC-B8 | Keyboard control | Visualizer focused | →, →, End, Home | Step 3, "Found 42", step 1 | As expected | ✅ | e2e "keyboard shortcuts" | D-11 |
| TC-B9 | Stepping does not scroll the page | Viewport 1366×600, BFS | 40 step clicks | `window.scrollY` stays 0 | 0 | ✅ | e2e regression test | D-14 |
| TC-B10 | Every lesson's visualizer works | All 22 lessons | Open Visualize, jump to end | Non-empty final message, no console errors | As expected | ✅ | e2e "every interactive lesson…" | — |
| TC-B11 | Runaway trace guard | — | >4,000 steps | `TraceLimitError` message | As expected | ✅ | trace unit test | — |

## C. Algorithm correctness

| ID | Objective | Inputs | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| TC-C1 | 6 sorts produce sorted output | 7 edge cases + 200 seeded random arrays each | Equals `Array.sort` result; all marked sorted | As expected | ✅ | `sorting.test.js` |
| TC-C2 | Bubble sort counters exact | 50 random arrays | Equal to a reference implementation | Equal | ✅ | `sorting.test.js` |
| TC-C3 | Binary search ≤ ⌊log₂n⌋+1 comparisons | 300 random sorted arrays | Index = `indexOf`; bound holds | As expected | ✅ | `structures.test.js` |
| TC-C4 | Prefix sum / sliding window | 100 random cases each | Equals brute force | Equal | ✅ | `structures.test.js` |
| TC-C5 | Circular queue = reference queue | 100 random op sequences | Same output and contents | Same | ✅ | `structures.test.js` |
| TC-C6 | BST property after random ops | 60 random trials | `isBst`; inorder = sorted model set | As expected | ✅ | `structures.test.js` |
| TC-C7 | BFS distances = shortest paths | 50 random graphs | Equal to Floyd–Warshall | Equal | ✅ | `structures.test.js` |
| TC-C8 | Knapsack optimum | 60 random instances | Equals brute force over all subsets; chosen items fit | As expected | ✅ | `structures.test.js` |
| TC-C9 | All 99 code listings run | g++/javac/Python (via `npm run verify:listings`) | Exit 0 | 99/99 | ✅ | final-run/10; batch2/10 |
| TC-C10 | Legacy Dijkstra listings agree | C++, Java, Python | Same distances | All print `0->4=10` | ✅ | final-run/10 (D-13) |

## D. Lessons and practice

| ID | Objective | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|
| TC-D1 | 10 learn sections per lesson | 22 lessons | All present, minimum sizes met | As expected | ✅ | lessons.test.js | — |
| TC-D2 | Marker ↔ step ↔ note consistency | 22 lessons × 4 languages | Every step line exists everywhere and has a note | As expected | ✅ | lessons.test.js | — |
| TC-D3 | Practice well-formed | 131 questions | ≥5 per lesson, ≥3 types, valid answers, hints | As expected | ✅ | lessons.test.js | — |
| TC-D4 | Hand-written answers verified | 15 `check()` functions | All true | True | ✅ | lessons.test.js | — |
| TC-D5 | Hint, wrong answer, correct answer, history | Bubble sort practice | Hint shown; "Not quite."; "Correct!"; "1 correct of 2 attempts" | As expected | ✅ | e2e | — |
| TC-D6 | Trace answer grading | `2, 6, 1, 5, 9` | Correct | Correct | ✅ | e2e + `grade` unit tests | — |
| TC-D7 | No crash switching lessons mid-practice | Q2 of bubble sort → 1-question reading lesson | Reading quiz shows "Question 1 of 1" | As expected | ✅ | e2e regression | D-02 |
| TC-D8 | Honest labels | Planned lesson | "Planned lesson." notice; no fake buttons; no Mark complete | As expected | ✅ | e2e + unit | D-06 |

## E. Accounts, progress and persistence

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-E1 | Registration validation | — | Empty form | Field errors for name/email | As expected | ✅ | e2e + pytest | — |
| TC-E2 | Register merges guest progress | Guest completed 1 lesson | Register | Dashboard shows 1/33 | As expected | ✅ | e2e | — |
| TC-E3 | Duplicate email rejected | Account exists | Same email | "This email is already registered." | As expected | ✅ | e2e + pytest (case-insensitive) | — |
| TC-E4 | Generic login failure | — | Wrong password / unknown email | Same 401 message | Identical bodies | ✅ | pytest | — |
| TC-E5 | Login rate limit | — | 11 wrong attempts | 11th → 429 | 429 | ✅ | pytest | — |
| TC-E6 | Cross-device persistence | Device A completes, bookmarks, answers | Login on fresh device B | 2/33, 100% accuracy, bookmark shown, Completed | As expected | ✅ | e2e | — |
| TC-E7 | Completion never downgraded by opening a lesson | Lesson completed | Open lesson while state loads | Still "Completed" | As expected | ✅ | pytest regression + e2e (3 stable runs) | D-12 |
| TC-E8 | Sidebar updates immediately | Guest | Mark complete | ✓ in sidebar without reload | As expected | ✅ | e2e + context test | D-04 |
| TC-E9 | Password change logs out other sessions | Two sessions | Change password | Other session `user: null` | As expected | ✅ | pytest | — |
| TC-E10 | Delete account cascades | Data in all tables | DELETE /auth/account | All tables empty; redirected home | As expected | ✅ | pytest + e2e | D-10 |
| TC-E11 | Profile requires login | Logged out | `/profile` | Redirect to `/login` | As expected | ✅ | e2e | — |
| TC-E12 | Offline/guest mode | API unreachable | Load app | "Offline mode"; lessons work; progress in localStorage | As expected | ✅ | context + pages tests | — |
| TC-E13 | Legacy progress migration | `visualcs_progress` present | Load | Converted to completed | As expected | ✅ | context test | — |

## F. Security (see also [SECURITY_AUDIT.md](SECURITY_AUDIT.md))

| ID | Objective | Inputs | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| TC-F1 | CSRF header required | POST without `X-Requested-With` | 403 | 403 | ✅ | pytest |
| TC-F2 | Non-JSON body rejected | form-encoded POST | 415 | 415 | ✅ | pytest |
| TC-F3 | Protected routes | 8 `/me` routes, no session | 401 | 401 | ✅ | pytest (parametrised) |
| TC-F4 | User isolation | User B reads state | No data from A | Empty | ✅ | pytest |
| TC-F5 | SQL injection as data | `' OR '1'='1`, `O'Brien` | 401 / stored literally | As expected | ✅ | pytest |
| TC-F6 | Lesson-key validation | `../etc/passwd`, `'; DROP…` etc. | 400/404 | As expected | ✅ | pytest |
| TC-F7 | No error detail leakage | Forced exception | Generic 500 message | As expected | ✅ | pytest |
| TC-F8 | Tampered cookie ignored | Forged `vlp_session` | Not logged in | As expected | ✅ | pytest |
| TC-F9 | Secure cookie in production | `VLP_ENV=production` | `Secure; HttpOnly; SameSite=Lax` | As expected | ✅ | pytest + gunicorn check |
| TC-F10 | Markdown cannot inject HTML | `<script>`, `<img onerror>` | Rendered as text | As expected | ✅ | components test |

## G. UI/UX, responsive, accessibility

| ID | Objective | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|
| TC-G1 | No horizontal overflow | 390 px & 820 px, 6 pages | overflow ≤ 1 px | As expected | ✅ | e2e responsive | D-07 |
| TC-G2 | Mobile menu & contents drawer | Phone | Open/close; Esc closes drawer | As expected | ✅ | e2e responsive | — |
| TC-G3 | Accessibility scans | 11 pages, WCAG 2.0/2.1 A+AA | No serious/critical violations | None | ✅ | e2e a11y | D-16 |
| TC-G4 | 404 handling | `/no/such/page`, `/dsa/nope/nothing` | Not-found pages | As expected | ✅ | e2e | D-03 |
| TC-G5 | Browser console clean | All guest E2E tests | No console errors | None | ✅ | e2e `afterEach` check | — |
| TC-G6 | Error boundary | Component throws | Recovery panel, resets on navigation | As expected | ✅ | components test | D-02 |

## I. Data integrity (Batch 1)

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-I1 | Failed save is not shown as saved | Signed in; API returns 503 | Mark complete | "Not saved yet — will retry" + banner; server unchanged | As expected | ✅ | e2e AU-01; unit | AU-01 |
| TC-I2 | Retry delivers the change | as I1 | Server back; Retry now (or 2 s timer) | "Saved to your account"; server has it; outbox empty | As expected | ✅ | e2e AU-01; unit (fake timers) | AU-01 |
| TC-I3 | Unsent change survives reload while offline | as I1 | Reload while still failing | Still "Completed" + "Not saved yet"; sent after recovery | As expected | ✅ | e2e; unit | AU-01, D-24 |
| TC-I4 | Rejected change is rolled back | PUT returns 400 | Mark complete | "The change was undone"; button back to "Mark complete" | As expected | ✅ | e2e; unit | AU-16 |
| TC-I5 | No duplicate after lost response | Server stores, response aborted | Answer, Retry now | Server stats total = 1 | 1 | ✅ | e2e; unit; pytest | AU-16 |
| TC-I6 | Coalescing | Offline | complete → in progress → complete | One PUT after recovery; final state completed | As expected | ✅ | unit | AU-16 |
| TC-I7 | Expired session detected | Cookie cleared | Bookmark | Logged out; banner with "1 unsaved change"; navbar "Log in" | As expected | ✅ | e2e AU-03; unit | AU-03 |
| TC-I8 | Pending change sent after re-login | as I7 | Log in again (same user) | Back on the same page; bookmark on server | As expected | ✅ | e2e; unit | AU-03 |
| TC-I9 | Other users' outbox never sent | Outbox for user 99 | Sign in as user 7 | No request for user 99's change | As expected | ✅ | unit | AU-03 |
| TC-I10 | Two guest tabs | Two tabs | Complete one lesson in each | Both stored; tab 1 sees tab 2's ✓ without reload | As expected | ✅ | e2e AU-02; unit | AU-02 |
| TC-I11 | Statistics beyond 300 | 310 attempts (10 correct) | Open dashboard / practice | "3%", "310 answers", "10/310", "10 correct of 310 attempts" | As expected | ✅ | e2e AU-04; pytest; unit | AU-04 |
| TC-I12 | Migration v1 → v2 | v1 DB with data | Start app | Data kept; `client_id` NULL; indexes created | As expected | ✅ | pytest | — |
| TC-I13 | Migration v2 rollback | v2 DB | Documented rollback SQL | v1 schema; re-migration works | As expected | ✅ | pytest | — |
| TC-I14 | Reset is not optimistic | Server 500 | Reset all progress | Nothing cleared; "Nothing was deleted" | As expected | ✅ | unit | — |
| TC-I15 | Normal path unaffected | Signed in | Complete, bookmark, log out | Saved; no alerts; normal logout is not "expired" | As expected | ✅ | e2e | — |

## J. Portability and hygiene (Batch 2)

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-J1 | Python runner picks the right interpreter | — | platform `win32` / `linux` / `darwin`; `VLP_PYTHON` set | `Scripts\python.exe` on Windows, `bin/python` elsewhere; override wins | As expected | ✅ | `scripts/py.test.js` | AU-13 |
| TC-J2 | E2E database is removed without a shell | DB, `-wal`, `-shm` files exist | `removeDatabase()` twice | All three gone; second call does not fail | As expected | ✅ | `scripts/py.test.js` | AU-13 |
| TC-J3 | `npm run test:backend` through the new runner | venv present / missing | normal, `-k health`, bad `VLP_PYTHON`, venv renamed | 80 pass / 1 selected / clear error / setup instructions, exit 1 | As expected | ✅ | batch2/05 | AU-13 |
| TC-J4 | E2E API server through the new runner | junk file at `test-results/e2e.sqlite3` | `node scripts/py.mjs e2e-server` | Fresh DB, `/api/health` ok | `{"database":"ok","status":"ok"}` | ✅ | Playwright runs | AU-13 |
| TC-J5 | Listings through the new runner | g++, javac installed | `npm run verify:listings` | 99/99 | 99 passed | ✅ | batch2/10 | AU-13 |
| TC-J6 | Drawer is a modal dialog (unit) | Lesson page | open, Tab/Shift+Tab, Escape, backdrop, close, choose lesson | Focus in; wraps; page `inert`; focus returns; nothing left inert | As expected | ✅ | `src/components/batch2.test.jsx` | AU-05 |
| TC-J7 | Drawer focus in a real browser | 390×844 phone | 25 Tabs closed; 60 Tabs + 20 Shift+Tabs open; Escape; widen to 1280 px | Closed drawer never focused; open drawer never left; script cannot focus page behind; focus back on Contents; widening closes it | As expected (fails on the Stage 1 code: "Tab 1 reached the hidden drawer") | ✅ | e2e `batch2.spec.js` | AU-05 |
| TC-J8 | Rate-limiter memory released | fake clock | 50,000 keys, then 901 s | 50,000 → 1 key after the sweep | As expected | ✅ | `test_batch2.py` | AU-06 |
| TC-J9 | Limiting still correct | fake clock | still-limited key across a sweep; LRU cap 100; sliding window | Busy key still 429; hot key not evicted; window slides | As expected | ✅ | `test_batch2.py` | AU-06 |
| TC-J10 | Guest reset | Guest with progress, 2 tabs | Cancel, then confirm | Cancel keeps data; confirm clears it in both tabs and after reload; button disabled when empty | As expected | ✅ | `batch2.test.jsx`, e2e | AU-12 |
| TC-J11 | CI workflow is valid | — | `actionlint .github/workflows/ci.yml` | No problems | No problems | ✅ | batch2/11 | AU-14 |
| TC-J12 | CI workflow runs on GitHub (Linux/Windows/macOS) | Branch pushed | push / PR | All jobs green | — | ⛔ Blocked | — | Needs push approval |

## K. Practice quality (Batch 3)

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-K1 | Same seed → same session | — | every lesson, seed 7 twice | Identical prompts and answers | As expected | ✅ | `src/practice/batch3.test.jsx` | ED-01 |
| TC-K2 | Retakes differ | — | 41 generated questions × 10 seeds | ≥ 8 distinct prompts each (fib-trace-1: ≥ 4) | As expected | ✅ | same | ED-01 |
| TC-K3 | Random inputs are really used | — | 60 seeds | ≥ 95% of sessions use a random (not authored) input, per question | As expected | ✅ | same | ED-01 |
| TC-K4 | Attempt history stays meaningful | — | 15 seeds | Same ids, types and count in every session | As expected | ✅ | same | ED-01 |
| TC-K5 | Generated answers are right | — | 19 tracing questions × 60 seeds | Equal to INDEPENDENT reference implementations written in the test (bubble pass, Lomuto, heapify, BFS/DFS, brute-force knapsack, …) | As expected | ✅ | same | ED-01 |
| TC-K6 | Predict-next answer is the real next step | — | 22 × 60 sessions | The marked option follows the quoted step in the trace | As expected | ✅ | same | ED-02 |
| TC-K7 | No unfair or ambiguous wrong options | — | 22 × 60 sessions | Never the opening/closing narration, the current step or a real later step; options distinct; ≥ 3 options | As expected | ✅ | same | ED-02 |
| TC-K8 | Wording gives nothing away | — | 22 × 60 sessions | Every option matches the shape of a real step message (numbers, brackets and lists normalised) | As expected | ✅ | same | ED-02 |
| TC-K9 | Misconceptions are actually used | — | 22 × 60 sessions | > 80% have 4 options and > 80% include a misconception option | As expected | ✅ | same | ED-02 |
| TC-K10 | Lesson-specific hints | — | predict-next questions | Hint contains the lesson's note for a code line; never the old generic hint | As expected | ✅ | same | ED-03 |
| TC-K11 | Option shuffling | — | bubble sort, 20 seeds | Concept options vary; find-the-error keeps code order; numbers ascending; the correct text stays correct | As expected | ✅ | same | ED-01 |
| TC-K12 | "Practise again" is a new session | Component | answer, finish, restart | New trace input; note "new inputs and a new answer order" | As expected | ✅ | same | ED-01 |
| TC-K13 | Answer checks catch a wrong key | — | every question with `check(q)`, 3 seeds | true for the real key after shuffling; false for a shifted key | As expected | ✅ | `src/lessons/lessons.test.js` | ED-08 |
| TC-K14 | Heap sort complexity | — | all-equal keys n = 8…64; distinct keys | ≤ 3n comparisons for equal keys; super-linear for distinct; lesson says best case O(n) | As expected | ✅ | `batch3.test.jsx` | ED-09 |
| TC-K15 | Practice in a real browser | Built app | answer a random trace question wrong then right | "Expected: …" equals a bubble pass computed in the test; correct answer accepted | As expected | ✅ | `e2e/guest.spec.js` | ED-01 |

## L. Stage 1 completeness (Batch 4)

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-L1 | Complexity bound never contradicted | — | 30 lessons × (defaults + presets + 25 random inputs) | measured counter op limit holds (e.g. selection sort comparisons = n(n−1)/2) | As expected | ✅ | `lessons.test.js` | AU-08 |
| TC-L2 | Strip rendered | Component | every lesson's defaults | "This input: …" text matches `describeRun` | As expected | ✅ | `batch4.test.jsx` | AU-08 |
| TC-L3 | Strip in a real browser updates with the input | Built app | selection sort default, then 4, 3, 2, 1 | 10 = n(n−1)/2 = 10 → 6 = … = 6 | As expected | ✅ | `e2e/batch4.spec.js` | AU-08 |
| TC-L4 | Chaining correct | — | 300 random op sequences | Keys equal a `Set`; each key in bucket k mod m; search results equal | As expected | ✅ | `hashing.test.js` | AU-07 |
| TC-L5 | Linear probing correct | — | 300 random op sequences | Set equality; no empty slot on any key's probe path; tombstones keep later keys reachable; full table reported | As expected | ✅ | `hashing.test.js` | AU-07 |
| TC-L6 | Factorial / call stack | — | n = 0…8; missing base case | n!, max(1, n) calls and frames; overflow at the demo limit | As expected | ✅ | `recursion.test.js` | AU-07 |
| TC-L7 | Subset-sum backtracking | — | 300 random cases | Solutions equal brute force; calls ≤ 2ⁿ⁺¹ − 1; path restored | As expected | ✅ | `recursion.test.js` | AU-07 |
| TC-L8 | Palindrome | — | 500 random strings; sentences in clean mode | Equals "is its own reverse"; ≤ ⌊n/2⌋ comparisons | As expected | ✅ | `strings.test.js` | AU-07 |
| TC-L9 | Frequency / anagram | — | 200 strings; 500 pairs | Counts equal a reference; anagram iff sorted letters equal | As expected | ✅ | `strings.test.js` | AU-07 |
| TC-L10 | Min-heap / heapify | — | 300 random op sequences; 300 arrays × 2 methods | Heap property after each operation; extraction order sorted; bottom-up ≤ n swaps, ≤ 2n comparisons | As expected | ✅ | `heaps.test.js` | AU-07 |
| TC-L11 | Find-the-error examples are real | — | top-down heapify on [2, 3, 4, 1] | Produces [2, 1, 4, 3], not a heap | As expected | ✅ | `heaps.test.js` | AU-07 |
| TC-L12 | New lessons work in the app | Component and browser | 8 new lessons | Title, 3 tabs, controls, strip; step forward/back changes and restores the message; practice opens | As expected | ✅ | `batch4.test.jsx`, `e2e/batch4.spec.js` | AU-07 |
| TC-L13 | New listings compile and run | g++, javac, Python | 24 new listings | Exit 0, same results across languages | 117/117 | ✅ | batch4/10 | AU-07 |
| TC-L14 | Accessibility of the new views | Built app | 6 new pages | No serious/critical axe violations | As expected | ✅ | `e2e/a11y.spec.js` | AU-07 |

## M. Learning experience (Batch 5)

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-M1 | Prerequisite links are valid | — | all 30 lessons | every link is a real lesson; no cycles; every lesson linked | As expected | ✅ | `batch5.test.jsx` | ED-07 |
| TC-M2 | Worked example comes from the real trace | Component | all 30 lessons | 4 snapshots whose messages equal the trace's steps | As expected | ✅ | `batch5.test.jsx`, `e2e/batch5.spec.js` | ED-07 |
| TC-M3 | Worked example never cut off | Built app | collision handling, prefix sum, knapsack (all 30 checked by script at 1280/390 px) | view fits inside its card | As expected | ✅ | `e2e/batch5.spec.js` | ED-07 |
| TC-M4 | Mastery uses the latest answer per question | API | answer wrong then right (and the reverse), other user, > 300 attempts | `latest` holds the newest answer, per user, beyond the window | As expected | ✅ | `test_batch5.py` | ED-04 |
| TC-M5 | Mastery shown separately | Component | 80 % − 1 and 80 % correct | header "Mastery c/t" then "Mastered"; summary offers "Mark lesson complete"; dashboard counts mastered separately | As expected | ✅ | `batch5.test.jsx` | ED-04 |
| TC-M6 | `QUESTION_COUNTS` is correct | — | every lesson | equals the real number of questions | As expected | ✅ | `batch5.test.jsx` | ED-04 |
| TC-M7 | Predict mode is fair | — | default run of all 30 lessons | exactly one option equals the real next step; no option is a real current or later step; wording matches the tracer | As expected | ✅ | `batch5.test.jsx` | ED-06 |
| TC-M8 | Predict mode in the browser | Built app | bubble sort | Play disabled; question shown; score updates; Continue steps on | As expected | ✅ | `e2e/batch5.spec.js` | ED-06 |
| TC-M9 | Comparison in lockstep | Component and browser | two sorts, presets | both panels on the same step; table counts equal each tracer's counters; "fewest" correct | As expected | ✅ | `batch5.test.jsx`, `e2e/batch5.spec.js` | ED-05 |
| TC-M10 | Fill-in-the-line bank is real | Python 3 | rebuild from scratch | every wrong option changes the program's output (or crashes/hangs); bank identical to the committed one | 57 lines, identical | ✅ | batch5/11 | AU-09 |
| TC-M11 | Bank matches the code | — | all bank entries | the line still exists at that index, once, with a line note | As expected | ✅ | `batch5.test.jsx` | AU-09 |
| TC-M12 | Fill-in-the-line question | — | 15 seeds × 30 lessons | the real line is the answer; it is hidden in the code shown; ≥ 3 distinct options | As expected | ✅ | `batch5.test.jsx` | AU-09 |
| TC-M13 | Reading lessons improved | g++, javac, Python | 9 reading lessons | ≥ 3 questions each; reformatted listings compile and print the same | 117/117 | ✅ | batch5/10, `e2e/batch5.spec.js` | ED-10 |
| TC-M15 | Migration v3 is safe | pytest | a v2 database with all 5 old types, a deleted highest id | rows and ids identical; indexes present; counter not reused; FK cascade works; integrity checks pass; unknown type rejected; rollback to v2 and re-apply work | As expected | ✅ | `test_batch5.py` | AU-09 |
| TC-M16 | Fill-in-the-line answers reach the server | API and built app with Flask | signed-in student answers `sorting-bubble-sort-fill` | 201; `stats.latest` holds it; no "not saved" | As expected | ✅ | `test_batch5.py`, `e2e/batch5.spec.js` | AU-09 |
| TC-M17 | Client and server agree on questions | — | every question of 30 lessons × 5 seeds, every reading-lesson quiz | ids match `QUESTION_ID_RE`, types in `QUESTION_TYPES`; API and DB type lists equal | As expected | ✅ | `batch5.test.jsx` | AU-09 |
| TC-M14 | Accessibility of new pages | Built app | `/compare`, a Learn tab with a worked example | no serious/critical axe violations | As expected | ✅ | `e2e/a11y.spec.js` | ED-05, ED-07 |

## N. Python execution in the browser (Phase 2)

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-N1 | Runtime is self-hosted | Built app | open `/run/python` | every Pyodide request is to `/pyodide/314.0.8/` on the app's server; no CDN | As expected | ✅ | e2e | AU-09 |
| TC-N2 | stdin and exact output | Ready | `input()` ×2, `sys.stdin.read()`, `print(…, end="")` | `sum 42\n'x y\nlast'` exactly | As expected | ✅ | e2e | AU-09 |
| TC-N3 | Syntax error | Ready | `def f(:` on line 2 | `compile_error`, line 2 shown, no stdout | As expected | ✅ | e2e | AU-09 |
| TC-N4 | Runtime error | Ready | `1/0` inside a function | `runtime_error`, stdout kept, traceback only `main.py` frames, exit code 1 | As expected | ✅ | e2e | AU-09 |
| TC-N5 | Empty output, exit codes | Ready | `x = 1`; `sys.exit(3)`; `sys.exit(0)` | "(no output)"; exit code 3; ok | As expected | ✅ | e2e | AU-09 |
| TC-N6 | Output limit stops the program, nothing leaks | Ready | infinite `print`; same inside `try/except` | `output_limit`, ≤ 65,536 chars, stopped in < 8 s; next run prints only its own output | As expected | ✅ | e2e | AU-09 |
| TC-N7 | Memory exhaustion | Ready | grow 100 MB `bytearray`s | `memory_limit`, `MemoryError`; runtime restarts and works | As expected | ✅ | e2e | AU-09 |
| TC-N8 | Time limit | Ready | `while True: pass` | `timeout` after about 10 s, then a fresh runtime works | 9.5–16 s window met | ✅ | e2e | AU-09 |
| TC-N9 | Stop | Running | click Stop | `cancelled`; next run works | As expected | ✅ | e2e | AU-09 |
| TC-N10 | Globals do not leak between runs | Ready | `secret = 42`, then check | `False` | As expected | ✅ | e2e | AU-09 |
| TC-N11 | Served headers (dev/preview and Flask) | Built app; Flask with `VLP_FRONTEND_DIST` | `/runner/python.html`, `/pyodide/…/pyodide.asm.wasm` | runner CSP + `SAMEORIGIN`; `application/wasm`, `br`, immutable, CORS `*`; the rest of the app still `DENY` | As expected | ✅ | e2e + pytest | AU-09 |
| TC-N12 | **SA-1** authenticated API unusable | Signed-in user; control call from the app = 200 | XHR (+credentials, CSRF header) and fetch from Python | XHRs `BLOCKED`; every logged attempt `failed: csp`; none completed | As expected | ✅ | e2e | SA-1 |
| TC-N13 | **SA-1** no cookies, storage, DOM, eval | Ready | probes from Python and from the runner page itself | origin `null`; all `BLOCKED` / `SecurityError`; `window.open` → `null`; BroadcastChannel not received | As expected | ✅ | e2e | SA-1 |
| TC-N14 | **SA-2** no network channel | Canary server; positive controls seen | 10 channels from Python, 16 from the runner page | canary: 0 requests; attempts `failed: csp`; CSP violations reported | As expected | ✅ | e2e | SA-2 |
| TC-N15 | **SA-3** forged messages ignored | A real run in progress | forged `done` from Python; correct-runId forgery from the app window and another frame; wrong runId, extra key, oversize and unknown type from the runner; foreign frame starting a run | real output only; injected run never started | As expected | ✅ | e2e + 17 unit cases | SA-3 |
| TC-N16 | Download failure | `pyodide.asm.wasm` blocked | open page, then Retry | "Python could not start: …" in about 3 s; Run disabled; Retry → ready; lessons still load | As expected | ✅ | e2e | AU-09 |
| TC-N17 | Unsupported browser | Worker removed in the runner | open page | "unsupported" with the reason, Run disabled, no Pyodide download, no fallback | As expected | ✅ | e2e + unit | AU-09 |
| TC-N18 | Phone layout and accessibility | 390 px; axe | open, run | no horizontal overflow; runs; no serious/critical violations | As expected | ✅ | e2e | AU-09 |
| TC-N19 | Other browsers | Firefox, Edge, WebKit installed | `VLP_BROWSERS=…` | same 23 tests pass | **Not run** | ⏳ | — | K-50 |

## O. Multi-tab data integrity (K-59)

| ID | Objective | Preconditions | Inputs | Expected | Actual | Result | Evidence | Issue |
|---|---|---|---|---|---|---|---|---|
| TC-O1 | Reproduce the original race | Pre-fix build `2c9f46c`; two real tabs | `e2e/k59.spec.js` | Losses occur | All 4 race scenarios fail: bookmark lost, completion lost, **77 of 80 answers**, AU-02 round 3 | ✅ reproduced | k59/01 | K-59 |
| TC-O2 | Rapid simultaneous bookmarks | Fixed build; two tabs | 51 toggles each, different lessons, ×3 rounds | both bookmarked | As expected (10 repeats) | ✅ | k59/02 | K-59 |
| TC-O3 | Rapid simultaneous completions | Fixed build | 31 toggles each ×3 | both completed | As expected (10 repeats) | ✅ | k59/02 | K-59 |
| TC-O4 | Simultaneous practice answers | Fixed build | ~40 answers per tab ×3 | stats total = answers; per lesson exact | As expected (10 repeats) | ✅ | k59/02 | K-59 |
| TC-O5 | Original AU-02 | Fixed build | one completion per tab, ×15; ×80 in `batch1.spec.js` | both kept; third tab shows both | 150/150 and 80/80 | ✅ | k59/02, 03 | AU-02 |
| TC-O6 | Change then immediate reload | Fixed build | bookmark + reload in the same task ×10 | kept | As expected; **fails with the journal disabled** | ✅ | k59/02 | K-59 |
| TC-O7 | Change then immediate tab close | Fixed build | complete + close ×10; open a new tab | kept and shown | As expected; **fails with the journal disabled** | ✅ | k59/02 | K-59 |
| TC-O8 | Atomic under overlap (unit) | fake-indexeddb | 2–4 "tabs", seeded random start times | nothing lost; serial result for reset | As expected; **7 tests fail with atomicity sabotaged** | ✅ | `k59.test.jsx` | K-59 |
| TC-O9 | Replay at most once | crash between commit and journal clean-up | replayed journal | counted once | As expected | ✅ | `k59.test.jsx` | K-59 |
| TC-O10 | No racy fallback | no IndexedDB | Web Locks / none | single writer with "other tab" notice / memory with "unsupported" notice | As expected | ✅ | `k59.test.jsx` | K-59 |
| TC-O11 | Outbox keeps every unsent change | two tabs enqueue at once | 2 × 30 ops interleaved; old array format | all 60 kept in order; migration idempotent | As expected | ✅ | `k59.test.jsx` | K-59 |
| TC-O12 | Other browsers | Firefox, Edge, WebKit | `VLP_BROWSERS=…` | same | **Not run** | ⏳ | — | K-60 |
| TC-O13 | Replay after >1,000 later changes (sim.) | crash between commit and clean-up | toggle, then 1,100 changes, then replay | toggle not re-applied | As expected; fails without the watermark | ✅ | `k59-audit.test.jsx` | A1 |
| TC-O14 | Aborted transactions (sim. + real) | 2–3 writes aborted | complete, then another change | "not saved" shown, retried in order, then saved; survives reload | As expected | ✅ | `k59-audit.test.jsx`, `k59-audit.spec.js` E1 | A2 |
| TC-O15 | Reload while commits fail (real) | all writes fail, then storage recovers | complete, reload | replayed and saved | As expected | ✅ | E2 | A2 |
| TC-O16 | No IndexedDB / no Web Locks (real) | APIs removed before load | two tabs; one tab | single writer + "another tab" notice, saved on takeover / "no safe way" notice, nothing stored | As expected | ✅ | E3, E4 | A2 |
| TC-O17 | Two signed-in tabs (sim. with delays) | shared outbox; delayed network | complete → (other tab flushes) → un-complete | each change sent once, server = last action; without locks the stale re-send occurs (negative control) | As expected | ✅ | `k59-audit.test.jsx` | O1 |
| TC-O18 | Change before the login check finishes (sim.) | slow `/auth/me`, failing commit | complete, then auth resolves | change stays on screen, then saved | As expected; fails without the overlay | ✅ | `k59-audit.test.jsx` | A7 |
| TC-O19 | Sign-in with failing guest storage (sim.) | every commit fails | merge | completes < 2 s, includes pending change | As expected | ✅ | `k59-audit.test.jsx` | A8 |

## P. Server execution foundation (Phase 3)

| ID | Objective | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| TC-P1 | No-provider mode | default config | C++/Java `not_configured`; `POST /runs` 503 `execution_not_configured`; app works | As expected (pytest + e2e) | ✅ | `test_no_provider_mode`, `execution-server.spec.js` |
| TC-P2 | Run with mock | hello fixture | 200, normalised result, row has no content | As expected | ✅ | `test_run_returns_…` |
| TC-P3 | Auth/ownership/CSRF (SA-9) | guest; other user; no header; form body | 401; 404; 403; 415 | As expected | ✅ | `test_authentication_ownership_and_csrf` |
| TC-P4 | Validation (SA-10) | 10 invalid payloads + lone surrogate | 400 with field | As expected | ✅ | `test_input_validation`, `test_invalid_unicode…` |
| TC-P5 | Quotas | per minute; in flight; global; queue; bounded wait | 429 / 429 / 503 / queued OK / 503 | As expected | ✅ | 5 tests |
| TC-P6 | Cross-process (SA-8) | 12 parallel runs over 2 processes, quota 5 | exactly 5 accepted; memory control → 10 | As expected | ✅ | `test_execution_processes.py` |
| TC-P7 | Cancel | running; queued; slot kept while cancelling | cancelled; cancelled; 429 | As expected | ✅ | 3 tests |
| TC-P8 | Degradation (SA-11, SA-13) | engine refused/slow/500/busy/invalid JSON; breaker | 503 + Retry-After; no URL/token/source in response or log | As expected | ✅ | 7 tests |
| TC-P9 | Retention and migration (SA-12) | schema; purge; account deletion; v3→v4→v3→v4 | no content columns; 24 h; cascade; data identical | As expected | ✅ | 4 tests |
| TC-P10 | Concurrent migrations | 4 migrations held behind a write lock | all succeed | As expected; old code fails ("table users already exists") | ✅ | `test_migrations_are_safe…` |
| TC-P11 | Conformance (mock) | 13 cases × 2 languages | expectations met (plumbing only) | 26/26 | ✅ | `test_conformance.py` |
| TC-P12 | Live conformance (SA-7) | real engine | — | **Not run** (Phase 4) | ⏳ | — |
| TC-P13 | SA-4 / SA-5 / SA-14 | build scan; AST scan; audits | no findings | As expected | ✅ | `08-scan-dist.txt`, pytest, `06-pip-audit.txt` |

## Q. Execution engines (Phase 4)

| ID | Objective | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| TC-Q1 | Live conformance, Judge0 | 26/26 | 26/26 | ✅ | `phase4/01` |
| TC-Q2 | 39 C++ + 39 Java listings on Judge0, byte-identical to local | 78/78 | 78/78 | ✅ | `phase4/02` |
| TC-Q3 | Engine only reachable from Flask (SA-6) | 127.0.0.1 only; db/redis/worker isolated | As expected | ✅ | `phase4/03` |
| TC-Q4 | Sandbox probes | no secrets, no host files, own PIDs only | As expected (`/etc/passwd` of the image readable) | ✅ | `phase4/04` |
| TC-Q5 | Engine down/up through VLP | 503 + Retry-After, breaker, recovery, progress unaffected | As expected | ✅ | `phase4/05` |
| TC-Q6 | Retention on Judge0 | 0 submissions left | 1 left (stopped run) → fixed by clean-up → 0 | ✅ | report |
| TC-Q7 | Piston live | — | **Not run**: needs cgroup v2; image blocked | ⏳ | `phase4/00` |
| TC-Q8 | Engines on Windows (Docker Desktop/WSL2/VM) | — | **Not run** | ⏳ | — |

## H. Blocked / not executed

| ID | Objective | Status | Reason |
|---|---|---|---|
| TC-H1 | "Run" button with Piston | ⛔ | Requires a self-hosted Piston server. The public API returns 401. |
| TC-H2 | Firefox / Safari | ⛔ | Browsers not installed in this environment |
| TC-H3 | Load test with many concurrent users | ⛔ | No load-testing infrastructure; single-machine latency only |
