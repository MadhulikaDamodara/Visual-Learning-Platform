/**
 * Lightweight lists of which lessons have content. The catalogue uses these
 * instead of importing the (large) lesson modules, so the home page and topic
 * lists load without downloading every lesson. A unit test checks that these
 * lists match src/lessons and src/data/legacyContent.js exactly.
 */
export const INTERACTIVE_KEYS = [
  'sorting/bubble-sort', 'sorting/selection-sort', 'sorting/insertion-sort', 'sorting/merge-sort', 'sorting/quick-sort', 'sorting/heap-sort',
  'searching-algos/linear-search', 'searching-algos/binary-search',
  'arrays/prefix-sum', 'arrays/sliding-window',
  'stack/implementation', 'stack/balanced-parentheses',
  'queue/simple-queue', 'queue/circular-queue',
  'linked-lists/singly-linked-list', 'linked-lists/reversal',
  'trees/bst', 'trees/tree-traversals',
  'graphs/bfs', 'graphs/dfs',
  'dp/fibonacci', 'dp/knapsack',
  'hashing/hash-tables', 'hashing/collision-handling',
  'recursion/call-stack', 'recursion/backtracking',
  'strings/palindrome', 'strings/frequency-counting',
  'heap/min-heap', 'heap/heapify',
];

export const READING_KEYS = [
  'arrays/introduction', 'arrays/traversal', 'arrays/insertion', 'arrays/deletion', 'arrays/searching',
  'graph-algorithms/dijkstra',
  'strings/string-operations',
  'trees/binary-tree',
  'network-flow/ford-fulkerson',
];
