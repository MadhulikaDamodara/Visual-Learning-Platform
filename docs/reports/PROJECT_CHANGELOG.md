# Changelog

All Stage 1 changes are on branch `feature/stage1-mvp` (local, not pushed).

## [4.0.0] — 2026-12-21 — Stage 1

### Added
- Visualization engine: `trace.js`, `usePlayer.js`, `Visualizer.jsx`, `CodePanel.jsx`, `codeMarkers.js`, `inputs.js`, `fields.js` and 10 views.
- 22 interactive lessons with tracers, 10 content sections, code in pseudocode/Python/C++/Java, line notes, and 131 practice questions.
- Practice engine with 5 question types, hints, scoring and attempt history.
- Flask + SQLite backend (`backend/`): 17 endpoints for auth, profile, password change, account deletion, progress, bookmarks, attempts, activity, guest sync and reset; versioned migrations; CSRF guard; rate limiting; security headers.
- Auth and progress contexts with guest mode, legacy-progress migration and account merge.
- Pages: Login, Register, Dashboard, Profile, NotFound; Learn/Visualize/Practice tabs; Reading and Planned lesson views; accessible `ProgressBar`.
- Tests: Vitest (306), pytest (60), Playwright (31, incl. responsive and axe), code-listing verifier (99 listings); coverage tooling; ESLint config.
- Performance scripts (`scripts/perf/`); production entry point (`wsgi.py`, `requirements-prod.txt`).
- Documentation: README and the `docs/` folders 00–17.

### Changed
- Dependencies: Vite 8.4, @vitejs/plugin-react 6.3, React Router 7.18, React 18.3; added lucide-react.
- Styling moved from inline styles to `src/styles/app.css` (design tokens, responsive breakpoints, reduced motion). Level colours darkened for contrast.
- Catalogue statuses (Interactive / Reading / Planned) computed from data; all headline numbers derived from it.
- Lesson pages lazy-loaded (initial JS 179.8 → 76.7 kB gzip).
- 11 prototype lessons consolidated into `src/data/legacyContent.js`; Dijkstra examples now use the same graph in all languages; two C++ listings fixed.

### Removed
- `GenericSim` placeholder ("Operation 1–4") and the misleading "134 interactive subtopics" claims.
- `SimulationPanel.jsx` (array/stack/linked-list/hashing sandboxes moved to `components/sandboxes/Sandboxes.jsx`; sorting/searching/BST animations superseded by tracers).
- `CodeEditor.jsx`, `Quiz.jsx`, `SubtopicPage.jsx`, `hooks/useProgress.js`, `data/content.js`, the old `data/curriculum.js` and `data/remainingTopics.js` (content migrated first).
- Navbar "soon" links that pointed to `#`.

### Fixed
D-01 … D-22: see the [defect register](../11_TESTING_AND_QUALITY/TEST_EXECUTION_REPORT.md#3-defects-found-and-fixed-during-stage-1).

## [3.0.0] — prototype (commit `77b13a8`)
Frontend-only "VisualCS" prototype. See [01_BASELINE_REPORT.md](01_BASELINE_REPORT.md).
