# Codebase Guide

How to find your way around the code, and the order to read it in.

## 1. Size

| Part | Files | Lines (approx.) |
|---|---:|---:|
| Frontend source (excluding tests) | 55 | ~10,400 (of which ~5,500 is lesson content and code listings) |
| Backend source | 7 | ~730 |
| Tests (Vitest, pytest, Playwright, incl. conftest) | 14 | ~1,800 |

## 2. Where is…?

| I want to… | Look at |
|---|---|
| change how a sorting algorithm is visualized | `src/algorithms/sorting.js` (steps) and `src/engine/views/ArrayView.jsx` (drawing) |
| change lesson text or practice questions | `src/lessons/<topic>.js` |
| change which line is highlighted | the `//@key` markers in the lesson's `code` and the tracer's `line:` values |
| change player controls / keyboard shortcuts | `src/engine/Visualizer.jsx`, `src/engine/usePlayer.js` |
| change colours / layout | `src/styles/app.css` (`mark-*` classes for visualization colours) |
| see what the sidebar/catalogue shows as available | `src/data/lessonKeys.js`, `src/data/catalog.js` |
| change how progress is saved | `src/context/ProgressContext.jsx` (client) and `backend/app/progress.py` (server) |
| add an API endpoint | a blueprint in `backend/app/`, plus `src/api/client.js` |
| change the database | append a migration in `backend/app/db.py` |
| change login rules | `backend/app/validation.py`, `backend/app/auth.py`, `src/pages/AuthPages.jsx` (client mirror) |

## 3. Suggested reading order (about 3–4 hours)

1. `README.md`, then [SYSTEM_ARCHITECTURE.md](../03_SYSTEM_ARCHITECTURE/SYSTEM_ARCHITECTURE.md).
2. `src/engine/trace.js` (60 lines): the heart of the design.
3. `src/algorithms/sorting.js` → `traceBubbleSort` only. Compare it with the Python listing in `src/lessons/sorting.js`.
4. `src/engine/codeMarkers.js`, then `src/engine/usePlayer.js`.
5. `src/engine/Visualizer.jsx` and `src/engine/views/ArrayView.jsx`.
6. `src/lessons/sorting.js` → the `bubbleSort` object (content, visual, code, lineNotes, practice).
7. `src/practice/generators.js` and `Practice.jsx`.
8. `src/context/ProgressContext.jsx` (the most subtle file: guest/account switching and races).
9. `backend/app/__init__.py` → `db.py` → `auth.py` → `progress.py` → `security.py`.
10. Tests: `src/algorithms/sorting.test.js`, `src/lessons/lessons.test.js`, `backend/tests/test_progress.py`, `e2e/account.spec.js`.

## 4. Naming conventions

| Convention | Example |
|---|---|
| Tracer functions start with `trace` | `traceQuickSort(input)` |
| Lesson key = `topicId/subtopicId` | `graphs/bfs` |
| Marker keys are short, kebab-case verbs | `compare`, `place-pivot`, `d-unlink` |
| Mark types are CSS-friendly nouns | `compare`, `swap`, `sorted`, `pivot`, `visited` |
| React components in PascalCase files `.jsx`; logic in `.js` | `Visualizer.jsx`, `inputs.js` |
| Backend: one blueprint per resource | `auth.bp` (`/api/auth`), `progress.bp` (`/api/me`) |

## 5. Dependencies (runtime)

Frontend: `react`, `react-dom`, `react-router-dom` (v7), `lucide-react` (icons). Backend: `Flask`, `Werkzeug`. No other runtime dependencies. Everything else is development tooling (Vite, Vitest, Testing Library, Playwright, axe-core, ESLint, pytest, coverage).

## 6. Files kept from the original prototype

| File | Status |
|---|---|
| `src/data/curriculum.js` | Kept (topic list); header and level colours updated |
| `src/components/ComplexityTable.jsx` | Kept for reading lessons (contrast fixed) |
| `src/components/sandboxes/Sandboxes.jsx` | Array/Stack/LinkedList/Hashing free-play sims moved here; attached to relevant reading/planned lessons |
| `src/data/legacyContent.js` | 11 lessons migrated from `content.js`, `curriculum.js` (old) and `remainingTopics.js` |
| Removed | `SimulationPanel.jsx` (fake `GenericSim`; sorting/searching/tree sims replaced by tracers), `CodeEditor.jsx`, `Quiz.jsx`, `SubtopicPage.jsx`, `hooks/useProgress.js`, the unused data files. Each is listed in the changelog. |
