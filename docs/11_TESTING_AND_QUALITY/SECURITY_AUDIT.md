# Security Audit

**Scope:** the Flask API (`backend/app`), the React frontend (`src/`), dependencies and configuration on `feature/stage1-mvp`.
**Method:** code review of every backend module and every frontend sink, automated tests (`backend/tests`, `src/**/*.test.*`), dependency scanners, and checks against a running production configuration (gunicorn + `VLP_ENV=production`).
**Not performed:** penetration testing against deployed infrastructure, fuzzing, or a third-party review. No external systems were attacked.

## 1. Summary

| Area | Status | Notes |
|---|---|---|
| Password storage | ✅ | Werkzeug `generate_password_hash` (scrypt); verified hashes start with `scrypt:` |
| Authentication | ✅ | Generic failure message; timing equalised with a dummy hash; rate-limited |
| Session management | ✅ / ⚠️ | Signed HttpOnly, SameSite=Lax, Secure (prod) cookie; session version invalidates other sessions on password change. ⚠️ Individual sessions cannot be revoked server-side (cookie sessions). |
| Authorization | ✅ | `@login_required` on every `/api/me/*` route; every query filters by the session user id; tested for isolation |
| CSRF | ✅ | Custom header + JSON content type + SameSite=Lax; no CORS enabled |
| Injection (SQL) | ✅ | 100% parameterised queries; the only f-string interpolates constant table names |
| XSS | ✅ | No `dangerouslySetInnerHTML`, `innerHTML`, `eval`; the Markdown renderer emits React elements only (tested with `<script>`/`onerror` payloads); strict CSP |
| Input validation | ✅ | Server validates all fields (types, lengths, formats, enums, `client_id` pattern); body limit 512 KiB |
| Data integrity under failure (Batch 1) | ✅ | Failed saves kept and retried, rejected ones rolled back, idempotent `client_id`, 401 handling. Before Batch 1 these were **open defects** (AU-01…AU-04, AU-16), not listed in this audit at the time |
| Error disclosure | ✅ | Generic 500; stack traces only in server logs (tested) |
| Security headers | ✅ | CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `Cache-Control: no-store` on API |
| Secrets | ✅ | No secrets in the repository; `VLP_SECRET_KEY` is required in production (start-up fails without it — tested) |
| Dependencies | ✅ | `npm audit`: 0; `pip-audit`: 0 (2026-12-21) |
| File uploads | n/a | None |
| Rate limiting | ✅ / ⚠️ | In memory and per process (see F-02) |

## 2. Findings

| ID | Severity | Finding | Status / mitigation |
|---|---|---|---|
| F-01 | Medium | Baseline: 9 known-vulnerable npm packages (1 critical — Vite; React Router open-redirect/ReDoS advisories) | **Fixed**: upgraded to Vite 8.4, React Router 7.18 (0 vulnerabilities) |
| F-02 | Low | Rate limiter is per process; with `gunicorn -w N` the effective limit is N× and resets on restart | **Accepted, documented.** Use Redis-backed limiting when scaling out |
| F-03 | Low | Cookie sessions cannot be revoked one by one; logout clears only the browser's cookie | **Accepted, documented.** Password change revokes all sessions. A server-side session store would allow per-session revocation |
| F-04 | Low | Registration reveals whether an email is registered (409) | **Accepted.** Standard UX trade-off, limited by registration rate limiting |
| F-05 | Info | Session cookie content (user id, session version) is signed but not encrypted, so it is readable by the user | **Accepted.** It contains no secret data |
| F-06 | Info | Google Fonts loaded from a third party (privacy: the user's IP is visible to Google) | **Documented.** Self-host fonts if this matters to the deployment |
| F-07 | Medium | Baseline: the browser sent user code to a public third-party executor without notice | **Fixed**: execution disabled unless a self-hosted runner is configured |
| F-08 | Low | `style-src 'unsafe-inline'` is needed in CSP because React applies dynamic style attributes (bar heights, colours) | **Accepted.** Scripts remain `'self'` only |
| F-09 | Info | No account recovery ("forgot password") flow | **Not implemented.** Needs an email service. Documented in known issues |
| F-10 | Info | HTTPS is the deployer's responsibility (reverse proxy); `Secure` cookies require it | **Documented** in the deployment guide |
| F-11 | Low | (Batch 1) Unsent changes are kept in `localStorage` under `vlp_outbox_v1:<userId>:<opId>` (one key per change since K-59). On a shared computer, a logged-out or expired user's pending lesson keys and right/wrong results remain until they log in there again | **Accepted, documented** (K-31). No credentials or tokens are stored; data is limited to learning progress |
| F-12 | Info | (Batch 1) `client_id` idempotency keys are chosen by the client | Validated (`[A-Za-z0-9_-]{8,64}`), unique **per user** only, so one user cannot block another user's writes (tested) |
| F-13 | Low | (Audit AU-06) Rate-limiter keys were never deleted, so memory grew with every new IP/email combination | **Fixed in Batch 2**: expired keys swept every 60 s; at most 100,000 keys, least recently used evicted. Evicting a key resets its count, but filling 100,000 keys needs ~2,000 IPs because each IP is limited to 50 login keys per 15 min (`test_batch2.py`) |

| F-14 | Info | (Phase 2) Students' Python runs in the browser. Student code is untrusted and must not act as the student | **Mitigated and tested (SA-1/2/3, Chromium):** opaque-origin sandboxed iframe + module Worker, runner CSP with no network except the Pyodide files, validated messages, no user data sent to the runner. Not a protection against browser exploits; other browsers unverified. See [CODE_EXECUTION.md §4](../03_SYSTEM_ARCHITECTURE/CODE_EXECUTION.md#4-security-model-sa-1-sa-2-sa-3) |
| F-15 | Low | (Phase 2) `/runner/*` must be framable by the app, unlike every other page (`X-Frame-Options: DENY`) | Narrow exception: `SAMEORIGIN` + `frame-ancestors <origin>` for `/runner/*` only, with its own restrictive CSP including `sandbox allow-scripts` (tested in pytest and e2e) |
| F-17 | Medium | (Signed-proxy review) The `X-Nf-Sign` verifier read fields from the JWS header before checking it was a JSON object, so any client could cause a 500 by sending a header that decodes to a JSON list. It also accepted a token without `exp`, accepted `exp` values of `NaN` or `Infinity` (both parsed by Python's `json`), and accepted non-canonical base64url signatures | **Fixed:** header and payload must be JSON objects; malformed input returns `False`, never an exception; `exp` is required and must be a finite number (not a boolean) in the future (integers of any size are compared exactly; only floats are checked for `NaN`/`Infinity`, 4.29.2); strict canonical base64url; 32-byte signature; payload parsed only after the signature is proven. HS256, `hmac.compare_digest` and the `iss` check are unchanged. `backend/tests/test_proxy_signature.py` |
| F-16 | Info | (Phase 2) Pyodide files are served with `Access-Control-Allow-Origin: *` | Required because the Worker's origin is opaque. The files are public, versioned and immutable; no user data is involved (tested) |

### Phase 3 — server execution foundation (SA-4 … SA-15)

| SA | Criterion | Status | Evidence |
|---|---|---|---|
| SA-4 | No engine URL, token or internal address in the built frontend | ✅ | `npm run scan:dist` builds with dummy secrets set and scans every file (also checked that a leaked URL is detected) |
| SA-5 | Flask never executes student code | ✅ | AST scan of `backend/app` (no `subprocess`, `pty`, `os.system/exec*/spawn*/fork`, `eval`, `exec`, `compile`) |
| SA-6 | Engine reachable only from Flask | ✅ Judge0 · ⏳ Piston | Judge0: API on 127.0.0.1 only (not reachable from the host's other address or another container); database and Redis unpublished; worker with no outbound route (`phase4/03`). Production across hosts also needs a firewall rule (not tested) |
| SA-7 | Limits enforced by every engine | ✅ Judge0 · ⏳ Piston | Judge0 live: 26/26 conformance cases (CPU, wall, memory, output, processes, network, filesystem); measured trigger points in `phase4/06`. Piston not run (needs cgroup v2) |
| SA-8 | Limits hold across processes; per-IP configurable; trusted proxies | ✅ | Two real server processes on one SQLite file (exact per-user quota; in-flight and global limits); negative control shows the memory limiter fails; proxy tests |
| SA-9 | Authentication and authorisation | ✅ | 401 guest; 404 for another user's run (indistinguishable from unknown); 403 without CSRF header; 415 non-JSON |
| SA-10 | Input validation | ✅ | Unknown language, oversize source/stdin, NUL, invalid Unicode, bad run id → 400 |
| SA-11 | Graceful degradation, no leaks | ✅ | Fake engine down/slow/500/full/invalid JSON → 503 + `Retry-After`, no URL/stack; breaker; app keeps working (pytest + e2e) |
| SA-12 | Retention | ✅ schema/purge · ✅ Judge0 · ⏳ Clear drafts (Phase 5) | No content columns; 24 h purge; Judge0 results deleted on read, stopped runs within about 2 min (measured: 0 left) |
| SA-13 | Secrets only from the environment, never logged | ✅ | Dummy token, source and stdin markers never appear in logs or responses on any failure path |
| SA-14 | Dependencies | ✅ npm, pip, Judge0 images · ⏳ Piston image | `npm audit` 0; `pip-audit` 0; Judge0, Postgres and Redis pinned by digest. Piston's image could not be pulled to pin it |
| SA-15 | Engine hardening | ✅ Judge0 (with one open issue) · ⏳ Piston | Judge0: telemetry off, network off and not enablable, token and admin token, delete enabled, batches/callbacks/compiler options off, caps. **Open:** Judge0 logs its own secrets (measured) → restrict log access |

Also found and fixed during Phase 3: concurrent start-up migrations could fail ("table already exists"), and so could the WAL switch ("database is locked"). Both affect multi-process deployments, and both are fixed and tested.

## 3. Evidence (tests)

`backend/tests/test_auth.py`: hashing, cookie flags, generic login errors, rate limit, CSRF header, content type, session invalidation, cascade delete, tampered cookie.
`backend/tests/test_progress.py`: 401 on all protected routes, invalid keys including traversal/SQL payloads, user isolation, SQL injection as data, DB constraints, atomic sync, sync limits.
`backend/tests/test_app.py`: security headers, JSON 404/405, 413 body limit, no error leakage, production secret requirement, Secure cookie, SPA CSP.
`src/components/components.test.jsx`: Markdown does not render HTML.

Production check (gunicorn, 2 workers, `VLP_ENV=production`): `Set-Cookie: vlp_session=…; Secure; HttpOnly; Path=/; SameSite=Lax`; SPA served with CSP; Chromium reported no CSP violations or console errors on 4 pages.

## 4. Recommendations before a public deployment

1. Put the app behind HTTPS (nginx/Caddy) and enable `ProxyFix` so rate limiting sees real client IPs.
2. Use a shared rate-limit store and/or a WAF if running more than one process.
3. Add a password-reset flow (needs email) and optionally email verification.
4. Move to a managed database with backups if there will be many users.
5. Self-host fonts to avoid third-party requests.
