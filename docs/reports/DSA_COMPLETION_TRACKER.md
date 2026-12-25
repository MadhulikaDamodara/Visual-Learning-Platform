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
| D — Matching & NP | graph-matching/bipartite-matching | Augmenting paths (Kuhn) | interactive ✅ | |
| D | graph-matching/hopcroft-karp | Phases of shortest augmenting paths | interactive ✅ | |
| D | graph-matching/min-vertex-cover | König's theorem | interactive ✅ | |
| D | graph-matching/max-independent-set | Covered by min-vertex-cover (MIS = V − MVC) | covered ✅ | |
| D | np-complete/sat | DPLL | interactive ✅ | |
| D | np-complete/clique | Bron–Kerbosch | interactive ✅ | |
| D | np-complete/hamiltonian-cycle | Backtracking | interactive ✅ | |
| D | np-complete/graph-coloring | Backtracking k-colouring | interactive ✅ | |
| D | np-complete/reductions | Independent set ↔ vertex cover ↔ clique | interactive ✅ | |
| E — Advanced DS & techniques | advanced-ds/treap | Insert with priority rotations | planned | |
| E | advanced-ds/splay-tree | Splaying (zig, zig-zig, zig-zag) | planned | |
| E | advanced-ds/persistent-seg-tree | Path copying, versions | planned | |
| E | advanced-ds/rope | Concatenation and indexing | planned | |
| E | advanced-ds/skip-list | Search and insert across levels | planned | |
| E | advanced-techniques/mos-algorithm | Offline distinct-count queries | planned | |
| E | advanced-techniques/sqrt-decomposition | Block sums | planned | |
| E | advanced-techniques/centroid-decomp | Recursive centroids | planned | |
| E | advanced-techniques/euler-tour | Flattening for subtree queries | planned | |
| E | advanced-techniques/randomized | Randomized quickselect (Las Vegas) | planned | |

## Milestone log

| Milestone | Commit | Tests | Bundle (SHA-256) |
|---|---|---|---|
| A — Advanced trees | `547feaf` | Vitest 1319, pytest 275, Playwright 126/126, listings 240/240 | `vlp-feature-stage1-mvp-547feaf.bundle` · `4a6a9f96fda57979e6e91565e3c5a031e83ef032cb240b925086127522cd4ef4` |
| B — Advanced graphs and strings | `e0720d6` | Vitest 1402, pytest 275, Playwright 127/127, listings 261/261 | `vlp-feature-stage1-mvp-e0720d6.bundle` · `903ea8e6feaa1d15447c92779984f37dd0c29bf0f4749279e701d99684126633` |
| C — Advanced DP and geometry | `c113f2a` | Vitest 1486, pytest 275, Playwright 128/128, listings 282/282 | `vlp-feature-stage1-mvp-c113f2a.bundle` · `573300694f296012228b2bd399f1fa29ded901f5c73ff277608f5ec693d9c054` |
