# Deployment and Operations

## 1. Local development

See the [README quick start](../../README.md#quick-start). Two processes: `python backend/run.py` (API :5000) and `npm run dev` (UI :5173, proxies `/api`).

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
.venv/bin/gunicorn -w 2 -b 127.0.0.1:8000 wsgi:app
```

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

and wrap the app with `werkzeug.middleware.proxy_fix.ProxyFix(app.wsgi_app, x_for=1, x_proto=1)` so rate limiting sees real client IPs.

### Windows

gunicorn does not run on Windows. Use `pip install waitress` and `waitress-serve --port=8000 wsgi:app` (not verified in this Linux environment).

The **development** scripts (`npm run test:backend`, `npm run e2e`, `npm run verify:listings`) are cross-platform since Batch 2: they go through `scripts/py.mjs`, which uses `backend\.venv\Scripts\python.exe` on Windows (override with `VLP_PYTHON`).

### Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and `feature/**`, on pull requests and on demand. On Linux, Windows and macOS it runs: `npm ci`, `npm audit`, lint, unit tests, build, backend tests in a fresh virtualenv, and the Playwright suite; on Linux it also compiles and runs all code listings. It only reads the repository (`permissions: contents: read`), uses no secrets and deploys nothing. **It has not run yet**, because the branch has not been pushed.

## 3. Operations

| Task | How |
|---|---|
| Health check | `GET /api/health` → `{"status":"ok","database":"ok"}` |
| Logs | Flask/gunicorn stderr; unexpected errors are logged with stack traces (clients never see them) |
| Backup | `sqlite3 vlp.sqlite3 ".backup vlp-$(date +%F).sqlite3"` |
| Schema upgrades | Automatic on start (`PRAGMA user_version` migrations) |
| Rotate the secret | Set a new `VLP_SECRET_KEY` and restart (logs everyone out) |
| Scale beyond one server | Move to PostgreSQL and a shared rate-limit store (see known issues K-10, K-12) |

## 4. Optional: live code execution

Run a [Piston](https://github.com/engineer-man/piston) server yourself, then build the frontend with `VITE_PISTON_URL=http://your-piston:2000/api/v2/piston`. "Run" buttons then appear under the Python/C++/Java tabs. Do not point it at a public instance: student code would be sent to a third party.

## 5. CI suggestion (not set up — needs the owner's repository settings)

A GitHub Actions workflow would run `npm ci`, `npm run lint`, `npm test`, backend `pytest`, then `npm run build` and `npx playwright test` with `CI=1`. All of these commands pass locally (see the [test execution report](../11_TESTING_AND_QUALITY/TEST_EXECUTION_REPORT.md)).
