# Learning Roadmap

**Goal:** become able to explain, debug and extend every part of this project on your own.
Explaining something to you is not the same as you mastering it. Each level ends with exercises that **prove** understanding: if you can do them without help, you own that part.

## Level 1 — Must understand (week 1–2)

| Concept | Where it appears | Read |
|---|---|---|
| JavaScript: arrays, objects, spread `[...a]`, destructuring, arrow functions, modules | everywhere | `src/engine/trace.js`, `src/algorithms/sorting.js` |
| Shallow vs deep copy | `snapshot()` | `trace.js` and its test |
| React components, props, `useState`, `useEffect`, `useMemo` | Visualizer, usePlayer | `Visualizer.jsx`, `usePlayer.js` |
| React Router: routes, params, `Link`, `useSearchParams` | pages | `App.jsx`, `LessonPage.jsx` |
| The six sorts, linear/binary search, stack, queue, linked list, BST, BFS/DFS, DP basics | lessons | the Learn tab of each lesson |
| Big-O: best/average/worst, space | complexity sections, counters | `ALGORITHMS.md` |
| HTTP: methods, status codes, JSON, cookies | API | `API_REFERENCE.md` |
| Flask routes and blueprints; SQL `SELECT/INSERT/UPDATE/DELETE` with `?` parameters | backend | `auth.py`, `progress.py` |
| Git basics: branch, commit, log, diff | — | `git log --oneline` |

**Exercises (Level 1)**
1. In the bubble sort visualizer, find an input where bubble sort makes exactly 0 swaps and one where it makes 10. Explain why using inversions.
2. Change the default array of selection sort to `[9, 8, 7]` and run `npm test`. Which test (if any) fails? Why not?
3. Add a new preset "Two elements" (`[2, 1]`) to all sorting lessons (hint: `sortingVisual` in `src/lessons/sorting.js`). Run the app and check.
4. With `curl` (see `API_REFERENCE.md`), register, mark a lesson complete, then read `/api/me/state`.
5. Read `traceBinarySearch` and write, in your own words, the loop invariant.

## Level 2 — Should understand (week 3–4)

| Concept | Where |
|---|---|
| Recording vs animating; why step-back needs recorded states | `trace.js`, `usePlayer.js` |
| Regex-based code markers and the shared-key design | `codeMarkers.js` |
| React Context; optimistic updates; derived state vs effects | `ProgressContext.jsx` |
| Race conditions in UIs (D-10, D-12) and how they were found | `TEST_EXECUTION_REPORT.md` §3 |
| Password hashing (salt, scrypt), sessions, cookies (HttpOnly, SameSite, Secure) | `auth.py`, `SECURITY_AUDIT.md` |
| CSRF and why a custom header prevents it | `security.py` |
| Transactions, constraints, foreign keys, upserts, idempotency | `progress.py`, `DATABASE.md` |
| Testing pyramid; oracles; seeded randomness; fake timers | test files |
| Accessibility basics: roles, labels, contrast, keyboard | `e2e/a11y.spec.js`, `ProgressBar.jsx` |

**Exercises (Level 2)**
1. Add the counter `passes` to `traceBubbleSort` and show it in the UI. Update the "exact counters" test accordingly.
2. Write a new practice question for binary search with a `check()` function that verifies its answer using the tracer.
3. In `backend/tests/test_progress.py`, write a test proving that `DELETE /api/me/bookmarks/<key>` by user B cannot delete user A's bookmark.
4. Temporarily remove `INSERT OR IGNORE` from `post_activity` (use a plain upsert). Which test fails? Explain the race it protected against. Restore the code.
5. Make the binary search visualizer accept unsorted input by sorting it automatically, and explain why that would be a *worse* teaching choice.

## Level 3 — Advanced (week 5+)

| Concept | Where |
|---|---|
| Recursive algorithms traced inside recursion (merge/quick sort, DFS, traversals) | `sorting.js`, `graphs.js`, `trees.js` |
| SVG layout of trees and graphs | `TreeSvg.jsx`, `StructureViews.jsx` |
| Code-splitting and bundle analysis | `App.jsx` (`lazy`), `PERFORMANCE_REPORT.md` |
| Schema migrations | `db.py` |
| Rate limiting algorithms (sliding window) and their distributed limits | `security.py` |
| Content Security Policy | `security.py`, `SECURITY_AUDIT.md` |
| End-to-end testing of multi-device scenarios | `e2e/account.spec.js` |

**Exercises (Level 3)**
1. **Add a complete new lesson: Counting Sort** following [MODULES.md §9](../05_MODULE_WISE_DOCUMENTATION/MODULES.md#9-how-to-add-a-new-interactive-lesson). Done = all tests pass, `npm run verify:listings` passes, the lesson appears as Interactive.
2. Add a "Doubly Linked List" lesson. You will need to extend `LinkedListView` to draw `prev` arrows.
3. Add a migration v2 adding `users.last_login_at`, set it on login, show it on the profile page, and test the migration on an existing database.
4. Replace the in-memory rate limiter with a SQLite-backed one so it works across gunicorn workers. Write a test.
5. Implement a simple rule-based "tutor hint": when a student answers a predict-next question wrongly twice, suggest the exact step in the visualizer (deep link with `?tab=visualize`).

## Code-reading exercises

Answer without running the code, then check by running it:
1. `usePlayer`: what happens if the user presses Play while on the last step?
2. `traceQuickSort`: why does `final[lo] = 'sorted'` only run when `lo === hi`?
3. `ProgressContext`: what are the three moments when `localStorage` is written, and when is it **not** written?
4. `auth.load_current_user`: what happens to a session cookie after the user changes their password on another device?
5. `codeMarkers.parseMarkedCode`: what does `x = 1  # a normal comment` produce, and why is that important?

## Self-assessment checklist

- [ ] I can draw the architecture from memory (browser, SPA layers, Flask, SQLite).
- [ ] I can explain why recorded traces enable step-back.
- [ ] I can add a practice question and a preset without help.
- [ ] I can explain the D-12 race condition and its fix.
- [ ] I can explain how a password is stored and checked.
- [ ] I have completed Level 3 exercise 1 (new lesson) on my own.
