# K-59 audit evidence

| File | What it shows |
|---|---|
| `00`–`07` | Clean install, npm audit (0), lint (0), Vitest 700 + 2 skipped, coverage (lines 92.09 %), pytest 93, build, listings 117/117 |
| `08-playwright-run1…5.txt` | Full browser suite five times (Chromium): 98/98 each |
| `09-k59-specs-x5.txt` | `e2e/k59.spec.js` + `e2e/k59-audit.spec.js` (real-browser fault injection) × 5: 50/50 |
| `10-signed-in-x3.txt` | Two signed-in tabs on the same lesson × 3: 3/3 |
| `11-au02-x80.txt` | Original AU-02 test × 80: 80/80 |

Simulated fault-injection tests (jsdom + fake-indexeddb) are in `src/context/k59-audit.test.jsx` and run as part of `03`. Sabotage runs (fix removed → tests fail) were done by hand; results are in docs/reports/K59_AUDIT_REPORT.md.
