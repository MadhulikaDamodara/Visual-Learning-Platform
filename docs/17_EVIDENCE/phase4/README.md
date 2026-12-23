# Code execution Phase 4 evidence (2026-12-23)

Secrets in these files are replaced with `<redacted>`. The engine was a real Judge0 1.13.1 deployment (`deploy/judge0/`) on this cgroup v1 host.

| File | What it shows |
|---|---|
| `00-piston-on-cgroup-v1.txt` | Piston's own start-up check refuses this host; its image could not be pulled |
| `01-conformance-judge0-live.txt` | Conformance suite through VLP's API: Judge0 26/26 (plus mock 26 and fixture compiles 26) |
| `02-gate-judge0.txt` / `.json` | All 39 C++ + 39 Java listings byte-identical to local runs; latency; throughput; Stop |
| `03-access-and-hardening.txt` | Reachability (127.0.0.1 only), auth, outbound blocked, secrets in Judge0's logs, telemetry off |
| `04-sandbox-probes.txt` | What student code can see: env, files, processes; no engine secrets |
| `05-degradation-live.txt` | Engine stopped and restarted under VLP: 503s, breaker, recovery, progress unaffected |
| `06-limit-measurements.txt` | Where each limit triggers (time, memory, exit codes) |
| `07-hosting.txt` | Container memory, image sizes, host |
| `10`–`18` | Regression: npm audit, lint, Vitest 714, pytest 234, pip-audit, build, SA-4 scan, listings 117/117, Playwright 99/99 ×2 |
| `08-log-secrets-and-rotation.txt` | Follow-up: 0 secrets in logs with the filtered start commands; rotation of all 5 secrets (old token 401, new token works) |
| `09-gate-judge0-with-exercises.txt` | Gate re-run after Phase 6: 78/78 listings identical; all 12 C++/Java exercise solutions pass every test on Judge0; starters fail |
