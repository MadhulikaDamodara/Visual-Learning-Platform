# DSA audit — coverage matrix (generated)

One row per interactive lesson. Columns: generic = inputs traced through all invariants (defaults, presets, 40 seeded random, boundary strings); exh = exhaustive/randomized family checks against independent references (E = exhaustive, R = seeded random); practice = questions generated over 50 sessions (computed checks, re-traced predict questions); browser = lifecycle checks + code-highlight checks; layout = phone/tablet without horizontal scroll; xlang = Python/C++/Java runs agreeing (as written + input variants, relaxed numeric match); pyodide = Python listing output identical in the browser runner and CPython; ref = existing per-algorithm test files that exercise this lesson’s tracer.

| Lesson | generic | exh | practice | browser | layout | xlang | pyodide | ref |
|---|---|---|---|---|---|---|---|---|
| arrays/introduction | 62/62 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | — |
| arrays/traversal | 67/67 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 2 |
| arrays/insertion | 75/82 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 3 |
| arrays/deletion | 72/72 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| sorting/bubble-sort | 68/68 | E 6132 | 350 (100 checks, 50 re-traced) | 39 + 9 | ok | 9/9 | same | 1 |
| sorting/selection-sort | 68/68 | E 6132 | 350 (100 checks, 50 re-traced) | 39 + 9 | ok | 9/9 | same | 1 |
| sorting/insertion-sort | 68/68 | E 6132 | 350 (100 checks, 50 re-traced) | 39 + 9 | ok | 9/9 | same | 1 |
| sorting/merge-sort | 68/68 | E 6132 | 350 (50 checks, 50 re-traced) | 39 + 9 | ok | 9/9 | same | 1 |
| sorting/quick-sort | 68/68 | E 6132 | 350 (150 checks, 50 re-traced) | 39 + 9 | ok | 9/9 | same | 1 |
| sorting/heap-sort | 68/68 | E 6132 | 350 (50 checks, 50 re-traced) | 39 + 9 | ok | 9/9 | same | 1 |
| searching-algos/linear-search | 76/76 | E 1815 | 250 (100 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| searching-algos/binary-search | 73/76 | E 3688 | 350 (100 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| arrays/prefix-sum | 53/77 | E 4647 | 350 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| arrays/sliding-window | 54/71 | E 6015 | 300 (100 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| stack/implementation | 11/11 | — | 350 (100 checks, 50 re-traced) | 31 + 9 | ok | 1/1 | same | 4 |
| stack/balanced-parentheses | 54/54 | E 19530 | 350 (150 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| queue/simple-queue | 6/6 | — | 300 (50 checks, 50 re-traced) | 29 + 9 | ok | 1/1 | same | — |
| queue/circular-queue | 9/9 | — | 350 (50 checks, 50 re-traced) | 29 + 9 | ok | 1/1 | same | 1 |
| linked-lists/singly-linked-list | 28/28 | — | 300 (0 checks, 50 re-traced) | 31 + 9 | ok | 1/1 | same | — |
| linked-lists/reversal | 66/66 | — | 350 (0 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 2 |
| trees/bst | 62/64 | — | 350 (100 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 5 |
| trees/tree-traversals | 62/64 | — | 300 (0 checks, 50 re-traced) | 37 + 9 | ok | 1/1 | same | — |
| graphs/bfs | 53/54 | E 206 | 350 (50 checks, 50 re-traced) | 37 + 9 | ok | 1/1 | same | 1 |
| graphs/dfs | 53/54 | E 206 | 350 (50 checks, 50 re-traced) | 37 + 9 | ok | 1/1 | same | 1 |
| graphs/topological-sort | 47/47 | E 4095 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| graph-algorithms/dijkstra | 49/50 | R 365 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| dp/fibonacci | 14/14 | E 82 | 350 (50 checks, 50 re-traced) | 31 + 9 | ok | 1/1 | same | 2 |
| dp/knapsack | 52/73 | R 600 | 350 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 2 |
| dp/lcs | 49/49 | E 3844 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| dp/lis | 62/62 | E 5460 | 300 (100 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 4 |
| hashing/hash-tables | 53/53 | — | 350 (100 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| hashing/collision-handling | 54/54 | — | 350 (50 checks, 50 re-traced) | 37 + 9 | ok | 9/9 | same | — |
| recursion/call-stack | 52/52 | — | 350 (100 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| recursion/backtracking | 63/63 | — | 350 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 2 |
| strings/palindrome | 122/122 | E 3279 | 350 (100 checks, 50 re-traced) | 37 + 9 | ok | 1/1 | same | 1 |
| strings/frequency-counting | 196/196 | — | 350 (50 checks, 50 re-traced) | 37 + 9 | ok | 1/1 | same | — |
| heap/min-heap | 46/46 | — | 350 (100 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| heap/heapify | 65/65 | — | 350 (50 checks, 50 re-traced) | 37 + 9 | ok | 9/9 | same | 1 |
| greedy/activity-selection | 47/47 | R 500 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| trie/insert | 69/69 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 7 |
| linked-lists/doubly-linked-list | 61/61 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 2 |
| graphs/cycle-detection | 47/47 | E 4095 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| graph-algorithms/union-find | 58/61 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| graph-algorithms/kruskals-mst | 45/45 | R 266 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| graph-algorithms/bellman-ford | 51/52 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| dp/matrix-chain | 50/50 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| graph-algorithms/prims-mst | 49/50 | R 266 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| graph-algorithms/floyd-warshall | 47/47 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| network-flow/ford-fulkerson | 52/56 | R 195 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 2 |
| trees/binary-tree | 68/68 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| strings/string-operations | 197/197 | — | 300 (100 checks, 50 re-traced) | 37 + 9 | ok | 1/1 | same | — |
| advanced-dp/bitmask-dp | 45/45 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| advanced-dp/tree-dp | 62/62 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| greedy/fractional-knapsack | 55/55 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| greedy/huffman-coding | 121/121 | — | 300 (50 checks, 50 re-traced) | 37 + 9 | ok | 1/1 | same | — |
| strings/pattern-matching | 139/165 | E 7084 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| string-algorithms/kmp | 129/165 | E 7084 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| string-algorithms/rabin-karp | 148/165 | E 7084 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| string-algorithms/z-algorithm | 148/165 | E 7084 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| bit-manipulation/and | 79/79 | — | 300 (50 checks, 50 re-traced) | 39 + 9 | ok | 1/1 | same | 14 |
| bit-manipulation/xor | 62/62 | E 3905 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| bit-manipulation/left-shift | 65/66 | — | 300 (100 checks, 50 re-traced) | 39 + 9 | ok | 1/1 | same | — |
| bit-manipulation/bitmask | 67/67 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| graphs/representation | 54/56 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| graphs/connected-components | 47/51 | E 1023 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | — |
| advanced-trees/fenwick-tree | 53/79 | — | 300 (0 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | — |
| advanced-trees/segment-tree | 54/70 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| linked-lists/circular-linked-list | 52/52 | E 160 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| stack/applications | 59/59 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| stack/infix-postfix-prefix | 60/120 | — | 300 (100 checks, 50 re-traced) | 37 + 9 | ok | 1/1 | same | — |
| queue/deque | 53/69 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | 1 |
| hashing/hash-maps | 76/76 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| hashing/hash-sets | 66/66 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| recursion/recursion-tree | 51/51 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| greedy/job-scheduling | 46/46 | — | 300 (100 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| trees/lca | 57/64 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| trees/avl-tree | 60/60 | — | 300 (100 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| trees/red-black-tree | 60/60 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 9/9 | same | — |
| advanced-trees/sparse-table | 54/77 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | 1 |
| advanced-trees/hld | 56/74 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | 1 |
| graph-algorithms/scc | 47/51 | E 4095 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| graph-algorithms/bridges | 50/53 | E 1023 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 0/1 | same | 1 |
| graph-algorithms/articulation | 50/53 | E 1023 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| network-flow/dinic | 51/55 | R 195 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| string-algorithms/manacher | 56/56 | E 2046 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| string-algorithms/suffix-array | 54/54 | E 1092 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| string-algorithms/suffix-tree | 58/58 | E 7140 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 2 |
| divide-conquer/closest-pair | 46/46 | E 502 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| advanced-dp/digit-dp | 64/64 | E 8421 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| advanced-dp/dp-opt | 63/63 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | — |
| geometry/line-intersection | 44/44 | E 630 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | — |
| geometry/polygon-area | 45/46 | — | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | — |
| geometry/convex-hull | 44/45 | E 458 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| geometry/sweep-line | 44/44 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | — |
| graph-matching/bipartite-matching | 46/52 | E 511 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | — |
| graph-matching/hopcroft-karp | 49/53 | E 511 | 300 (50 checks, 50 re-traced) | 35 + 9 | ok | 1/1 | same | 1 |
| graph-matching/min-vertex-cover | 47/52 | E 511 | 300 (0 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | — |
| np-complete/sat | 51/67 | R 3000 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 3 |
| np-complete/clique | 48/51 | E 1023 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| np-complete/hamiltonian-cycle | 48/51 | E 1023 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | — |
| np-complete/graph-coloring | 51/54 | E 1023 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | — |
| np-complete/reductions | 48/51 | E 1023 | 300 (0 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| advanced-ds/treap | 45/45 | E 120 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| advanced-ds/splay-tree | 69/71 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | — |
| advanced-ds/persistent-seg-tree | 60/79 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | — |
| advanced-ds/rope | 51/64 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 4 |
| advanced-ds/skip-list | 75/75 | — | 300 (0 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | 1 |
| advanced-techniques/mos-algorithm | 47/61 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | — |
| advanced-techniques/sqrt-decomposition | 49/80 | — | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | — |
| advanced-techniques/centroid-decomp | 45/52 | E 1296 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 1/1 | same | — |
| advanced-techniques/euler-tour | 53/81 | E 7776 | 300 (50 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | 1 |
| advanced-techniques/randomized | 60/78 | E 4320 | 300 (0 checks, 50 re-traced) | 33 + 9 | ok | 9/9 | same | 1 |
