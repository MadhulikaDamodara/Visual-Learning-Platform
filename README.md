# Visual Learning Platform (VLP)

An interactive Data Structures & Algorithms learning platform. Students **learn** a concept, **visualize** the real algorithm running step by step on their own input with the code line highlighted, and **practise** with immediate feedback. Progress is saved to an account.

> **Learn → Visualize → Experiment → Understand → Practise → Master**

![Bubble sort visualizer](docs/17_EVIDENCE/screenshots/04-visualize-bubble-sort.png)

---

## What works today (verified)

| Area | What you get | Evidence |
|---|---|---|
| **112 interactive lessons** (every DSA subtopic in the roadmap is interactive or covered) | Array fundamentals ×4 (**memory and dynamic arrays, traversal, insertion, deletion**), string comparison and building, **pattern matching: naive, KMP, Rabin–Karp, Z-algorithm**, **Manacher, suffix array, suffix tree**, **closest pair, digit DP, convex hull trick, segment intersection, polygon area, convex hull, sweep line**, **bipartite matching, Hopcroft–Karp, König vertex cover, SAT (DPLL), clique, Hamiltonian cycle, graph colouring, reductions**, **treap, splay tree, persistent segment tree, rope, skip list, Mo's algorithm, square-root decomposition, centroid decomposition, Euler tour, randomized quickselect**, **bit manipulation: AND/OR/NOT and single bits, XOR tricks, shifts, bitmask subsets**, sorting ×6, searching ×2, prefix sum, sliding window, stack ×4 (incl. **monotonic stack, infix → postfix**), queue ×3 (incl. **deque / sliding-window maximum**), linked list ×4 (incl. doubly and **circular / Josephus**), binary trees (height, size, leaves), BST, tree traversals, trie, Fenwick tree, segment tree, **sparse table, heavy-light decomposition, LCA (binary lifting), AVL and red-black trees**, **graph representation, connected components**, BFS, DFS, topological sort, cycle detection, Dijkstra, Bellman–Ford, Floyd–Warshall, **strongly connected components, bridges, articulation points, Dinic's max flow**, union-find, Kruskal's MST, **Prim's MST**, **Ford–Fulkerson max flow**, Fibonacci, 0/1 knapsack, longest common subsequence, longest increasing subsequence, **matrix-chain multiplication**, greedy: activity selection, fractional knapsack, Huffman coding, **job sequencing**; **hash maps (two sum), hash sets (longest consecutive run), recursion trees**; advanced DP: **travelling salesman (bitmask DP), tree DP**, hash tables (chaining), collision handling (linear probing), recursion & the call stack, backtracking (subset sum), palindrome, frequency counting & anagrams, min-heap / priority queue, heapify** | `src/lessons/`, lesson integrity tests |
| **Step-recorded visualizations** | Play, pause, step forward/back, reset, jump to end, speed (0.25×–4×), scrubber, keyboard shortcuts | `src/engine/`, unit + E2E tests |
| **Synchronized code** | Pseudocode, Python, C++, Java; the executing line is highlighted and explained; variables panel; operation counters | `CodePanel.jsx`; all 336 listings compile, run and agree (`npm run verify:listings`) |
| **Complexity while you watch** | Every visualization shows its time and space complexity and relates this input's work to the formula, e.g. "comparisons = 10 = n(n−1)/2 = 10 (n = 5)" | `src/lessons/complexity.js`; a test checks the bound on every preset and random input |
| **Experiment** | Custom input with validation, presets (best/worst case, duplicates…), random input | `src/engine/fields.js`, `inputs.js` |
| **Structured lessons** | 10 sections: definition, motivation, concepts, step-by-step, visualization, code, complexity, trade-offs, common mistakes, practice | Learn tab |
| **Practice** | 696 questions in the 112 lessons — 322 concept checks, 112 predict-the-next-step, 111 trace-the-algorithm, 109 find-the-error, 23 fill-in-the-missing-line, 19 predict-the-output. Every session uses new random inputs and a new option order; wrong options come from common misconceptions; every wrong option of a fill-in-the-line question was run and breaks the program; hints, explanations, scoring and attempt history | `src/practice/` |
| **Learning aids** | A worked example from the real trace and "Before this lesson / Builds towards" links on every Learn tab; an optional **predict-before-you-step** mode in the visualizer; a **comparison page** (`/compare`) that steps two sorts in lockstep on the same input and tabulates all six; **mastery** (≥ 80 % of a lesson's questions right on their latest answer) shown separately from "completed" | `src/pages/`, `src/engine/Visualizer.jsx` |
| **Run and write code** | Students' Python runs **in the browser** (self-hosted Pyodide) in a sandbox with no access to their account or the network. C++/Java run on a separate execution engine when one is configured (Judge0 evaluated live; none by default). CodeMirror editor; **Try it** tab in every interactive lesson; **/playground**; **6 coding exercises** with sample and hidden tests, hints and explanations, counted in mastery. Verified in Chromium ([how it works](docs/03_SYSTEM_ARCHITECTURE/CODE_EXECUTION.md)) | `src/execution/`, `src/exercises/`, `backend/app/execution/`, `e2e/workbench.spec.js`, `e2e/exercises.spec.js` |
| **Accounts** | Register, log in/out, profile, change password, delete account | Flask API + pytest |
| **Progress** | Completed / in-progress lessons, bookmarks, practice results, activity history, dashboard; guest progress merges into the account on sign-in; works across devices. Every lesson shows whether it is **saved, saving or not saved yet**; failed saves are kept on the device and retried, rejected ones rolled back, and an expired session is detected without losing changes ([how it works](docs/03_SYSTEM_ARCHITECTURE/PROGRESS_PERSISTENCE.md)) | E2E "another device" and failure-path tests |
| **22 covered subtopics** | Subtopics taught inside another lesson (e.g. Height & Depth → Binary Trees, Edmonds–Karp → Ford–Fulkerson) link there instead of duplicating it | Labelled **Covered** in the UI; the prototype's reading lessons were all converted to interactive ones |
| **Responsive & accessible** | Phone, tablet and desktop; keyboard operable; axe-core scans show no serious/critical WCAG 2.1 AA issues on 17 key pages | `e2e/responsive.spec.js`, `e2e/a11y.spec.js` |

**DSA roadmap complete:** all 134 subtopics are interactive (112) or covered by another lesson (22); none is left planned. **Not built yet (labelled "Planned" on the home page):** the DBMS / OS / Networks / Maths / AI-ML subjects and the AI tutor. See [Known issues & limitations](docs/11_TESTING_AND_QUALITY/KNOWN_ISSUES.md).

---

## Quick start

### Requirements
- Node.js 18+ (tested with 22) and npm
- Python 3.11+ (tested with 3.11, 3.12 and 3.13; Python 3.10 is not supported)

### 1. Backend (Flask API on http://127.0.0.1:5000)

```bash
cd backend
python -m venv .venv
```

Activate the virtualenv. macOS/Linux:

```bash
source .venv/bin/activate
```

Windows (Command Prompt):

```bat
.venv\Scripts\activate.bat
```

Windows (PowerShell):

```powershell
.venv\Scripts\Activate.ps1
```

```bash
pip install -r requirements-dev.txt
```

```bash
python run.py
```

### 2. Frontend (Vite dev server on http://localhost:5173)

In a second terminal, from the project root:

```bash
npm ci
```

```bash
npm run dev
```

Open http://localhost:5173. The dev server forwards `/api/*` to Flask. **The frontend also works without the backend**: it switches to guest mode and stores progress in the browser.

### Configuration (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `VLP_ENV` | `development` | `production` enables Secure cookies and requires a secret key |
| `VLP_SECRET_KEY` | random per start (dev only) | Signs session cookies. **Required in production.** |
| `VLP_DATABASE` | `backend/instance/vlp.sqlite3` | SQLite file location |
| `VLP_SQLITE_JOURNAL_MODE` | `wal` | `delete` (rollback journal) for storage that may be a network file system, such as PythonAnywhere's |
| `VLP_REGISTRATION` | `open` | `closed` stops new sign-ups (existing accounts still log in) |
| `VLP_FRONTEND_DIST` | unset | Path to `dist/` to let Flask serve the built frontend |
| `VLP_EXEC_PROVIDER` | `none` | Server execution engine for C++/Java: `none` (C++/Java reported as not available), `judge0` (verified live in Phase 4) or `piston` (not yet verified). See the [evaluation](docs/reports/PHASE4_PROVIDER_EVALUATION.md) and [settings](docs/12_DEPLOYMENT_AND_OPERATIONS/DEPLOYMENT.md) |
| `VLP_BROWSERS` | unset | Extra browsers for the Python execution tests: `firefox`, `webkit`, `msedge` (install them first with `npx playwright install …`) |

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `npm run build` / `npm run preview` | Develop / build / preview the frontend |
| `npm test` | 662 Vitest unit & component tests (+2 intentionally skipped) |
| `npm run lint` | ESLint (incl. React Hooks rules) on `src/`, `scripts/`, `e2e/` and the configs |
| `npm run test:backend` | 93 pytest API tests (needs `backend/.venv`) |
| `npm run e2e` | 87 Playwright end-to-end, failure-path, security, responsive and accessibility tests in Chromium (run `npm run build` first) |
| `npm run verify:listings` | Compiles and runs every code listing with g++, javac and Python (missing toolchains are reported as skipped) |
| `npm run build:fill-bank` | Rebuilds `src/practice/fillLineBank.json`: mutates marked Python lines and keeps only options that change the program's output (needs Python 3; run after editing a lesson's Python code) |
| `npm run perf:traces` | Times trace generation on the largest allowed inputs |

All scripts are plain Node.js (`scripts/py.mjs` finds `backend/.venv/Scripts/python.exe` on Windows and `backend/.venv/bin/python` elsewhere; set `VLP_PYTHON` to use another interpreter). **Verified on Linux.** Windows and macOS are covered by the CI workflow (`.github/workflows/ci.yml`), which has not run yet because the branch is not pushed.

---

## Project structure

```
├── src/
│   ├── engine/        Visualization engine: trace recorder, player hook, Visualizer, CodePanel, input fields, views
│   ├── algorithms/    Pure tracer functions (the real algorithms, recording every step)
│   ├── lessons/       22 lesson definitions: content, visual config, code listings, practice
│   ├── practice/      Practice UI and question generators/grader
│   ├── context/       AuthContext, ProgressContext (guest ↔ account sync)
│   ├── api/           JSON client for the Flask API
│   ├── pages/         Home, DSA catalogue, Topic, Lesson, Login/Register, Dashboard, Profile, 404
│   ├── components/    Navbar, Sidebar, Markdown, ErrorBoundary, ProgressBar, legacy sandboxes
│   ├── data/          Curriculum outline, catalogue statuses (interactive / covered / planned)
│   └── styles/        Design system (CSS)
├── backend/
│   ├── app/           Flask app factory, auth, progress API, SQLite migrations, validation, security
│   └── tests/         pytest suite
├── e2e/               Playwright tests
├── scripts/           Code-listing verifier, performance scripts
└── docs/              Full documentation (see below)
```

## Documentation

| Topic | Document |
|---|---|
| Overview & problem statement | [docs/00_PROJECT_OVERVIEW](docs/00_PROJECT_OVERVIEW/README.md) |
| History (prototype → Stage 1) | [docs/01_PROJECT_HISTORY](docs/01_PROJECT_HISTORY/PROJECT_HISTORY.md) |
| Technology stack & choices | [docs/02_TECHNOLOGY_STACK](docs/02_TECHNOLOGY_STACK/TECHNOLOGY_STACK.md) |
| System architecture (diagrams) | [docs/03_SYSTEM_ARCHITECTURE](docs/03_SYSTEM_ARCHITECTURE/SYSTEM_ARCHITECTURE.md) |
| Codebase walkthrough | [docs/04_CODEBASE_UNDERSTANDING](docs/04_CODEBASE_UNDERSTANDING/CODEBASE_GUIDE.md) |
| Module-by-module explanations | [docs/05_MODULE_WISE_DOCUMENTATION](docs/05_MODULE_WISE_DOCUMENTATION/MODULES.md) |
| Database schema | [docs/06_DATABASE_AND_DATA](docs/06_DATABASE_AND_DATA/DATABASE.md) |
| API reference | [docs/07_API_AND_INTEGRATIONS](docs/07_API_AND_INTEGRATIONS/API_REFERENCE.md) |
| Algorithms & the tracing engine | [docs/08_ALGORITHMS_AND_CORE_CONCEPTS](docs/08_ALGORITHMS_AND_CORE_CONCEPTS/ALGORITHMS.md) |
| User guide (with screenshots) | [docs/10_UI_UX_AND_WORKFLOWS](docs/10_UI_UX_AND_WORKFLOWS/USER_GUIDE.md) |
| Testing, security, performance, known issues | [docs/11_TESTING_AND_QUALITY](docs/11_TESTING_AND_QUALITY/) |
| Deployment & operations | [docs/12_DEPLOYMENT_AND_OPERATIONS](docs/12_DEPLOYMENT_AND_OPERATIONS/DEPLOYMENT.md) · Netlify + Render: [NETLIFY_RENDER.md](docs/12_DEPLOYMENT_AND_OPERATIONS/NETLIFY_RENDER.md) · Netlify + PythonAnywhere (free): [PYTHONANYWHERE.md](docs/12_DEPLOYMENT_AND_OPERATIONS/PYTHONANYWHERE.md) |
| Contribution record | [docs/13_PERSONAL_CONTRIBUTION](docs/13_PERSONAL_CONTRIBUTION/CONTRIBUTION_RECORD.md) |
| Learning roadmap & exercises | [docs/14_LEARNING_AND_KNOWLEDGE](docs/14_LEARNING_AND_KNOWLEDGE/LEARNING_ROADMAP.md) |
| Interview preparation | [docs/15_INTERVIEW_PREPARATION](docs/15_INTERVIEW_PREPARATION/INTERVIEW_GUIDE.md) |
| Final completion report | [docs/16_PROJECT_EVALUATION](docs/16_PROJECT_EVALUATION/FINAL_PROJECT_COMPLETION_REPORT.md) |
| Phase reports, tracker, decisions, changelog | [docs/reports](docs/reports/) |

## Adding a lesson (short version)

1. Write a tracer in `src/algorithms/` that returns `Step[]` (`createTrace` from `src/engine/trace.js`).
2. Create a lesson object in `src/lessons/<topic>.js` (content, `visual`, marked `code`, `lineNotes`, `practice`).
3. Add its key to `src/data/lessonKeys.js`.
4. Run `npm test` — the lesson-integrity tests check code markers, inputs and practice answers for you.

Full guide: [Module documentation → Adding a lesson](docs/05_MODULE_WISE_DOCUMENTATION/MODULES.md#9-how-to-add-a-new-interactive-lesson).

## License

[MIT](LICENSE) © 2026 Damodara Lakshmi Madhulika.
