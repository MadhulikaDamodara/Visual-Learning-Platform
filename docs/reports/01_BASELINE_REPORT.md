# Phase 0 — Project Safety and Baseline Report

**Date:** 2026-12-21
**Prepared by:** Claude (AI engineering assistant), working from a fresh clone of the GitHub repository
**Status of this document:** Verified observations only. Everything marked *Verified* was checked by running a command or a browser test in this session.

---

## 1. Purpose

Record the exact state of the repository **before any change is made**, so that every later change can be compared against it and nothing the owner has already done is lost.

## 2. Repository identity

| Item | Value | Status |
|---|---|---|
| Remote | `https://github.com/MadhulikaDamodara/Visual-Learning-Platform` | Verified |
| Local path (this session) | `/home/user/madhulikadamodara/visual-learning-platform` | Verified |
| Branches on remote | `main` only (no other branches or tags) | Verified (`git ls-remote`) |
| Current branch | `main`, up to date with `origin/main` | Verified |
| Uncommitted changes at start | None (fresh clone, clean tree) | Verified |
| Package name in `package.json` | `visualcs` v3.0.0 | Verified |

### Git history (complete — 3 commits)

| Commit | Date | Author | Message | Content |
|---|---|---|---|---|
| `190eca5` | 2026-06-22 | MadhulikaDamodara | Initial commit | `README.md` (2 lines) |
| `79e58bb` | 2026-12-21 | Damodara Lakshmi Madhulika | Update Authentication | Added all 25 project files (7,628 lines) |
| `77b13a8` | 2026-12-21 | Damodara Lakshmi Madhulika | Resolve README merge conflict | Merge commit |

> **Note on authorship:** Git history shows that the entire codebase arrived in **one commit**. Git cannot tell us who wrote which part, or whether the code was generated, copied or hand-written. Personal-contribution documentation (Phase 6/8) will rely on what you tell me, not on this history alone.

> **Note on the commit message:** "Update Authentication" does **not** add any authentication code. See §5.

## 3. Inventory of tracked files (25 files)

```
.gitignore             index.html            package.json         package-lock.json
README.md              vite.config.js
src/main.jsx           src/App.jsx           src/index.css
src/components/  CodeEditor.jsx  ComplexityTable.jsx  Navbar.jsx  Quiz.jsx  Sidebar.jsx  SimulationPanel.jsx
src/data/        content.js  curriculum.js  index.js  remainingTopics.js
src/hooks/       useCodeRunner.js  useProgress.js
src/pages/       DSAHome.jsx  Home.jsx  SubtopicPage.jsx  TopicPage.jsx
```

| Category | Present? |
|---|---|
| Environment files (`.env*`) | None tracked. `.gitignore` excludes `.env`, `.env.local`, `*.local`. No secrets found. |
| Existing documentation | `README.md` only |
| Tests / test config | **None** |
| Backend (Python/Flask) | **None** |
| Database / migrations | **None** |
| CI / deployment config | **None** |
| Lint / format config | **None** |

## 4. Execution environment (this session)

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22.23.5 | |
| npm | 10.9.9 | |
| Python | 3.13.18 | Available for a Flask backend if approved |
| Chromium + Playwright | pre-installed | Used for browser verification |
| Network | Restricted allow-list | `emkc.org` was allowed with your approval so the Piston API could be tested (B-14) |

## 5. Critical finding: the repository does not match the project brief

The brief lists several features as "manually tested". **None of the following exist anywhere in the GitHub repository** (searched every file and all git history):

| Feature in brief | In repository? |
|---|---|
| Flask backend, `/api/health` endpoint | No. No Python files at all. |
| SQLite database | No |
| User signup / login / logout / session persistence | No. The site says "Free, no sign-up". |
| Dashboard | No |
| Bookmarks | No |
| "Learn / Visualize / Practice" tabs on Bubble Sort | No. The lesson is one long scrolling page with 6 sections. |
| Step Forward / Step Backward / Play / Pause / Reset in the Bubble Sort visualization | No. The sorting simulation has only **▶ Sort / ⏹ Stop** and **⚡ New** plus a speed slider. |
| Vite dev-server API proxy | No. `vite.config.js` has no proxy. |
| Lucide React | Not a dependency |
| Vitest, React Testing Library, jest-dom, jsdom | Not dependencies; no test files |
| "205 failing tests across 4 test files" | No test files exist |

**Most likely explanation:** there is a newer version of the project on your computer that was never pushed to GitHub. The "Update Authentication" commit message supports this — the authentication work may have been intended for this commit but was not included.

**Why this matters:** if that local version exists, building auth, a backend and tests from scratch here would duplicate (and conflict with) your work. **This must be resolved before implementation starts** — see the decision list in `IMPLEMENTATION_PLAN.md`.

## 6. Baseline build and run results

| ID | Check | Command / method | Result | Status |
|---|---|---|---|---|
| B-01 | Clean install from lockfile | `npm ci` | **FAILS** — `ERESOLVE`: `vite@8.1.0` is not accepted by `@vitejs/plugin-react@^4.2.0` (peer `vite ^4–^7`) | **Fail (P0)** |
| B-02 | Install bypassing peer check | `npm ci --legacy-peer-deps` | Installs | Pass (workaround only) |
| B-03 | Production build | `vite build` | Builds: 32 modules, JS 286.9 kB (87.7 kB gzip). Deprecation warnings from plugin/Vite version mismatch. | Pass with warnings |
| B-04 | Dependency vulnerabilities | `npm audit` | 9 findings: 1 critical (`vite`), 5 high (`postcss`, `nanoid`, `browserslist`, `source-map-js`, `react-router`), 3 moderate. All have fixes available. Most are build-time only. | Fail |
| B-05 | All routes load without console errors | Playwright: `/`, `/dsa`, `/dsa/sorting`, `/dsa/sorting/bubble-sort`, `/dsa/sorting/heap-sort`, `/dsa/graphs/dfs` | No console errors on initial load | Pass |
| B-06 | Unknown route | `/login`, `/dashboard` | Blank page under the navbar (no 404 route) | Fail |
| B-07 | Mark complete persists | Click "Mark complete" on Bubble Sort, reload | Persists in `localStorage` key `visualcs_progress` | Pass |
| B-08 | Lesson navigation with quiz in progress | Answer Q1 on Arrays › Introduction, click Next, open Arrays › Traversal | **Whole app goes blank.** `TypeError: Cannot read properties of undefined (reading 'q')` | **Fail (P0)** |
| B-09 | Code editor updates on lesson change | Open Arrays › Introduction, navigate to Traversal | Editor still shows Introduction's code | Fail |
| B-10 | Sidebar progress updates on Mark complete | Mark Arrays › Traversal complete | Sidebar still shows 0/7 with no ✓ until page reload | Fail |
| B-11 | BST delete of absent value | Delete 999 from default BST | Message says "🗑️ Deleted 999." (misleading) | Fail |
| B-12 | Mobile layout (390 px wide) | Screenshot | Sidebar fixed at 272 px; lesson content clipped; navbar links cut off | Fail |
| B-13 | Home page spacing | Measure `<h1>` position | Home has an extra 60 px top gap (padding applied twice) | Fail (minor) |
| B-14 | Live code execution (Piston) | `POST https://emkc.org/api/v2/piston/execute` with `print(1)` | **HTTP 401** — `"Public Piston API is now whitelist only as of 2/15/2026. Please host your own instance…"`. The app shows this to users as "Network error" or empty output. | **Fail (P1)** |

Evidence: screenshots and scripts in [`docs/17_EVIDENCE/phase0-baseline/`](../17_EVIDENCE/phase0-baseline/).

## 7. Risks identified before making changes

| Risk | Impact | Mitigation |
|---|---|---|
| A newer local version exists and is not on GitHub | Duplicate/conflicting work; your tested features could be lost | Ask you first (Decision 1) |
| Fresh clones cannot install | Anyone evaluating the project (examiner, recruiter) hits an error on step 1 | Fix first (P0) |
| Piston public API | The README calls it "free, no API key". **Verified:** the public instance returns HTTP 401 (whitelist-only since 15 Feb 2026), so "▶ Run" fails for everyone. | Decide approach (Decision 2) |
| Most lessons are placeholders | Site claims "134 interactive subtopics"; ~90% are empty | Honest labelling + rebuild (see gap analysis) |
| This session can read but not push to the repository | Work lives only in this container until pushed | I will not push without your approval; pushing needs write access to be granted |

## 8. What was changed in Phase 0

Nothing in the source code. Only these were **added** (not committed):

- `docs/reports/*.md` (these reports)
- `docs/17_EVIDENCE/phase0-baseline/` (screenshots and test scripts)

`node_modules/` and `dist/` were created by install/build. Both are git-ignored.
