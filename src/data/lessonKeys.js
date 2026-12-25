/**
 * Lightweight lists of which lessons have content. The catalogue uses these
 * instead of importing the (large) lesson modules, so the home page and topic
 * lists load without downloading every lesson. A unit test checks that these
 * lists match src/lessons and src/data/legacyContent.js exactly.
 */
export const INTERACTIVE_KEYS = [
  'sorting/bubble-sort', 'sorting/selection-sort', 'sorting/insertion-sort', 'sorting/merge-sort', 'sorting/quick-sort', 'sorting/heap-sort',
  'searching-algos/linear-search', 'searching-algos/binary-search',
  'arrays/introduction', 'arrays/traversal', 'arrays/insertion', 'arrays/deletion',
  'arrays/prefix-sum', 'arrays/sliding-window',
  'stack/implementation', 'stack/balanced-parentheses',
  'queue/simple-queue', 'queue/circular-queue',
  'linked-lists/singly-linked-list', 'linked-lists/doubly-linked-list', 'linked-lists/reversal',
  'trees/bst', 'trees/tree-traversals',
  'graphs/bfs', 'graphs/dfs', 'graphs/topological-sort', 'graphs/cycle-detection',
  'trie/insert',
  'trees/binary-tree', 'strings/string-operations', 'network-flow/ford-fulkerson',
  'advanced-dp/bitmask-dp', 'advanced-dp/tree-dp', 'greedy/fractional-knapsack', 'greedy/huffman-coding',
  'strings/pattern-matching', 'string-algorithms/kmp', 'string-algorithms/rabin-karp', 'string-algorithms/z-algorithm',
  'bit-manipulation/and', 'bit-manipulation/xor', 'bit-manipulation/left-shift', 'bit-manipulation/bitmask',
  'graphs/representation', 'graphs/connected-components', 'advanced-trees/fenwick-tree', 'advanced-trees/segment-tree',
  'linked-lists/circular-linked-list', 'stack/applications', 'stack/infix-postfix-prefix', 'queue/deque',
  'hashing/hash-maps', 'hashing/hash-sets', 'recursion/recursion-tree', 'greedy/job-scheduling',
  'trees/lca', 'trees/avl-tree', 'trees/red-black-tree', 'advanced-trees/sparse-table', 'advanced-trees/hld',
  'graph-algorithms/scc', 'graph-algorithms/bridges', 'graph-algorithms/articulation', 'network-flow/dinic',
  'string-algorithms/manacher', 'string-algorithms/suffix-array', 'string-algorithms/suffix-tree',
  'divide-conquer/closest-pair', 'advanced-dp/digit-dp', 'advanced-dp/dp-opt', 'geometry/line-intersection', 'geometry/polygon-area', 'geometry/convex-hull', 'geometry/sweep-line',
  'graph-matching/bipartite-matching', 'graph-matching/hopcroft-karp', 'graph-matching/min-vertex-cover', 'np-complete/sat', 'np-complete/clique', 'np-complete/hamiltonian-cycle', 'np-complete/graph-coloring', 'np-complete/reductions',
  'advanced-ds/treap', 'advanced-ds/splay-tree', 'advanced-ds/persistent-seg-tree', 'advanced-ds/rope', 'advanced-ds/skip-list', 'advanced-techniques/mos-algorithm', 'advanced-techniques/sqrt-decomposition', 'advanced-techniques/centroid-decomp', 'advanced-techniques/euler-tour', 'advanced-techniques/randomized',
  'graph-algorithms/dijkstra', 'graph-algorithms/bellman-ford', 'graph-algorithms/prims-mst', 'graph-algorithms/floyd-warshall', 'graph-algorithms/kruskals-mst', 'graph-algorithms/union-find',
  'greedy/activity-selection',
  'dp/fibonacci', 'dp/knapsack', 'dp/lcs', 'dp/lis', 'dp/matrix-chain',
  'hashing/hash-tables', 'hashing/collision-handling',
  'recursion/call-stack', 'recursion/backtracking',
  'strings/palindrome', 'strings/frequency-counting',
  'heap/min-heap', 'heap/heapify',
];


/**
 * Number of practice questions per lesson (interactive and reading). Used for mastery
 * (ED-04) on pages that should not load the lesson modules. A unit test checks that
 * these numbers match the real lessons.
 */
export const QUESTION_COUNTS = {
  'advanced-ds/treap': 6,
  'advanced-ds/splay-tree': 6,
  'advanced-ds/persistent-seg-tree': 6,
  'advanced-ds/rope': 6,
  'advanced-ds/skip-list': 6,
  'advanced-techniques/mos-algorithm': 6,
  'advanced-techniques/sqrt-decomposition': 6,
  'advanced-techniques/centroid-decomp': 6,
  'advanced-techniques/euler-tour': 6,
  'advanced-techniques/randomized': 6,
  'graph-matching/bipartite-matching': 6,
  'graph-matching/hopcroft-karp': 6,
  'graph-matching/min-vertex-cover': 6,
  'np-complete/sat': 6,
  'np-complete/clique': 6,
  'np-complete/hamiltonian-cycle': 6,
  'np-complete/graph-coloring': 6,
  'np-complete/reductions': 6,
  'divide-conquer/closest-pair': 6,
  'advanced-dp/digit-dp': 6,
  'advanced-dp/dp-opt': 6,
  'geometry/line-intersection': 6,
  'geometry/polygon-area': 6,
  'geometry/convex-hull': 6,
  'geometry/sweep-line': 6,
  'graph-algorithms/scc': 6,
  'graph-algorithms/bridges': 6,
  'graph-algorithms/articulation': 6,
  'network-flow/dinic': 6,
  'string-algorithms/manacher': 6,
  'string-algorithms/suffix-array': 6,
  'string-algorithms/suffix-tree': 6,
  'trees/lca': 6,
  'trees/avl-tree': 6,
  'trees/red-black-tree': 6,
  'advanced-trees/sparse-table': 6,
  'advanced-trees/hld': 6,
  'hashing/hash-maps': 6,
  'hashing/hash-sets': 6,
  'recursion/recursion-tree': 6,
  'greedy/job-scheduling': 6,
  'linked-lists/circular-linked-list': 6,
  'stack/applications': 6,
  'stack/infix-postfix-prefix': 6,
  'queue/deque': 6,
  'graphs/representation': 6,
  'graphs/connected-components': 6,
  'advanced-trees/fenwick-tree': 6,
  'advanced-trees/segment-tree': 6,
  'bit-manipulation/and': 6,
  'bit-manipulation/xor': 6,
  'bit-manipulation/left-shift': 6,
  'bit-manipulation/bitmask': 6,
  'strings/pattern-matching': 6,
  'string-algorithms/kmp': 6,
  'string-algorithms/rabin-karp': 6,
  'string-algorithms/z-algorithm': 6,
  'advanced-dp/bitmask-dp': 6,
  'advanced-dp/tree-dp': 6,
  'greedy/fractional-knapsack': 6,
  'greedy/huffman-coding': 6,
  'graph-algorithms/prims-mst': 6,
  'graph-algorithms/floyd-warshall': 6,
  'network-flow/ford-fulkerson': 6,
  'trees/binary-tree': 6,
  'strings/string-operations': 6,
  'graph-algorithms/union-find': 6,
  'graph-algorithms/kruskals-mst': 6,
  'graph-algorithms/bellman-ford': 6,
  'dp/matrix-chain': 6,
  'trie/insert': 6,
  'linked-lists/doubly-linked-list': 6,
  'graphs/cycle-detection': 6,
  'dp/lis': 6,
  'dp/lcs': 6,
  'graphs/topological-sort': 6,
  'graph-algorithms/dijkstra': 6,
  'greedy/activity-selection': 6,
  'sorting/bubble-sort': 7,
  'sorting/selection-sort': 7,
  'sorting/insertion-sort': 7,
  'sorting/merge-sort': 7,
  'sorting/quick-sort': 7,
  'sorting/heap-sort': 7,
  'searching-algos/linear-search': 5,
  'searching-algos/binary-search': 7,
  'arrays/prefix-sum': 7,
  'arrays/sliding-window': 6,
  'stack/implementation': 7,
  'stack/balanced-parentheses': 7,
  'queue/simple-queue': 6,
  'queue/circular-queue': 7,
  'linked-lists/singly-linked-list': 6,
  'linked-lists/reversal': 7,
  'trees/bst': 7,
  'trees/tree-traversals': 6,
  'graphs/bfs': 7,
  'graphs/dfs': 7,
  'dp/fibonacci': 7,
  'dp/knapsack': 7,
  'hashing/hash-tables': 7,
  'hashing/collision-handling': 7,
  'recursion/call-stack': 7,
  'recursion/backtracking': 7,
  'strings/palindrome': 7,
  'strings/frequency-counting': 7,
  'heap/min-heap': 7,
  'heap/heapify': 7,
  'arrays/introduction': 6,
  'arrays/traversal': 6,
  'arrays/insertion': 6,
  'arrays/deletion': 6,
};

/**
 * Coding exercises per lesson (Phase 6). Kept here, small, so pages need not load the exercise
 * data; a unit test checks it matches src/exercises/exercises.json.
 */
export const EXERCISE_COUNTS = {
  'arrays/prefix-sum': 1,
  'searching-algos/linear-search': 1,
  'searching-algos/binary-search': 1,
  'sorting/bubble-sort': 1,
  'stack/balanced-parentheses': 1,
  'dp/fibonacci': 1,
};

/**
 * The latest answers that still belong to a lesson. When a reading lesson becomes interactive
 * (DSA batch 3), its old quiz answers (ids "lesson#index") stay in the history but are no
 * longer questions of the lesson, so they must not count towards its mastery.
 */
const INTERACTIVE_SET = new Set(INTERACTIVE_KEYS);
export function currentAnswers(key, latest) {
  if (!latest || !INTERACTIVE_SET.has(key)) return latest;
  return Object.fromEntries(Object.entries(latest).filter(([id]) => !id.includes('#')));
}

/** Everything that counts towards a lesson's mastery: practice questions plus coding exercises. */
export const masteryTotal = (key) => (QUESTION_COUNTS[key] ?? 0) + (EXERCISE_COUNTS[key] ?? 0);

/**
 * Subtopics taught INSIDE another lesson (DSA batch 2). They are shown as "Covered" with a link
 * to that lesson instead of being duplicated or listed as planned. They never count as extra
 * lessons in progress figures.
 */
export const COVERED_BY = {
  'graph-matching/max-independent-set': 'graph-matching/min-vertex-cover',
  'trie/search': 'trie/insert',
  'trie/prefix-match': 'trie/insert',
  // DSA advanced phase
  'advanced-techniques/binary-lifting': 'trees/lca',
  // DSA batch 3
  'bit-manipulation/or': 'bit-manipulation/and',
  'bit-manipulation/right-shift': 'bit-manipulation/left-shift',
  'linked-lists/insertion': 'linked-lists/singly-linked-list',
  'linked-lists/deletion': 'linked-lists/singly-linked-list',
  'trie/autocomplete': 'trie/insert',
  'divide-conquer/binary-search-dc': 'searching-algos/binary-search',
  'heap/priority-queue-impl': 'heap/min-heap',
  'queue/priority-queue': 'heap/min-heap',
  'heap/max-heap': 'sorting/heap-sort',
  'recursion/base-case': 'recursion/call-stack',
  'trees/height-depth': 'trees/binary-tree',
  'strings/character-arrays': 'strings/string-operations',
  'network-flow/edmonds-karp': 'network-flow/ford-fulkerson',
  'arrays/searching': 'searching-algos/linear-search',
  'dp/memoization': 'dp/fibonacci',
  'dp/tabulation': 'dp/fibonacci',
  'divide-conquer/merge-sort-dc': 'sorting/merge-sort',
  'divide-conquer/quick-sort-dc': 'sorting/quick-sort',
};

