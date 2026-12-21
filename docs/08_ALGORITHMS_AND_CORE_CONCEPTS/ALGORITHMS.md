# Algorithms and Core Concepts

Summary of the 22 algorithms and data structures implemented as interactive lessons, and how each one is traced. Full explanations are in the app's Learn tab. The source of truth is `src/algorithms/` (tracers) and `src/lessons/` (content).

## 1. The core concept: execution tracing

| Idea | Where | Why it matters for learning |
|---|---|---|
| Run the real algorithm once and **record** every meaningful operation | `engine/trace.js` | What you see is what the algorithm did, so step back is free |
| Each step carries a **code-line key** | `engine/codeMarkers.js` | Picture, code and explanation stay in sync in 4 languages |
| Each step carries **variables and counters** | tracers | Students connect abstract variables (i, j, lo, hi) to the picture, and see complexity as numbers |
| **Messages explain why**, not just what | tracers | "34 > 25, so they are out of order" teaches the decision |
| Practice questions are **generated from traces** | `practice/generators.js` | Answers are always consistent with the algorithm |

## 2. Implemented algorithms

| Lesson | Key idea | Time (best / avg / worst) | Space | Counters shown | Traced lines |
|---|---|---|---|---|---|
| Bubble sort (early exit) | swap adjacent pairs; stop after a pass with no swaps | O(n) / O(n²) / O(n²) | O(1) | comparisons, swaps | outer, compare, swap, check, done |
| Selection sort | select the minimum of the unsorted part | O(n²) all cases | O(1) | comparisons, swaps | init-min, compare, new-min, swap, done |
| Insertion sort | insert each key into the sorted prefix by shifting | O(n) / O(n²) / O(n²) | O(1) | comparisons, shifts | key, compare, shift, insert, done |
| Merge sort | divide, sort halves, merge (≤ keeps it stable) | O(n log n) all | O(n) | comparisons, writes | base, split, copy, compare, take-left/right, rest, merge-call |
| Quick sort (Lomuto, last pivot) | partition around a pivot; recurse | O(n log n) / O(n log n) / O(n²) | O(log n) avg | comparisons, swaps | check-range, pivot, compare, swap, place-pivot |
| Heap sort | build a max-heap bottom-up; extract max repeatedly | O(n log n) all | O(1) | comparisons, swaps | build, compare, settled, swap, extract |
| Linear search | scan until found | O(1) / O(n) / O(n) | O(1) | comparisons | compare, found, not-found |
| Binary search | halve a sorted range | O(1) / O(log n) / O(log n) | O(1) | comparisons | init, mid, compare, found, go-left/right, not-found |
| Prefix sum | P[i+1] = P[i] + a[i]; sum(l..r) = P[r+1] − P[l] | build O(n), query O(1) | O(n) | additions | init, add, query |
| Sliding window | window += entering − leaving | O(n) | O(1) | operations | init, slide, best, done |
| Stack (array, capacity) | LIFO; overflow/underflow | O(1) per op | O(n) | operations | overflow-check, push, underflow-check, pop, peek |
| Balanced brackets | push openers; closer must match the top | O(n) | O(n) | pushes, pops | open, mismatch, match, final |
| Simple queue | FIFO with a deque | O(1) per op | O(n) | operations | enqueue, empty-check, dequeue, peek |
| Circular queue | rear = (front + size) mod k | O(1) per op | O(k) | operations | full-check, rear, enqueue, empty-check, dequeue, advance |
| Singly linked list | insert head/tail, search, delete via prev | O(1) head insert; O(n) others | O(n) | nodes visited | h-*, t-*, s-*, d-* |
| List reversal | prev/curr/nxt pointer reversal | O(n) | O(1) | links reversed | init, loop, save-next, reverse-link, advance-prev/curr, done |
| Binary search tree | search/insert/delete (successor for two children) | O(h): O(log n) balanced, O(n) skewed | O(n) | comparisons | s-*, i-*, d-* |
| Tree traversals | in/pre/post-order (recursion), level order (queue) | O(n) | O(h) / O(w) | visits | in-*, pre-*, post-*, lvl-* |
| BFS | queue; mark when enqueued; distances = fewest edges | O(V + E) | O(V) | edges checked | init, dequeue, scan, check, enqueue, done |
| DFS | recursion; backtracking | O(V + E) | O(V) | edges checked | visit, scan, check, recurse, backtrack, done |
| Fibonacci | memoisation (top-down) vs tabulation (bottom-up) | O(n) (naive O(φⁿ)) | O(n) | calls & cache hits / additions | m-hit, m-base, m-store / base, init, fill, done |
| 0/1 knapsack | dp[i][w] = max(skip, take) + traceback | O(n·W) | O(n·W) | cells filled | init, skip, take, traceback, done |

## 3. Correctness evidence

| Algorithm family | Oracle used in tests |
|---|---|
| Sorting | JavaScript `sort`, over 7 edge cases + 200 seeded random arrays per algorithm; exact counters vs a reference bubble sort; heap property after build; pivot partition property |
| Searching | `indexOf` over 300 random sorted arrays; the comparison bound ⌊log₂n⌋+1 |
| Prefix sum / window | brute-force sums over 100 random cases each |
| Stack / queue / circular queue | reference queues over random operation sequences |
| Linked list | array model; reversal equals `reverse()` |
| BST | `isBst` + in-order equals the sorted model set after random operations |
| BFS | Floyd–Warshall all-pairs shortest paths on random graphs |
| DP | recursive Fibonacci; brute force over all subsets for knapsack |

## 4. Concepts students meet (cross-cutting)

Loop invariants · stability · in-place algorithms · adaptivity · recursion and the call stack · divide and conquer · amortised O(1) · modulo arithmetic · pointers and references · tree height · BFS vs DFS · overlapping subproblems and optimal substructure · pseudo-polynomial time · time–space trade-offs.
