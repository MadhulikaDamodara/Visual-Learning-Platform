# Project Implementation Tracker

Backlog from [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) with final status. Evidence IDs refer to [TEST_CASES.md](../11_TESTING_AND_QUALITY/TEST_CASES.md) (TC-…) and the defect register in the [execution report](../11_TESTING_AND_QUALITY/TEST_EXECUTION_REPORT.md) (D-…).

| ID | Requirement | Priority | Main files | Status | Tests / evidence | Remaining |
|---|---|---|---|---|---|---|
| P0-1 | Fresh install works | P0 | `package.json`, lockfile | ✅ Verified | TC-A1, D-01 | — |
| P0-2 | Quiz crash and stale state | P0 | `LessonPage.jsx` (keyed views) | ✅ Verified | TC-D7, D-02, D-08 | — |
| P0-3 | Error boundary and 404 | P0 | `ErrorBoundary.jsx`, `NotFound.jsx` | ✅ Verified | TC-G4, TC-G6 | — |
| P0-4 | Dependency vulnerabilities | P0 | `package.json` | ✅ Verified | 0 npm / 0 pip findings | — |
| P0-5 | Remove fake content; honest labels | P0 | `catalog.js`, `lessonKeys.js`, pages | ✅ Verified | TC-D8, D-06 | — |
| P1-1 | Test harness | P1 | `vite.config.js`, `src/test/setup.js` | ✅ Verified | 306 Vitest tests | — |
| P1-2 | Visualization engine | P1 | `src/engine/*` | ✅ Verified | TC-B1…B11 | — |
| P1-3 | Synchronized CodePanel (4 forms) | P1 | `CodePanel.jsx`, `codeMarkers.js` | ✅ Verified | TC-B2, TC-D2 | — |
| P1-4 | Custom/preset/random input | P1 | `fields.js`, `inputs.js` | ✅ Verified | TC-B5…B7 | — |
| P1-5 | 22 tracers and views | P1 | `src/algorithms/*`, `src/engine/views/*` | ✅ Verified | TC-C1…C8, TC-B10 | — |
| P1-6 | Learn / Visualize / Practice tabs; 10-section content schema | P1 | `LessonPage.jsx` | ✅ Verified | TC-D1 | — |
| P1-7 | Content for 22 lessons | P1 | `src/lessons/*` | ✅ Verified (structure + listings run) | TC-D1, TC-C9 | Expert pedagogical review not done |
| P1-8 | Practice engine (5 types, hints, scoring) | P1 | `src/practice/*` | ✅ Verified | TC-D3…D6 | — |
| P1-9 | Flask backend + auth | P1 | `backend/app/*` | ✅ Verified | 60 pytest, TC-E1…E5, TC-E9…E11 | — |
| P1-10 | Progress, bookmarks, attempts, history; shared store; guest merge | P1 | `progress.py`, `ProgressContext.jsx` | ✅ Verified | TC-E2, E6…E8, E12, E13 | — |
| P1-11 | Dashboard and profile | P1 | `Dashboard.jsx`, `Profile.jsx` | ✅ Verified | e2e account suite | — |
| P1-12 | Dev proxy; production serving | P1 | `vite.config.js`, `app/__init__.py` | ✅ Verified | gunicorn check, `test_serves_spa_when_dist_configured` | HTTPS proxy not exercised |
| P2-1 | Responsive layout | P2 | `app.css`, `Sidebar.jsx`, `Navbar.jsx` | ✅ Verified | TC-G1, TC-G2 | Real devices not tested |
| P2-2 | Accessibility | P2 | various | ✅ Verified (automated) | TC-G3, TC-B8 | Manual screen-reader test |
| P2-3 | Safe Markdown renderer | P2 | `Markdown.jsx` | ✅ Verified | TC-F10 | — |
| P2-4 | Shared CSS + Lucide icons | P2 | `app.css` | ✅ Done | — | Legacy sandboxes still use inline styles |
| P2-5 | Code runner configurable, honest | P2 | `useCodeRunner.js` | ✅ Done | CodePanel test | ⛔ Live run needs a self-hosted Piston (TC-H1) |
| P2-6 | Navigation fixes | P2 | pages | ✅ Verified | e2e | — |
| P3-1 | Lint | P3 | `eslint.config.js` | ✅ 0 problems | final-run/02 | — |
| P3-2 | E2E suite | P3 | `e2e/*` | ✅ 31 passing | final-run/09 | — |
| P3-3 | Security & performance | P3 | `docs/11_*` | ✅ Done | reports | Load testing not done |
| P3-4 | Documentation | P3 | `docs/*`, `README.md` | ✅ Done | this set | — |
| P4 | Stage 2+ (more lessons, subjects, AI tutor, deployment) | P4 | — | ❌ Not started | — | See final report roadmap |
