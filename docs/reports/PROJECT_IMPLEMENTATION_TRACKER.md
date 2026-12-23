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

## Audit remediation — Batch 1 (data integrity)

| ID | Requirement | Priority | Main files | Status | Tests / evidence | Remaining |
|---|---|---|---|---|---|---|
| AU-01 | Failed saves never appear saved; visible states; kept locally | P0 | `ProgressContext.jsx`, `progressModel.js`, `SaveStatus.jsx` | ✅ Verified | TC-I1–I3; reproduction B | K-30 |
| AU-02 | Guest multi-tab safety | P0 | (Batch 1: `updateGuestState`; superseded by K-59 `guestStore.js`) | ✅ Verified after K-59 | TC-I10, TC-O1–O7 | Batch 1 had only narrowed the race — see K-59 |
| AU-03 | Expired-session detection and recovery | P0 | `AuthContext.jsx`, `ProgressContext.jsx`, `SaveStatus.jsx`, `AuthPages.jsx` | ✅ Verified | TC-I7–I9; reproduction C | K-31 |
| AU-04 | Exact practice statistics | P1 | `backend/app/progress.py` (`practice_stats`), `Dashboard.jsx`, `Practice.jsx` | ✅ Verified | TC-I11; reproduction D | K-33 |
| AU-16 | Retry, rollback, no duplicates | P0 | outbox, `client_id`, migration v2 | ✅ Verified | TC-I2, I4–I6, I12–I14 | — |
| AU-23 | Failure-path tests | P0 | `batch1.test.jsx`, `test_batch1.py`, `batch1.spec.js` | ✅ 46 tests added | `docs/17_EVIDENCE/batch1/` | Other browsers (K-20) |
| DOC-1 | Correct persistence claims | P1 | docs | ✅ Done | this changelog | — |

## Audit remediation — Batch 2 (portability and hygiene)

| ID | Requirement | Priority | Main files | Status | Tests / evidence | Remaining |
|---|---|---|---|---|---|---|
| AU-13 | Developer scripts work on Windows | P2 | `scripts/py.mjs`, `scripts/verify_listings.py`, `package.json`, `playwright.config.js` | ✅ Verified on Linux; Windows logic unit-tested | TC-J1–J5 | Real Windows run via CI (needs push) |
| DOC-5 | Accurate Windows setup docs | P2 | `README.md`, `DEPLOYMENT.md` | ✅ Done | — | Same |
| AU-05 | Drawer focus management | P2 | `Sidebar.jsx`, `LessonPage.jsx`, `app.css` | ✅ Verified | TC-J6, TC-J7 | Manual screen-reader test (K-21) |
| AU-06 | Bounded rate-limiter memory | P3 | `backend/app/security.py` | ✅ Verified | TC-J8, TC-J9 | Per-process limiter (K-10) |
| AU-12 | Guest reset | P3 | `Dashboard.jsx`, `ProgressContext.jsx` | ✅ Verified | TC-J10 | — |
| AU-14 | CI pipeline | P3 | `.github/workflows/ci.yml` | 🟡 Written and validated, not run | TC-J11; TC-J12 ⛔ | Needs a push |
| AU-15 | LICENSE file | P3 | `LICENSE`, `README.md`, `package.json` | ✅ MIT, chosen by the owner | — | — (copyright name confirmed by the owner) |
| DOC-7 | TC-C9 table row | P4 | `TEST_CASES.md` | ❎ False positive; trailing space removed | table check | — |

## Audit remediation — Batch 3 (practice quality)

| ID | Requirement | Priority | Main files | Status | Tests / evidence | Remaining |
|---|---|---|---|---|---|---|
| ED-01 | Different practice on every retake | P2 | `generators.js`, `Practice.jsx`, `LessonPage.jsx`, all lesson files | ✅ Verified | TC-K1–K5, K11, K12, K15 | K-36, K-37 |
| ED-02 | Misconception-based predict-next options | P2 | `generators.js`, lesson files | ✅ Verified | TC-K6–K9 | K-38 |
| ED-03 | Lesson-specific hints | P3 | `lessons/index.js`, `generators.js` | ✅ Verified | TC-K10 | — |
| ED-08 | Computed checks where possible | P2 | `checks.js`, lesson files, `lessons.test.js` | 🟡 31/88 computed; rest reviewed manually | TC-K13 | K-35 |
| ED-09 | Content corrections | P2 | `sorting.js` | ✅ Verified | TC-K14 | Teacher review recommended |

## Audit remediation — Batch 4 (Stage 1 completeness)

| ID | Requirement | Priority | Main files | Status | Tests / evidence | Remaining |
|---|---|---|---|---|---|---|
| AU-08 | Complexity in the Visualize tab | P2 | `complexity.js`, `Visualizer.jsx` | ✅ Verified | TC-L1–L3 | — |
| AU-07a | Hashing: chaining + linear probing | P1 | `algorithms/hashing.js`, `lessons/hashing.js`, `HashTableView` | ✅ Verified | TC-L4, L5, L12–L14 | Hash maps/sets as separate lessons (planned) |
| AU-07b | Recursion: call stack + backtracking | P1 | `algorithms/recursion.js`, `lessons/recursion.js`, `CallStackView`, `BacktrackView` | ✅ Verified | TC-L6, L7, L12–L14 | Recursion tree, base-case lessons (planned) |
| AU-07c | Strings: palindrome + frequency/anagrams | P1 | `algorithms/strings.js`, `lessons/strings.js`, `StringView` | ✅ Verified | TC-L8, L9, L12–L14 | Pattern matching (planned) |
| AU-07d | Heap: min-heap/priority queue + heapify | P1 | `algorithms/heaps.js`, `lessons/heaps.js` | ✅ Verified | TC-L10, L11, L12–L14 | Max-heap lesson (planned) |
| — | Bundle size after 30 lessons | P3 | `LessonPage` chunk | 🟡 Documented (K-39) | build log | Per-topic code-splitting |

## Audit remediation — Batch 5 (learning experience)

| ID | Requirement | Priority | Main files | Status | Tests / evidence | Remaining |
|---|---|---|---|---|---|---|
| ED-07 | Worked examples and prerequisite links | P2 | `LessonPage.jsx` (`WorkedExample`, `LessonLinks`), `lessons/prerequisites.js` | ✅ Verified | TC-M1–M3 | Snapshots of wide inputs are small on phones (K-46) |
| ED-04 | Mastery separate from visited/completed | P2 | `progress.py` (`latest`), `progressModel.js` (`masteryFrom`), `ProgressContext.jsx`, `Practice.jsx`, `Dashboard.jsx`, `lessonKeys.js` | ✅ Verified | TC-M4–M6 | Completion stays a student choice (decision 36) |
| ED-06 | Predict-before-you-step mode | P2 | `Visualizer.jsx`, `practice/generators.js` (`predictOptions`), lesson `predict` configs | ✅ Verified | TC-M7, M8 | Uneven density (K-47) |
| ED-05 | Sorting comparison mode | P2 | `pages/ComparePage.jsx`, `App.jsx` | ✅ Verified | TC-M9, M14 | Sorting only (K-48) |
| AU-09s | Fill in the missing line | P2 | `scripts/build_fill_line_bank.py`, `practice/fillLineBank.json`, `generators.js` (`fillLine`), `lessons/index.js` | ✅ Verified | TC-M10–M12 | 23/30 lessons (K-42); proven on one input (K-43); long-term code running needs a decision (K-44) |
| ED-10 | Reading lessons quality | P3 | `data/legacyContent.js` | ✅ Verified | TC-M13 | Still reading lessons (not converted) |

## Code execution — Phase 2 (Python in the browser)

| ID | Requirement | Priority | Main files | Status | Tests / evidence | Remaining |
|---|---|---|---|---|---|---|
| EX-1 | `ExecutionResult` contract, registry, `ExecutionManager` | P1 | `src/execution/{contract,languages,ExecutionManager}.js` | ✅ Verified | unit | — |
| EX-2 | Self-hosted Pyodide 314.0.8 in an opaque-origin sandboxed iframe + module Worker | P1 | `public/runner/*`, `providers/pyodideProvider.js`, `scripts/vite-plugin-pyodide.mjs`, Flask serving | ✅ Verified in Chromium | TC-N1–N11, pytest | Other browsers (K-50) |
| EX-3 | SA-1 authentication boundary | P0 | sandbox, CSP, protocol | ✅ Verified in Chromium | TC-N12, N13 | Other browsers |
| EX-4 | SA-2 network channels (fetch, XHR, WebSocket, EventSource, sendBeacon, images, forms, imports, nested workers, frames, styles, scripts, media, ping) | P0 | runner CSP | ✅ Verified in Chromium | TC-N14 | Other browsers |
| EX-5 | SA-3 message validation (source, origin, runId, type, shape, size) | P0 | `protocol.js`, runner | ✅ Verified | TC-N15 + 17 unit cases | — |
| EX-6 | Time/output limits, terminate + restart, cancellation, failure states, no unsafe fallback | P1 | runner, provider, page | ✅ Verified in Chromium | TC-N6–N9, N16, N17 | — |
| EX-7 | Browser matrix | P1 | `playwright.config.js`, CI `python-browsers` | ⏳ Prepared, **not run** | — | Needs installed browsers or a CI run (push approval) |

## K-59 — multi-tab data integrity

| ID | Requirement | Priority | Main files | Status | Tests / evidence | Remaining |
|---|---|---|---|---|---|---|
| K-59a | Guest changes from several tabs never lost | P0 | `src/context/guestStore.js`, `ProgressContext.jsx` | ✅ Verified (Chromium) | TC-O1–O5, O8 | Other browsers (K-60) |
| K-59b | Changes survive an immediate reload or tab close | P0 | write-ahead journal in `guestStore.js` | ✅ Verified (Chromium) | TC-O6, O7, O9 | Browsers without Web Locks (K-62) |
| K-59c | No racy fallback without IndexedDB | P0 | single-writer / memory tiers, `SaveStatus.jsx` | ✅ Verified (unit) | TC-O10 | — |
| K-59d | Signed-in outbox keeps every unsent change | P0 | `progressModel.js` (per-op keys) | ✅ Verified (unit) | TC-O11 | — |

## K-59 audit

| ID | Finding | Severity | Main files | Status | Tests / evidence |
|---|---|---|---|---|---|
| A1 | Replay protection capped at 1,000 ids | High | `guestStore.js` (watermark) | ✅ Verified | TC-O13 |
| A2 | Failed commit not retried; warning cleared too early | High | `guestStore.js` (`commit`), `ProgressContext.jsx` | ✅ Verified (sim. + real) | TC-O14–O16 |
| O1 | Outbox re-send of an older change by another tab | High | `ProgressContext.jsx` (`flush`/`sendQueued`) | ✅ Verified (sim.); without Web Locks: K-64 | TC-O17 |
| A7 | Change vanished before the login check finished | Medium | `guestStore.js` (`snapshot`) | ✅ Verified (sim.) | TC-O18 |
| A8 | Sign-in could wait forever | Medium | `guestStore.js` (`takeForSync`) | ✅ Verified (sim.) | TC-O19 |
| A3, A4, A5, A6, T1 | Reopen, blocked, periodic recovery, "Saving…", test weakness | Medium/Low | `guestStore.js`, `SaveStatus.jsx`, tests | ✅ Verified | `k59-audit.test.jsx` |

## Code execution Phase 3 — server foundation

| ID | Item | Main files | Status | Evidence |
|---|---|---|---|---|
| P3-a | Blueprint and API boundaries | `backend/app/execution/__init__.py` | ✅ Verified | TC-P1–P3 |
| P3-b | Provider-neutral interface, contract mirror, mock | `execution/providers/`, `contract.py` | ✅ Verified (mock = plumbing only) | TC-P2, P11 |
| P3-c | Migration v4 + rollback; concurrent-start fix | `db.py` | ✅ Verified | TC-P9, P10 |
| P3-d | Shared SQLite limiter, trusted proxies, configurable sign-up limit | `security.py`, `auth.py`, `__init__.py` | ✅ Verified | TC-P6 |
| P3-e | Auth, ownership, CSRF, validation | `execution/__init__.py` | ✅ Verified | TC-P3, P4 |
| P3-f | Admission, queue, cancel, breaker, degradation | `admission.py`, `breaker.py` | ✅ Verified | TC-P5, P7, P8 |
| P3-g | No-provider mode; frontend server provider | `providers/__init__.py`, `serverProvider.js`, `languages.js` | ✅ Verified (Linux); Windows via CI after a push | TC-P1, e2e |
| P3-h | SA-4 scan, SA-5 scan, pip-audit, CI steps | `scripts/scan-dist.mjs`, tests, `ci.yml` | ✅ Verified locally; CI not run | TC-P13 |
| P3-i | Live conformance, engine hardening, deployment check (SA-6/7/15) | — | ⏳ Phase 4 | TC-P12 |

## Code execution Phase 4 — engine evaluation

| ID | Item | Status | Evidence |
|---|---|---|---|
| P4-a | Judge0 adapter + hardened deployment | ✅ Verified live | conformance 26/26; listings 78/78; `phase4/01`–`07` |
| P4-b | Piston adapter + deployment | ⚠️ Implemented; fake-engine tests only | `phase4/00` (cgroup v2 required) |
| P4-c | Gate script and manual CI job | ✅ Gate run on Judge0; CI job not run (needs push) | `phase4/02` |
| P4-d | Engine-side retention (clean-up) | ✅ Verified (0 submissions left) | report |
| P4-e | Windows engine set-ups | ⏳ Not verifiable here | report |
| P4-f | Production engine choice | ⏳ Owner decision (recommendation: Judge0 pilot, Piston gate before long-term) | report |
