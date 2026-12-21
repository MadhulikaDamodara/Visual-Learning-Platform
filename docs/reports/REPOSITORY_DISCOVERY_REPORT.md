# Phase 1 — Repository Discovery Report

**Date:** 2026-12-21
**Scope:** Every tracked file in `main` at commit `77b13a8` (25 files, 7,628 lines).
**Method:** Every source file was read in full. Data files were also loaded and analysed with a Node script. The running app was tested in Chromium (Playwright).

---

## 1. File inspection checklist

| File | Lines | Read | Role | Used by the app? |
|---|---:|:---:|---|:---:|
| `index.html` | 14 | ✅ | Vite HTML entry; loads Google Fonts (Inter, Space Grotesk, JetBrains Mono) | Yes |
| `vite.config.js` | 6 | ✅ | Vite + React plugin. No proxy, no test config. | Yes |
| `package.json` | 20 | ✅ | 3 runtime deps (react, react-dom, react-router-dom), 2 dev deps (vite, plugin-react). Scripts: dev / build / preview. | Yes |
| `package-lock.json` | 1637 | ✅ (versions only) | Locks `vite@8.1.0` and `@vitejs/plugin-react@4.7.0`, which conflict | Yes |
| `.gitignore` | 6 | ✅ | node_modules, dist, .env, .env.local, .DS_Store, *.local | — |
| `README.md` | 150 | ✅ | Describes "VisualCS"; claims are checked in §5 | — |
| `src/main.jsx` | 10 | ✅ | `createRoot` + `<StrictMode>` | Yes |
| `src/App.jsx` | 43 | ✅ | Router: 4 routes; `Layout` shows the sidebar on `/dsa/:topic/:sub` | Yes |
| `src/index.css` | 73 | ✅ | CSS reset, CSS variables (mostly unused, as components use inline styles), keyframes | Yes |
| `src/components/Navbar.jsx` | 48 | ✅ | Fixed top bar; DSA link plus 4 "soon" links pointing to `#` | Yes |
| `src/components/Sidebar.jsx` | 108 | ✅ | Collapsible curriculum tree with per-topic progress | Yes |
| `src/components/SimulationPanel.jsx` | 639 | ✅ | 8 hand-written simulations plus a `GenericSim` placeholder | Yes |
| `src/components/CodeEditor.jsx` | 146 | ✅ | Textarea editor, C++/Java/Python tabs, stdin, Run via Piston | Yes |
| `src/components/ComplexityTable.jsx` | 62 | ✅ | Colour-coded Big-O table | Yes |
| `src/components/Quiz.jsx` | 130 | ✅ | One-question-at-a-time MCQ with score and explanation | Yes |
| `src/hooks/useProgress.js` | 19 | ✅ | `localStorage` progress (`visualcs_progress`) | Yes |
| `src/hooks/useCodeRunner.js` | 30 | ✅ | `fetch` to `https://emkc.org/api/v2/piston/execute` | Yes |
| `src/pages/Home.jsx` | 173 | ✅ | Landing page | Yes |
| `src/pages/DSAHome.jsx` | 164 | ✅ | Topic grid, search, level filter, reset progress | Yes |
| `src/pages/TopicPage.jsx` | 91 | ✅ | Subtopic list. **Reached only by typing the URL** — no link in the app points to it. | Partly |
| `src/pages/SubtopicPage.jsx` | 264 | ✅ | Lesson page: Concept, Simulation, Complexity, Code, Real World, Quiz | Yes |
| `src/data/index.js` | 326 | ✅ | **The curriculum the app uses:** 27 topics, 134 subtopics (titles and icons only) | Yes |
| `src/data/content.js` | 868 | ✅ | **The lesson content the app uses:** only **13** subtopic entries | Yes |
| `src/data/curriculum.js` | 1661 | ✅ | Older/alternative curriculum with embedded content | **No — dead code** |
| `src/data/remainingTopics.js` | 940 | ✅ | More embedded content; imports `curriculum.js` | **No — dead code** |

**Excluded from inspection:** `node_modules/` (third-party packages) and `dist/` (build output). Both are generated and git-ignored.

---

## 2. Current architecture (as built)

A **frontend-only single-page application**. There is no server, no database and no authentication. The only network calls are Google Fonts and the Piston API.

```mermaid
flowchart LR
  subgraph Browser
    main[main.jsx] --> App[App.jsx<br/>BrowserRouter]
    App --> Navbar
    App --> Layout
    Layout -->|"/dsa/:t/:s"| Sidebar
    Layout --> Routes
    Routes --> Home["/ Home"]
    Routes --> DSAHome["/dsa DSAHome"]
    Routes --> TopicPage["/dsa/:topicId TopicPage"]
    Routes --> SubtopicPage["/dsa/:topicId/:subtopicId SubtopicPage"]
    SubtopicPage --> SimulationPanel
    SubtopicPage --> ComplexityTable
    SubtopicPage --> CodeEditor
    SubtopicPage --> Quiz
    CodeEditor --> useCodeRunner
    Sidebar & DSAHome & TopicPage & SubtopicPage --> useProgress
    useProgress <--> LS[(localStorage<br/>visualcs_progress)]
    index[data/index.js<br/>27 topics / 134 subtopics] --> Sidebar & DSAHome & TopicPage & SubtopicPage & Home
    content[data/content.js<br/>13 lessons] --> SubtopicPage
  end
  useCodeRunner -->|POST code| Piston[(emkc.org Piston API<br/>3rd party)]
  dead1[data/curriculum.js]:::dead
  dead2[data/remainingTopics.js]:::dead --> dead1
  classDef dead fill:#eee,stroke:#999,stroke-dasharray: 4 4,color:#777
```

### Data model (client-side only)

```js
// data/index.js — catalogue
LEVELS = { beginner|intermediate|advanced|competitive: {label, color, icon, ...} }
CURRICULUM = [{ level, id, title, icon, color, light, border, description,
                subtopics: [{ id, title, icon }] }]

// data/content.js — lesson bodies, keyed "topicId/subtopicId"
CONTENT['sorting/bubble-sort'] = {
  explanation: '## markdown-ish text',
  complexity: [{ op, best, avg, worst, space }],
  realWorld: [string], keyPoints: [string],
  quiz: [{ q, opts: [4 strings], ans: index, exp }],
  codes: { cpp, java, python }
}

// localStorage
visualcs_progress = { "sorting/bubble-sort": true, ... }
```

### Execution flow — opening a lesson

1. URL `/dsa/sorting/bubble-sort` matches the route, so `SubtopicPage` reads `topicId` and `subtopicId`.
2. It looks up the topic in `CURRICULUM` and the lesson body in `CONTENT['sorting/bubble-sort']` (falls back to `{}`).
3. `SimulationPanel` picks a simulation by **topic** only (`map[topicId]`). Every sorting subtopic gets the same `SortingSim`, which always starts on Bubble Sort.
4. Missing content shows "coming soon". Topics without a simulation get `GenericSim`, whose "Operation 1–4" buttons only print a message.

---

## 3. Module findings

### 3.1 Visualization (`SimulationPanel.jsx`)

| Simulation | Used for topic | What actually works | Gaps against the brief |
|---|---|---|---|
| `ArraySim` | arrays (7 subtopics) | Insert / delete / search / update with highlight and messages | No step-by-step; same sim for all 7 subtopics (prefix sum and sliding window are not visualised) |
| `StackSim` | stack (4) | Push / pop / peek, underflow message | Balanced-parentheses and infix/postfix are not visualised |
| `QueueSim` | queue (4) | Enqueue / dequeue / peek | Circular queue, deque and priority queue are not visualised |
| `LinkedListSim` | linked-lists (6) | Insert or delete at head/tail, search | Doubly/circular lists and reversal are not visualised |
| `SortingSim` | sorting (6) | Animated bubble / selection / insertion / merge / quick sort | **No pause, step forward/back or reset-to-start**; only Sort/Stop. Speed changes do not apply mid-run (captured in a closure). No code sync. No variables panel. Heap sort is missing. The bubble sort animation lacks the early-exit the lesson teaches. Random input only (no custom input). |
| `SearchingSim` | searching-algos (2) | Animated linear/binary search with lo/hi/mid pointers | No stepping controls; no custom array |
| `TreeSim` | trees (7) | BST insert/delete/search, 3 traversals, canvas drawing | Says "Deleted X" for values that aren't in the tree; AVL/RB/LCA not visualised |
| `HashingSim` | hashing (4) | Separate chaining with `key % 7`, load factor, collisions | Reasonable |
| `GenericSim` | **all other 19 topics (94 subtopics)** | Nothing. Buttons labelled "Operation 1…4" print a message telling you to run code. | **Placeholder — not a visualization** |

**Architecture issue:** every simulation mixes algorithm logic, animation timing (`setTimeout`/`await delay`) and rendering in one function. Steps are not *recorded*, so stepping backwards is impossible. The brief asks for "actual algorithm execution with recorded execution states". That needs a different design (a step-recording engine) — see the implementation plan.

### 3.2 Lesson content (`data/*`)

| Metric | Value |
|---|---:|
| Topics in catalogue | 27 |
| Subtopics in catalogue | 134 |
| Subtopics with content in `content.js` (what users see) | **13 (9.7%)** |
| Extra subtopics with content only in the dead files | 8 (strings ×3, linked-list ×2, stack implementation, simple queue, binary tree, Ford-Fulkerson) |
| Subtopics with zero content anywhere | 113 |
| Quiz questions per lesson (live content) | 1–2 |

The 13 live lessons: arrays ×7, `stack/balanced-parentheses`, `sorting/bubble-sort`, `sorting/merge-sort`, `graphs/bfs`, `dp/knapsack`, `graph-algorithms/dijkstra`.

**Content-quality issues spotted:**

- The Bubble Sort complexity table mixes rows and columns ("Best (sorted)" row has a "worst" column of O(n)).
- `ExplainBlock` is a hand-written partial markdown renderer. Tables print as raw `| a | b |` text, and code inside ``` fences prints as ordinary paragraphs.

### 3.3 Practice (`Quiz.jsx`)

- Only multiple-choice. No predict-next-step, predict-output, tracing, find-the-error, hints, or attempt history.
- **Crash (verified):** quiz state is not reset when the lesson changes. Moving to a lesson with fewer questions reads `questions[idx]` as `undefined` and the whole app goes blank (there is no error boundary).
- The score is not saved anywhere.

### 3.4 Code viewer and runner (`CodeEditor.jsx`, `useCodeRunner.js`)

- Editable textarea with C++/Java/Python tabs. There is no pseudocode view, no line highlighting, and no sync with the simulation.
- **Stale state (verified):** the editor keeps the previous lesson's code after navigation.
- Calls the public Piston API directly from the browser. **Verified broken:** the API returns HTTP 401 "Public Piston API is now whitelist only as of 2/15/2026". `useCodeRunner` never checks `res.ok`, so users see a misleading "Network error" or "No output produced."
- Privacy: whatever a student types is sent to a third-party server. This is not disclosed in the UI beyond "Powered by Piston API".

### 3.5 Progress (`useProgress.js`)

- Each component calls `useProgress()` and gets **its own copy** of the state. Marking a lesson complete does not update the sidebar until a full reload (verified).
- Completion is one-way (no "unmark").
- Data lives only in `localStorage`, so it is per-browser, and the brief's "continue across devices" is impossible.

### 3.6 Navigation and UI

- `TopicPage` exists but nothing links to it. Topic cards and breadcrumbs go to the first subtopic or to `/dsa`.
- No 404 route: `/login`, `/dashboard` and similar paths render blank.
- The Home "subjects" cards use `window.location.href`, causing a full page reload.
- Navbar "soon" links are `<Link to="#">` with `cursor: not-allowed`. They are dead links.
- The sidebar says "134 **topics**" (they are subtopics).
- **Not responsive:** fixed 272 px sidebar, 2- to 4-column fixed grids, and a navbar that doesn't wrap. Unusable at 390 px (verified with a screenshot).
- **Accessibility:** inputs remove focus outlines (`outline: none`), "soon" text is very low contrast (#d1d5db on white), emoji are used as the only labels, and there are no ARIA attributes or landmarks beyond `<nav>`.
- Every component uses inline styles. The CSS variables in `index.css` are mostly unused, so styling is hard to keep consistent.

### 3.7 Misleading claims in the UI and README

| Claim | Reality |
|---|---|
| "134 interactive subtopics — simulations, live code… quizzes" (Home, DSAHome) | 13 have content; 94 have a placeholder simulation |
| Each subtopic row: "Explanation · Simulation · Code (C++/Java/Python) · Quiz" (TopicPage) | Shown for all 134, true for 13 |
| "Piston API — free, no API key needed" (README, lesson page) | **False since 15 Feb 2026** (verified HTTP 401) |
| "Free, no sign-up" (Home) | Conflicts with the brief, which requires registration |
| README feature table lists simulations for "BST, Hashing…" | True. But "Simulations" overall is overstated. |

---

## 4. Dependencies

| Package | Declared | Locked | Issue |
|---|---|---|---|
| react / react-dom | ^18.2.0 | 18.x | OK |
| react-router-dom | ^6.22.0 | 6.x | Moderate/high advisories; fixed in 6.30.x |
| vite | ^8.1.0 | 8.1.0 | Critical advisory; fixed in later 8.x |
| @vitejs/plugin-react | ^4.2.0 | 4.7.0 | **Peer-incompatible with Vite 8 → `npm ci` fails.** v6.x supports Vite 8. |

---

## 5. What is genuinely good and worth keeping

- A clear URL scheme (`/dsa/:topicId/:subtopicId`) and a sensible four-level curriculum structure.
- The hashing, BST, searching and stack/queue simulations work and give useful messages. Their **logic** can be reused in a step-recording engine.
- The 13 existing lessons (plus 8 recoverable from the dead files) have decent explanations and three-language code.
- `ComplexityTable` colour coding is a nice teaching aid.
- The visual design is clean on desktop.

---

## 6. Summary

The repository is an **early-stage, frontend-only DSA prototype**. Roughly 10% of its listed lessons have content. Its visualizations are animations rather than recorded, steppable executions. A fresh clone cannot be installed. The backend, authentication, dashboard, bookmarks, tabbed lesson layout, step controls and test suite in the project brief **are not in this repository**.
