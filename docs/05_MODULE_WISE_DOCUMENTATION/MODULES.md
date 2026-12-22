# Module-wise Documentation

For each module: **what problem it solves · why it is needed · how it works inside · files · interactions · programming and CS concepts · what happens if it fails · how you could build something similar yourself.**

Read in this order. Each module builds on the previous ones.

1. [Trace recorder](#1-trace-recorder-srcenginetracejs)
2. [Algorithms / tracers](#2-algorithms--tracers-srcalgorithms)
3. [Code markers and CodePanel](#3-code-markers-and-codepanel)
4. [Player hook](#4-player-hook-srcengineuseplayerjs)
5. [Inputs and fields](#5-inputs-and-fields)
6. [Views](#6-views-srcengineviews)
7. [Visualizer](#7-visualizer-srcenginevisualizerjsx)
8. [Lesson definitions](#8-lesson-definitions-srclessons)
9. [How to add a new interactive lesson](#9-how-to-add-a-new-interactive-lesson)
10. [Practice engine](#10-practice-engine-srcpractice)
11. [Catalogue](#11-catalogue-srcdata)
12. [Auth and progress state](#12-auth-and-progress-state-srccontext)
13. [API client](#13-api-client-srcapiclientjs)
14. [Pages, layout and error handling](#14-pages-layout-and-error-handling)
15. [Backend: app factory and database](#15-backend-app-factory-and-database)
16. [Backend: authentication](#16-backend-authentication-backendappauthpy)
17. [Backend: progress API](#17-backend-progress-api-backendappprogresspy)
18. [Backend: security and validation](#18-backend-security-and-validation)
19. [Test infrastructure](#19-test-infrastructure)

---

## 1. Trace recorder (`src/engine/trace.js`)

**Problem.** A visualization must show exactly what the algorithm did, and allow going *backwards*.
**Why.** If the algorithm animates itself (sleep → draw → sleep), the past is lost. You cannot step back, and the picture can drift from the code.
**Inside.** `createTrace(counters)` returns an object with `step({line, message, vars, state})`, which pushes a **deep copy** (`snapshot`) of the state into an array, plus a copy of the counters. `count(name)` increments a counter. After 4,000 steps it throws `TraceLimitError`.
**Concepts.** Immutability / snapshots, the *command recording* pattern, deep vs shallow copy (`[...arr]` copies one level only; `snapshot` copies all levels).
**If it fails.** Without deep copies, every recorded step would show the *final* array (all steps share one reference). The test `snapshots state so later mutation does not change recorded steps` guards this.
**Build it yourself.** In any language, keep a `List<Step>` and store `copy(state)` at each interesting point. The player is then just an index into the list.

## 2. Algorithms / tracers (`src/algorithms/`)

| File | Tracers |
|---|---|
| `sorting.js` | `traceBubbleSort`, `traceSelectionSort`, `traceInsertionSort`, `traceMergeSort`, `traceQuickSort` (Lomuto), `traceHeapSort` |
| `searching.js` | `traceLinearSearch`, `traceBinarySearch`, `traceBuildPrefix` (prefix sums + one query), `traceSlidingWindow` |
| `stackQueue.js` | `traceStackOps` (fixed capacity, overflow/underflow), `traceBalanced`, `traceQueueOps`, `traceCircularQueue` |
| `linkedList.js` | `traceLinkedListOps` (insertHead/insertTail/search/delete), `traceReverse`, `listValues` |
| `trees.js` | `buildBst`, `traceBstOps` (search/insert/delete with successor), `traceTraversal` (in/pre/post/level order), `isBst`, `inorderValues` |
| `graphs.js` | `traceBfs`, `traceDfs`, `adjacency`, `graphSize` |
| `dp.js` | `traceFibonacci` (memo or tabulation), `traceKnapsack` (table + traceback), `naiveCalls` |

**Problem.** Run the real algorithm and narrate it.
**Inside.** Each tracer copies its input (never mutates the caller's data), runs the textbook algorithm, and calls `t.step(...)` at each comparison, swap, write or decision. The `line` key ties the step to the code. `message` explains *what happened and why* (e.g. "34 > 25, so they are out of order").
**Concepts.** The algorithms themselves (see [ALGORITHMS.md](../08_ALGORITHMS_AND_CORE_CONCEPTS/ALGORITHMS.md)), pure functions, loop invariants, recursion (merge/quick sort, DFS and traversals record steps inside the recursive calls).
**If it fails.** A wrong tracer shows a wrong lesson, which is the worst possible failure for an educational tool. That is why tests compare every tracer with an **independent oracle** (built-in sort, brute force, Floyd–Warshall, reference implementations) on hundreds of seeded random inputs.
**Build it yourself.** Write the algorithm normally first and test it. Then add `t.step()` calls without changing the logic, and check the final state still equals the plain algorithm's output.

## 3. Code markers and CodePanel

Files: `src/engine/codeMarkers.js`, `src/engine/CodePanel.jsx`.

**Problem.** Highlight "the line that is running" in four languages at once.
**Inside.** Code listings end lines with `//@compare` or `#@compare`. `parseMarkedCode` uses a regex to strip the marker and record `lineMap = { compare: [6] }`. `CodePanel` renders each line; lines whose number is in `lineMap[activeLine]` get `is-active` and `aria-current="step"`. `lineNotes[activeLine]` explains the line. The panel scrolls **only its own box** to keep the line visible (D-14).
**Concepts.** Regular expressions, a *shared vocabulary* (marker keys) between data and UI, accessibility (`aria-current`).
**If it fails.** If a step's `line` has no marker, nothing is highlighted. The lesson-integrity test fails the build in that case.
**Build it yourself.** Any "annotated source" feature (e.g. a debugger UI) can use the same trick: annotate in comments, parse once, look up by key.

## 4. Player hook (`src/engine/usePlayer.js`)

**Problem.** Play/pause/step/reset/speed over a list of steps.
**Inside.** State: `index`, `playing`, `speed`. A single `useEffect` schedules one `setTimeout(BASE_DELAY / speed)` while playing, and it is rescheduled whenever `index` or `speed` changes, so speed changes apply immediately. When the trace changes (new input), state resets **during render** (React's "adjust state when props change" pattern). `isPlaying` is derived (`playing && index < total - 1`), so playback stops itself at the end.
**Concepts.** React hooks, effects and cleanup (`clearTimeout`), derived state, finite-state machines.
**If it fails.** Stale closures (the original prototype's bug D-05) or timers that never get cleared (leaks). Fake-timer tests cover play, pause, speed and end behaviour.
**Build it yourself.** A media player, slideshow or step-through debugger is the same index-and-timer machine.

## 5. Inputs and fields

Files: `src/engine/inputs.js`, `src/engine/fields.js`.

**Problem.** Students type anything. The app must reject bad input helpfully and never crash.
**Inside.** Parsers (`parseIntList`, `parseInteger`, `parseOps`, `parseEdges`, `parseText`) return `{value}` or `{error}`; they never throw. `fields.js` wraps them into field descriptors with `parse` and `format` (format turns a value back into text for presets and Random). Lessons can add a `validate(input)` rule (binary search: must be sorted; knapsack: weights and values must have the same length). `seededRandom` (mulberry32) gives reproducible randomness for tests.
**Concepts.** Parsing and validation, the "parse, don't validate" idea (convert text to typed values once), result types instead of exceptions.
**If it fails.** Invalid input reaches a tracer. The integrity tests round-trip every default, preset and random input through `format → parse → validate`.

## 6. Views (`src/engine/views/`)

| View | Used by | Draws |
|---|---|---|
| `ArrayView` | sorting, searching, prefix sum, sliding window | bars or boxes, marks, pointers, dimmed range, extra rows |
| `HeapView` + `TreeSvg.layoutHeap` | heap sort | array and the heap tree it represents |
| `StackView`, `BracketView` | stack lessons | stack column with capacity slots; input tape + stack |
| `QueueView`, `CircularQueueView` | queue lessons | front/rear pointers; ring buffer with wrap-around |
| `LinkedListView` | linked lists | SVG nodes; arrows follow each node's real `next` (forward, backward or skipping) |
| `BstView` + `TreeSvg.layoutLinkedTree` | BST, traversals | tree laid out by in-order position; call stack/queue and output |
| `GraphView` | BFS, DFS | circular layout, tree edges, current edge, distance labels, queue/stack |
| `DPView` | Fibonacci, knapsack | table with highlighted dependency cells, call stack / chosen items |
| `HashTableView` (Batch 4) | hash tables, linear probing | bucket rows with chains, or a slot row with probe pointer and tombstones; load factor |
| `CallStackView` (Batch 4) | recursion | frames (top = running), waiting/returning status, depth and limit, result |
| `BacktrackView` (Batch 4) | subset sum | include/exclude per element, running sum vs target, solutions found |
| `StringView` (Batch 4) | palindrome, frequency counting | character tape with pointers, optional count chips, yes/no result |
| `HeapView` (reused) | min-heap, heapify | as for heap sort, plus an "extracted" row |

**Inside.** Views are **pure functions of `state`**: no internal state, no timers. Colours come from CSS classes `mark-compare`, `mark-swap`, etc., which set two CSS variables (`--c` stroke/text, `--bg-m` fill). Defaults use `:where()` so marks always win (lower specificity — fixed during development).
**Concepts.** SVG coordinates, tree layout (in-order x-position), CSS custom properties and specificity, ARIA labels on visual content.
**Build it yourself.** Separate "what the data is" (state) from "how it looks" (view). Any new data structure only needs a state shape and a view.

## 7. Visualizer (`src/engine/Visualizer.jsx`)

**Problem.** Put everything together for one lesson.
**Inside.** Holds `input`, `drafts` (raw text in the fields) and `error`. `useMemo` runs `lesson.visual.trace(input)` only when the input changes; errors (e.g. `TraceLimitError`) are caught and shown. Renders the input form, stage (`View`), legend, step info and counters (`aria-live` while paused), controls, scrubber, `CodePanel` and the variables table. Keyboard shortcuts work when focus is inside the visualizer and not in a text field.
**Interactions.** Lesson definition → tracer → `usePlayer` → `View` + `CodePanel`.
**Complexity strip (Batch 4, AU-08).** Under the step message: the lesson's time and extra-space complexity and "This input: ⟨counter⟩ = value ≤/= formula = limit (note)". The specs live in `src/lessons/complexity.js` (`COMPLEXITY[key] = { time, space, run(input) }`, attached by `lessons/index.js`); `describeRun` reads the counters of the last step. A test checks every lesson's claim on its defaults, presets and 25 random inputs.

## 8. Lesson definitions (`src/lessons/`)

A lesson is **data**:

```js
{
  topicId, subtopicId, title, summary,
  content: { introduction, motivation, realWorld[], concepts[], howItWorks[],
             complexity: { rows[{label, value, note}], properties[] },
             advantages[], limitations[], mistakes[{mistake, fix}] },
  visual:  { fields[], defaults, presets[{label, input}], random(), validate(), trace(input), View, legend[] },
  code:    { pseudo, python, cpp, java },   // with //@markers
  lineNotes: { markerKey: 'explanation' },
  practice: () => Question[],
}
```

`src/lessons/index.js` collects them into `LESSONS` and `getLesson(topicId, subtopicId)`.

## 9. How to add a new interactive lesson

Example: *Counting Sort*.

1. **Tracer.** Add `traceCountingSort(input)` to `src/algorithms/sorting.js` using `createTrace`. Record steps with keys such as `count`, `prefix`, `place`, `done`.
2. **Test the tracer.** Add `counting: traceCountingSort` to the `TRACERS` map in `sorting.test.js`; the existing correctness tests then run against it.
3. **Lesson.** In `src/lessons/sorting.js`, create a lesson object (copy `selectionSort` as a template). Write the four code listings with `//@count` etc. markers, a `lineNotes` entry per marker, the ten content sections and at least 5 practice questions of 3 types (use `traceState` and `predictNext` for computed answers).
4. **Register.** Add it to the default export array of `sorting.js`, add `'sorting/counting-sort'` to `src/data/lessonKeys.js`, and add the subtopic to `src/data/curriculum.js` if it is not already there.
5. **Verify.**

```bash
npm test
```

```bash
npm run verify:listings
```

The integrity tests report any missing marker, note, section, invalid preset or malformed question.

## 10. Practice engine (`src/practice/`)

**Problem.** Assess understanding, not only recall.
**Inside.**
- `generators.js` (rewritten in Batch 3):
  - `createRng(seed)` (mulberry32) — a session is fully determined by its seed.
  - `predictNext({ input, randomInput, rng, pickIndex, misconceptions, stateLabel, usePastSteps })` runs the tracer on a random input, picks a step whose text is unique in the trace, and builds wrong options: first the lesson's `misconceptions(ctx)` (what a student with a typical misconception would expect, phrased exactly like the tracer), then earlier steps of the same kind. It never uses the opening/closing narration or anything that really happens later. It retries up to 40 random inputs and falls back to the authored one.
  - `traceState({ … prompt(input), explanation(input), hint(input) })` — tracing questions on random inputs.
  - `prepareSession(questions, rng)` shuffles answer options (find-the-error options keep code order; numeric options are sorted).
  - `lineHint(note)` — `lessons/index.js` turns each predict-next question's `hintLine` into a hint quoting the lesson's note for that line.
  - `grade(question, response)` checks indices or number sequences (tolerant of spacing).
- Each lesson's `practice(rng)` passes `rng` to its generators and defines its `misconceptions` next to the lesson (e.g. bubble sort: swaps the wrong way, moves on without swapping; knapsack: reads the current row, i.e. unbounded knapsack).
- `checks.js`: helpers for hand-written answers' `check(q)` (permutations, tree height, merge comparisons). Numeric checks compare with `q.options[q.answer]`.
- `Practice.jsx`: builds a session from `build(createRng(seed))`; **Practise again** draws a new seed. One question at a time; radio options or a text answer; hint button; feedback with explanation; score summary; records each attempt (`recordAttempt`) with `hintUsed`; shows all-time results for the lesson.
**Concepts.** Seeded pseudo-random generation (reproducible randomness), assessment design (misconception-based distractors), independent verification (tests re-derive answers with separate code), controlled forms.
**If it fails.** A wrong answer key would teach the wrong thing. Generated answers come from tracers, and hand-written ones carry `check()` functions that the tests run.

### 10a. Learning-experience features (Batch 5)

| Feature | Files | How it works |
|---|---|---|
| Fill in the missing line (AU-09) | `scripts/build_fill_line_bank.py`, `src/practice/fillLineBank.json`, `generators.js` → `fillLine` | The script exports each lesson's Python listing with its marker lines, applies small mutations to each marked line (flip `<`/`<=`, `==`/`!=`, `and`/`or`, `±1`, mixed-up variables such as `i`/`j`, `pop()`/`pop(0)`, negation) and **runs the whole program** for each. A mutation is kept only if it compiles, uses no undefined name, and changes the output (or crashes or hangs). Lines that occur twice in a listing are skipped (the other copy would give the answer away). `fillLine` picks one bank line per session, blanks it in the code and offers the real line plus up to 3 verified wrong lines. Rebuild with `npm run build:fill-bank`; CI fails if the committed bank differs from a fresh build. |
| Mastery (ED-04) | `backend/app/progress.py` (`latest`), `progressModel.js` (`masteryFrom`, `MASTERY_THRESHOLD = 0.8`), `ProgressContext.jsx` (`masteryOf`), `lessonKeys.js` (`QUESTION_COUNTS`) | The latest answer to each question is kept (server: highest attempt id per question; guest: newest attempt). Mastered = correct latest answers ≥ ⌈0.8 × number of questions⌉. Shown in the lesson header, practice summary (with **Mark lesson complete**) and dashboard. Completion stays a student action. |
| Predict before you step (ED-06) | `engine/Visualizer.jsx`, `generators.js` → `predictOptions`, each lesson's `predict.misconceptions` | When the mode is on and the next step has an honest misconception-based wrong option in the tracer's own wording, stepping forward first shows the question; Play is disabled; the score is counted. Steps without such an option are stepped through without a question. |
| Worked example and prerequisites (ED-07) | `LessonPage.jsx` (`WorkedExample`, `FitSnapshot`, `LessonLinks`), `lessons/prerequisites.js` | Four snapshots (start, ⅓, ⅔, end) of the default trace rendered with the lesson's own view, scaled down with CSS `zoom` until they fit (they are static pictures). Prerequisite links are data with a no-cycle test. |
| Comparison (ED-05) | `pages/ComparePage.jsx` | Runs two sorting tracers on the same input; one `usePlayer` over the longer trace drives both panels (the shorter stays on its last step); a table runs all six tracers and shows their counters. |
| Reading lessons (ED-10) | `data/legacyContent.js` | Readable Dijkstra, searching and binary-tree code; ≥ 3 quiz questions each. |

## 11. Catalogue (`src/data/`)

`curriculum.js` lists 27 topics and 134 subtopics. `lessonKeys.js` lists which are interactive (30) and reading (9), and `QUESTION_COUNTS` (questions per lesson, used for mastery and checked by a test). `catalog.js` provides `lessonStatus`, `catalogStats`, `availableLessons` and `describeLesson`. Everything that shows counts uses `catalogStats()`, so the numbers in the UI are always true. A test checks that `lessonKeys.js` matches the real lesson modules.

## 12. Auth and progress state (`src/context/`)

**AuthContext.** Calls `GET /api/auth/me` on start. Exposes `user`, `status` (`loading` → `ready`), `backendAvailable` (false when the server is unreachable → guest-only "Offline mode"), `sessionExpired` (`{userId, displayName}` after a 401), `login`, `register`, `logout`, `updateProfile`, `expireSession`.

**ProgressContext.** *One* shared store (fixing D-04) holding `progress`, `bookmarks`, `attempts` and `activity`.
- Source switching (`guest` ↔ user id) happens during render. When a user signs in, guest data is sent to `/api/me/sync`, then removed from `localStorage`.
- Every change is an **operation** applied by the pure function `applyOp` (`progressModel.js`).
- **Guests:** `guestStore.js` (K-59): IndexedDB as the authoritative store, every change one atomic transaction; a synchronous per-page journal so changes survive an immediate reload; a `localStorage` snapshot for the first paint and the `storage` event; single-writer (Web Locks) or memory-only tiers where IndexedDB is missing. The outbox stores one key per op.
- **Signed in:** optimistic on screen, but queued in a per-user **outbox** in `localStorage` and only shown as "Saved to your account" after the server confirms. Transient errors are retried with backoff (2/5/10/30/60 s, on reconnect, on tab focus, or **Retry now**). Rejected changes are rolled back by reloading server data. A 401 expires the session but keeps the outbox for after re-login (AU-01, AU-03, AU-16).
- Exposes `saveStatus` (`local`, `local-unavailable`, `saved`, `saving`, `retrying`), `pendingCount`, `isPending(key)`, `error`, `retryNow`, `lessonStats(key)` and the all-time `stats` (server totals, AU-04).
- Attempts and visits carry a `client_id`, so retries are stored once. Visits are "insert if absent" on the server, so a completed lesson is never downgraded (D-12).
- `SaveStatus.jsx` renders the banner (expired session / error / retrying / storage unavailable) and the per-lesson indicator.
- Full design and limitations: [PROGRESS_PERSISTENCE.md](../03_SYSTEM_ARCHITECTURE/PROGRESS_PERSISTENCE.md).
**Concepts.** React Context, the provider pattern, optimistic UI with an outbox, retry with exponential backoff, idempotency keys, rollback, lost-update problem (read-modify-write), race conditions, data migration (`visualcs_progress` → `vlp_guest_v1`).

## 13. API client (`src/api/client.js`)

A thin `fetch` wrapper: same-origin cookies, `X-Requested-With: VLP` on every request, JSON bodies, and errors normalised to `ApiError {status, message, fields}`. Network failures become status 0, which `isOffline` detects.

## 14. Pages, layout and error handling

- `App.jsx`: router, providers, `ErrorBoundary` (reset on URL change), `Suspense` for the lazily loaded `LessonPage`.
- `LessonPage.jsx`: header (bookmark, mark complete), `InteractiveLesson` (tabs synced to `?tab=`), `ReadingLesson`, `PlannedLesson`, previous/next across *available* lessons.
- `Sidebar.jsx`: curriculum tree with status dots and ✓; on screens ≤ 960 px a drawer that behaves as a **modal dialog** (Batch 2, AU-05): when opened it remembers the focused element, focuses **Close**, marks every element outside it `inert` (`makeOutsideInert`), keeps Tab/Shift+Tab inside, closes on Escape/backdrop/link and when the window becomes wide, and restores focus. When closed, CSS `visibility: hidden` keeps its links out of the Tab order.
- `Dashboard.jsx` (`GuestReset`): guests can clear the progress stored in this browser (AU-12); accounts reset from Profile.
- `Dashboard.jsx`: `summarize()` (pure, unit-tested) produces counts, accuracy and per-topic progress.
- `AuthPages.jsx`, `Profile.jsx`: forms with client validation mirroring the server rules.
- Styling: `src/styles/app.css` (tokens, components, responsive breakpoints at 1100/960/720/420 px, `prefers-reduced-motion`).

## 15. Backend: app factory and database

`create_app(test_config)` reads environment variables, configures cookies, ensures the database directory exists, runs `db.migrate`, registers error handlers, `before_request` hooks (CSRF guard, load user), `after_request` security headers and blueprints, and optionally serves the SPA.
`db.py`: `get_db()` opens one connection per request (stored in Flask's `g`, closed on teardown) with foreign keys on. Migrations use `PRAGMA user_version`.
**Concepts.** Factory pattern (fresh app per test), request lifecycle hooks, connection management, schema versioning.

## 16. Backend: authentication (`backend/app/auth.py`)

Register (validates all fields and reports every error at once), login (constant-time-ish via a dummy hash, rate-limited), logout, me, profile, password change (bumps `session_version`), account deletion (cascade). `load_current_user` resolves the session to `g.user` and rejects sessions with an old version. `login_required` returns 401 JSON.
**Concepts.** Password hashing with salt (scrypt), session fixation (the session is cleared before logging in), user enumeration, brute-force protection.

## 17. Backend: progress API (`backend/app/progress.py`)

CRUD-like endpoints for progress, bookmarks, attempts and activity; `sync` merges guest data in one transaction with "completed wins"; `reset`. `user_state` builds the response with bounded lists. See [API_REFERENCE.md](../07_API_AND_INTEGRATIONS/API_REFERENCE.md).
**Concepts.** Upserts (`ON CONFLICT ... DO UPDATE ... WHERE`), idempotency (`INSERT OR IGNORE`), atomic transactions, pagination limits.

## 18. Backend: security and validation

`security.py`: `csrf_guard`, `RateLimiter` (sliding window with a lock, keyed by IP/email; since Batch 2 its memory is bounded: an `OrderedDict` of `key → (timestamps, window)`, swept every 60 s, capped at 100,000 keys with least-recently-used eviction; the clock is injectable for tests), `add_security_headers` (CSP, nosniff, frame denial, referrer policy, no-store). `validation.py`: explicit validators for every input type. `errors.py`: `ApiError` and JSON error handlers (no stack traces to clients).

## 19. Test infrastructure

| Piece | Purpose |
|---|---|
| `src/test/setup.js` | jest-dom matchers; an **in-memory `Storage`** installed as `localStorage`/`sessionStorage`; `matchMedia`/`scrollTo` stubs |
| `backend/tests/conftest.py` | App fixture with a temporary DB; an `Api` helper that mirrors the frontend client |
| `playwright.config.js` | Starts Flask (fresh DB, via `node scripts/py.mjs e2e-server`) and `vite preview`; Chromium |
| `scripts/py.mjs` | Cross-platform Python runner (Batch 2, AU-13): `test` (pytest), `e2e-server` (deletes the E2E DB with Node's `fs`, then starts Flask), `listings`. Finds `backend/.venv/Scripts/python.exe` on Windows, `backend/.venv/bin/python` elsewhere; `VLP_PYTHON` overrides |
| `scripts/verify_listings.py` | Exports listings via Vitest (run with `node`, not `npx`), compiles/runs them with g++ (`main.exe` on Windows), javac and the current Python |
| `.github/workflows/ci.yml` | CI on Linux, Windows, macOS (not yet run; needs a push) |

> **About the "205 failing tests / `localStorage.clear is not a function`" from the project brief:** no tests existed in the GitHub repository, so that suite could not be inspected and the cause is **not confirmed**. A *likely* cause is that newer Node.js versions (25+) define their own global `localStorage`, which does not work unless Node is started with `--localstorage-file`, and which can hide jsdom's implementation. This could not be reproduced here (this environment runs Node 22). Either way, `src/test/setup.js` installs a complete in-memory Storage, so these tests do not depend on the Node version's behaviour.
