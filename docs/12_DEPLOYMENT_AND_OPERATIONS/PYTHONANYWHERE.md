# Free deployment: Netlify (frontend) + PythonAnywhere (API + SQLite)

**Status:** prepared and rehearsed locally with stand-ins for PythonAnywhere and Netlify (section 9). **Not deployed.** PythonAnywhere's storage is **not yet known to be safe** for the database: the storage check (step 5) must pass on the real account before anyone creates an account. The other host-side behaviour is checked during the steps below.

**First real run (2026-12-26): not approved.** Run 1 passed; run 2 (`--seed 2`) failed with one registration refused as 503 `busy`, with integrity intact. The investigation and the diagnostics added since are in [PYTHONANYWHERE_STORAGE_CHECK_RCA.md](../reports/PYTHONANYWHERE_STORAGE_CHECK_RCA.md). PythonAnywhere stays unapproved for student data until a run with the new diagnostics has been reviewed.

The paid alternative, Netlify + Render with a persistent disk, is in [NETLIFY_RENDER.md](NETLIFY_RENDER.md) and is unchanged. Both use the same code and the same signed-proxy design; only the host and three settings differ.

## 1. How it fits together

```mermaid
flowchart LR
  B[Browser] -- "https://<site>.netlify.app/*" --> N[Netlify CDN<br/>dist/ + _headers]
  N -- "/api/* (signed proxy, X-Nf-Sign)" --> P[PythonAnywhere web app<br/>uWSGI, 1 worker, Flask]
  P --> D[(~/vlp-data/vlp.sqlite3<br/>rollback journal)]
```

- **One origin for the browser.** The browser only talks to the Netlify site, which proxies `/api/*` to PythonAnywhere. The cookie is first-party, CSRF protection is unchanged, and no CORS is opened.
- **Proxy target.** Netlify points the proxy at PythonAnywhere because the Netlify site sets `VLP_API_ORIGIN`. `scripts/netlify-api-target.mjs` then rewrites only the `/api/*` target in that build's copy of `netlify.toml`. Without the variable the target stays Render.
- **Storage.** The database uses SQLite's rollback journal (`VLP_SQLITE_JOURNAL_MODE=delete`), not WAL. WAL needs shared memory, which a network file system can't provide, and PythonAnywhere's storage reportedly is one.

## 2. Free-tier limits (as reported; check the current pages when you sign up)

| | PythonAnywhere free | Netlify free |
|---|---|---|
| Cost | $0; reportedly no card needed | $0; 300 credits/month hard cap with no overage purchase (the site pauses until next month if used up) |
| Capacity | 1 web app, **1 worker**, 512 MiB disk, 100 CPU-seconds/day in **consoles** (web requests reportedly don't count) | Bandwidth costs credits. First page load ≈ 82 kB; the Python runtime ≈ 5.5 MB once per browser |
| Upkeep | **Renew the web app every month** (Web tab button). The account may be deleted after 6 months without logging in. | none |
| Network | Outbound requests limited to an allowlist (the API needs none) | — |

**Measured locally:** a heavy user (500 lessons, 500 bookmarks, 3,000 answers) takes about 765 kB, so roughly 500 such users fit in 400 MB. Every endpoint answered in under 210 ms. 30 logins at once on one worker all finished within about 3 s.

## 3. Create the account and get the code

1. Sign up at pythonanywhere.com for the free (Beginner) plan. Your API address will be `https://<username>.pythonanywhere.com`.
2. Open a **Bash console** and run:
   ```bash
   git clone -b feature/stage1-mvp https://github.com/MadhulikaDamodara/visual-learning-platform.git ~/visual-learning-platform
   ```
   If the clone is refused (an outbound allowlist problem), download the branch as a ZIP from GitHub, upload it on the **Files** tab, and unzip it to `~/visual-learning-platform`.
3. Create the virtual environment. The backend is tested on Python 3.11, 3.12 and 3.13; use 3.13 if it's offered:
   ```bash
   mkvirtualenv --python=python3.13 vlp
   ```
   ```bash
   pip install -r ~/visual-learning-platform/backend/requirements.txt
   ```

## 4. Create the secrets file

The WSGI file reads two secrets from `~/.vlp-secrets` and refuses to start if anyone else can read that file. Create it in the Bash console. Never paste the values into a chat, an issue or the repository.

```bash
umask 077 && python3 -c "import secrets; print('VLP_SECRET_KEY=' + secrets.token_urlsafe(48)); print('VLP_PROXY_SIGNATURE_SECRET=' + secrets.token_urlsafe(48))" > ~/.vlp-secrets && chmod 600 ~/.vlp-secrets
```

You'll need the `VLP_PROXY_SIGNATURE_SECRET` value once, for Netlify in step 7. To see it:

```bash
grep VLP_PROXY_SIGNATURE_SECRET ~/.vlp-secrets
```

## 5. Run the storage check (required before anyone signs up)

This is the test that decides whether PythonAnywhere's storage can hold the database. It creates its own test database in `~/vlp-data`, next to where the real one will live, and never touches the real database.

```bash
mkdir -p ~/vlp-data && cd ~/visual-learning-platform/backend && workon vlp && python tools/storage_check.py --dir ~/vlp-data --journal-mode delete
```

It runs the real application code against that test database:
- **Concurrent use:** several processes and threads act as students and write at the same time.
- **Nothing lost or duplicated:** after a restart, every student's stored data is compared with what the server confirmed.
- **Crash safety:** 12 writer processes are each killed inside a transaction that is proven open at that moment. A handshake keeps the writer from committing, and an independent connection must find the write lock taken. SQLite must then report the rollback journal as hot. After every kill the database must hold exactly the confirmed commits: no partial transaction and nothing lost. A handshake timeout or any kill that can't be proven in-transaction fails the check.
- **SQLite's own checks:** `integrity_check` and `foreign_key_check`.

It takes about 10 seconds and 6–10 of the 100 daily console CPU-seconds.

The report's `diagnostics` section explains every failed request with the SQLite result code found on the server: `busy` or `locked` means lock contention, while `io`, `corrupt`, `protocol` and the others mean a storage fault. It also records the rate limiter's lock waits, request latencies, the crash test's coverage (attempted kills, kills confirmed inside an open transaction, hot journals seen, recoveries verified), and the storage's file-system type. None of this changes the verdict: any failed request is a FAIL.

- **`PASS: every check passed`:** run it once more, at another time of day, with `--seed 2`. Continue only if both pass.
- **`FAIL` (or any error):** **stop here.** Don't create the web app's database and don't open sign-ups. Keep the report file it names (`~/vlp-data/storage-check-…-report.json`; it contains no secrets) and the test database it kept. That storage can't be used with this configuration, and nothing should be weakened to make it pass.

## 6. Create the web app

1. **Web** tab → *Add a new web app* → *Manual configuration* → the same Python version as the virtual environment.
2. **Virtualenv:** `/home/<username>/.virtualenvs/vlp`.
3. **WSGI configuration file** (the link on the Web tab): replace its whole contents with [`deploy/pythonanywhere/wsgi.py`](../../deploy/pythonanywhere/wsgi.py). It starts with **sign-ups closed** and **signature not enforced**.
4. **Security:** turn on *Force HTTPS*, then press **Reload**.
5. Open `https://<username>.pythonanywhere.com/api/health`. It must show `"database": "ok"`, `"journal_mode": "delete"` and `"registration": "closed"`. If the page shows an error, the **error log** link on the Web tab says why (for example, `~/.vlp-secrets` permissions).

## 7. Connect Netlify

1. Netlify → *Add new site* → import `MadhulikaDamodara/visual-learning-platform`, branch `feature/stage1-mvp`. The build settings come from `netlify.toml`.
2. **Site configuration → Environment variables**, with scope including *Builds* and *Runtime*. Netlify reportedly needs the Runtime scope for signed proxies.

   | Variable | Value |
   |---|---|
   | `VLP_API_ORIGIN` | `https://<username>.pythonanywhere.com` (exactly that: https, no path) |
   | `VLP_PROXY_SIGNATURE_SECRET` | the value from `~/.vlp-secrets` |

3. Deploy. The **deploy log** must contain `netlify-api-target: /api/* → https://<username>.pythonanywhere.com`. If it shows the Render address instead, `VLP_API_ORIGIN` isn't reaching the build.

## 8. Verify, then lock down and open, in this order

1. **Signed proxy.** Open `https://<site>.netlify.app/api/health`. It must show `"proxy": {"signed": true, "client_ip_source": "x-nf-client-connection-ip"}`.
   - `signed: false` means Netlify's real signature isn't what the backend expects (this hasn't been verified against a live Netlify site). **Don't enforce it**; report it first.
   - The backend accepts only an HS256 token whose header and payload are JSON objects, with `"iss": "netlify"` and an expiry (`exp`) in the future. Netlify's documentation doesn't list the token's claims, so a token without `exp` would show here as `signed: false`, before anything is enforced.
   - Any other `client_ip_source` means rate limits would be shared by everyone; report it before opening sign-ups.
2. **Enforce the signature.** In the WSGI file, set `"VLP_REQUIRE_PROXY_SIGNATURE": "1"`, then Reload. Check that `https://<username>.pythonanywhere.com/api/auth/me` now returns 403 and the site still works.
3. **Open sign-ups** only if the storage check passed. Set `"VLP_REGISTRATION": "open"`, then Reload.
4. **Test it yourself** before inviting students: sign up, bookmark a lesson, mark one complete, reload, log out and back in.

## 9. What was verified before deployment (locally, with stand-ins)

The stand-ins: uWSGI with one worker and one thread running the **real** `deploy/pythonanywhere/wsgi.py` with a stand-in home folder; a stand-in for PythonAnywhere's load balancer that sets `X-Real-IP` and appends to `X-Forwarded-For`; and the Netlify stand-in (`scripts/netlify-emulator.mjs`), which reads the real `netlify.toml` and `_headers`.

- **Staged rollout:**
  - *Stage 1:* health shows the rollback journal and sign-ups closed. Sign-up is refused (403), and the page tells the student why. The storage check passes from a "console" on the same data folder while the web app runs.
  - *Stage 2:* direct requests are refused (403) while the site and the health check keep working.
  - *Stage 3:* sign-up works.
- **Browser suite:** 130/130 in stage 3. Client IP is per student behind a shared Netlify address; forged headers are refused; the slowest endpoint took 150 ms; sessions and data survive a worker restart.
- **Backend suite:** passes in both journal modes, 322 tests each (`VLP_SQLITE_JOURNAL_MODE=delete npm run test:backend`). CI runs both.
- **Storage check, local disk:** passes in both modes. Its tests show it catches a damaged file, data that doesn't match what the server confirmed, and partial transactions.

**Not verifiable before deployment:** PythonAnywhere's real storage (step 5); Netlify's real signature and client header (step 8.1); PythonAnywhere's Python versions, header forwarding and timeouts; whether either host asks for a card.

## 10. Monthly renewal and upkeep

- **Every month** (set a reminder every 3 weeks): Web tab → **"Run until 1 month from today"**. If it lapses, the API stops: the site still loads and guests can learn, and signed-in students' unsent changes wait in their browser outbox until the API is back. Log in at least monthly anyway; inactive accounts may be deleted after 6 months.
- **Updating the code:**
  1. Back up first (below).
  2. Pull the new code:
     ```bash
     cd ~/visual-learning-platform && git pull
     ```
  3. Install any new dependencies:
     ```bash
     workon vlp && pip install -r backend/requirements.txt
     ```
  4. Press Reload. Migrations run automatically when the app starts.
- **Backups.** Never open the live database from a console while the web app is running. On a network file system, locking across two machines (console and web worker) is exactly the risk this set-up avoids. Instead:
  1. Web tab → **Disable**.
  2. In a console, make the copy:
     ```bash
     mkdir -p ~/vlp-data/backups && cd ~/visual-learning-platform/backend && workon vlp && python -c "import sqlite3,datetime; s=sqlite3.connect('/home/'+__import__('getpass').getuser()+'/vlp-data/vlp.sqlite3'); d=sqlite3.connect('/home/'+__import__('getpass').getuser()+'/vlp-data/backups/vlp-'+datetime.date.today().isoformat()+'.sqlite3'); s.backup(d); d.close(); s.close()"
     ```
  3. Check the copy with `python tools/storage_check.py --check-only ~/vlp-data/backups/vlp-<date>.sqlite3`.
  4. **Enable** the web app.
  5. Download the copy from the Files tab.
- **Disk:** `du -sh ~` shows usage against the 512 MiB quota.

## 11. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Error log: `~/.vlp-secrets must be readable only by you` | Run `chmod 600 ~/.vlp-secrets`, then Reload |
| Error log: `SQLite could not use journal_mode=delete` | The storage refused the mode. Stop and report it; don't change the mode to get past it |
| Site shows "Requests must come through the website" | The signature is enforced but Netlify's requests aren't signed with the same secret. Compare the two `VLP_PROXY_SIGNATURE_SECRET` values, or set enforcement back to `"0"` and recheck step 8.1 |
| Sign-up says accounts can't be created | `VLP_REGISTRATION` is `"closed"` (intended until step 8.3) |
| `/api/*` gives 502/504 through the site | Is the web app running and not expired (Web tab)? Does the deploy log show the right target? |
