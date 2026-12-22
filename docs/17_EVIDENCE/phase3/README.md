# Code execution Phase 3 evidence (2026-12-22)

| File | What it shows |
|---|---|
| `00`–`02` | Clean `npm ci`, `npm audit` (0), ESLint (0) |
| `03`, `04` | Vitest 714 passed + 2 skipped; coverage (lines 92.07 %) |
| `05` | pytest 205 passed (93 existing + 112 new) |
| `06` | `pip-audit`: no known vulnerabilities |
| `07`–`09` | Build; SA-4 scan (no engine URL, token, secret or internal address in the built frontend); 117/117 code listings |
| `10-playwright-run1…3` | Full browser suite three times (Chromium): 99/99 each |
| `11` | Phase 3 backend tests (`test_execution.py`, `test_execution_processes.py`) three times: 60/60 each |

The mock provider executes nothing: conformance results with it show plumbing only. No real engine was used.
