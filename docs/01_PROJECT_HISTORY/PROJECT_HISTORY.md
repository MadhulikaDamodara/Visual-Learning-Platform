# Project History

Based on verified git history plus the work recorded in this repository's reports. No authorship is inferred beyond what git shows (see the [contribution record](../13_PERSONAL_CONTRIBUTION/CONTRIBUTION_RECORD.md)).

## Timeline

| Date | Commit | Author (git) | Event |
|---|---|---|---|
| 2026-06-22 | `190eca5` | MadhulikaDamodara | Repository created (2-line README) |
| 2026-12-21 | `79e58bb` | Damodara Lakshmi Madhulika | "Update Authentication": the whole prototype added in one commit (25 files, 7,628 lines). Despite the message, it contains no authentication code |
| 2026-12-21 | `77b13a8` | Damodara Lakshmi Madhulika | README merge-conflict resolution (baseline for this work) |
| 2026-12-21 | `420b74c` | Claude (AI assistant) | Phase 0–2 discovery reports |
| 2026-12-21 | `03f362c` | Claude (AI assistant) | Stage 1: engine, 22 lessons, Flask API, tests |
| 2026-12-21 | `3108ec9` | Claude (AI assistant) | Progress-downgrade race fix, accessibility, code-splitting, perf tooling |
| 2026-12-21 | `5a162d7` | Claude (AI assistant) | Page-jump fix, screenshots |
| 2026-12-21 | (later commits) | Claude (AI assistant) | Documentation and final verification |

All Stage 1 commits are on the local branch `feature/stage1-mvp`. They had **not been pushed** when this was written (pushing needs the owner's approval and write access).

## The prototype ("VisualCS v3") — state at `77b13a8`

- Frontend-only React + Vite app with a 134-subtopic DSA curriculum outline.
- 13 subtopics had content. 8 more had content in two data files that the app never imported.
- 8 hand-written animations (array, stack, queue, linked list, sorting, searching, BST, hashing). 94 subtopics showed a placeholder simulation with "Operation 1–4" buttons.
- Code editor calling the public Piston API (no longer publicly available).
- `localStorage` progress (mark complete only).
- Could not be installed from a fresh clone (`npm ci` peer-dependency failure).

The project brief describes a later local version with Flask, SQLite, authentication, bookmarks, tabs and step controls. **The owner confirmed that no such version exists** ("No, build from GitHub"), so Stage 1 implemented those parts from the GitHub code.

## Stage 1 — what changed and why

1. **P0 fixes:** dependency conflict and vulnerabilities, crash on lesson change, 404s, error boundary, removal of fake content.
2. **Engine redesign:** from live animation to recorded traces (needed for step-back and code sync).
3. **Content:** 22 lessons written to a 10-section structure; 11 prototype lessons kept as reading lessons, with 3 code-listing bugs fixed.
4. **Backend:** Flask + SQLite accounts and progress API with tests.
5. **Quality:** responsive layout, accessibility, code-splitting, 5 test layers, performance measurements, documentation.

Details: [PROJECT_CHANGELOG.md](../reports/PROJECT_CHANGELOG.md), [PROJECT_DECISIONS.md](../reports/PROJECT_DECISIONS.md).
