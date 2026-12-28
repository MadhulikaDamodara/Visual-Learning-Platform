# Deployment readiness — Netlify (frontend) + Render (backend), DSA release

**Baseline:** `ad45259`. This is the Phase 1 audit, done before any change. Section 3 lists what was then changed.

## 1. Architecture decision
The app is built as **one origin**:
- the frontend calls the relative path `/api`;
- the session cookie is `SameSite=Lax`, `HttpOnly`, and `Secure` in production;
- state-changing requests must carry `X-Requested-With: VLP` and are never answered with a CORS pre-flight (the CSRF guard in `backend/app/security.py`).

Calling a Render domain directly from a Netlify page would need `SameSite=None` third-party cookies, which Safari and Firefox block or partition, plus CORS with credentials. That would weaken the CSRF design.

**Decision:** keep the single-origin architecture. Netlify serves the static site and **proxies `/api/*` to Render**. The browser only ever talks to the Netlify domain: cookies stay first-party, the CSRF guard is unchanged, and no CORS is opened.

## 2. Findings (before changes)

| # | Item | Status | Finding |
|---|---|---|---|
| 1 | Frontend production build | ✅ | `npm run build` succeeds; the 31 built files pass the secrets scan (SA-4) |
| 2 | Backend starts in production | ✅ with config | `gunicorn wsgi:app` from `backend/`. In production the backend refuses to start without `VLP_SECRET_KEY` and refuses the in-memory rate limiter. **B6:** the secret must be generated on Render. |
| 3 | API URLs and CORS across domains | ❌ **B1** | Relative `/api` plus the CSRF/cookie design needs one origin. Fixed by the Netlify proxy (section 1). |
| 4 | Vite proxy needed in production? | ✅ / ❌ **B3** | The proxy exists only in `vite dev`/`preview`. But static hosting needs an SPA fallback, or deep links such as `/dsa/sorting/bubble-sort` return 404. |
| 5 | SQLite persistence | ❌ **B5** | The default database path is `backend/instance/vlp.sqlite3`. On Render that is the ephemeral filesystem, wiped on every deploy and restart. A persistent disk is needed, with `VLP_DATABASE` pointing into its mount. Persistent disks require a **paid** Render instance. |
| 6 | Auth, sessions, progress, bookmarks | ✅ locally | Covered by 275 backend and 130 browser tests (development mode). Re-tested in production mode behind the proxy in Phase 3. |
| 7 | Environment variables and secrets | ⚠️ | No secrets in the repository. Required: `VLP_ENV`, `VLP_SECRET_KEY`, `VLP_DATABASE`. **B4** below adds a proxy-signature secret. |
| 8 | Hard-coded localhost URLs | ✅ | None in `src/` (the dev proxy target lives only in `vite.config.js`) |
| 9 | Pyodide assets on the deployed frontend | ❌ **B2** | The Python runner runs in a sandboxed opaque-origin frame. It needs the runner CSP and `Access-Control-Allow-Origin: *` on `/pyodide/*`; today Vite (dev/preview) or Flask set these. Netlify static hosting applies none of them, so Python would fail and the SPA would lose its CSP. A Netlify `_headers` file is required. |
| 10 | Dependencies on local files or paths | ✅ | None found. `.listings/` and the audit tools are development-only. |
| — | Client IP behind two proxies | ❌ **B4** | Behind Netlify and Render, every request reaches Flask from a proxy address, so all users would share one rate-limit bucket. The sign-up limit (20 per IP per hour) would become 20 per hour **site-wide**, and login throttling would be shared. Trusting `X-Forwarded-For` from unknown Netlify egress IPs would let clients spoof it. |
| — | Getting the code to Render | ⚠️ **B7** | Render builds from a Git repository, so the branch must be on GitHub (a push; the owner's decision). Netlify can build from Git, or deploy a built `dist/` by hand. |
| — | Cold starts | ⚠️ **B8** | Render free instances sleep, and the first request then takes longer than Netlify's proxy timeout. A paid instance (also needed for the disk) avoids this. |
| — | Runtime versions | ⚠️ **B9** | Tested with Node 22 and Python 3.13; pin both on the hosts. |
| — | C++/Java advertised? | ✅ | With no engine configured, the UI reports C++/Java as "Not available on this server" (re-checked in Phase 3). |
| — | Health check | ✅ | `GET /api/health` checks the database and reports the execution status |

## 3. Changes made (Phase 2) and how each blocker was resolved

| Blocker | Resolution | Verified |
|---|---|---|
| B1 cross-domain API | Netlify proxies `/api/*` to Render (`netlify.toml`), so the browser sees one origin and no CORS is opened | Locally: 130/130 browser tests through the proxy. Live: pending. |
| B2 headers on static hosting | `scripts/netlify-postbuild.mjs` writes non-overlapping `dist/_headers` rules (SPA CSP, runner CSP, Pyodide CORS/caching) | Locally: the Python sandbox tests and Pyodide runs pass behind the emulator. Live: pending. |
| B3 SPA deep links | SPA fallback rewrite, plus real 404s for missing `/pyodide/*`, `/assets/*` and `/runner/*` files | Locally |
| B4 client IP behind proxies | Signed proxy: `VLP_PROXY_SIGNATURE_SECRET` (HS256 `X-Nf-Sign` verified) → client-address header trusted; `VLP_REQUIRE_PROXY_SIGNATURE=1` blocks bypassing the site | 8 pytest tests. Live: `/api/health` must report `signed: true`. |
| B5 SQLite persistence | `render.yaml`: 1 GB disk at `/var/data`, `VLP_DATABASE=/var/data/vlp.sqlite3` (paid instance) | Locally: data and sessions survive a restart (12/12). Live: pending. |
| B6 secret | `VLP_SECRET_KEY` generated by Render | Startup check already existed |
| B7 code on GitHub | **Owner action:** push the branch (or authorise me to) | — |
| B8 cold starts | Starter instance in `render.yaml` (also needed for the disk) | Live |
| B9 versions | `NODE_VERSION=22` (Netlify) and `PYTHON_VERSION=3.13.5` (Render) | Live |

## 4. Free option: Netlify + PythonAnywhere (2026-12-26)

Render's persistent disk needs a paid plan, so a free option was prepared alongside it; the Render configuration is unchanged. Guide: [PYTHONANYWHERE.md](../12_DEPLOYMENT_AND_OPERATIONS/PYTHONANYWHERE.md).

| Risk | Resolution | Status |
|---|---|---|
| PythonAnywhere storage is reportedly a network file system, where SQLite's WAL mode does not work | `VLP_SQLITE_JOURNAL_MODE=delete` (rollback journal) on that host; the mode SQLite actually uses is checked at start-up | Backend suite passes in both modes (322 each). **The real storage is unverified** until `tools/storage_check.py` passes on the account |
| Students signing up before the storage is known to be safe | `VLP_REGISTRATION=closed` in the PythonAnywhere WSGI file until the check passes | Tested |
| Proxy target is fixed to Render in `netlify.toml` (signed proxies can't be set in `_redirects`) | `VLP_API_ORIGIN` on the Netlify site; `scripts/netlify-api-target.mjs` rewrites only the `/api/*` target at build time | Tested locally. Live: the deploy log must show the new target |
| Netlify's real signature format unverified | Signature enforcement starts off; it is enabled only after `/api/health` through the site shows `signed: true` | Live check |
| Cross-machine access to the live database (console + web worker) | Guide: disable the web app before backups or any console access to the live database | Procedure |
