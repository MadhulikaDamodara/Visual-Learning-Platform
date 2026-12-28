# Implementation Plan and Backlog

> **Status: approved and executed (2026-12-21).** The owner chose "build from GitHub" (no other local version exists) and proceeded with the recommended options for decisions 2–4. Final status of every item: [PROJECT_IMPLEMENTATION_TRACKER.md](PROJECT_IMPLEMENTATION_TRACKER.md).

**Date:** 2026-12-21
**Inputs:** `01_BASELINE_REPORT.md`, `REPOSITORY_DISCOVERY_REPORT.md`, `PROJECT_REQUIREMENTS_GAP_ANALYSIS.md`

(Original text below, kept as written at planning time.)

---

## 1. Decisions needed from you

| # | Decision | Why it matters | My recommendation |
|---|---|---|---|
| **1** | **Is there a newer local version** (Flask backend, auth, tests, tabs, step controls) that isn't on GitHub? | If yes, I should continue from that code, not rebuild it. If no, I'll build those parts from scratch as specified in the brief. | If you have it: push it to a branch (or upload it), then I'll redo Phases 0–2 on it. If not: proceed with this plan. |
| **2** | **Live code execution** ("▶ Run" via the Piston public API) | **Verified:** the public Piston service now returns HTTP 401 (whitelist-only since 15 Feb 2026), so "Run" is broken for every user. | Keep code **read-only, with line highlighting synced to the visualization** (this is what the brief asks for). Keep "Run" only behind a configurable URL for a self-hosted Piston, and show an honest message when it isn't configured. |
| **3** | **Stage 1 lesson scope** | 134 lessons × (engine-driven visualization + full 10-section content + practice) is not feasible to do properly in one pass. The brief prefers depth first. | Build **22 complete lessons** (list in §4). Show the other 112 honestly as "Planned", with title and outline only. Expand in Stage 2. |
| **4** | **Git workflow** | This session can read the repo but not push to it. | I work on a local branch `feature/stage1-mvp` with small commits. At the end you grant push access (or download the work) and review a pull request. Nothing goes to `main` without you. |

---

## 2. Target architecture (Stage 1)

Keeps the stack named in the brief: **React 18 + Vite + React Router + CSS + Lucide** frontend, **Flask + SQLite** backend, and **Vitest + React Testing Library + jsdom** plus **pytest** and **Playwright** for tests. No paid services.

```mermaid
flowchart LR
  subgraph Frontend [React SPA]
    Pages --> LessonPage
    LessonPage --> Tabs[Learn / Visualize / Practice]
    Tabs --> Player[StepPlayer<br/>play·pause·step±·reset·speed]
    Player --> Views[Array / Stack / Tree / Graph / DP-table views]
    Player --> CodePanel[CodePanel<br/>pseudocode + C++/Java/Python<br/>highlighted line + variables]
    Tracers["algorithms/*.js<br/>pure tracer functions → Step[]"] --> Player
    Tabs --> Practice[Practice engine<br/>MCQ · predict-next-step · trace · find-error · hints]
    Practice --> Tracers
    AuthCtx[AuthContext] & ProgressCtx[ProgressContext] --> api[api client]
  end
  api -->|/api/* via Vite proxy| Flask
  subgraph Backend [Flask]
    Flask --> auth[auth blueprint]
    Flask --> progress[progress · bookmarks · attempts · history]
    auth & progress --> DB[(SQLite)]
  end
```

### Core idea: tracer → steps → player

Each algorithm is a **pure function** that runs the real algorithm on the given input and **records** a snapshot at every meaningful operation:

```js
// algorithms/sorting/bubbleSort.js
export function traceBubbleSort(input) {
  // returns Step[]; each step = {
  //   state:   { array: [...], sortedFrom: 5 },        // data-structure snapshot
  //   highlight: { compare: [2,3] } | { swap: [2,3] },
  //   vars:    { i: 1, j: 2, swapped: true },
  //   line:    'compare',                               // key into the pseudocode/code line map
  //   message: 'Compare a[2]=34 and a[3]=25: 34 > 25, so swap',
  //   counters:{ comparisons: 7, swaps: 4 }
  // }
}
```

- **Step backward** becomes trivial (`index - 1`). The visualization is guaranteed to match the real algorithm, because the tracer *is* the algorithm.
- **Code sync:** each language's code carries a line map `{ compare: 6, swap: 7, … }`, so one `line` key highlights the right line in pseudocode, C++, Java and Python.
- **Unit-testable:** tests check that the final state is correctly sorted or found, that counters match independent counts, and that every step is well-formed.
- **Practice generation:** "What happens next?" questions come straight from real traces.

### Backend data model (SQLite)

```
users(id, email UNIQUE, display_name, password_hash, created_at)
progress(user_id, lesson_key, status['in_progress'|'completed'], updated_at)  PK(user_id, lesson_key)
bookmarks(user_id, lesson_key, created_at)                                    PK(user_id, lesson_key)
attempts(id, user_id, lesson_key, question_id, question_type, correct, answer, created_at)
activity(id, user_id, lesson_key, event, created_at)        -- learning history
```

Auth uses `werkzeug.security` password hashing and Flask's signed, HttpOnly, SameSite=Lax session cookie, with server-side validation and rate-limited login. Guests can still learn: progress lives in `localStorage` and is merged into the account at login.

---

## 3. Prioritised backlog

### P0 — Critical blockers (do first)

| ID | Item | Evidence |
|---|---|---|
| P0-1 | Fix `npm ci` (upgrade `@vitejs/plugin-react` to 6.x to match Vite 8; refresh the lockfile) | B-01 |
| P0-2 | Fix the quiz crash and stale per-lesson state (key the lesson view by route) | B-08, B-09 |
| P0-3 | Add an error boundary and a 404 route | B-06, B-08 |
| P0-4 | Apply dependency security fixes (`vite`, `react-router-dom`, transitive) | B-04 |
| P0-5 | Remove the fake `GenericSim` and misleading counts/claims; label unbuilt lessons "Planned" | F-07 |

### P1 — Core functionality (Stage 1 MVP)

| ID | Item | Requirements |
|---|---|---|
| P1-1 | Set up a test harness (Vitest + RTL + jsdom + jest-dom), with a correct `localStorage` mock in the setup file | N-02 |
| P1-2 | Visualization engine: tracer contract, `StepPlayer` (play/pause/step±/reset/speed/jump), counters, variables panel, explanation | A-01…A-15 |
| P1-3 | `CodePanel`: pseudocode plus 3 languages, synced line highlight, per-line explanation | B-01…B-07 |
| P1-4 | Input panel: custom array input with validation, random, presets (sorted / reversed / duplicates / nearly sorted) | A-08…A-10 |
| P1-5 | Tracers and views for the 22 Stage 1 lessons (§4) | A-16 |
| P1-6 | Lesson page restructured into **Learn / Visualize / Practice** tabs; content schema extended with advantages/limitations and common mistakes | C-01…C-11 |
| P1-7 | Content for the 22 lessons (reuse the 13 existing plus 8 recoverable from the dead files; write the rest; fix inaccuracies) | C-* |
| P1-8 | Practice engine: MCQ, predict-next-step (trace-generated), predict-output, trace-the-array, find-the-error; hints; scoring | D-01…D-09 |
| P1-9 | Flask backend: app factory, config via env, SQLite schema, `/api/health`, auth (register/login/logout/me), input validation, consistent JSON errors | E-01…E-03, N-03 |
| P1-10 | Progress, bookmarks, attempts and history APIs; shared `ProgressContext` (fixes the stale sidebar); guest-to-account merge | E-05…E-11, D-10 |
| P1-11 | Dashboard and profile pages: progress by topic, completed, bookmarks, recent activity, practice accuracy | E-04 |
| P1-12 | Vite dev proxy `/api` → Flask; production serving instructions | — |

### P2 — Important supporting work

| ID | Item |
|---|---|
| P2-1 | Responsive layout: collapsible sidebar drawer, wrapping navbar/menu, fluid grids. Verified at 390 / 768 / 1366 px. |
| P2-2 | Accessibility: focus styles, ARIA labels on icon buttons, keyboard shortcuts for the player (Space, ←, →), contrast fixes, `prefers-reduced-motion` |
| P2-3 | Replace the hand-written markdown renderer so tables and code blocks render correctly (small, safe renderer; no raw HTML) |
| P2-4 | Move inline styles to shared CSS (variables already exist in `index.css`); adopt Lucide icons for controls |
| P2-5 | Code runner: configurable `VITE_PISTON_URL`, honest disabled state, clear errors (depends on Decision 2) |
| P2-6 | Navigation fixes: reachable TopicPage, correct breadcrumbs, router links instead of `window.location` |

### P3 — Quality and maintainability

| ID | Item |
|---|---|
| P3-1 | ESLint (React + hooks rules) and Python linting (`ruff` or `flake8`) |
| P3-2 | Playwright end-to-end suite for the critical journeys (register → learn → visualize → practise → dashboard → logout) |
| P3-3 | Security review (auth, sessions, validation, headers, error disclosure) and performance measurements (bundle size, API latency) with real numbers |
| P3-4 | Complete documentation set (Phases 6–8) |

### P4 — Optional / later stages (not started unless you ask)

- Stage 2 lessons (remaining DSA topics: heaps in depth, tries, graph algorithms, DP variants…)
- Rule-based "tutor" hints using lesson data (no paid API); optional pluggable LLM provider later
- Other subjects (DBMS, OS, CN, Maths, AI/ML)
- Deployment (e.g. Docker or a single Flask server serving the built SPA)

---

## 4. Proposed Stage 1 lessons (22)

| Topic | Lessons | Visualization view |
|---|---|---|
| Sorting | Bubble, Selection, Insertion, Merge, Quick, Heap | Bar array (+ heap-tree view for Heap Sort) |
| Searching | Linear, Binary | Array with pointers |
| Arrays | Prefix Sum, Sliding Window | Array plus window/prefix row |
| Stack | Implementation, Balanced Parentheses | Stack column plus input tape |
| Queue | Simple Queue, Circular Queue | Queue row / ring buffer |
| Linked List | Singly Linked List, Reversal | Node chain with prev/curr/next pointers |
| Trees | BST (insert/search/delete), Tree Traversals | Tree canvas/SVG |
| Graphs | BFS, DFS | Graph SVG plus queue/stack and visited set |
| Dynamic Programming | Fibonacci (memo vs table), 0/1 Knapsack | DP table |

Each lesson ships with all 10 sections from requirement C, an engine-driven visualization, synced code, at least 5 practice items of at least 3 types, and unit tests for its tracer.

---

## 5. Execution order and checkpoints

1. **P0 fixes**, then the test harness. *Checkpoint: fresh `npm ci`, build and tests all green.*
2. **Engine + CodePanel + Bubble Sort end-to-end** (reference implementation). *Checkpoint: I send you screenshots for feedback on the look and flow before replicating to 21 more lessons.*
3. Remaining sorting and searching lessons, then the data-structure lessons, then trees, graphs and DP.
4. **Backend + auth + progress/bookmarks/attempts + dashboard.**
5. Responsive, accessibility, markdown renderer, styling consolidation.
6. E2E, security and performance testing; fix findings.
7. Documentation (Phases 6–8) and final verification report (Phase 9).

Throughout, I maintain `PROJECT_STATUS.md`, `PROJECT_IMPLEMENTATION_TRACKER.md`, `PROJECT_DECISIONS.md`, `PROJECT_CHANGELOG.md` and `PROJECT_KNOWLEDGE_INDEX.md`.

## 6. What this plan deliberately does not do

- It does not claim the other 112 lessons or the other subjects are done. They are labelled "Planned".
- It does not add a paid AI service.
- It does not migrate away from the stack in the brief. Lucide and the testing libraries are additions the brief already names.
- It does not push, merge or deploy anything without your approval.
