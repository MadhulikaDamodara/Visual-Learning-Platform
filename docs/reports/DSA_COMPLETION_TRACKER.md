# DSA curriculum completion tracker

Baseline for the advanced phase: `8b414f0` — 134 subtopics: 75 interactive, 20 covered, **39 planned**.

Every planned subtopic becomes either a full interactive lesson or, only where another lesson genuinely teaches it, a
**covered** link to that lesson. Each new algorithm is checked against an independent reference implementation on random
and boundary inputs; every code listing (Python, C++, Java) is compiled, run and compared.

## Roadmap

| Milestone | Subtopic | Plan | Status | Commit |
|---|---|---|---|---|
| A — Advanced trees | trees/lca | Binary lifting (also k-th ancestor) | interactive ✅ | `547feaf` |
| A | advanced-techniques/binary-lifting | Covered by trees/lca (the lesson *is* binary lifting) | covered ✅ | `547feaf` |
| A | trees/avl-tree | Insert with rotations, balance factors | interactive ✅ | `547feaf` |
| A | trees/red-black-tree | Insert with recolouring and rotations | interactive ✅ | `547feaf` |
| A | advanced-trees/sparse-table | Range-minimum queries, O(1) | interactive ✅ | `547feaf` |
| A | advanced-trees/hld | Heavy-light decomposition, path sums | interactive ✅ | `547feaf` |
| B — Graphs & strings | graph-algorithms/scc | Kosaraju | interactive ✅ | `e0720d6` |
| B | graph-algorithms/bridges | Tarjan low-link | interactive ✅ | `e0720d6` |
| B | graph-algorithms/articulation | Tarjan low-link | interactive ✅ | `e0720d6` |
| B | network-flow/dinic | Level graph + blocking flow | interactive ✅ | `e0720d6` |
| B | string-algorithms/manacher | Longest palindromic substring | interactive ✅ | `e0720d6` |
| B | string-algorithms/suffix-array | Prefix doubling + LCP (Kasai) | interactive ✅ | `e0720d6` |
| B | string-algorithms/suffix-tree | Compressed suffix trie by insertion (naive O(n²)); Ukkonen explained | interactive ✅ | `e0720d6` |
| C — DP & geometry | divide-conquer/closest-pair | Divide and conquer | interactive ✅ | `c113f2a` |
| C | advanced-dp/digit-dp | Count numbers ≤ N with a digit property | interactive ✅ | `c113f2a` |
| C | advanced-dp/dp-opt | Convex hull trick | interactive ✅ | `c113f2a` |
| C | geometry/line-intersection | Orientation tests | interactive ✅ | `c113f2a` |
| C | geometry/polygon-area | Shoelace formula | interactive ✅ | `c113f2a` |
| C | geometry/convex-hull | Andrew's monotone chain | interactive ✅ | `c113f2a` |
| C | geometry/sweep-line | Orthogonal segment intersections | interactive ✅ | `c113f2a` |
| D — Matching & NP | graph-matching/bipartite-matching | Augmenting paths (Kuhn) | interactive ✅ | `04d461f` |
| D | graph-matching/hopcroft-karp | Phases of shortest augmenting paths | interactive ✅ | `04d461f` |
| D | graph-matching/min-vertex-cover | König's theorem | interactive ✅ | `04d461f` |
| D | graph-matching/max-independent-set | Covered by min-vertex-cover (MIS = V − MVC) | covered ✅ | `04d461f` |
| D | np-complete/sat | DPLL | interactive ✅ | `04d461f` |
| D | np-complete/clique | Bron–Kerbosch | interactive ✅ | `04d461f` |
| D | np-complete/hamiltonian-cycle | Backtracking | interactive ✅ | `04d461f` |
| D | np-complete/graph-coloring | Backtracking k-colouring | interactive ✅ | `04d461f` |
| D | np-complete/reductions | Independent set ↔ vertex cover ↔ clique | interactive ✅ | `04d461f` |
| E — Advanced DS & techniques | advanced-ds/treap | Insert with priority rotations | interactive ✅ | |
| E | advanced-ds/splay-tree | Splaying (zig, zig-zig, zig-zag) | interactive ✅ | |
| E | advanced-ds/persistent-seg-tree | Path copying, versions | interactive ✅ | |
| E | advanced-ds/rope | Concatenation and indexing | interactive ✅ | |
| E | advanced-ds/skip-list | Search and insert across levels | interactive ✅ | |
| E | advanced-techniques/mos-algorithm | Offline distinct-count queries | interactive ✅ | |
| E | advanced-techniques/sqrt-decomposition | Block sums | interactive ✅ | |
| E | advanced-techniques/centroid-decomp | Recursive centroids | interactive ✅ | |
| E | advanced-techniques/euler-tour | Flattening for subtree queries | interactive ✅ | |
| E | advanced-techniques/randomized | Randomized quickselect (Las Vegas) | interactive ✅ | |

## Milestone log

| Milestone | Commit | Tests | Bundle (SHA-256) |
|---|---|---|---|
| A — Advanced trees | `547feaf` | Vitest 1319, pytest 275, Playwright 126/126, listings 240/240 | `vlp-feature-stage1-mvp-547feaf.bundle` · `4a6a9f96fda57979e6e91565e3c5a031e83ef032cb240b925086127522cd4ef4` |
| B — Advanced graphs and strings | `e0720d6` | Vitest 1402, pytest 275, Playwright 127/127, listings 261/261 | `vlp-feature-stage1-mvp-e0720d6.bundle` · `903ea8e6feaa1d15447c92779984f37dd0c29bf0f4749279e701d99684126633` |
| C — Advanced DP and geometry | `c113f2a` | Vitest 1486, pytest 275, Playwright 128/128, listings 282/282 | `vlp-feature-stage1-mvp-c113f2a.bundle` · `573300694f296012228b2bd399f1fa29ded901f5c73ff277608f5ec693d9c054` |
| D — Matching and NP-completeness | `04d461f` | Vitest 1581, pytest 275, Playwright 129/129, listings 306/306 | `vlp-feature-stage1-mvp-04d461f.bundle` · `1d9644d9c69cfcf7281774e294a0181486888b654452d4ffa0b45ab620f16952` |

## Final completion audit (after milestone E)

| Measure | Baseline `8b414f0` | Final |
|---|---|---|
| DSA subtopics in the roadmap | 134 | 134 |
| Interactive lessons | 75 | **112** |
| Covered by another lesson | 20 | **22** |
| Planned | **39** | **0** (asserted by `src/pages/pages.test.jsx`) |
| Practice questions | 474 | **696**: 322 concept, 112 predict-next, 111 trace, 109 find-error, 23 fill-the-line, 19 predict-output |
| Code listings (Python, C++, Java) | 225 | **336**, all compile, run and agree |

**Evidence at the final commit:**
- **Tests:** Vitest 1702 passed (2 skipped), pytest 275 passed, Playwright 130/130 (Chromium).
- **Static checks:** ESLint 0 problems, `npm audit` 0 vulnerabilities, frontend secrets scan (SA-4) clean.
- **Per milestone:**
  - the fairness test ("every question is fair and its answer is the real next step") was repeated 5× with 0 failures;
  - an axe accessibility scan, Reset and step-through ran in the browser for every new lesson.

**Remaining limitations:**
- **Browsers:** only Chromium is tested.
- **Mobile layouts:** they are covered by the existing phone/tablet tests, but not per new lesson.
- **Wrong options:** the predict-the-next-step wrong options are computed misconceptions; they are checked for wording and answer correctness, not reviewed by students.
- **Fixed inputs:** the coin flips (skip list, quickselect) and priorities (treap) come from seeds or user input, so the steps can be replayed.
