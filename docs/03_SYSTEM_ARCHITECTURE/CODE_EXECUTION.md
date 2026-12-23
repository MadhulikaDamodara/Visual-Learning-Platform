# Code execution — architecture (Phase 2: Python in the browser · Phase 3: server foundation · Phase 4: engines)

**Purpose.** Let students run their own code safely. This document describes what is **implemented and verified in Phase 2** (Python in the browser) and the extension points for later phases. The approved overall plan is in [CODE_EXECUTION_PLAN.md](../reports/CODE_EXECUTION_PLAN.md).

**Status (Phase 2):**
- Python in the browser works and is tested in **Chromium only**.
- Firefox, Edge and WebKit tests are prepared but **not yet run**.
- **Phase 3 (server foundation) is implemented** (§10): API, provider interface, cross-process quotas, degradation, mock provider and conformance suite. - **Phase 4 (engine evaluation)** adds Judge0 and Piston adapters. Judge0 1.13.1 was verified live; Piston could not be run here. **No engine is selected**: the default is still no engine, so C++/Java report "not available on this server" until an operator configures one. See §11 and the [Phase 4 evaluation](../reports/PHASE4_PROVIDER_EVALUATION.md).
- The editor and lesson integration are not built yet (Phases 5–6).
- The runner is available at `/run/python` as an unlinked preview page.

## 1. Overview

```mermaid
flowchart LR
  subgraph App["VLP page (app origin, holds the session)"]
    UI[PythonRunnerPage] --> H[useExecution hook] --> EM[ExecutionManager]
    EM --> REG[(languages.js registry)]
    EM --> PP[pyodideProvider]
  end
  PP -- "postMessage {type:'run', runId, source, stdin, limits}" --> R
  R -- "postMessage {type:'status'|'result', …} (validated: protocol.js)" --> PP
  subgraph Sandbox["iframe sandbox='allow-scripts' → origin 'null' · CSP: network only to /pyodide/314.0.8/"]
    R["/runner/python.html + python-runner.js<br/>time limit · restart · validates app messages"]
    R -- "private MessagePort" --> W["module Worker (data: URL)<br/>Pyodide 314.0.8 · student code"]
  end
  W -. "fetch /pyodide/314.0.8/* only" .-> S[(VLP server: self-hosted Pyodide files)]
```

| Layer | File(s) | Responsibility |
|---|---|---|
| Contract | `src/execution/contract.js` | `ExecutionResult` shape and statuses; `makeResult` turns anything into a well-typed result |
| Registry | `src/execution/languages.js` | Which languages exist, their provider, limits and starter code (Phase 2: Python only) |
| Manager | `src/execution/ExecutionManager.js` | Validates requests against the language's limits, picks the provider lazily, always resolves with an `ExecutionResult` (never throws, never fakes success) |
| Provider | `src/execution/providers/pyodideProvider.js` | Creates the sandboxed iframe on first use, validates every message, run IDs, backstop timer, cancel, reset, "unsupported" detection |
| Message validation | `src/execution/protocol.js` | SA-3: source window, origin `"null"`, type, exact keys and types, sizes |
| Runner | `public/runner/python.html`, `public/runner/python-runner.js` | Inside the sandbox: owns the Worker, enforces the time limit, restarts after timeout/stop/fatal errors, validates messages from the app |
| Worker | inside `python-runner.js` (`workerMain`) | Loads Pyodide, runs student code, captures stdout/stderr, enforces the output limit |
| Runtime config | `src/execution/runtimeConfig.js` | Pinned version, file list, runner CSP and headers (single source; Flask mirrors it, a test keeps them equal) |
| Serving | `scripts/vite-plugin-pyodide.mjs`, `backend/app/__init__.py` (`serve_pyodide_asset`), `backend/app/security.py` | Self-hosted files, pre-compressed copies, headers in dev, preview and production |
| UI | `src/execution/useExecution.js`, `src/pages/PythonRunnerPage.jsx` | Loading, ready, running, failed (Retry), unsupported (no fallback), results |

## 2. The execution contract

`ExecutionRequest { language, source, stdin }`

`ExecutionResult`:

| Field | Meaning |
|---|---|
| `status` | `ok` · `compile_error` · `runtime_error` · `timeout` · `memory_limit` · `output_limit` · `cancelled` · `unavailable` · `rejected` · `internal_error` |
| `stdout`, `stderr` | Program output |
| `compileOutput` | Python syntax errors |
| `exitCode` | `null` when unknown |
| `timeMs` | Run time in milliseconds |
| `memoryKb` | `null` (not measured in the browser) |
| `truncated` | Whether output was cut off |
| `provider` | `pyodide` |
| `runtime` | e.g. `Python 3.14.2 (Pyodide 314.0.8)` |
| `message` | Student-facing note |

Python specifics:
- **Syntax errors** (`compile()` fails) give `compile_error`, with the message and line in `compileOutput`.
- **Exceptions** give `runtime_error`, with a traceback **trimmed to the student's own `main.py` frames**.
- **`sys.exit(n)`**: n = 0 gives `ok`; any other n gives `runtime_error` with `exitCode = n`.
- **`MemoryError`** gives `memory_limit`, after which the runtime restarts (WebAssembly memory never shrinks).
- **Each run gets fresh globals.** Imported modules and interpreter state persist until a stop or restart; **Restart Python** gives a clean interpreter.

## 3. Limits and how they are enforced

| Limit | Value | Enforcement |
|---|---|---|
| Time | 10 s per run (wall clock) | The runner terminates the Worker and starts a new one (about 2 s). The provider has a **backstop** (limit + 5 s) that replaces the whole iframe if the runner stops answering |
| Output | 65,536 characters (stdout + stderr) | The Worker's writer throws on overflow (stopping `print`), then **discards** anything still buffered, so nothing leaks into the next run |
| Source / stdin | 65,536 characters each | Checked by the manager (`rejected`) and again by the runner |
| Memory | browser / WebAssembly limit (no per-run cap) | `MemoryError` → `memory_limit` → restart |
| Concurrency | one run at a time per page | A synchronous busy flag in the provider (a second run is `rejected`); the runner also refuses overlapping runs |
| Packages | Python standard library only | No package downloads (the CSP allows only the Pyodide files) |

## 4. Security model (SA-1, SA-2, SA-3)

**Why student code cannot use the student's login.**
- The session cookie is `HttpOnly`, so no script can read its value. The risk would be *ambient use*: the browser attaching the cookie to requests made from the app's origin.
- Student code never runs in the app's origin. It runs in a Worker owned by an iframe with `sandbox="allow-scripts"` and **no `allow-same-origin`**, and the runner page's own CSP repeats `sandbox allow-scripts`.
- Its origin is therefore the opaque `"null"`. It is cross-origin to VLP, so the app's cookies, storage and DOM are unreachable.
- Its requests would be cross-site, so the SameSite=Lax cookie would not be attached; the API also requires the `X-Requested-With: VLP` header, which a cross-origin request cannot send without a CORS preflight the API never answers.
- On top of that, the runner's CSP blocks all network access except the Pyodide files.

**Runner CSP** (built by `runnerCsp(origin)`; Flask uses an identical template):

```
default-src 'none'; script-src <origin>/runner/python-runner.js <origin>/pyodide/314.0.8/ 'wasm-unsafe-eval';
worker-src data:; connect-src <origin>/pyodide/314.0.8/; base-uri 'none'; form-action 'none';
frame-ancestors <origin>; sandbox allow-scripts
```

Why each part:
- **`default-src 'none'`** blocks images, media, fonts, styles, frames, objects and manifests.
- **`connect-src`** covers fetch, XHR, WebSocket, EventSource and sendBeacon.
- **No `'unsafe-eval'` or `'unsafe-inline'`**, so `eval` and `new Function` are blocked.
- **The origin is written out** instead of `'self'`, because the runner's own origin is opaque.
- **`/runner/*` replaces the app's `X-Frame-Options: DENY`** with `SAMEORIGIN` plus `frame-ancestors <origin>`. Everything else keeps `DENY`.

**Message protocol:**
- The app sends only `{ type, runId, source, stdin, limits }`, never user IDs, tokens or profile data.
- The app accepts a runner message only if:
  - `event.source` is the runner iframe;
  - `event.origin === "null"`;
  - its type is `status` or `result`, with exactly the allowed keys and value types;
  - its total size is at most 270,336 characters and each text field at most 65,536;
  - for results, the `runId` matches the run in progress.
- The runner accepts app messages only from `window.parent` with the app's origin, with validated shapes and sizes.
- Student code can call the Worker's `postMessage`, but the runner ignores Worker messages after start-up. Results travel over a private `MessagePort` held in a closure that Python cannot reach.

### Evidence (Chromium, `e2e/python-execution.spec.js`; production build)

| Criterion | What was attempted | Result |
|---|---|---|
| **SA-1** | Signed-in student; Python tries sync XHR (`withCredentials` + CSRF header) to `/api/me/state` on relative and absolute URLs, plus fire-and-forget `fetch` with `credentials: 'include'`. **Positive control:** the app page itself gets 200 from the same API | Both XHRs `BLOCKED`. Every API request the browser logged failed with **`csp`**, and none completed |
| SA-1 | Python reads `self.origin`, `document.cookie`, `localStorage`, `indexedDB`, `caches`, `eval`, `Function`, `parent.document` | origin `null`; all others `BLOCKED` |
| SA-1 | Code run *in the runner page itself* (simulating a compromised runner): cookie, `localStorage`, `sessionStorage`, `indexedDB`, `parent.document`, `parent.localStorage`, `window.open` | All throw `SecurityError`; `window.open` returns `null` |
| SA-1 | `BroadcastChannel` from Python to a channel the app listens on | Nothing received |
| **SA-2** | **Positive controls:** an unsandboxed fetch reaches the canary server and appears in the request log | Seen by both detectors |
| SA-2 | From Python: XHR (other and same origin), fetch (other and same origin), WebSocket, EventSource, nested `data:` Worker that fetches, `import()` via eval, `sendBeacon`, `importScripts` | Canary server: **0 requests**. Every logged attempt failed with **`csp`**. XHR, import, sendBeacon and importScripts throw |
| SA-2 | From the runner page itself: `Image`, `<img>`, form POST, `sendBeacon`, fetch, WebSocket, EventSource, `<iframe>`, prefetch, stylesheet, CSS `url()`, `<script src>`, video, audio, object, `<a ping>` | Canary: **0 requests**. The browser reported violations for `connect-src`, `img-src`, `frame-src`, `script-src-elem` and `style-src-elem` |
| **SA-3** | During a real run: a forged `done` from student code via the Worker's `postMessage`; a forged result with the **correct runId** from the app's own window and from another same-origin frame; from the runner: a wrong runId, an extra key, 70,000-character stdout, an unknown type; another frame trying to start a run inside the runner | The run finished with the real output (`real\n`); no forged text appeared; the injected run never started |
| SA-3 (unit) | 17 malformed-message cases (source, origin, string/array/class instance, unknown type, extra or missing keys, wrong types, bad status/state/runId, oversized field or message) | All rejected with the expected reason (`src/execution/execution.test.jsx`) |

**Not protected (stated plainly):**
- A browser vulnerability on the student's own computer.
- CPU use in that tab until the time limit fires.
- Memory up to the browser's own limit.
- Self-navigation of the runner frame is not blocked by CSP (there is no `navigate-to`). Only VLP's own runner script runs in that document, and student code (in the Worker) has no access to it.

## 5. Failure behaviour (no unsafe fallback)

| Situation | Behaviour | Test |
|---|---|---|
| Runtime download fails | Reported within about 3 s as "Python could not start: …" with **Retry**; Run disabled; the rest of the app works | e2e |
| Runner never answers | "The Python sandbox did not respond…" after 20 s (failed, with Retry) | unit |
| Browser lacks Workers, WebAssembly, MessageChannel or iframe sandbox (or the sandboxed Worker cannot start) | "unsupported" with the reason; Run and Restart disabled; **no other execution path**; no Pyodide download | unit + e2e |
| Runner stops answering mid-run | The backstop resolves `timeout` and replaces the iframe | unit |
| Worker crashes mid-run | `internal_error`, Worker restarted | runner code |

## 6. Serving the runtime

- **Self-hosted:** `pyodide@314.0.8` is pinned exactly in `package.json`. Its 5 runtime files are served at `/pyodide/314.0.8/`. The build fails if a different version is installed.
- **Compression:** the build writes `.br` and `.gz` copies, skipping any that save under 5%. `python_stdlib.zip` is already compressed.

| File | Raw | gzip | Brotli |
|---|---|---|---|
| `pyodide.asm.wasm` | 9.60 MB | 3.59 MB | 3.11 MB |
| `python_stdlib.zip` | 2.55 MB | — | — |
| `pyodide.asm.mjs` | 1.25 MB | 0.26 MB | 0.23 MB |
| `pyodide-lock.json` | 0.12 MB | 0.03 MB | 0.02 MB |
| `pyodide.mjs` | 0.02 MB | 0.01 MB | 0.01 MB |
| **Total first download** | **13.5 MB** | **6.4 MB** | **5.9 MB** |

- **Caching:** `Cache-Control: public, max-age=31536000, immutable`, which is safe because the path contains the version.
- **CORS:** `Access-Control-Allow-Origin: *` and `Cross-Origin-Resource-Policy: cross-origin`, because the Worker's origin is opaque. These files are public.
- **Who serves them:**
  - Vite dev and preview, through the plugin;
  - Flask in production, through `serve_pyodide_asset`, which picks `.br` or `.gz` by `Accept-Encoding` and sets `application/wasm` and the other types.
  - Behind a TLS reverse proxy, configure ProxyFix so the runner CSP uses `https://`.
- **App bundle impact:** the main bundle grew by 0.07 kB gzip (lazy route). The runner page chunk is 13.16 kB (4.94 kB gzip). Pyodide is downloaded only when the runner page opens.

## 7. Browser compatibility

| Browser | Status | Evidence |
|---|---|---|
| Chromium (Playwright build, Linux) | ✅ **Tested: 23/23 Python execution tests pass** (functional, SA-1/2/3, failure modes, phone layout) | `docs/17_EVIDENCE/phase2/` |
| Microsoft Edge | ⏳ **Unverified.** Test project prepared (`VLP_BROWSERS=msedge`, CI job on `windows-latest`) | Not run: needs Edge installed, or a CI run after push approval |
| Firefox | ⏳ **Unverified.** Prepared (`VLP_BROWSERS=firefox`, CI job) | Not run |
| Safari / WebKit | ⏳ **Unverified.** Prepared (`VLP_BROWSERS=webkit`; Playwright's WebKit is Safari's engine, not Safari) | Not run. Real Safari needs a manual check on a Mac |

The design depends on a `data:` URL module Worker inside an opaque-origin iframe, and on that Worker inheriting the runner's CSP. Both were verified in Chromium only. A browser that fails gets "unsupported", never an unsafe fallback. The safe alternative for such browsers (a runner on a separate origin) is documented in the plan, not built.

## 8. Extending

- **A new browser language:** a registry entry in `languages.js` plus a provider implementing `{ id, getState, subscribe, prepare, reset, run }` that returns `ExecutionResult`s. The UI needs no change.
- **Server languages:** the frontend side is done (`serverProvider.js`, §10). A new **engine** = one Python class implementing `ExecutionProvider` (`backend/app/execution/providers/base.py`) that passes the conformance suite live; register it in `providers/__init__.py`. A new **language** = an entry in `languages.js` and `SERVER_LANGUAGES` plus provider configuration plus fixtures in `conformance_fixtures.py`.
- **Updating Pyodide:**
  - change `PYODIDE_VERSION` in `runtimeConfig.js` and `security.py`, and the exact version in `package.json`;
  - run `npm install`;
  - run the browser suite;
  - the contract test fails if any copy differs.

## 9. Verify it yourself (Windows, PowerShell)

```powershell
npm ci
npm run build
npm run preview          # then open http://localhost:4173/run/python
```

Then work through these checks:
1. The status line turns green with "Python is ready · Python 3.14.2 (Pyodide 314.0.8)". The first time takes a few seconds.
2. Click **Run**: the output is `What is your name? Hello, Ada!`.
3. Try `while True: pass`: after 10 s you see "Time limit reached", then "Python is ready" again.
4. Try `1/0`: you see "Error while running", a traceback showing only `main.py`, and "exit code 1".
5. In DevTools → Network, filter `pyodide`: every file comes from `localhost:4173/pyodide/314.0.8/`, and `pyodide.asm.wasm` shows `content-encoding: br`.
6. Security spot check: run `import js; js.fetch("/api/health")`. The console shows a CSP violation, and the Network tab shows the request blocked (`csp`).
7. Automated tests in other browsers (optional):

   ```powershell
   npx playwright install firefox msedge
   $env:VLP_BROWSERS="firefox,msedge"; npx playwright test e2e/python-execution.spec.js
   ```

   The backend virtualenv must exist; see the README.

## 10. Server execution foundation (Phase 3)

**Status:** implemented and tested with a **mock** provider and a test-only HTTP provider. **No real execution engine is integrated** (Phase 4 evaluates Piston and Judge0). Default mode: **no provider**, in which C++/Java are reported as not available and everything else works, Windows included.

```mermaid
sequenceDiagram
  participant B as Browser (serverProvider.js)
  participant F as Flask /api/execution
  participant D as SQLite (execution_runs, rate_limits)
  participant P as Provider (none · mock · Phase 4 engine)
  B->>F: POST /runs {language, source, stdin, run_id} + session + X-Requested-With
  F->>F: login, CSRF, validation (64 KB, UTF-8, no NUL)
  F->>D: rate limits (per IP, per user) — atomic upsert
  F->>D: BEGIN IMMEDIATE: per-user in flight, global slots, bounded FIFO queue
  F->>P: run(request, limits, ctx{deadline, on_ref, cancelled})
  P-->>F: partial result (or ProviderError)
  F->>D: release slot (finished / failed / cancelled)
  F-->>B: 200 {run_id, result: ExecutionResult} · or 429 / 503 + Retry-After
```

| Piece | File | Notes |
|---|---|---|
| API | `backend/app/execution/__init__.py` | `GET /languages` (public), `POST /runs`, `GET /runs/<id>`, `POST /runs/<id>/cancel` (owner only; another user's run → 404). See [API reference](../07_API_AND_INTEGRATIONS/API_REFERENCE.md#code-execution--apiexecution-phase-3) |
| Contract | `backend/app/execution/contract.py` | Server copy of `contract.js`; normalises engine output (statuses, UTF-8 replacement, 64 K clipping, `truncated`). A test keeps both copies equal |
| Configuration | `backend/app/execution/config.py` | Every limit and quota from `VLP_EXEC_*` with safe defaults; invalid values stop start-up |
| Provider interface | `providers/base.py` | `ExecutionProvider` (`languages`, `run`, `cancel`, `health`), `RunContext`, `ProviderError`, `http_json` (stdlib; errors carry no URL, header or body) |
| Providers | `providers/__init__.py`, `providers/mock.py` | `none` (default) and `mock` (**executes nothing**; refused in production) |
| Admission | `admission.py` | Cross-process limits in one `BEGIN IMMEDIATE` transaction; stale rows expire; 24 h retention |
| Breaker | `breaker.py` | Per process: after 5 consecutive engine failures, 503 for 30 s without calling the engine |
| Shared limiter | `backend/app/security.py` (`SqliteLimiter`) | Fixed windows in `rate_limits`; required in production; also used for login/sign-up limits |
| Frontend | `src/execution/providers/serverProvider.js`, `languages.js` | C++/Java registered with `provider: 'server'`; availability from `/languages`; Stop calls the cancel endpoint. No UI change yet (Phase 5) |

**Decisions (P3-1…P3-5, recommended defaults applied):** runs are **synchronous** (no output is stored anywhere); auth limits moved to the shared limiter; `pip-audit` is a development dependency; production uses gunicorn `gthread`; `/languages` is public.

**Admission:**
1. per-IP cap;
2. per-user per-minute quota;
3. per-user runs in flight (429 `run_in_progress`);
4. global concurrency, waiting in a bounded FIFO queue (`VLP_EXEC_QUEUE_WAIT_S`), otherwise 503 `busy` with `Retry-After`.

Stop on a running program sets `cancelling`; the slot is released only when the engine has stopped, so Stop cannot be used to bypass the limits.

**Graceful degradation:** an engine that is unreachable, slow, broken (5xx, invalid JSON) or full gives `503 provider_unavailable` with `Retry-After`. There is no stack trace, URL or engine message in the response, and the log records no source, input or token. `/api/health` stays 200 and reports `execution: ok | unavailable | not_configured`.

**Conformance suite** (`backend/tests/conformance_fixtures.py`, `test_conformance.py`): 13 real C++/Java programs, compiled locally to prove they are valid. They cover hello, stdin, empty output, compile and runtime errors, CPU and wall timeouts, memory, output flood, process limit, network, filesystem isolation and Unicode. Today they run against the mock, which proves **plumbing only**. At the Phase 4 gate they run live (`VLP_CONFORMANCE_PROVIDERS=<engine>`) for SA-7.

## 11. Engine adapters (Phase 4)

| Adapter | File | How it runs a program | Verified |
|---|---|---|---|
| Judge0 1.13.1 | `providers/judge0.py`, `deploy/judge0/` | `POST /submissions` (wait=false) → poll status → `DELETE` (returns the result and removes it). Every VLP limit is sent; `MAX_*` caps hold. Java: `public class X` gets a `Main` launcher appended | **Live**: conformance 26/26, 78/78 listings identical, isolation and access probes, failure handling |
| Piston (API v2) | `providers/piston.py`, `deploy/piston/` | `POST /api/v2/execute` with limits; runtime versions from `/api/v2/runtimes`; Java compile errors detected on stderr | **Fake server only.** Piston needs a pure cgroup v2 host; the gate is ready (`provider-gate-piston` CI job, `scripts/provider_gate.py`) |

- **Clean-up:** `ExecutionProvider.cleanup()` runs with the once-a-minute retention purge. For Judge0 it deletes finished submissions that VLP did not read, such as stopped runs.
- **Choosing an engine:** set `VLP_EXEC_PROVIDER`, `VLP_EXEC_PROVIDER_URL` and, for Judge0, `VLP_EXEC_PROVIDER_TOKEN` and `VLP_EXEC_PROVIDER_ADMIN_TOKEN`. A missing setting stops start-up.

Measurements, the Windows assessment and the recommendation: [Phase 4 evaluation](../reports/PHASE4_PROVIDER_EVALUATION.md).

## 12. Code workbench (Phase 5)

| Piece | File | Notes |
|---|---|---|
| Editor | `src/execution/CodeEditor.jsx`, `codemirror.js` | CodeMirror 6, lazy (its own 200 kB gzip chunk, downloaded only when an editor is shown). Accessible colour palette (axe-checked). A text area is shown until it loads and stays if loading fails. Esc then Tab leaves the editor |
| Workbench | `src/execution/CodeWorkbench.jsx`, `RunResult.jsx` | Language switch, input, Run, Stop, Reset code, Restart (browser runtimes only), Clear saved drafts (two-step), results. No language-specific branches: the registry and manager decide where code runs. Re-checks server availability when the signed-in user changes |
| Drafts | `src/execution/drafts.js` | `localStorage` keys `vlp_draft_v1:<scope>:<language>`; never sent to the server (D4) |
| Pages | `/playground` (all languages), `/run/python` (Python only) | |
| Honest Stop | `backend/app/execution/__init__.py` | Engines that cannot kill a program (`terminates_on_cancel = False`: Judge0, Piston) return "Stopped waiting… may keep running there until its time limit" |

The legacy browser-side Piston hook (`VITE_PISTON_URL`, `useCodeRunner`) was removed: code never goes from the browser to an engine directly.

## 13. Execution in lessons and coding exercises (Phase 6)

- **Try it** tab on every interactive lesson: the workbench starts from the lesson's own Python/C++/Java listing (markers stripped); drafts per lesson.
- **Coding exercises:** six exercises, in `src/exercises/exercises.json` (schema version 1: prompt, difficulty, lesson, starters per language, tests with `sample`/`after-submit` visibility, check strategy, hints, explanation).
  - **Where they appear:** in the lesson's Practice tab and on `/exercises`.
  - **How they're checked:** *Check my solution* runs every test through the same `ExecutionManager` (Python in the browser, C++/Java on the server) and compares the output with `src/exercises/checker.js` (`io-tokens`, `io-exact`; more strategies can be added as data).
  - **How the result is stored:** as a practice attempt with `question_type = 'write-code'` (migration v5), question id `exercise/<id>`. It counts towards the lesson's mastery: practice questions plus exercises (`masteryTotal`).
- **Honesty:** these are *practice checks*. The tests ship with the page and are compared in the browser, so they are not secret or tamper-proof, and the UI says so. `server-only` tests and server-side grading are extension points, not implemented.
- **Reference solutions:** in `backend/tests/exercise_solutions/` (never shipped; a test checks this).
  - **Local check (`test_exercises.py`):** all 18 solutions pass every test with local Python/g++/javac; all 18 starters run but fail.
  - **Live check (`scripts/provider_gate.py`, Judge0):** the 12 C++/Java solutions pass and the starters fail (`phase4/09`).
