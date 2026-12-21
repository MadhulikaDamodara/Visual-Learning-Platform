// ============================================================
//  MASTER CURRICULUM INDEX
//  Every topic from the full DSA list - Beginner to Competitive
// ============================================================

export const LEVELS = {
  beginner:     { id: 'beginner',     label: 'Beginner',     color: '#16a34a', light: '#f0fdf4', border: '#bbf7d0', icon: '🟢', order: 0 },
  intermediate: { id: 'intermediate', label: 'Intermediate', color: '#2563eb', light: '#eff6ff', border: '#bfdbfe', icon: '🔵', order: 1 },
  advanced:     { id: 'advanced',     label: 'Advanced',     color: '#7c3aed', light: '#f5f3ff', border: '#ddd6fe', icon: '🟣', order: 2 },
  competitive:  { id: 'competitive',  label: 'Competitive',  color: '#dc2626', light: '#fef2f2', border: '#fecaca', icon: '🔴', order: 3 },
};

// Full curriculum with all subtopics listed
export const CURRICULUM = [
  // ═══════════ 🟢 BEGINNER ════════════════════════════════════
  {
    level:'beginner', id:'arrays', title:'Arrays', icon:'📊', color:'#2563eb', light:'#eff6ff', border:'#bfdbfe',
    description:'The most fundamental data structure — contiguous memory, O(1) access.',
    subtopics:[
      { id:'introduction',    title:'Introduction',          icon:'📌' },
      { id:'traversal',       title:'Traversal',             icon:'🚶' },
      { id:'insertion',       title:'Insertion',             icon:'➕' },
      { id:'deletion',        title:'Deletion',              icon:'🗑️' },
      { id:'searching',       title:'Searching',             icon:'🔍' },
      { id:'prefix-sum',      title:'Prefix Sum',            icon:'➕' },
      { id:'sliding-window',  title:'Sliding Window (Basic)',icon:'🪟' },
    ],
  },
  {
    level:'beginner', id:'strings', title:'Strings', icon:'📝', color:'#7c3aed', light:'#f5f3ff', border:'#ddd6fe',
    description:'Sequences of characters — text processing, pattern matching, manipulation.',
    subtopics:[
      { id:'string-operations',    title:'String Operations',       icon:'⚙️' },
      { id:'character-arrays',     title:'Character Arrays',        icon:'🔤' },
      { id:'pattern-matching',     title:'Pattern Matching Basics', icon:'🔎' },
      { id:'palindrome',           title:'Palindrome',              icon:'🔁' },
      { id:'frequency-counting',   title:'Frequency Counting',      icon:'📊' },
    ],
  },
  {
    level:'beginner', id:'linked-lists', title:'Linked Lists', icon:'🔗', color:'#7c3aed', light:'#f5f3ff', border:'#ddd6fe',
    description:'Dynamic node-based structures where each element points to the next.',
    subtopics:[
      { id:'singly-linked-list',   title:'Singly Linked List',   icon:'→'  },
      { id:'doubly-linked-list',   title:'Doubly Linked List',   icon:'↔️' },
      { id:'circular-linked-list', title:'Circular Linked List', icon:'🔄' },
      { id:'insertion',            title:'Insertion',            icon:'➕' },
      { id:'deletion',             title:'Deletion',             icon:'🗑️' },
      { id:'reversal',             title:'Reversal',             icon:'🔄' },
    ],
  },
  {
    level:'beginner', id:'stack', title:'Stack', icon:'📚', color:'#2563eb', light:'#eff6ff', border:'#bfdbfe',
    description:'LIFO — Last In First Out. Function calls, undo/redo, expression evaluation.',
    subtopics:[
      { id:'implementation',        title:'Implementation',          icon:'🏗️' },
      { id:'applications',          title:'Applications',            icon:'🛠️' },
      { id:'balanced-parentheses',  title:'Balanced Parentheses',    icon:'🔢' },
      { id:'infix-postfix-prefix',  title:'Infix / Postfix / Prefix',icon:'📐' },
    ],
  },
  {
    level:'beginner', id:'queue', title:'Queue', icon:'🚶', color:'#16a34a', light:'#f0fdf4', border:'#bbf7d0',
    description:'FIFO — First In First Out. Scheduling, BFS, async systems.',
    subtopics:[
      { id:'simple-queue',    title:'Simple Queue',            icon:'➡️' },
      { id:'circular-queue',  title:'Circular Queue',          icon:'🔄' },
      { id:'deque',           title:'Deque (Double-Ended)',     icon:'↔️' },
      { id:'priority-queue',  title:'Priority Queue (Intro)',   icon:'⭐' },
    ],
  },
  {
    level:'beginner', id:'hashing', title:'Hashing', icon:'#️⃣', color:'#0891b2', light:'#ecfeff', border:'#a5f3fc',
    description:'O(1) average lookup — the engine behind dictionaries, sets, and caching.',
    subtopics:[
      { id:'hash-tables',        title:'Hash Tables',        icon:'🗂️' },
      { id:'collision-handling', title:'Collision Handling',  icon:'💥' },
      { id:'hash-maps',          title:'Hash Maps',           icon:'🗺️' },
      { id:'hash-sets',          title:'Hash Sets',           icon:'🔘' },
    ],
  },
  {
    level:'beginner', id:'recursion', title:'Recursion', icon:'🔄', color:'#d97706', light:'#fffbeb', border:'#fde68a',
    description:'A function that calls itself — the foundation of divide & conquer and backtracking.',
    subtopics:[
      { id:'base-case',       title:'Base Case',       icon:'🏁' },
      { id:'call-stack',      title:'Call Stack',      icon:'📦' },
      { id:'backtracking',    title:'Backtracking Basics', icon:'↩️' },
      { id:'recursion-tree',  title:'Recursion Tree',  icon:'🌲' },
    ],
  },
  {
    level:'beginner', id:'sorting', title:'Sorting Algorithms', icon:'🔀', color:'#dc2626', light:'#fef2f2', border:'#fecaca',
    description:'Arrange elements in order — from O(n²) basics to O(n log n) champions.',
    subtopics:[
      { id:'bubble-sort',    title:'Bubble Sort',    icon:'🫧' },
      { id:'selection-sort', title:'Selection Sort', icon:'🎯' },
      { id:'insertion-sort', title:'Insertion Sort', icon:'📌' },
      { id:'merge-sort',     title:'Merge Sort',     icon:'🔀' },
      { id:'quick-sort',     title:'Quick Sort',     icon:'⚡' },
      { id:'heap-sort',      title:'Heap Sort',      icon:'⛰️' },
    ],
  },
  {
    level:'beginner', id:'searching-algos', title:'Searching Algorithms', icon:'🔍', color:'#0891b2', light:'#ecfeff', border:'#a5f3fc',
    description:'Find elements efficiently — linear vs binary, the power of O(log n).',
    subtopics:[
      { id:'linear-search', title:'Linear Search', icon:'➡️' },
      { id:'binary-search', title:'Binary Search', icon:'⚡' },
    ],
  },

  // ═══════════ 🔵 INTERMEDIATE ════════════════════════════════
  {
    level:'intermediate', id:'trees', title:'Trees', icon:'🌳', color:'#2563eb', light:'#eff6ff', border:'#bfdbfe',
    description:'Hierarchical structures — the foundation of databases, filesystems, and compilers.',
    subtopics:[
      { id:'binary-tree',        title:'Binary Tree',          icon:'🌲' },
      { id:'bst',                title:'Binary Search Tree',   icon:'🔍' },
      { id:'tree-traversals',    title:'Tree Traversals',      icon:'🚶' },
      { id:'height-depth',       title:'Height & Depth',       icon:'📏' },
      { id:'lca',                title:'Lowest Common Ancestor',icon:'🔗' },
      { id:'avl-tree',           title:'AVL Tree',             icon:'⚖️' },
      { id:'red-black-tree',     title:'Red-Black Tree (Concept)',icon:'🔴' },
    ],
  },
  {
    level:'intermediate', id:'heap', title:'Heap', icon:'⛰️', color:'#d97706', light:'#fffbeb', border:'#fde68a',
    description:'Complete binary tree with heap property — priority queues and heap sort.',
    subtopics:[
      { id:'min-heap',      title:'Min Heap',      icon:'⬇️' },
      { id:'max-heap',      title:'Max Heap',      icon:'⬆️' },
      { id:'heapify',       title:'Heapify',       icon:'🔧' },
      { id:'priority-queue-impl', title:'Priority Queue', icon:'⭐' },
    ],
  },
  {
    level:'intermediate', id:'trie', title:'Trie', icon:'🌿', color:'#16a34a', light:'#f0fdf4', border:'#bbf7d0',
    description:'Prefix tree for lightning-fast string search, autocomplete, and spell check.',
    subtopics:[
      { id:'insert',        title:'Insert',          icon:'➕' },
      { id:'search',        title:'Search',          icon:'🔍' },
      { id:'prefix-match',  title:'Prefix Matching', icon:'🔎' },
      { id:'autocomplete',  title:'Auto Complete',   icon:'✨' },
    ],
  },
  {
    level:'intermediate', id:'graphs', title:'Graphs', icon:'🕸️', color:'#7c3aed', light:'#f5f3ff', border:'#ddd6fe',
    description:'Vertices and edges — social networks, maps, dependencies, the real world.',
    subtopics:[
      { id:'representation',     title:'Representation',        icon:'📋' },
      { id:'bfs',                title:'BFS',                   icon:'🌊' },
      { id:'dfs',                title:'DFS',                   icon:'🔽' },
      { id:'connected-components',title:'Connected Components', icon:'🔗' },
      { id:'cycle-detection',    title:'Cycle Detection',       icon:'🔄' },
      { id:'topological-sort',   title:'Topological Sort',      icon:'📊' },
    ],
  },
  {
    level:'intermediate', id:'greedy', title:'Greedy Algorithms', icon:'💰', color:'#16a34a', light:'#f0fdf4', border:'#bbf7d0',
    description:'Locally optimal choices that lead to global optimum — when it works, it\'s elegant.',
    subtopics:[
      { id:'activity-selection',   title:'Activity Selection',    icon:'📅' },
      { id:'huffman-coding',       title:'Huffman Coding',        icon:'🗜️' },
      { id:'fractional-knapsack',  title:'Fractional Knapsack',   icon:'🎒' },
      { id:'job-scheduling',       title:'Job Scheduling',        icon:'⏰' },
    ],
  },
  {
    level:'intermediate', id:'divide-conquer', title:'Divide & Conquer', icon:'✂️', color:'#0891b2', light:'#ecfeff', border:'#a5f3fc',
    description:'Split the problem, solve recursively, combine results — the O(n log n) paradigm.',
    subtopics:[
      { id:'merge-sort-dc',    title:'Merge Sort',            icon:'🔀' },
      { id:'quick-sort-dc',    title:'Quick Sort',            icon:'⚡' },
      { id:'closest-pair',     title:'Closest Pair of Points',icon:'📍' },
      { id:'binary-search-dc', title:'Binary Search Variants',icon:'🔍' },
    ],
  },
  {
    level:'intermediate', id:'dp', title:'Dynamic Programming', icon:'🧩', color:'#dc2626', light:'#fef2f2', border:'#fecaca',
    description:'Overlapping subproblems + optimal substructure = exponential → polynomial.',
    subtopics:[
      { id:'memoization',              title:'Memoization',                icon:'📝' },
      { id:'tabulation',               title:'Tabulation',                 icon:'📊' },
      { id:'fibonacci',                title:'Fibonacci',                  icon:'🔢' },
      { id:'knapsack',                 title:'0/1 Knapsack',               icon:'🎒' },
      { id:'lis',                      title:'LIS (Longest Increasing Subsequence)', icon:'📈' },
      { id:'lcs',                      title:'LCS (Longest Common Subsequence)',     icon:'🔗' },
      { id:'matrix-chain',             title:'Matrix Chain Multiplication', icon:'🔢' },
    ],
  },
  {
    level:'intermediate', id:'bit-manipulation', title:'Bit Manipulation', icon:'💡', color:'#7c3aed', light:'#f5f3ff', border:'#ddd6fe',
    description:'Work directly on binary representation — blazing fast, memory efficient tricks.',
    subtopics:[
      { id:'and',            title:'AND (&)',          icon:'&'  },
      { id:'or',             title:'OR (|)',           icon:'|'  },
      { id:'xor',            title:'XOR (^)',          icon:'^'  },
      { id:'left-shift',     title:'Left Shift (<<)',  icon:'<<' },
      { id:'right-shift',    title:'Right Shift (>>)', icon:'>>' },
      { id:'bitmask',        title:'Bitmask Basics',   icon:'🎭' },
    ],
  },

  // ═══════════ 🟣 ADVANCED ════════════════════════════════════
  {
    level:'advanced', id:'graph-algorithms', title:'Graph Algorithms', icon:'🗺️', color:'#7c3aed', light:'#f5f3ff', border:'#ddd6fe',
    description:'Shortest paths, MSTs, SCCs — the algorithms powering maps and networks.',
    subtopics:[
      { id:'dijkstra',         title:"Dijkstra's Algorithm",      icon:'📍' },
      { id:'bellman-ford',     title:'Bellman-Ford',              icon:'🔀' },
      { id:'floyd-warshall',   title:'Floyd-Warshall',            icon:'📊' },
      { id:'prims-mst',        title:"Prim's MST",                icon:'🌲' },
      { id:'kruskals-mst',     title:"Kruskal's MST",             icon:'🔗' },
      { id:'union-find',       title:'Union-Find (DSU)',          icon:'🔘' },
      { id:'scc',              title:'Strongly Connected Components', icon:'🔄' },
      { id:'articulation',     title:'Articulation Points',       icon:'📌' },
      { id:'bridges',          title:'Bridges',                   icon:'🌉' },
    ],
  },
  {
    level:'advanced', id:'advanced-trees', title:'Advanced Trees', icon:'🌲', color:'#16a34a', light:'#f0fdf4', border:'#bbf7d0',
    description:'Segment trees, Fenwick trees, sparse tables — range query masters.',
    subtopics:[
      { id:'segment-tree',  title:'Segment Tree',              icon:'📊' },
      { id:'fenwick-tree',  title:'Fenwick Tree (BIT)',         icon:'🌳' },
      { id:'sparse-table',  title:'Sparse Table',              icon:'📋' },
      { id:'hld',           title:'Heavy-Light Decomposition',  icon:'⚖️' },
    ],
  },
  {
    level:'advanced', id:'string-algorithms', title:'String Algorithms', icon:'🔤', color:'#0891b2', light:'#ecfeff', border:'#a5f3fc',
    description:'KMP, Rabin-Karp, Z-Algorithm — pattern matching in O(n).',
    subtopics:[
      { id:'kmp',           title:'KMP Algorithm',       icon:'⚡' },
      { id:'rabin-karp',    title:'Rabin-Karp',          icon:'🔢' },
      { id:'z-algorithm',   title:'Z Algorithm',         icon:'🔤' },
      { id:'manacher',      title:"Manacher's Algorithm",icon:'🔁' },
      { id:'suffix-array',  title:'Suffix Array',        icon:'📋' },
      { id:'suffix-tree',   title:'Suffix Tree',         icon:'🌲' },
    ],
  },
  {
    level:'advanced', id:'geometry', title:'Computational Geometry', icon:'📐', color:'#d97706', light:'#fffbeb', border:'#fde68a',
    description:'Line intersection, convex hull, sweep line — algorithms for spatial problems.',
    subtopics:[
      { id:'line-intersection', title:'Line Intersection', icon:'✖️' },
      { id:'polygon-area',      title:'Polygon Area',      icon:'⬡'  },
      { id:'convex-hull',       title:'Convex Hull',       icon:'🔷' },
      { id:'sweep-line',        title:'Sweep Line',        icon:'↔️' },
    ],
  },
  {
    level:'advanced', id:'advanced-dp', title:'Advanced DP', icon:'🧩', color:'#dc2626', light:'#fef2f2', border:'#fecaca',
    description:'Digit DP, bitmask DP, tree DP, and optimization techniques.',
    subtopics:[
      { id:'digit-dp',     title:'Digit DP',          icon:'🔢' },
      { id:'bitmask-dp',   title:'Bitmask DP',        icon:'🎭' },
      { id:'tree-dp',      title:'Tree DP',           icon:'🌲' },
      { id:'dp-opt',       title:'DP Optimization',   icon:'⚡' },
    ],
  },

  // ═══════════ 🔴 COMPETITIVE ══════════════════════════════════
  {
    level:'competitive', id:'network-flow', title:'Network Flow', icon:'🌊', color:'#dc2626', light:'#fef2f2', border:'#fecaca',
    description:'Max flow, min cut — logistics, matching, and network optimization.',
    subtopics:[
      { id:'ford-fulkerson', title:'Ford-Fulkerson',  icon:'🔀' },
      { id:'edmonds-karp',   title:'Edmonds-Karp',    icon:'🔢' },
      { id:'dinic',          title:"Dinic's Algorithm",icon:'⚡' },
    ],
  },
  {
    level:'competitive', id:'graph-matching', title:'Graph Matching', icon:'🤝', color:'#dc2626', light:'#fef2f2', border:'#fecaca',
    description:'Bipartite matching, maximum independent set — combinatorial optimization.',
    subtopics:[
      { id:'bipartite-matching', title:'Bipartite Matching',    icon:'🔗' },
      { id:'hopcroft-karp',      title:'Hopcroft-Karp',         icon:'⚡' },
      { id:'min-vertex-cover',   title:'Minimum Vertex Cover',  icon:'🎯' },
      { id:'max-independent-set',title:'Max Independent Set',   icon:'🔘' },
    ],
  },
  {
    level:'competitive', id:'np-complete', title:'NP-Complete Problems', icon:'🧠', color:'#dc2626', light:'#fef2f2', border:'#fecaca',
    description:'The hardest computational problems — understand why they matter.',
    subtopics:[
      { id:'sat',              title:'SAT Problem',       icon:'✅' },
      { id:'clique',           title:'Clique',            icon:'🔗' },
      { id:'hamiltonian-cycle',title:'Hamiltonian Cycle', icon:'🔄' },
      { id:'graph-coloring',   title:'Graph Coloring',    icon:'🎨' },
      { id:'reductions',       title:'Reductions',        icon:'🔽' },
    ],
  },
  {
    level:'competitive', id:'advanced-ds', title:'Advanced Data Structures', icon:'🏗️', color:'#dc2626', light:'#fef2f2', border:'#fecaca',
    description:'Treap, Splay Tree, Persistent Segment Tree, Skip List — for experts.',
    subtopics:[
      { id:'treap',              title:'Treap',                    icon:'🌲' },
      { id:'splay-tree',         title:'Splay Tree',               icon:'🔄' },
      { id:'persistent-seg-tree',title:'Persistent Segment Tree',  icon:'📦' },
      { id:'rope',               title:'Rope',                     icon:'🔗' },
      { id:'skip-list',          title:'Skip List',                icon:'⏭️' },
    ],
  },
  {
    level:'competitive', id:'advanced-techniques', title:'Advanced Techniques', icon:'⚡', color:'#dc2626', light:'#fef2f2', border:'#fecaca',
    description:'Mo\'s Algorithm, square root decomposition, centroid decomposition.',
    subtopics:[
      { id:'mos-algorithm',      title:"Mo's Algorithm",           icon:'📊' },
      { id:'sqrt-decomposition', title:'Square Root Decomposition', icon:'√'  },
      { id:'centroid-decomp',    title:'Centroid Decomposition',   icon:'🎯' },
      { id:'euler-tour',         title:'Euler Tour Technique',     icon:'🔄' },
      { id:'binary-lifting',     title:'Binary Lifting',           icon:'⬆️' },
      { id:'randomized',         title:'Randomized Algorithms',    icon:'🎲' },
    ],
  },
];

export function getTopic(id) { return CURRICULUM.find(t => t.id === id); }
export function getSubtopic(topicId, subId) {
  const t = getTopic(topicId);
  return t ? t.subtopics.find(s => s.id === subId) : null;
}
export function getTopicsByLevel(level) { return CURRICULUM.filter(t => t.level === level); }
export function countSubtopics() { return CURRICULUM.reduce((sum,t) => sum + t.subtopics.length, 0); }
