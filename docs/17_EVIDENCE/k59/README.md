# K-59 evidence (multi-tab data integrity)

| File | What it shows |
|---|---|
| `01-old-build-2c9f46c-k59-spec.txt` | **Reproduction.** The K-59 browser spec (4 race scenarios, before the durability tests were added) against the pre-fix build: all 4 fail — bookmark lost, completion lost, 77 of 80 practice answers kept, AU-02 failed in round 3 |
| `02-fixed-build-k59-spec-x10.txt` | The final K-59 spec (6 tests) × 10 repeats on the fixed build: 60/60 |
| `03-au02-x80.txt` | The original Batch 1 AU-02 test × 80: 80/80 (before the fix: 79/80) |
| `00`, `04`–`10` | Clean install, npm audit, lint, Vitest (685 + 2 skipped), coverage, pytest (93), build, listings (117/117) |
| `11-playwright-run1…5.txt` | Full browser suite five times: 93/93 each |

Sabotage checks (run by hand, not committed as code): making the store non-atomic fails 7 unit tests; disabling the journal fails 2 unit tests and both browser durability tests.
