# Deployment and Operations

## 1. Local development

See the [README quick start](../../README.md#quick-start). Two processes: `python backend/run.py` (API :5000) and `npm run dev` (UI :5173, proxies `/api`).

**Public deployment:** two prepared options, neither deployed yet. Netlify + Render (paid persistent disk): [NETLIFY_RENDER.md](NETLIFY_RENDER.md). Netlify + PythonAnywhere (free, but needs its storage check to pass first): [PYTHONANYWHERE.md](PYTHONANYWHERE.md).

## 2. Production (single server, single origin) — verified on Linux

Build the frontend, then let Flask serve it with the API:

```bash
npm ci && npm run build
```

```bash
cd backend && python -m venv .venv && .venv/bin/pip install -r requirements-prod.txt
```

```bash
export VLP_ENV=production
export VLP_SECRET_KEY="$(python3 -c 'import secrets; print(secrets.token_hex(32))')"
export VLP_DATABASE=/var/lib/vlp/vlp.sqlite3
export VLP_FRONTEND_DIST=../dist
.venv/bin/gunicorn -w 2 --threads 8 -k gthread -b 127.0.0.1:8000 wsgi:app
```

`gthread` keeps other requests flowing while a code run waits for its engine (Phase 3). In production the rate limiter is the **shared SQLite** one by default; `VLP_RATE_LIMIT_BACKEND=memory` is refused, because each worker would count separately.

| Variable | Default | Purpose |
|---|---|---|
| `VLP_RATE_LIMIT_BACKEND` | `memory` (dev), `sqlite` (prod) | Rate-limit store; `sqlite` is shared by every process on the host |
| `VLP_TRUSTED_PROXIES` | empty | Proxy IPs/CIDRs whose `X-Forwarded-For` is believed (right-most untrusted address = client) |
| `VLP_REGISTER_PER_IP_PER_HOUR` | 20 | Sign-ups per IP per hour; raise it for a lab where a class registers together |
| `VLP_SQLITE_JOURNAL_MODE` | `wal` | `wal` for a local disk used by one machine; `delete` (rollback journal) for storage that may be a network file system, such as PythonAnywhere's. A mode SQLite refuses stops the app from starting |
| `VLP_REGISTRATION` | `open` | `closed` refuses new accounts (existing ones still log in). Keep it closed on a new host until its storage check has passed |
| `VLP_EXEC_PROVIDER` | `none` | Execution engine: `none`, `judge0`, `piston`, or `mock` (tests/dev only; refused in production) |
| `VLP_EXEC_PROVIDER_URL`, `VLP_EXEC_PROVIDER_TOKEN`, `VLP_EXEC_PROVIDER_ADMIN_TOKEN` | empty | Engine address and, for Judge0, its two tokens; server-side only, never sent to the browser or logged |
| `VLP_EXEC_USER_INFLIGHT` / `_USER_PER_MIN` / `_IP_PER_MIN` | 1 / 20 / 300 | Per-user and per-IP quotas |
| `VLP_EXEC_GLOBAL_CONCURRENCY` / `_QUEUE_MAX` / `_QUEUE_WAIT_S` | 4 / 20 / 3 | Global slots and the bounded queue |
| `VLP_EXEC_BREAKER_FAILURES` / `_BREAKER_COOLDOWN_S` | 5 / 30 | Circuit breaker (per process) |
| `VLP_EXEC_SOURCE_BYTES`, `_STDIN_BYTES`, `_COMPILE_S`, `_CPU_S`, `_WALL_S`, `_MEMORY_MB`, `_PROCESSES`, `_OUTPUT_CHARS` | 65536, 65536, 10, 2, 5, 256, 64, 65536 | Limits every engine must enforce |

Invalid values stop start-up with a clear message.

Verified on 2026-12-21: `/api/health` returned ok; `/dsa/sorting/bubble-sort` served `index.html` (client-side routing); the session cookie had `Secure; HttpOnly; SameSite=Lax`; Chromium showed no CSP violations or console errors.

**Keep `VLP_SECRET_KEY` stable** (store it in your process manager's environment, never in git). Changing it logs everyone out. Without it, production start-up fails on purpose.

### Reverse proxy (HTTPS) — not verified here

`Secure` cookies only work over HTTPS. Put nginx or Caddy in front, for example:

```nginx
server {
  listen 443 ssl;
  server_name vlp.example.edu;
  # ssl_certificate ... ;
  location / { proxy_pass http://127.0.0.1:8000; proxy_set_header Host $host; proxy_set_header X-Forwarded-For $remote_addr; proxy_set_header X-Forwarded-Proto https; }
}
```

and set `VLP_TRUSTED_PROXIES=127.0.0.1` so rate limiting sees real client IPs (headers from anyone else are ignored). For `https://` in the runner CSP, also wrap the app with `werkzeug.middleware.proxy_fix.ProxyFix(app.wsgi_app, x_proto=1)`.

### Windows

gunicorn does not run on Windows. Use `pip install waitress` and `waitress-serve --port=8000 wsgi:app` (not verified in this Linux environment).

The **development** scripts (`npm run test:backend`, `npm run e2e`, `npm run verify:listings`) are cross-platform since Batch 2: they go through `scripts/py.mjs`, which uses `backend\.venv\Scripts\python.exe` on Windows (override with `VLP_PYTHON`).

### Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and `feature/**`, on pull requests and on demand. On Linux, Windows and macOS it runs: `npm ci`, `npm audit`, lint, unit tests, build, backend tests in a fresh virtualenv (including the no-provider mode), and the Playwright suite. On Linux it also runs `pip-audit` and the SA-4 build scan, and compiles and runs all code listings. It only reads the repository (`permissions: contents: read`), uses no secrets and deploys nothing. **It has not run yet**, because the branch has not been pushed.

## 3. Operations

| Task | How |
|---|---|
| Health check | `GET /api/health` → `{"status":"ok","database":"ok","execution":"not_configured"}` |
| Execution retention | Automatic (at most once a minute); or from cron: `flask --app wsgi purge-execution` |
| Logs | Flask/gunicorn stderr; unexpected errors are logged with stack traces (clients never see them) |
| Backup | `sqlite3 vlp.sqlite3 ".backup vlp-$(date +%F).sqlite3"` |
| Schema upgrades | Automatic on start (`PRAGMA user_version` migrations) |
| Rotate the secret | Set a new `VLP_SECRET_KEY` and restart (logs everyone out) |
| Scale beyond one server | Move to PostgreSQL and a shared rate-limit store (see known issues K-10, K-12) |

## 4. Code execution

### 4.1 Python in the browser (Phase 2) — nothing to install on the server

`npm run build` copies the self-hosted Pyodide 314.0.8 runtime to `dist/pyodide/314.0.8/` with `.br`/`.gz` copies (about 5.9 MB transferred with Brotli on first use, then cached for a year). Flask serves them with the right types, compression, caching and CORS, and serves `/runner/*` with the sandbox CSP. If a reverse proxy serves `dist/` instead of Flask, it must send the same headers. Copy them from `backend/app/security.py`: `RUNNER_CSP_TEMPLATE` and `RUNNER_HEADERS` for `/runner/*`, `PYODIDE_ASSET_HEADERS` for `/pyodide/*`, plus `Content-Type: application/wasm` for `.wasm`. Behind TLS, configure ProxyFix so the runner CSP is built with `https://`. Details: [CODE_EXECUTION.md](../03_SYSTEM_ARCHITECTURE/CODE_EXECUTION.md).

### 4.2 C++ and Java — optional engine (evaluated in Phase 4, none selected)

- **Default (Windows included):** nothing to install. With `VLP_EXEC_PROVIDER` unset (`none`), C++/Java are reported as "not available on this server" and the rest of VLP works.
- **Judge0 1.13.1:** verified live in Phase 4; needs a dedicated Linux host with cgroup v1. Follow [`deploy/judge0/README.md`](../../deploy/judge0/README.md), then set `VLP_EXEC_PROVIDER=judge0`, `VLP_EXEC_PROVIDER_URL`, `VLP_EXEC_PROVIDER_TOKEN` and `VLP_EXEC_PROVIDER_ADMIN_TOKEN`.
- **Piston:** not verified; needs a cgroup v2 host. See [`deploy/piston/docker-compose.yml`](../../deploy/piston/docker-compose.yml), then set `VLP_EXEC_PROVIDER=piston` and `VLP_EXEC_PROVIDER_URL`. Run the gate (`scripts/provider_gate.py` and the live conformance suite) before relying on it.
- **Any engine:** run it on a separate host from the VLP data, reachable only from Flask.
- **Measurements and recommendation:** [Phase 4 evaluation](../reports/PHASE4_PROVIDER_EVALUATION.md).

## 5. CI suggestion (not set up — needs the owner's repository settings)

A GitHub Actions workflow would run `npm ci`, `npm run lint`, `npm test`, backend `pytest`, then `npm run build` and `npx playwright test` with `CI=1`. All of these commands pass locally (see the [test execution report](../11_TESTING_AND_QUALITY/TEST_EXECUTION_REPORT.md)).
