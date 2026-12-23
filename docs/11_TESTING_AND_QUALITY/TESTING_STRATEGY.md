# Testing Strategy

**Purpose:** define what is tested, how, and why. This lets anyone judge whether the tests support the completion claims.

## 1. Principles

0. **Test the failure paths, not only the happy path.** Added after the Stage 1 audit (AU-23): every saving feature is tested with the server down, slow, rejecting, unauthorised and with lost responses.
1. **A test passes only if it checks behaviour.** For example, "sorts correctly" compares against an independent sort, and "saved to the account" logs in from a second browser context.
2. **Independent oracles for algorithms.** Tracer outputs are checked against brute force or reference implementations, over hundreds of seeded random inputs.
3. **Test the real stack end to end.** Playwright drives the built frontend against the real Flask server and a fresh SQLite database.
4. **Regression tests for every bug found.** Each defect fixed during Stage 1 has a test that failed before the fix (see the execution report).
5. **Answers are computed, not hand-typed.** Trace and predict-next questions come from tracers; hand-written "predict the output" answers carry a `check()` that tests run against the tracer.

## 2. Test levels

| Level | Tool | Location | What it covers | Count |
|---|---|---|---|---:|
| Algorithm unit | Vitest | `src/algorithms/*.test.js` | Correctness, invariants and exact counters of all tracers | 114 (112 run + 2 intentionally skipped) |
| Lesson integrity | Vitest | `src/lessons/lessons.test.js` | 30 lessons: 10 sections, 4 languages, marker ↔ step ↔ note consistency, presets/random/defaults valid, practice well-formed, answer checks (and that they reject a wrong key), complexity bound holds on every input | 220 |
| New tracers (Batch 4) | Vitest + independent oracles | `src/algorithms/{hashing,recursion,strings,heaps}.test.js` | `Set` model, brute-force subsets, reverse/sorted comparisons, heap property and extraction order | 21 |
| Complexity strip & new lessons (Batch 4) | Vitest + RTL | `src/components/batch4.test.jsx` | Strip text for all 30 lessons; each new lesson opens with three tabs, controls and the strip | 39 |
| Learning experience (Batch 5) | Vitest + RTL | `src/lessons/batch5.test.jsx` | Prerequisites (valid, acyclic), worked examples for 30 lessons, mastery (counts, header, summary, dashboard), predict-mode fairness for 30 lessons, comparison lockstep and counts, fill-in-the-line bank matches the code, **client–server contract** (every question id/type passes the server's own rules, read from `validation.py` and `db.py`) | 77 |
| Fill-in-the-line bank | Python (runs every mutated program) | `npm run build:fill-bank` → `scripts/build_fill_line_bank.py` | Every wrong option compiles and changes the output; CI checks the committed bank is reproducible | 57 lines |
| Practice quality (Batch 3) | Vitest + independent reference implementations | `src/practice/batch3.test.jsx` | Seeded sessions, retakes differ, generated answers vs independent code, distractor rules, wording shape, lesson hints, option shuffling, "Practise again", heap sort complexity | 31 |
| Engine & components | Vitest + RTL + jsdom | `src/engine/engine.test.jsx`, `src/components/components.test.jsx` | Parsers, code markers, trace recorder, `usePlayer` (fake timers), Visualizer, CodePanel, Markdown safety, ErrorBoundary, grading, validation | 36 |
| State & pages | Vitest + RTL | `src/context/context.test.jsx`, `src/pages/pages.test.jsx` | Guest storage & migration, offline mode, shared progress store, Practice flow, dashboard summary, page rendering, every lesson view at three steps | 42 |
| Persistence & failure paths (Batch 1) | Vitest + RTL + in-memory fake API | `src/context/batch1.test.jsx` | Outbox, retry/backoff, rollback, lost responses, coalescing, reload persistence, 401 expiry and replay, guest multi-tab, statistics beyond 300 | 23 |
| Portability & hygiene (Batch 2) | Vitest + RTL | `scripts/py.test.js`, `src/components/batch2.test.jsx` | Python resolution on Windows/Linux/macOS, shell-free DB removal; Contents drawer as a modal dialog; guest reset | 10 |
| API | pytest + Flask test client | `backend/tests/` | Auth, sessions, validation, authorization, CSRF, rate limiting (incl. bounded memory), progress/bookmarks/attempts/sync, constraints, migrations (v1→v2 and rollback), idempotent `client_id`, statistics, headers, errors, SPA serving | 80 |
| End-to-end | Playwright + Chromium | `e2e/guest.spec.js`, `account.spec.js` | Real user journeys incl. two-device sync and regression scenarios | 18 |
| Failure-path E2E (Batch 1) | Playwright (`page.route` to fail/abort requests, cookie clearing, two tabs) | `e2e/batch1.spec.js` | API down, reload while offline, rejection rollback, lost response, expired session, >300 attempts, normal-path regression | 8 |
| Responsive | Playwright | `e2e/responsive.spec.js` | No horizontal overflow at 390 px and 820 px on 6 pages; menu and drawer | 2 |
| Keyboard & guest reset E2E (Batch 2) | Playwright | `e2e/batch2.spec.js` | Drawer focus trap / inert page / focus restore on a phone; guest reset across two tabs | 2 |
| Accessibility | Playwright + axe-core | `e2e/a11y.spec.js` | No serious/critical WCAG 2.0/2.1 A/AA violations on 11 pages | 11 |
| Code listings | g++ (C++17), javac/java, Python | `npm run verify:listings` → `scripts/verify_listings.py` | All 117 listings (90 lesson + 27 reading) compile and run | 117 |
| New lessons E2E (Batch 4) | Playwright + axe-core | `e2e/batch4.spec.js`, `e2e/a11y.spec.js` | Complexity strip in a real browser, chaining, stack overflow, step forward/back + practice on each new lesson; 6 more pages scanned | 4 + 6 |
| Multi-tab data integrity (K-59) | Vitest + fake-indexeddb (spec-conformant transactions) | `src/context/k59.test.jsx` | Several independent stores ("tabs") on one database, changes started at seeded random moments so reads and writes overlap: completions, answers (2 and 4 tabs), bookmark toggles, mixed, same-lesson visit vs completion, reset vs change; journal replay after reload, closed tab (Web Locks) and crash (no double apply); single-writer and memory tiers; outbox per-op keys, migration, coalescing, ordering. **A negative control loses updates; sabotaging the store's atomicity fails 7 tests, disabling the journal fails 2** | 23 |
| Phase 4 — engine adapters (fake engines) | pytest | `backend/tests/test_providers.py` | Judge0 submit/poll/read-and-delete, status mapping (incl. measured SIGXFSZ case), deadline, Stop, clean-up, Java launcher; Piston runtime discovery, limits, status mapping, Java compile errors. **Piston fakes are not evidence that Piston works** | 26 |
| Phase 4 — live engine gate | pytest + script, real Judge0 | `test_conformance.py` (`VLP_CONFORMANCE_PROVIDERS=judge0`), `scripts/provider_gate.py` | 26 conformance cases; 78 listings vs local compilers; latency; Stop; plus isolation, access and degradation probes (evidence `phase4/`) | manual |
| Phase 3 — server execution | pytest | `backend/tests/test_execution.py` | API, contract mirror, configuration and unsafe start-up, no-provider mode, auth/ownership/CSRF (SA-9), validation (SA-10), quotas and queue, cancel, degradation with a fake HTTP engine (SA-11), secrets not logged (SA-13), retention/schema (SA-12), migration v4 + rollback, concurrent migrations, SQLite limiter, trusted proxies, SA-5 static scan | 56 |
| Phase 3 — cross-process limits (SA-8) | pytest, 2 real server processes | `backend/tests/test_execution_processes.py` | Exact per-user quota, in-flight and global limits across processes; negative control with the memory limiter | 4 |
| Phase 3 — conformance | pytest | `backend/tests/test_conformance.py`, `conformance_fixtures.py` | 13 cases × C++/Java through the API (mock = plumbing only); every fixture compiles with g++/javac | 52 |
| Phase 3 — frontend server provider | Vitest | `src/execution/serverProvider.test.js` | Registry, availability states, run mapping, error mapping, Stop → cancel, client-side limits | 14 |
| Phase 3 — no-provider mode E2E | Playwright | `e2e/execution-server.spec.js` | C++/Java not available; Python and progress unaffected | 1 |
| Phase 3 — static | Node script | `scripts/scan-dist.mjs` (`npm run scan:dist`), `pip-audit` | SA-4, SA-14 | — |
| K-59 audit — fault injection, simulated | Vitest + fake-indexeddb | `src/context/k59-audit.test.jsx` | Replay after 1,100 later changes, in-order replay, watermark pruning; aborted transactions retried in order with the banner; closed connection reopened; "blocked" open; periodic recovery of closed tabs' journals; "Saving…" when the journal write is refused; change made before the login check finishes; bounded sign-in wait; **two signed-in tabs with network delays (outbox send lock), with a negative control** | 14 |
| K-59 audit — fault injection, real browser | Playwright (Chromium), faults injected before the app loads | `e2e/k59-audit.spec.js`, `e2e/k59-signed-in.spec.js` | Aborted IndexedDB transactions; reload while commits fail; no IndexedDB (single writer across two tabs); neither IndexedDB nor Web Locks; two signed-in tabs on the same lesson | 5 |
| Multi-tab data integrity E2E (K-59) | Playwright, two real tabs (separate processes), production build | `e2e/k59.spec.js` | Rapid simultaneous bookmarks, completions and practice answers; the original AU-02 click ×15; change + immediate reload ×10; change + immediate tab close ×10. The same spec reproduces the losses on the pre-fix build | 6 |
| Python execution (Phase 2) | Vitest + RTL + jsdom (simulated runner) | `src/execution/execution.test.jsx` | Result contract; 17 forged/malformed runner messages (SA-3); manager validation and lazy providers; provider: sandbox attribute, unsupported detection (no iframe), hello timeout, runId checks, backstop timeout, cancel, concurrent runs; page states; JS ↔ Flask runner-policy contract | 45 |
| Python execution E2E (Phase 2) | Playwright (real Pyodide, production build) + canary HTTP server | `e2e/python-execution.spec.js` | Self-hosting, stdin/output exactness, syntax and runtime errors, exit codes, output and memory limits, time limit, Stop, state isolation, served headers, **SA-1** (signed-in API, cookies, storage, DOM, eval, BroadcastChannel), **SA-2** (every network channel from Python and from the runner page, with positive controls), **SA-3** (forgeries during a real run), download failure + Retry, unsupported browser, phone layout. Runs in Chromium; `VLP_BROWSERS=firefox,webkit,msedge` adds other engines | 23 |
| Production headers for the runner (Phase 2) | pytest | `backend/tests/test_execution_assets.py` | Runner CSP and framing, the rest of the app still `DENY`, wasm type, immutable caching, CORS, pre-compressed copies chosen by `Accept-Encoding`, path checks | 5 |
| Learning experience E2E (Batch 5) | Playwright + axe-core | `e2e/batch5.spec.js`, `e2e/a11y.spec.js` | Prerequisite links and worked example, predict mode, comparison (lockstep, readable counts), worked examples never cut off, fill-in-the-line question, a signed-in student's fill-in-the-line answer saved on the server, reading-lesson quiz length; axe on `/compare` and a Learn tab | 10 + 2 |
| CI | GitHub Actions (Linux, Windows, macOS) + actionlint | `.github/workflows/ci.yml` | Runs all of the above on every push/PR. Validated locally; **not yet run** (branch not pushed) | — |
| Static analysis | ESLint 10 (+ React Hooks 7) | `eslint.config.js` | Unused code, hook rules, React Compiler rules — `src/`, `scripts/`, `e2e/`, configs | — |
| Dependencies | `npm audit`, `pip-audit` | — | Known vulnerabilities | — |
| Performance | Vitest script, Python script, Playwright | `scripts/perf/` | Trace time, API latency, page load | — |

## 3. Test environments

| Item | Value |
|---|---|
| OS | Linux container (4 vCPU Intel Xeon @ 2.30 GHz) |
| Node / npm | 22.23.5 / 10.9.9 |
| Python | 3.13.18; Flask 3.1.3; Werkzeug 3.1.9 |
| Browser | Chromium (Playwright 1.63.0) |
| Compilers | g++, javac/java (system), python3 |
| Database | Fresh temporary SQLite file per pytest test and per E2E run |

## 4. Test data

- **Seeded randomness** (`seededRandom` / mulberry32) makes random-input tests reproducible.
- Pytest uses a temporary database per test (`tmp_path`), and the rate limiter is cleared between tests.
- E2E creates unique accounts (`student<timestamp>@example.com`) and deletes them at the end. With `CI=1`, Playwright starts fresh servers and deletes the E2E database first.

## 5. How to run

```bash
npm test
```

```bash
npm run test:backend
```

```bash
npm run build && npm run e2e
```

```bash
npm run verify:listings
```

```bash
npx vitest run --coverage --coverage.include='src/**'
```

## 6. Out of scope / not tested

| Not tested | Why |
|---|---|
| Browsers other than Chromium (Firefox, Safari) | Only Chromium is installed in this environment |
| Real mobile devices | Emulated viewports only |
| Screen-reader user testing | Automated axe checks plus semantic markup only; no manual assistive-technology session |
| Load testing at scale (many concurrent users) | Single-machine latency was measured; no load generator or production hardware |
| TLS / reverse-proxy configuration | Not set up in this environment |
| The optional Piston runner | Requires a self-hosted Piston server |
| Pedagogical effectiveness | Needs studies with real students |
