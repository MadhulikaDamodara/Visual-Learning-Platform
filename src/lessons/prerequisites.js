/**
 * "Before this lesson" links (Stage 1 audit ED-07). Keys are lesson keys; values are
 * lessons (interactive or reading) a student should know first. A test checks that
 * every key exists and that the graph has no cycles.
 */
export const PREREQUISITES = {
  'sorting/selection-sort': ['sorting/bubble-sort'],
  'sorting/insertion-sort': ['sorting/bubble-sort'],
  'sorting/merge-sort': ['recursion/call-stack', 'sorting/insertion-sort'],
  'sorting/quick-sort': ['recursion/call-stack', 'sorting/merge-sort'],
  'sorting/heap-sort': ['heap/min-heap', 'heap/heapify'],
  'searching-algos/linear-search': ['arrays/traversal'],
  'searching-algos/binary-search': ['searching-algos/linear-search'],
  'arrays/prefix-sum': ['arrays/traversal'],
  'arrays/sliding-window': ['arrays/prefix-sum'],
  'stack/implementation': ['arrays/introduction'],
  'stack/balanced-parentheses': ['stack/implementation'],
  'queue/simple-queue': ['arrays/introduction'],
  'queue/circular-queue': ['queue/simple-queue'],
  'linked-lists/singly-linked-list': ['arrays/introduction'],
  'linked-lists/reversal': ['linked-lists/singly-linked-list'],
  'trees/bst': ['trees/binary-tree', 'searching-algos/binary-search'],
  'trees/tree-traversals': ['trees/bst', 'recursion/call-stack', 'queue/simple-queue'],
  'graphs/bfs': ['queue/simple-queue', 'trees/tree-traversals'],
  'graphs/dfs': ['recursion/call-stack', 'stack/implementation'],
  'dp/fibonacci': ['recursion/call-stack'],
  'dp/knapsack': ['dp/fibonacci', 'recursion/backtracking'],
  'dp/lcs': ['dp/knapsack', 'strings/palindrome'],
  'dp/lis': ['dp/fibonacci', 'searching-algos/binary-search'],
  'arrays/traversal': ['arrays/introduction'],
  'arrays/insertion': ['arrays/traversal'],
  'arrays/deletion': ['arrays/insertion'],
  'dp/matrix-chain': ['dp/lcs', 'recursion/call-stack'],
  'graph-algorithms/union-find': ['trees/tree-traversals', 'graphs/bfs'],
  'graph-algorithms/kruskals-mst': ['graph-algorithms/union-find', 'sorting/merge-sort'],
  'graph-algorithms/bellman-ford': ['graph-algorithms/dijkstra', 'graphs/cycle-detection'],
  'trie/insert': ['trees/bst', 'hashing/hash-tables'],
  'linked-lists/doubly-linked-list': ['linked-lists/singly-linked-list'],
  'graphs/cycle-detection': ['graphs/dfs', 'graphs/topological-sort'],
  'graphs/topological-sort': ['graphs/bfs', 'queue/simple-queue'],
  'graph-algorithms/dijkstra': ['graphs/bfs', 'heap/min-heap'],
  'greedy/activity-selection': ['sorting/merge-sort', 'dp/knapsack'],
  'hashing/hash-tables': ['arrays/introduction', 'linked-lists/singly-linked-list'],
  'hashing/collision-handling': ['hashing/hash-tables'],
  'recursion/call-stack': ['stack/implementation'],
  'recursion/backtracking': ['recursion/call-stack'],
  'strings/palindrome': ['strings/string-operations'],
  'strings/frequency-counting': ['hashing/hash-tables'],
  'heap/min-heap': ['trees/binary-tree'],
  'heap/heapify': ['heap/min-heap'],
};

export const prerequisitesOf = (key) => PREREQUISITES[key] ?? [];
/** Lessons that list `key` as a prerequisite ("builds towards"). */
export const dependentsOf = (key) => Object.keys(PREREQUISITES).filter((k) => PREREQUISITES[k].includes(key));
