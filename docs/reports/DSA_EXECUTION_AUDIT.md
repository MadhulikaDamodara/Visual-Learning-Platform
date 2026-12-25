# DSA acceptance review and execution audit

**Scope:** every one of the 112 interactive DSA lessons (and the 22 covered subtopics), run in practice rather than read.
**Baseline:** `a3f9d6a` (DSA milestone E).
**Fix commits:** `9427efe` and `501ed84`.
**Evidence:** `docs/17_EVIDENCE/dsa-audit/` (JSON results, coverage matrix, 21 screenshots).

## 1. Verdict

**PASS WITH LIMITATIONS.** No known correctness or execution defect remains. The audit found 7 defects (0 critical, 1 high, 3 medium, 3 low); all 7 are fixed and each has a regression test or audit check. Section 6 lists what was not verified.

This is evidence within the documented test scope, not proof for every possible input. "Exhaustive" below means that every input in the stated finite space was run; everything else is seeded sampling.

## 2. Acceptance review (focused checks)

| # | Check | Result |
|---|---|---|
| 1–2 | Tracker against the real catalogue | 134 subtopics = 112 interactive + 22 covered + 0 planned. Asserted by `src/pages/pages.test.jsx`. |
| 3 | All 112 lessons reachable, prerequisites work | Every lesson is opened from the catalogue ("Interactive only"). The 161 distinct in-app links found on lesson pages (prerequisites, "builds towards", previous/next, covered links) all open real pages; 0 broken. |
| 4 | Broken links, duplicate ids, dead controls, routes | 0 broken links. Duplicate lesson keys and question ids are checked by the lesson tests. Every control of the visualizer was driven in every lesson: step, back, scrubber, play/pause, speed, reset, end, presets, custom input, invalid input, Random, keyboard. 1 dead-control defect found and fixed (D-A4). |
| 5 | Manual browser review | I looked at screenshots of AVL (phone), Dijkstra (desktop) and LCS (tablet) myself. The other 18 screenshots and every lesson were checked by automated assertions. |
| 6 | Desktop, tablet and phone layouts | All 112 lessons at 390×844 and 768×1024 have no horizontal page scroll and a reachable step control; desktop (1366×900) is covered by the lifecycle run. 8 phone overflows found and fixed (D-A5). |
| 7 | Keyboard and contrast beyond axe | 7 representative lessons, tabbing through the whole page: 66–71 focusable controls each, all with a visible focus indicator, and the lesson tabs work with Enter. Text inside diagrams (which axe does not check) and the highlighted code line were checked at ≥ 4.5:1 across 6 steps of 12 lessons; one contrast defect found and fixed (D-A6). |
| 8 | The 336 listings shown in their lessons | The code highlighted at each step was compared with the expected line, in all four languages, 1,008 times across the lessons. The Try-it tab runs exactly the listing shown; its Python output matches CPython for all 112 lessons. All 336 listings compile and run. |
| 9 | Final Git bundle | See section 8. |

## 3. Coverage

| Part | What ran | Volume |
|---|---|---|
| Generic invariants (`src/audit/generic.audit.jsx`) | All 112 lessons: defaults, 441 presets, 40 seeded random inputs each, and 78 boundary or adversarial strings per text field fed through the real input parsers and `validate()` | 7,393 inputs (6,845 valid and traced), 94,064 recorded steps, 16,711 boundary strings (2,600 accepted, 14,111 rejected with an error), 21,481 view renders, 6,845 complexity claims checked |
| Exhaustive and randomized families (`src/audit/exhaustive.audit.js`) | 55 lessons checked against independent references (table below) | 178,132 checked runs: 172,745 exhaustive and 5,387 seeded random |
| Practice (`src/audit/practice.audit.js`) | Every question of every lesson over 50 seeded sessions | 34,800 questions (696 distinct); 6,300 computed answer checks; 5,600 predict-the-next-step questions re-traced from their own input |
| Browser lifecycle (`e2e/dsa-audit.spec.js`) | All 112 lessons in Chromium | 3,882 behaviour checks + 1,008 code-highlight checks; 441 presets loaded; custom and invalid input; Random ×3; keyboard |
| Layout, keyboard, contrast (`e2e/dsa-audit-layout.spec.js`) | 112 lessons × 2 viewports; 7 lessons keyboard; 12 lessons contrast | 224 layout checks, 21 screenshots |
| Cross-language (`scripts/audit/xlang.py`) | All 112 lessons as written; 42 lessons with a shared input literal also with 8 seeded input variants each | 1,344 program runs (Python, C++ with `g++ -std=c++17`, Java with `javac`/`java`), 448 three-way comparisons, 48 sorting outputs checked against an independent sort |
| Browser Python (`e2e/dsa-audit-pyodide.spec.js`) | All 112 Python listings run in the in-app sandboxed Pyodide runner | 112/112 outputs identical to CPython |
| Stress (`src/audit/stress.audit.js`) | 16 algorithms beyond the app's input limits | 0 crashes; every trace finishes or stops at `MAX_STEPS` (4,000) |

**How each lesson was tested:**
- **All 112 lessons:** generic invariants, practice audit, browser lifecycle, phone and tablet layout, cross-language run as written, browser Python run.
- **55 lessons:** additionally checked by the families below.
- **The other 57:** rely on the generic invariants plus the existing per-algorithm reference tests (14 files in `src/algorithms/*.test.js`, built in earlier batches with independent references).

The per-lesson matrix is in `docs/17_EVIDENCE/dsa-audit/COVERAGE_MATRIX.md`.

### Families checked against independent references

| Lesson | Mode | Input space | Runs | Failures |
|---|---|---|---|---|
| sorting/bubble-sort | Exhaustive | 1092 sequences + 5040 permutations | 6132 | 0 |
| sorting/selection-sort | Exhaustive | 1092 sequences + 5040 permutations | 6132 | 0 |
| sorting/insertion-sort | Exhaustive | 1092 sequences + 5040 permutations | 6132 | 0 |
| sorting/merge-sort | Exhaustive | 1092 sequences + 5040 permutations | 6132 | 0 |
| sorting/quick-sort | Exhaustive | 1092 sequences + 5040 permutations | 6132 | 0 |
| sorting/heap-sort | Exhaustive | 1092 sequences + 5040 permutations | 6132 | 0 |
| searching-algos/linear-search | Exhaustive | arrays over {1,2,3} len 1–5 × targets 0–4 | 1815 | 0 |
| searching-algos/binary-search | Exhaustive | sorted arrays over 0–5 len 1–5 × targets −1–6 | 3688 | 0 |
| arrays/prefix-sum | Exhaustive | arrays over {−2,0,3} len 1–5 × all ranges | 4647 | 0 |
| arrays/sliding-window | Exhaustive | arrays over {−2,1,4} len 1–6 × all k | 6015 | 0 |
| stack/balanced-parentheses | Exhaustive | all strings over "()[]a" len 1–6 | 19530 | 0 |
| strings/palindrome | Exhaustive | all strings over {a,b,c} len 1–7 (exact mode) | 3279 | 0 |
| strings/pattern-matching | Exhaustive | 510 texts × 14 patterns | 7084 | 0 |
| string-algorithms/kmp | Exhaustive | 510 texts × 14 patterns | 7084 | 0 |
| string-algorithms/rabin-karp | Exhaustive | 510 texts × 14 patterns | 7084 | 0 |
| string-algorithms/z-algorithm | Exhaustive | 510 texts × 14 patterns | 7084 | 0 |
| string-algorithms/suffix-tree | Exhaustive | 510 texts × 14 patterns | 7140 | 0 |
| string-algorithms/manacher | Exhaustive | all strings over {a,b} len 1–10 | 2046 | 0 |
| string-algorithms/suffix-array | Exhaustive | all strings over {a,b,c} len 1–6 | 1092 | 0 |
| dp/lcs | Exhaustive | all pairs of strings over {a,b} len 1–5 | 3844 | 0 |
| dp/lis | Exhaustive | all arrays over {0,1,2,3} len 1–6 | 5460 | 0 |
| graphs/connected-components | Exhaustive | all 1023 non-empty edge sets on 5 vertices | 1023 | 0 |
| graphs/bfs | Exhaustive | all edge sets on 4 vertices × every start | 206 | 0 |
| graphs/dfs | Exhaustive | all edge sets on 4 vertices × every start | 206 | 0 |
| graphs/cycle-detection | Exhaustive | all directed edge sets on 4 vertices | 4095 | 0 |
| graphs/topological-sort | Exhaustive | all directed edge sets on 4 vertices | 4095 | 0 |
| graph-algorithms/scc | Exhaustive | all directed edge sets on 4 vertices | 4095 | 0 |
| graph-algorithms/bridges | Exhaustive | all 1023 edge sets on 5 vertices | 1023 | 0 |
| graph-algorithms/articulation | Exhaustive | all 1023 edge sets on 5 vertices | 1023 | 0 |
| np-complete/clique | Exhaustive | all 1023 edge sets on 5 vertices | 1023 | 0 |
| np-complete/hamiltonian-cycle | Exhaustive | all 1023 edge sets on 5 vertices | 1023 | 0 |
| np-complete/graph-coloring | Exhaustive | all 1023 edge sets on 5 vertices, k = 3 | 1023 | 0 |
| np-complete/reductions | Exhaustive | all 1023 edge sets on 5 vertices | 1023 | 0 |
| graph-matching/bipartite-matching | Exhaustive | all 511 bipartite edge sets 3×3 | 511 | 0 |
| graph-matching/hopcroft-karp | Exhaustive | all 511 bipartite edge sets 3×3 | 511 | 0 |
| graph-matching/min-vertex-cover | Exhaustive | all 511 bipartite edge sets 3×3 | 511 | 0 |
| np-complete/sat | Seeded random | 3000 seeded CNFs (≤ 4 variables, ≤ 7 clauses) vs all assignments | 3000 | 0 |
| graph-algorithms/dijkstra | Seeded random | ≤400 seeded undirected graphs, 5 vertices, weights 1–9, vs all simple paths | 365 | 0 |
| graph-algorithms/kruskals-mst | Seeded random | seeded connected graphs on 5 vertices vs all spanning trees | 266 | 0 |
| graph-algorithms/prims-mst | Seeded random | same graphs as Kruskal | 266 | 0 |
| network-flow/ford-fulkerson | Seeded random | ≤400 seeded networks on 5 vertices vs brute-force minimum cut | 195 | 0 |
| network-flow/dinic | Seeded random | ≤400 seeded networks on 5 vertices vs brute-force minimum cut | 195 | 0 |
| dp/fibonacci | Exhaustive | n = 0–40 × every method | 82 | 0 |
| dp/knapsack | Seeded random | 600 seeded instances vs all subsets | 600 | 0 |
| advanced-dp/digit-dp | Exhaustive | N = 0–400 × S = 0–20 | 8421 | 0 |
| linked-lists/circular-linked-list | Exhaustive | n = 1–20 × k = 1–8 | 160 | 0 |
| bit-manipulation/xor | Exhaustive | all arrays over {0,1,2,3,5} len 1–5 | 3905 | 0 |
| greedy/activity-selection | Seeded random | 500 seeded interval sets vs all subsets | 500 | 0 |
| divide-conquer/closest-pair | Exhaustive | all 502 subsets (≥ 2 points) of the 3×3 grid | 502 | 0 |
| geometry/convex-hull | Exhaustive | all subsets (≥ 3 points, not all collinear) of the 3×3 grid | 458 | 0 |
| geometry/line-intersection | Exhaustive | all 630 pairs of the 36 segments between 3×3 grid points | 630 | 0 |
| advanced-ds/treap | Exhaustive | keys 10–50 × all 120 priority orders | 120 | 0 |
| advanced-techniques/randomized | Exhaustive | all 720 arrangements of [3,1,4,1,5,9] × every k | 4320 | 0 |
| advanced-techniques/centroid-decomp | Exhaustive | all 1296 labelled trees on 6 vertices (Prüfer) | 1296 | 0 |
| advanced-techniques/euler-tour | Exhaustive | all 1296 labelled trees on 6 vertices, query = every vertex | 7776 | 0 |

### Cross-language detail
- **Strict agreement:** 360 of 448 comparisons are token-for-token identical.
- **Relaxed agreement:** 447 of 448 have the same numeric content (ignoring order, labels, `True`/`1`, and empty-slot markers).
- **The 1 remaining difference:** the C++ bridges listing prints `1-3`, which the tokenizer reads as 1 and −3; I checked it by hand and the values are the same.
- **The 88 strict differences** are formatting:
  - C++ prints booleans as 1/0;
  - some listings print extra context (the Python prefix-sum listing prints the whole prefix array, and the Python backtracking listing runs a second example);
  - `None`, `.` and `-1` are used for empty slots.
- **Real inconsistencies:** the two found are fixed (D-A7).
- **Not substituted:** 70 lessons have no integer-list literal shared by all three languages (their inputs are graphs, strings, objects or operations), so they were compared as written only.

### Performance
- **Within the supported inputs:** the slowest trace took 2.8 ms, and the longest had 201 steps.
- **Beyond the limits (stress):**
  - sorting up to 256 elements, KMP and Manacher up to 256 characters, graphs up to 32 vertices: each finishes in milliseconds or stops cleanly at the step limit;
  - LCS at 256×256 takes about 5 s before stopping at the step limit;
  - the naive recursion tree (app limit n = 6) takes about 0.4 s at n = 12 and 8–11 s at n = 16.
- **Memory:** a dense 256-vertex graph exhausts memory before the step limit, because every step copies the whole state. The app's input limits (8–12 vertices) prevent this; it is recorded as limitation L-1.

## 4. Defect register (all fixed)

| ID | Severity | Defect | Root cause | Fix | Regression |
|---|---|---|---|---|---|
| D-A3 | High | Some random trace questions (doubly linked list, Rabin–Karp, suffix tree) expected an empty list, which the answer box cannot submit, so they could not be answered correctly | `traceState` accepted any selected value | Questions with an empty answer are redrawn (`src/practice/generators.js`) | `batch-dsa3.test.js` (200 sessions × 3 lessons); practice audit |
| D-A4 | Medium | Choosing a preset equal to the current input (or re-applying it) left the player on its current step | The memoised trace did not change, so the player never reset | `load()` and `apply()` always restart the player (`src/engine/Visualizer.jsx`) | `engine.test.jsx`; browser audit |
| D-A5 | Medium | 8 lessons scrolled sideways on a 390 px phone | Long preset labels and help text set the form's minimum width; the stacked grid track could not shrink | Form, fields, preset select and grid tracks may shrink (`src/styles/app.css`) | Layout audit (224 checks) |
| D-A6 | Medium | Labels on coloured tree nodes (AVL, treap, BST, …) were about 3.6:1 contrast, below WCAG AA | Text used the mark colour on a light fill of the same hue | The label colour is the mark colour darkened 45% (≥ 4.5:1 measured) | Contrast audit |
| D-A1 | Low | Balanced brackets: steps for skipped non-bracket characters highlighted no code line | The step had no line marker | New `scan` marker on the loop in all four languages | `batch-dsa3.test.js`; generic audit |
| D-A2 | Low | Fibonacci (bottom-up, n < 2) showed no result variable | The base-case step omitted `result` | Added | `batch-dsa3.test.js` |
| D-A7 | Low | The circular-queue Python listing printed different output from C++/Java; the frequency-counting C++ listing printed three booleans as `100` | Inconsistent listings | Aligned the output; `boolalpha` with spaces | Cross-language audit |

Found by the audit, not a defect: in 8 string lessons the free-text input accepts any characters by design, and those inputs trace correctly.

## 5. Reproducing

**Seeds:**
- **Random families:** 20261225.
- **Generic random inputs:** `seed × 7919 + key length`, for seeds 1–40.
- **Practice sessions:** `seed × 104729 + key length`, for seeds 1–50.
- **Stress inputs:** 4242.
- **Cross-language variants:** derived from each lesson name.

**Commands:**

```bash
npx vitest run --config vitest.audit.config.js src/audit/fixture.audit.js     # browser fixture
npx vitest run --config vitest.audit.config.js src/audit/generic.audit.jsx src/audit/exhaustive.audit.js src/audit/practice.audit.js src/audit/stress.audit.js
npm run verify:listings && python3 scripts/audit/xlang.py 8 > docs/17_EVIDENCE/dsa-audit/xlang-results.json
npx vite build && VLP_AUDIT=1 CI=1 npx playwright test e2e/dsa-audit.spec.js e2e/dsa-audit-layout.spec.js e2e/dsa-audit-pyodide.spec.js
node scripts/audit/report.mjs
```

**Final regression after the fixes:**

| Check | Result |
|---|---|
| Unit tests (Vitest) | 1706 passed, 2 skipped |
| Backend tests (pytest) | 275 passed |
| Browser tests (Playwright) | 130 passed; 119 audit tests skipped without `VLP_AUDIT` |
| Code listings | 336/336 compile and run |
| Lint, `npm audit`, frontend secrets scan (SA-4) | all clean |

## 6. Limitations (not verified)

- **L-1:** traces snapshot the whole state at every step. Far beyond the input limits (for example, a dense 256-vertex graph), memory runs out before `MAX_STEPS`; the input limits prevent this in the app.
- **L-2:** C++ and Java cannot run inside the app here, because no server execution engine is configured (by design). They were compiled and run with local `g++`/`javac` instead.
- **L-3:** only Chromium was tested; Firefox, Safari and Edge were not.
- **L-4:** 57 lessons have no family-level check against an independent reference in this audit; they rely on the generic invariants and the earlier per-algorithm reference tests. 70 lessons were compared across languages on their written input only.
- **L-5:** wrong options in questions are checked for wording and answer correctness, not for teaching value with real students.
- **L-6:** the manual visual review covered 3 screenshots; everything else is automated.
