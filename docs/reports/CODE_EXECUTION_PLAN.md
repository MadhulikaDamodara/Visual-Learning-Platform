> **Status (2026-12-22):** approved by the owner after independent review; **Phases 2–7 implemented** (Phase 4: [evaluation](PHASE4_PROVIDER_EVALUATION.md); Piston still to be verified on a cgroup v2 host; no engine approved for production) — see [CODE_EXECUTION.md](../03_SYSTEM_ARCHITECTURE/CODE_EXECUTION.md). Kept as approved; findings since then are recorded in the architecture document.

# VLP student code execution — final revised plan (for approval)

**Status:** plan only. The repository is unchanged (`feature/stage1-mvp` @ `9a86568`, clean, 12 commits ahead of `main`, not pushed). Nothing is implemented, and nothing here is claimed as working unless marked **Measured**.

**Evidence labels:**
- **Measured:** tested in this work, using a real Judge0 1.13.1 on a cgroup v1 Linux container and real Pyodide 314.0.8 in headless Chromium.
- **Reported:** from documentation, public issue trackers or source code, not run by me.
- **Unverified:** neither measured nor documented.

**What changed after your review:**
- D1 now treats the provider as an open question decided by a **test gate**, and Judge0 1.13.1 is no longer the intended production provider.
- D2 adds a four-browser test matrix and a defined no-unsafe-fallback rule.
- D5 adds configurable quotas, a shared limiter that works across processes, and fair treatment of shared college IP addresses.
- D6 adds the verified lesson count and an extensible exercise schema.
- New sections: security acceptance criteria, infrastructure requirements and a test plan.

---

## 0. Findings since the last review

| Question | Finding | Evidence |
|---|---|---|
| Lesson count (22 vs 30) | **30 interactive lessons.** The audit's 22 was correct at Stage 1 (commit `03f362c`); Batch 4 (`9732289`) added 8 (hashing ×2, recursion ×2, strings ×2, heap ×2). Reading lessons went from 11 to 9, because two became interactive. Catalogue: 134 subtopics = 30 interactive + 9 reading + 95 planned | Measured (counted from the code's own registry: `LESSONS.length`, `catalogStats()`) |
| Is there an official, maintained Judge0 with cgroup v2? | **No.** Release tags end at **v1.13.1** (April 2024). The `development` branch is active (commits in December 2026) but still builds on `judge0/compilers:1.4.0` and still documents the cgroup v1 boot setting. cgroup v2 exists only in unmerged PRs (#606, #608) and community forks, which are excluded by your rules | Measured (`git ls-remote`, branch contents); Reported (issue #543) |
| So the cgroup v2 candidate is… | **Piston** (MIT, active, single container, isolate with cgroup v2) | Reported (source read) |
| Can Piston be verified here? | **No.** This test VM is cgroup v1, my session is managed through those cgroups (switching would destabilise it), and there is no `/dev/kvm` for a nested VM. Verification moves to a **gate on a real cgroup v2 host** (§2, Phase 4) | Measured |

---

## 1. Final revised D1–D6

### D1 — Server execution provider (C++, Java; later more)

- **Recommendation:**
  - Build the **provider-independent interface** plus a **conformance test suite**.
  - Implement **two adapters**:
    - **Piston**: the production candidate for cgroup v2 hosts;
    - **Judge0 1.13.1**: a **reference/legacy adapter**, for cgroup v1 hosts only, not the long-term production provider.
  - **The production provider is chosen only after the evaluation gate (Phase 4)** passes on a real host. Until then, no provider is described as production-ready.
- **Alternatives:**
  - (a) Judge0 1.13.1 as the long-term provider: rejected (cgroup v1 ends; release from 2024).
  - (b) Judge0 community forks with cgroup v2: rejected (unreviewed).
  - (c) Judge0 per-process mode on cgroup v2: rejected, Measured unsafe (Java cannot start; one run used 17.5 s of CPU against a 2 s limit).
  - (d) Compilers run directly by Flask: rejected (no sandbox).
  - (e) A paid hosted API: rejected (constraint).
- **Why:**
  - It keeps providers replaceable without touching the learning platform.
  - It uses the one verified engine (Judge0) to prove the interface and conformance suite now.
  - Piston, the only maintained cgroup v2 candidate, is judged by the same tests on the right kind of host.
- **Trade-offs:**
  - Two adapters cost more than one, but each is small (`submit`, `fetch`, `cancel`, `languages`, status mapping).
  - **Piston:** light; no authentication; memory unlimited by default; runtimes downloaded after start.
  - **Judge0:** heavy (14.2 GB image, four services); token authentication; old toolchains (GCC 9.2, Java 13).
- **Security:**
  - Both providers run **privileged containers**, so they must run on a **dedicated execution host**, reachable only from Flask, never on the VLP data host.
  - Piston must sit behind Flask, because it has no authentication of its own, and bind only to the private interface.
  - Mandatory Piston limits: memory, concurrency, output, run and compile time, network off.
  - Judge0: token, telemetry off, network off, delete-after-read, and restricted log access (its logs contain secrets; Measured).
- **Windows:**
  - **No provider (option A)** is a fully supported mode: Python, lessons, practice and progress all work, and C++/Java show "not available on this server".
  - Real C++/Java on a Windows PC: an **Ubuntu 24.04 VM** (Hyper-V or VirtualBox, free; cgroup v2 by default, no boot changes) running Piston. Unverified; it is part of the gate.
  - **Unverified, tested at the gate with a script:** Docker Engine inside WSL2 Ubuntu running Piston, and Docker Desktop running Piston.
  - Docker Desktop with Judge0: not supported (Reported failure; Measured workaround unsafe).
- **Extensibility:**
  - New provider = one adapter class that passes the conformance suite.
  - New language = registry entry plus provider configuration plus a green conformance suite.
  - The learning platform only ever sees `ExecutionResult`.
- **Infrastructure and cost:**
  - An execution host:
    - Piston: Linux, cgroup v2, Docker, about 2 vCPU, 4 GB RAM, 20 GB disk;
    - Judge0: Linux with cgroup v1, about 4 GB RAM, 30 GB disk.
  - No new Python packages.
  - Free software only; hosting can be your own VM or an institutional server.

### D2 — Python in the browser (Pyodide)

- **Recommendation (approved direction, unchanged):**
  - Self-hosted Pyodide 314.0.8;
  - an **opaque-origin sandboxed iframe** (`sandbox="allow-scripts"`, no `allow-same-origin`);
  - a **module Worker** created from a `data:` URL;
  - a **runner CSP** whose `connect-src` allows only the Pyodide asset path;
  - a narrow `postMessage` protocol;
  - hard stop by terminating the Worker.
- **Added:**
  - **Four-browser test matrix** (Chromium, Edge, Firefox, Safari/WebKit).
  - **No unsafe fallback:** if a browser cannot run the sandboxed design, Python shows "not supported in this browser" with the reason.
  - An optional safe alternative for such browsers: a runner on a **separate origin** (`VLP_RUNNER_ORIGIN`), where a normal module Worker works, at the cost of a second (sub)domain.
- **Alternatives:**
  - a same-origin Worker: rejected (the browser would attach the session cookie);
  - the main thread: rejected (freezes the page);
  - server-side Python: rejected (load and server dependency).
- **Why:** Measured in Chromium:
  - the frame's origin is `null`;
  - cookies and `localStorage` are inaccessible;
  - without the CSP, a request reached the server **with no cookie**;
  - with the CSP, requests to the app and the internet were **blocked before any connection**;
  - stdin, errors and the stop all worked.
- **Trade-offs:**
  - Start about 2.0 s, restart after a stop about 1.8 s.
  - First download about 19 MB uncompressed; it must be served compressed and cached.
  - No soft interrupt.
  - The output cap must stop the program, not just truncate.
  - Tracebacks need trimming of one internal frame.
- **Security:**
  - The authentication boundary is preserved by several independent layers: opaque origin; no cookie on cross-site requests; the CSRF header forces a preflight the API never approves; the CSP blocks all network access; no top navigation, popups or forms; validated messages; the server never trusts results.
  - `/runner/*` needs a header exception (the app sends `X-Frame-Options: DENY`): `SAMEORIGIN`, `frame-ancestors 'self'` and its own CSP.
  - Not protected: browser exploits, and CPU use until the time limit fires.
- **Windows:** no impact; the browser does everything.
- **Extensibility:** other browser runtimes (for example QuickJS for JavaScript) reuse the runner pattern and the same result contract.
- **Infrastructure and cost:** npm `pyodide@314.0.8` (MPL-2.0), about 14 MB of static files, no server cost.

### D3 — Editor (approved)

- **Recommendation:**
  - **CodeMirror 6**, lazy-loaded (+203 kB gzip on first editor open, Measured).
  - `@codemirror/lang-python`, `-cpp` and `-java`.
  - `<textarea>` fallback if the chunk fails to load.
- **Accessibility and mobile:**
  - Keyboard access, with **Esc then Tab** to leave the editor, so Tab can indent without trapping focus.
  - Visible focus.
  - A labelled editor region announcing language and line.
  - The editor fills the width at 390 px, with run controls kept reachable.
  - axe scans and a phone-size Playwright run.
- **Alternatives:** Monaco (724 kB gzip; unsupported on mobile per its README); textarea only.
- **Security:** MIT, no network access, no `eval`, pinned versions.
- **Windows:** none.
- **Extensibility:** language packs; read-only regions for scaffolded exercises.
- **Infrastructure and cost:** npm packages only.

### D4 — Retention (approved)

- **Recommendation:**
  - No student source code stored on the server.
  - Drafts in `localStorage`, one per lesson or exercise.
  - **A "Clear drafts" control**, plus a user-guide note on shared computers.
  - Run results not persisted.
  - Exercise **outcomes** recorded through the **existing progress system** (attempts, mastery, outbox).
  - Providers: Judge0 deletes each submission after it is read; Piston keeps no history by design (Reported; checked at the gate).
- **The execution job table (D5)** stores **no source, stdin or output**, only identifiers, status and timestamps, and is purged after 24 hours.
- **Extensibility:** server-side submission history is a later feature, with its own retention period, export and delete.

### D5 — Access, quotas and limits (approved with changes)

- **Recommendation:**
  - **Python: guests and users. C++/Java: signed-in users.**
  - **All quotas configurable** through environment variables with safe defaults:
    - per-user runs in flight: 1;
    - per-user runs per minute: 20;
    - global concurrent server runs: 4;
    - queue length: 20;
    - per-IP safety cap: 300 per minute.
  - **The shared limiter is SQLite-backed** (atomic updates, so it works across Flask processes on one host).
  - An optional Redis backend for multi-host deployments.
  - **Startup refuses multi-process production while the in-memory limiter is configured.**
- **Shared college IPs:**
  - Execution requires login, so limits are **per user first**.
  - The per-IP cap is only a high safety net against scripted abuse, and it is configurable.
  - `X-Forwarded-For` is trusted only from configured proxies (`VLP_TRUSTED_PROXIES`).
  - **Related finding:** the existing *registration* limit (20 accounts per hour per IP) could block a class signing up together from one lab. It is made configurable in the same change.
- **Limits applied to every provider** (the conformance suite checks each one):
  - source 64 KB, stdin 64 KB;
  - compile time 10 s, run time 2 s CPU / 5 s wall;
  - memory 256 MB (Java configurable);
  - 64 processes;
  - output 64 KB returned;
  - network off.
  - Python in the browser: run time 10 s, output 64 KB, source and stdin 64 KB. Memory **cannot be capped** in WebAssembly beyond the browser's own limit; this is documented.
- **Security:**
  - Unauthenticated requests get 401.
  - Another user's job gets 404 (jobs are owned by user ID).
  - The CSRF header is required.
  - A full queue returns `503` with `Retry-After`.
- **Infrastructure:**
  - SQLite, already present: **migration v4** adds a job table and a limiter table, with no student content.
  - Redis is optional and later.

### D6 — Educational scope (approved, reconciled)

- **Scope:**
  1. **Edit and run on all 30 interactive lessons** (Python always; C++/Java when a provider is available), starting from the lesson's listing, with stdin, Reset and Clear drafts.
  2. A **`write-code` practice type** with **6 exercises** (array sum, linear search, binary search, one bubble-sort pass, balanced brackets, Fibonacci DP) in three languages.
- **Grading honesty:**
  - Browser-side Python tests are **practice-grade**: not secret and not tamper-proof, and the UI and docs say so.
  - The UI shows "practice check", never "verified" or "exam".
  - C++/Java tests run through the server provider.
- **Extensible schema** (versioned data, no code changes to add exercises):

```js
{
  id, version: 1, title, prompt, difficulty: 'intro' | 'core' | 'stretch',
  topicId, lessonKey?,                      // links into the catalogue and mastery
  languages: { python: { starter }, cpp: { starter }, java: { starter } },
  tests: [{ id, stdin, expected, visibility: 'sample' | 'after-submit' | 'server-only' }],
  check: { strategy: 'io-exact' | 'io-tokens' | 'io-float', options },   // more strategies later
  grading: { where: 'auto' },              // 'client' (browser providers), 'server' (server providers)
  hints: [...], explanation,
}
```

- **Reference solutions** live in **test files, not the shipped bundle**. A test runs each solution through the real providers: Python in Pyodide, and C++/Java through the server provider at the gate.
- `server-only` tests are an extension point and need a server provider.
- **Migration v5:** the `write-code` attempt type (the same tested rebuild pattern as v3).

---

## 2. Implementation phases (each ends green, with a separate local commit; nothing pushed)

| Phase | Scope | Exit criteria |
|---|---|---|
| **2 — Python execution** | `ExecutionResult` contract, language registry, `ExecutionManager`; sandboxed runner (`/runner/python.html`, CSP, header exception, message protocol); Pyodide assets copied at build; limits; stop/restart; loading and failure states | Unit tests; Playwright with real Pyodide in Chromium (functional + **SA-1, SA-2, SA-3**); four-browser matrix **defined** and runnable (Firefox/WebKit/Edge run in CI after you approve a push; **marked unverified until then**) |
| **3 — Server execution foundation** | `execution` blueprint; provider interface; job table + shared limiter (migration v4, tested rollback); configurable quotas; degradation (timeouts, circuit breaker, 503s); **conformance suite with a mocked provider**; no-provider mode | pytest (auth, ownership, validation, limits across 2 processes, failure modes); Windows CI job runs the no-provider mode |
| **4 — Provider adapters + evaluation gate** | Piston adapter + hardened `deploy/piston/` config; Judge0 adapter + hardened `deploy/judge0/` config; a gate script that runs the **live conformance suite** + all 39 C++/39 Java lesson listings | **Judge0:** live here (cgroup v1). **Piston:** live on a real cgroup v2 host (GitHub Actions Ubuntu runner after push approval, or your Ubuntu 24.04 VM). Windows checks (WSL2 Engine, Docker Desktop) run by you with the provided script. **Evaluation report → you choose the production provider.** No provider marked production-ready before that |
| **5 — Editor and workbench** | CodeMirror 6 `CodeWorkbench` (lazy, fallback, accessible); remove the browser-side Piston hook (`VITE_PISTON_URL`) | Component tests, Playwright desktop and 390 px, axe |
| **6 — Education** | Edit and run on the 30 lessons; `write-code` + 6 exercises; schema; migration v5; outcomes into progress and mastery | Reference solutions pass in every language and provider available; integrity tests |
| **7 — Documentation and final verification** | Architecture, API, security model, Windows guide (option A + VM option), provider deployment guides, environment variables, troubleshooting, language matrix, "add a language/provider", retention | Full regression; acceptance criteria table with evidence; unverified items listed as such |

---

## 3. Security acceptance criteria (all must have test evidence before "done")

| ID | Criterion | How verified |
|---|---|---|
| SA-1 | Student browser code cannot read or use VLP cookies, storage, DOM or authenticated APIs | Playwright in each browser: `document.cookie`, `localStorage`, `parent.document`, `fetch('/api/me/state', {credentials:'include'})` all fail; the server records no authenticated request |
| SA-2 | Runner network is limited to Pyodide assets | Requests to the API, another origin and a `data:` exfiltration attempt are blocked |
| SA-3 | The message protocol accepts only the runner, with matching `runId` and a valid shape | Unit tests with forged messages |
| SA-4 | No provider URL, token or internal address in the built frontend | Build-time scan of `dist/` |
| SA-5 | Flask never executes student code | Static test: no `subprocess`/`exec`/`eval` on user data in `backend/app`; execution endpoints only call adapters |
| SA-6 | The provider is unreachable except from Flask | Deployment check script (port closed from outside; bound to the private interface) |
| SA-7 | Limits enforced by every provider: CPU, wall, memory, processes, output, compile time, network off, filesystem isolation (no host files, no other runs' files) | Live conformance suite per provider × language |
| SA-8 | Per-user concurrency and rate limits hold across processes; per-IP cap configurable; trusted-proxy handling | pytest with 2 app processes on one SQLite |
| SA-9 | Authentication and authorisation | 401 anonymous, 404 another user's job, 403 missing CSRF header |
| SA-10 | Input validation | Unknown language, oversize source/stdin and invalid encoding all return 400 |
| SA-11 | Graceful degradation, no information leaks | Provider down, slow or full returns 503 with a reason and no stack trace; the app stays usable |
| SA-12 | Retention | Schema test (no source/stdin/output columns); live check that provider submissions are gone after reading; Clear drafts works |
| SA-13 | Secrets only from the environment, never logged by VLP | Test that log output contains no token; documentation of Judge0's own log exposure |
| SA-14 | Dependencies | `npm audit`, `pip-audit` clean; pinned npm versions and provider image digests |
| SA-15 | Provider hardening | Judge0 telemetry off and network off; Piston bound privately with limits set (config tests in the gate) |

---

## 4. Infrastructure requirements

| Environment | Required | Optional |
|---|---|---|
| **Windows development (fully supported)** | Node 20+, Python 3.11+, the existing `npm run dev` + Flask. **No Docker needed.** Python execution works; C++/Java show "not available" | Ubuntu 24.04 VM (Hyper-V or VirtualBox, free; 2 vCPU, 4 GB RAM, 20 GB disk) running Piston, for real C++/Java |
| Linux/macOS development | Same as Windows | Piston on a cgroup v2 Linux host; Judge0 only on cgroup v1 |
| CI (GitHub Actions, free tier) | Existing Linux/Windows/macOS jobs + no-provider mode + browser matrix | Live Piston gate on Ubuntu runners (cgroup v2, privileged Docker); needs push approval |
| Production | App host: Flask (gunicorn) + SQLite + TLS; **separate execution host** (privileged Docker, private network, firewall to the app host only) | Redis for the limiter if more than one app host |
| Costs | None required (free software, your own machines) | A hosted VM if you choose one |

---

## 5. Test plan

| Layer | Tools | Covers |
|---|---|---|
| Unit (frontend) | Vitest + RTL | Registry, manager, result normalisation, message validation (SA-3), limits, loading/error states, Clear drafts, editor fallback |
| Unit (backend) | pytest | Validation (SA-10), auth (SA-9), ownership, quotas and shared limiter across processes (SA-8), retention schema (SA-12), secrets not logged (SA-13), migrations v4/v5 with rollback |
| Contract | pytest (mock) + live | **Conformance suite** for each provider × language: hello, stdin, empty output, compile error, runtime error, timeout, memory limit, output limit, network blocked, filesystem isolation (SA-7) |
| Browser E2E | Playwright: Chromium (here), Firefox, WebKit, Edge (CI) | Pyodide: valid, syntax/runtime error, stdin, empty, flood stopped, timeout + restart, init failure, SA-1/SA-2; workbench on desktop and 390 px; axe |
| Server E2E | Playwright + Flask + mock provider; live provider at the gate | Run C++/Java, provider unavailable/slow/full (SA-11), sign-in requirement |
| Compatibility | Gate script | All 39 C++ and 39 Java lesson listings and the 6 reference solutions on each live provider |
| Load | Script | 20 parallel runs per provider; queue full returns 503 |
| Static and dependency | ESLint, `npm audit`, `pip-audit`, `dist/` scan | SA-4, SA-5, SA-14 |
| Windows | CI Windows job (no-provider mode) + a manual checklist script you run (VM option, WSL2, Docker Desktop) | The Windows workflow; results recorded as evidence or marked unverified |
| Regression | Existing 617 Vitest, 88 pytest, 63 Playwright, 117 listings | Nothing in lessons, visualizers, progress, bookmarks, auth or practice breaks |

---

## 6. Unresolved risks and assumptions

1. **Piston is unverified** (source reading only). Its gate needs a cgroup v2 host: a CI run (needs push approval) or your VM.
2. **Windows execution paths are unverified by me:** Docker Desktop and WSL2 with Piston, and the VM route. Option A (no provider) is the guaranteed Windows workflow.
3. **Judge0 1.13.1 has no official cgroup v2 path**, and cgroup v1 is ending (Docker by May 2029). It stays a reference adapter only.
4. **The Python sandbox is verified in Chromium only.** Firefox, Safari and Edge are pending; any browser that fails gets "not supported", never an unsafe fallback.
5. **Browser Python grading is not secret or tamper-proof** (practice-grade by design).
6. **Privileged provider containers:** isolation relies on isolate plus deployment separation.
7. **WebAssembly memory cannot be capped** per run beyond the browser's limits.
8. **First Pyodide load is about 19 MB uncompressed**; compression and caching must be configured.
9. **Old toolchains** if Judge0 is used (Java 13, GCC 9.2). Piston's versions are known only once runtimes are installed at the gate.
10. **Licensing assumption:** providers used as separate network services do not affect VLP's MIT licence (Judge0 is GPL-3.0; Piston is MIT). This is not legal advice.
11. **Performance numbers come from one 4-core test VM.**
