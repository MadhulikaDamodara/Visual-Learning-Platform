/**
 * Complexity shown in the Visualize tab (Stage 1 audit AU-08).
 *
 * For every lesson: the time and extra-space complexity, and a `run(input)` that
 * relates THIS input's measured work to the formula behind the big-O, e.g.
 * "comparisons = 10 ≤ n(n−1)/2 = 10 (n = 5)". `measure(counters)` reads the tracer's
 * counters at the last step. A test checks `measure op limit` for the defaults, every
 * preset and random inputs, so the numbers shown can never contradict the claim.
 */
import { buildBst } from '../algorithms/trees';
import { traceChaining } from '../algorithms/hashing';
import { DEMO_DEPTH_LIMIT } from '../algorithms/recursion';

const n = (a) => a.length;
const log2 = (x) => Math.log2(Math.max(1, x));
const height = (node) => (node ? 1 + Math.max(height(node.left), height(node.right)) : 0);
const counter = (name) => (c) => c[name];
const vertices = (edges) => new Set(edges.flat()).size;

const sorting = (time, space, label, formula, limit, op = '≤') => ({
  time, space,
  run: ({ array }) => ({ label, measure: counter(label), op, formula, limit: limit(n(array)), note: `n = ${n(array)}` }),
});
const perOp = (label = 'operations') => ({
  time: 'O(1) per operation', space: 'O(n)',
  run: ({ ops }) => ({ label, measure: counter(label), op: '=', formula: 'number of operations', limit: ops.length, note: 'each one O(1)' }),
});

export const COMPLEXITY = {
  // DSA advanced phase — milestone E
  'advanced-ds/treap': {
    time: 'O(log n) expected per insert', space: 'O(n)',
    run: ({ items }) => { const n = items.length; return { label: 'rotations', measure: counter('rotations'), op: '≤', formula: 'n(n − 1)/2', limit: (n * (n - 1)) / 2, note: `n = ${n}; each rotation lifts a new key one level (expected < 2 per insert)` }; },
  },
  'advanced-ds/splay-tree': {
    time: 'O(log n) amortised per access', space: 'O(n)',
    run: ({ keys, accesses }) => ({ label: 'rotations', measure: counter('rotations'), op: '≤', formula: 'm · n', limit: accesses.length * keys.length, note: `m = ${accesses.length} accesses, n = ${keys.length} keys` }),
  },
  'advanced-ds/persistent-seg-tree': {
    time: 'O(log n) per update and query', space: 'O(n + u log n)',
    run: ({ arr, updates }) => { const n = arr.length; const d = (m) => (m <= 1 ? 1 : 1 + d(Math.ceil(m / 2))); return { label: 'nodes created', measure: counter('nodes created'), op: '≤', formula: '(2n − 1) + u(⌈log₂ n⌉ + 1)', limit: 2 * n - 1 + updates.length * d(n), note: `n = ${n}, u = ${updates.length}` }; },
  },
  'advanced-ds/rope': {
    time: 'O(log n) index · O(1) concatenate', space: 'O(n)',
    run: ({ pieces }) => { const p = String(pieces).trim().split(/\s+/).filter(Boolean).length; return { label: 'internal nodes visited', measure: counter('nodes visited'), op: '≤', formula: '⌈log₂ pieces⌉', limit: Math.ceil(Math.log2(Math.max(1, p))), note: `${p} pieces` }; },
  },
  'advanced-ds/skip-list': {
    time: 'O(log n) expected', space: 'O(n) expected',
    run: ({ keys }) => ({ label: 'next-node comparisons', measure: counter('nodes compared'), op: '≤', formula: 'n + levels', limit: new Set(keys).size + 4, note: `n = ${new Set(keys).size}, at most 4 levels` }),
  },
  'advanced-techniques/mos-algorithm': {
    time: 'O((n + q)√n)', space: 'O(n + q)',
    run: ({ arr, queries }) => { const n = arr.length; const B = Math.max(1, Math.round(Math.sqrt(n))); return { label: 'pointer moves', measure: counter('pointer moves'), op: '≤', formula: '2qB + n(⌈n/B⌉ + 2)', limit: 2 * queries.length * B + n * (Math.ceil(n / B) + 2), note: `n = ${n}, q = ${queries.length}, B = ${B}` }; },
  },
  'advanced-techniques/sqrt-decomposition': {
    time: 'O(√n) query · O(1) update', space: 'O(n)',
    run: ({ arr, ops }) => { const n = arr.length; const B = Math.max(1, Math.ceil(Math.sqrt(n))); const m = String(ops).split(/[;,\n]+/).filter((x) => x.trim()).length; return { label: 'pieces touched', measure: counter('elements + blocks touched'), op: '≤', formula: 'ops · (2B + ⌈n/B⌉)', limit: m * (2 * B + Math.ceil(n / B)), note: `n = ${n}, B = ${B}, ${m} operations` }; },
  },
  'advanced-techniques/centroid-decomp': {
    time: 'O(n log n)', space: 'O(n)',
    run: ({ n }) => ({ label: 'size computations', measure: counter('size computations'), op: '≤', formula: 'n(⌊log₂ n⌋ + 1)', limit: n * (Math.floor(Math.log2(n)) + 1), note: `n = ${n}` }),
  },
  'advanced-techniques/euler-tour': {
    time: 'O(n) flattening', space: 'O(n)',
    run: ({ n }) => ({ label: 'vertices visited', measure: counter('visits'), op: '=', formula: 'n', limit: n, note: 'one entry per vertex' }),
  },
  'advanced-techniques/randomized': {
    time: 'O(n) expected · O(n²) worst', space: 'O(1)',
    run: ({ arr }) => { const n = arr.length; return { label: 'comparisons', measure: counter('comparisons'), op: '≤', formula: 'n(n − 1)/2', limit: (n * (n - 1)) / 2, note: `n = ${n}; expected about 2n–3.4n` }; },
  },
  // DSA advanced phase — milestone D
  'graph-matching/bipartite-matching': {
    time: 'O(V · E)', space: 'O(V + E)',
    run: ({ a, edges }) => ({ label: 'edge checks', measure: counter('edge checks'), op: '≤', formula: 'L · E', limit: a * edges.length, note: `L = ${a} left vertices, E = ${edges.length}` }),
  },
  'graph-matching/hopcroft-karp': {
    time: 'O(E √V)', space: 'O(V + E)',
    run: ({ a, b }) => ({ label: 'phases', measure: counter('phases'), op: '≤', formula: '2√V + 1', limit: Math.floor(2 * Math.sqrt(a + b) + 1), note: `V = ${a + b}` }),
  },
  'graph-matching/min-vertex-cover': {
    time: 'matching + O(V + E)', space: 'O(V + E)',
    run: ({ edges }) => ({ label: 'edge checks (alternating search)', measure: counter('edge checks'), op: '≤', formula: 'E', limit: edges.length, note: 'each left vertex is expanded once' }),
  },
  'np-complete/sat': {
    time: 'O(2ⁿ · m) worst case', space: 'O(n + m)',
    run: ({ n }) => ({ label: 'search nodes', measure: counter('search nodes'), op: '≤', formula: '2ⁿ⁺¹ − 1', limit: 2 ** (n + 1) - 1, note: `n = ${n} variables` }),
  },
  'np-complete/clique': {
    time: 'O(3^{n/3}) with pivoting', space: 'O(n²)',
    run: ({ n }) => ({ label: 'recursive calls', measure: counter('calls'), op: '≤', formula: '2ⁿ', limit: 2 ** n, note: `n = ${n}: one call per distinct clique R` }),
  },
  'np-complete/hamiltonian-cycle': {
    time: 'O(n!) worst case', space: 'O(n)',
    run: ({ n }) => { let f = 1; for (let i = 2; i < n; i++) f *= i; return { label: 'extensions tried', measure: counter('extensions tried'), op: '≤', formula: 'e · (n − 1)!', limit: Math.floor(Math.E * f), note: `n = ${n}` }; },
  },
  'np-complete/graph-coloring': {
    time: 'O(kⁿ) worst case', space: 'O(n)',
    run: ({ n, k }) => { let s = 0; for (let i = 1; i <= n; i++) s += k ** i; return { label: 'colours tried', measure: counter('colours tried'), op: '≤', formula: 'k + k² + … + kⁿ', limit: s, note: `n = ${n}, k = ${k}` }; },
  },
  'np-complete/reductions': {
    time: 'O(n²) per reduction · O(2ⁿ · E) brute force', space: 'O(n²)',
    run: ({ edges }) => ({ label: 'edges checked', measure: counter('pairs checked'), op: '=', formula: 'E', limit: edges.length, note: 'one check per edge for the cover' }),
  },
  // DSA advanced phase — milestone C
  'divide-conquer/closest-pair': {
    time: 'O(n log n)', space: 'O(n)',
    run: ({ pts }) => { const n = pts.length; const lg = Math.ceil(Math.log2(Math.max(2, n))); return { label: 'distance computations', measure: counter('distance computations'), op: '≤', formula: 'n(7⌈log₂ n⌉ + 1)', limit: n * (7 * lg + 1), note: `n = ${n}; brute force needs ${(n * (n - 1)) / 2}` }; },
  },
  'advanced-dp/digit-dp': {
    time: 'O(L · S · 10)', space: 'O(L · S)',
    run: ({ N, S }) => { const L = String(N).length; return { label: 'table cells', measure: counter('table cells'), op: '=', formula: 'L · (S + 1)', limit: L * (S + 1), note: `L = ${L} digits` }; },
  },
  'advanced-dp/dp-opt': {
    time: 'O(n + q) after sorting', space: 'O(n)',
    run: ({ lines, queries }) => ({ label: 'line operations', measure: counter('line operations'), op: '≤', formula: '3n', limit: 3 * lines.length, note: `n = ${lines.length} lines, q = ${queries.length} queries` }),
  },
  'geometry/line-intersection': {
    time: 'O(1) per pair · O(n²) for all pairs', space: 'O(1)',
    run: ({ ends }) => { const n = Math.floor(ends.length / 2); return { label: 'orientation tests', measure: counter('orientation tests'), op: '=', formula: '4 · n(n − 1)/2', limit: 2 * n * (n - 1), note: `n = ${n} segments` }; },
  },
  'geometry/polygon-area': {
    time: 'O(n)', space: 'O(1)',
    run: ({ pts }) => ({ label: 'cross products', measure: counter('cross products'), op: '=', formula: 'n', limit: pts.length, note: `n = ${pts.length} vertices` }),
  },
  'geometry/convex-hull': {
    time: 'O(n log n)', space: 'O(n)',
    run: ({ pts }) => ({ label: 'cross products', measure: counter('cross products'), op: '≤', formula: '4n', limit: 4 * pts.length, note: `n = ${pts.length}` }),
  },
  'geometry/sweep-line': {
    time: 'O((n + k) log n)', space: 'O(n)',
    run: ({ ends }) => { const segs = []; for (let k = 0; k + 1 < ends.length; k += 2) segs.push([ends[k], ends[k + 1]]); const h = segs.filter(([a, b]) => a[1] === b[1]).length; const v = segs.length - h; return { label: 'events', measure: counter('events'), op: '=', formula: '2H + V', limit: 2 * h + v, note: `H = ${h} horizontal, V = ${v} vertical` }; },
  },
  // DSA advanced phase — milestone B
  'graph-algorithms/scc': {
    time: 'O(V + E)', space: 'O(V + E)',
    run: ({ edges }) => ({ label: 'edges examined', measure: counter('edges examined'), op: '=', formula: '2E', limit: 2 * edges.length, note: 'each edge once per pass' }),
  },
  'graph-algorithms/bridges': {
    time: 'O(V + E)', space: 'O(V)',
    run: ({ edges }) => ({ label: 'edges examined', measure: counter('edges examined'), op: '≤', formula: '2E', limit: 2 * edges.length, note: 'from both endpoints, minus the parent edges' }),
  },
  'graph-algorithms/articulation': {
    time: 'O(V + E)', space: 'O(V)',
    run: ({ edges }) => ({ label: 'edges examined', measure: counter('edges examined'), op: '≤', formula: '2E', limit: 2 * edges.length, note: 'from both endpoints, minus the parent edges' }),
  },
  'network-flow/dinic': {
    time: 'O(V² E)', space: 'O(V + E)',
    run: ({ edges, source, sink }) => { const V = Math.max(source, sink, ...edges.flatMap(([u, v]) => [u, v])) + 1; return { label: 'phases', measure: counter('phases'), op: '≤', formula: 'V − 1', limit: V - 1, note: `each phase lengthens the shortest path; V = ${V}` }; },
  },
  'string-algorithms/manacher': {
    time: 'O(n)', space: 'O(n)',
    run: ({ s }) => ({ label: 'character comparisons', measure: counter('character comparisons'), op: '≤', formula: '4(2n + 1)', limit: 4 * (2 * s.length + 1), note: `n = ${s.length}` }),
  },
  'string-algorithms/suffix-array': {
    time: 'O(n log² n)', space: 'O(n)',
    run: ({ s }) => ({ label: 'doubling rounds', measure: counter('rounds'), op: '≤', formula: '⌈log₂ n⌉ + 1', limit: Math.ceil(Math.log2(Math.max(1, s.length))) + 1, note: `n = ${s.length}` }),
  },
  'string-algorithms/suffix-tree': {
    time: 'naive O(n²) build · O(m) search', space: 'O(n) nodes',
    run: ({ text, pattern }) => { const n = text.length + 1; return { label: 'characters compared', measure: counter('characters compared'), op: '≤', formula: 'n(n + 1)/2 + m', limit: (n * (n + 1)) / 2 + pattern.length, note: `n = ${n} (with $), m = ${pattern.length}` }; },
  },
  // DSA advanced phase — milestone A
  'trees/lca': {
    time: 'O(n log n) build · O(log n) query', space: 'O(n log n)',
    run: ({ n }) => { const LOG = Math.max(1, Math.ceil(Math.log2(n))); return { label: 'jumps', measure: counter('jumps'), op: '≤', formula: '3 · ⌈log₂ n⌉', limit: 3 * LOG, note: `lift ≤ ⌈log₂ n⌉ jumps, then ≤ 2 per row; n = ${n}` }; },
  },
  'trees/avl-tree': {
    time: 'O(log n) per insert', space: 'O(n)',
    run: ({ values }) => ({ label: 'rotations', measure: counter('rotations'), op: '≤', formula: 'number of inserts', limit: values.length, note: 'at most one single or double rotation per insert (a double counts once here)' }),
  },
  'trees/red-black-tree': {
    time: 'O(log n) per insert', space: 'O(n)',
    run: ({ values }) => ({ label: 'rotations', measure: counter('rotations'), op: '≤', formula: '2 · inserts', limit: 2 * values.length, note: 'at most two rotations per insert' }),
  },
  'advanced-trees/sparse-table': {
    time: 'O(n log n) build · O(1) query', space: 'O(n log n)',
    run: () => ({ label: 'cells read by the query', measure: counter('cells read'), op: '=', formula: '2', limit: 2, note: 'whatever the range length' }),
  },
  'advanced-trees/hld': {
    time: 'O(log² n) per path query (with a segment tree)', space: 'O(n)',
    run: ({ n }) => ({ label: 'chain segments', measure: counter('chain segments'), op: '≤', formula: '2⌊log₂ n⌋ + 2', limit: 2 * Math.floor(Math.log2(n)) + 2, note: `n = ${n}` }),
  },
  // DSA batch 3i
  'hashing/hash-maps': {
    time: 'O(n) average', space: 'O(n)',
    run: ({ array }) => ({ label: 'map lookups', measure: counter('map lookups'), op: '≤', formula: 'n', limit: array.length, note: `one lookup per element; n = ${array.length}` }),
  },
  'hashing/hash-sets': {
    time: 'O(n) average', space: 'O(n)',
    run: ({ array }) => ({ label: 'set lookups', measure: counter('set lookups'), op: '≤', formula: '3n', limit: 3 * array.length, note: `n = ${array.length}` }),
  },
  'recursion/recursion-tree': {
    time: 'naive O(φⁿ) · memoised O(n)', space: 'O(n) stack',
    run: ({ n, mode }) => { const f = (k) => { let a = 0; let b = 1; for (let i = 0; i < k; i++) [a, b] = [b, a + b]; return a; }; return mode === 'memo'
      ? { label: 'calls', measure: counter('calls'), op: '=', formula: '2n − 1', limit: n < 2 ? 1 : 2 * n - 1, note: `n = ${n}` }
      : { label: 'calls', measure: counter('calls'), op: '=', formula: '2·fib(n + 1) − 1', limit: 2 * f(n + 1) - 1, note: `n = ${n}` }; },
  },
  'greedy/job-scheduling': {
    time: 'O(n log n + n · D)', space: 'O(D)',
    run: ({ jobs }) => { const D = Math.max(...jobs.map(([, d]) => d)); return { label: 'slots checked', measure: counter('slots checked'), op: '≤', formula: 'n · (D + 1)', limit: jobs.length * (D + 1), note: `n = ${jobs.length}, D = ${D}` }; },
  },
  // DSA batch 3h
  'linked-lists/circular-linked-list': {
    time: 'O(n · k)', space: 'O(n)',
    run: ({ n, k }) => ({ label: 'pointer moves', measure: counter('pointer moves'), op: '=', formula: '(n − 1) · k', limit: (n - 1) * k, note: `n − 1 = ${n - 1} removals, each k − 1 moves plus one re-link` }),
  },
  'stack/applications': {
    time: 'O(n)', space: 'O(n)',
    run: ({ array }) => ({ label: 'pushes + pops', measure: (c) => c.pushes + c.pops, op: '≤', formula: '2n', limit: 2 * array.length, note: `every index is pushed once and popped at most once; n = ${array.length}` }),
  },
  'stack/infix-postfix-prefix': {
    time: 'O(n)', space: 'O(n)',
    run: ({ expr }) => { const n = expr.replace(/\s+/g, '').length; return { label: 'stack operations', measure: counter('stack operations'), op: '≤', formula: '2n', limit: 2 * n, note: `n = ${n} tokens` }; },
  },
  'queue/deque': {
    time: 'O(n)', space: 'O(k)',
    run: ({ array }) => ({ label: 'deque operations', measure: counter('deque operations'), op: '≤', formula: '3n', limit: 3 * array.length, note: `each index is pushed once and popped at most once (back or front); n = ${array.length}` }),
  },
  // DSA batch 3g
  'graphs/representation': {
    time: 'neighbours: matrix O(V) · lists O(deg)', space: 'matrix O(V²) · lists O(V + E)',
    run: ({ n, edges, kind }) => ({ label: 'list entries stored', measure: () => (kind === 'directed' ? edges.length : 2 * edges.length), op: '=', formula: kind === 'directed' ? 'E' : '2E', limit: kind === 'directed' ? edges.length : 2 * edges.length, note: `the matrix always has V² = ${n * n} cells` }),
  },
  'graphs/connected-components': {
    time: 'O(V + E)', space: 'O(V)',
    run: ({ n, edges }) => ({ label: 'edges checked', measure: counter('edges checked'), op: '=', formula: '2E', limit: 2 * edges.length, note: `each undirected edge is seen from both ends; V = ${n}` }),
  },
  'advanced-trees/fenwick-tree': {
    time: 'O(log n) per query or update', space: 'O(n)',
    run: ({ values }) => { const n = values.length; const lg = Math.floor(Math.log2(n)) + 1; return { label: 'tree nodes touched', measure: counter('tree nodes touched'), op: '≤', formula: '(n + 3)(⌊log₂ n⌋ + 1)', limit: (n + 3) * lg, note: `build = n updates, then at most two queries or one update; n = ${n}` }; },
  },
  'advanced-trees/segment-tree': {
    time: 'O(log n) per query or update', space: 'O(n)',
    run: ({ values }) => { const n = values.length; const h = Math.ceil(Math.log2(n)) + 1; return { label: 'nodes visited', measure: counter('nodes visited'), op: '≤', formula: '4 · (⌈log₂ n⌉ + 1)', limit: 4 * h, note: `n = ${n}` }; },
  },
  // DSA batch 3f
  'bit-manipulation/and': {
    time: 'O(1) per operation (one instruction per word)', space: 'O(1)',
    run: ({ op }) => (['and', 'or', 'xor'].includes(op)
      ? { label: 'bit operations', measure: counter('bit operations'), op: '=', formula: 'w (word size)', limit: 8, note: 'shown bit by bit; the CPU does all 8 (or 64) at once' }
      : { label: 'bit operations', measure: counter('bit operations'), op: '=', formula: '1', limit: 1, note: 'one mask, one operation' }),
  },
  'bit-manipulation/xor': {
    time: 'O(n)', space: 'O(1)',
    run: ({ array }) => ({ label: 'XOR operations', measure: counter('XOR operations'), op: '=', formula: 'n', limit: array.length, note: `n = ${array.length}` }),
  },
  'bit-manipulation/left-shift': {
    time: 'O(1)', space: 'O(1)',
    run: ({ k }) => ({ label: 'shifts', measure: counter('shifts'), op: '=', formula: 'k (shown one place at a time)', limit: k, note: 'the CPU shifts by k in one instruction' }),
  },
  'bit-manipulation/bitmask': {
    time: 'O(2ⁿ · n)', space: 'O(1) per subset',
    run: ({ values }) => ({ label: 'subsets checked', measure: counter('subsets checked'), op: '=', formula: '2ⁿ', limit: 2 ** values.length, note: `n = ${values.length}` }),
  },
  // DSA batch 3e
  'strings/pattern-matching': {
    time: 'O((n − m + 1) · m) worst case', space: 'O(1)',
    run: ({ text, pattern }) => ({ label: 'character comparisons', measure: counter('character comparisons'), op: '≤', formula: '(n − m + 1) · m', limit: (text.length - pattern.length + 1) * pattern.length, note: `n = ${text.length}, m = ${pattern.length}` }),
  },
  'string-algorithms/kmp': {
    time: 'O(n + m)', space: 'O(m)',
    run: ({ text, pattern }) => ({ label: 'character comparisons', measure: counter('character comparisons'), op: '≤', formula: '2n + 2m', limit: 2 * text.length + 2 * pattern.length, note: `n = ${text.length}, m = ${pattern.length}` }),
  },
  'string-algorithms/rabin-karp': {
    time: 'O(n + m) expected · O(n · m) worst', space: 'O(1)',
    run: ({ text, pattern }) => ({ label: 'hash comparisons', measure: counter('hash comparisons'), op: '=', formula: 'n − m + 1', limit: text.length - pattern.length + 1, note: 'one per window; characters are checked only when hashes agree' }),
  },
  'string-algorithms/z-algorithm': {
    time: 'O(n + m)', space: 'O(n + m)',
    run: ({ text, pattern }) => { const L = text.length + pattern.length + 1; return { label: 'character comparisons', measure: counter('character comparisons'), op: '≤', formula: '2(n + m + 1)', limit: 2 * L, note: `|S| = ${L}` }; },
  },
  // DSA batch 3d
  'advanced-dp/bitmask-dp': {
    time: 'O(2ⁿ · n²)', space: 'O(2ⁿ · n)',
    run: ({ edges }) => { const n = Math.max(...edges.flatMap(([u, v]) => [u, v])) + 1; return { label: 'transitions', measure: counter('transitions'), op: '≤', formula: '2ⁿ · n²', limit: 2 ** n * n * n, note: `n = ${n} cities (brute force would try ${[...Array(Math.max(0, n - 1)).keys()].reduce((p, k) => p * (k + 1), 1)} orders)` }; },
  },
  'advanced-dp/tree-dp': {
    time: 'O(n)', space: 'O(n)',
    run: ({ values }) => { const n = values.filter((v) => v !== null).length; return { label: 'nodes visited', measure: counter('nodes visited'), op: '≤', formula: 'n', limit: n, note: `each node once (n = ${n} values)` }; },
  },
  'greedy/fractional-knapsack': {
    time: 'O(n log n)', space: 'O(n)',
    run: ({ items }) => ({ label: 'items considered', measure: counter('items considered'), op: '≤', formula: 'n', limit: items.length, note: `after sorting; n = ${items.length}` }),
  },
  'greedy/huffman-coding': {
    time: 'O(k log k) to build · O(n) to encode', space: 'O(k)',
    run: ({ text }) => { const k = new Set(text).size; return { label: 'merges', measure: counter('merges'), op: '=', formula: 'k − 1', limit: Math.max(0, k - 1), note: `k = ${k} distinct characters` }; },
  },
  // DSA batch 3c
  'graph-algorithms/prims-mst': {
    time: 'O(V²) with an array · O(E log V) with a heap', space: 'O(V)',
    run: ({ edges }) => ({ label: 'key updates', measure: counter('key updates'), op: '≤', formula: 'E', limit: edges.length, note: `each edge can improve a key at most once; V = ${vertices(edges)}` }),
  },
  'graph-algorithms/floyd-warshall': {
    time: 'O(V³)', space: 'O(V²)',
    run: ({ edges }) => { const V = Math.max(...edges.flatMap(([u, v]) => [u, v])) + 1; return { label: 'checks', measure: counter('checks'), op: '=', formula: 'V³', limit: V ** 3, note: `V = ${V}` }; },
  },
  'network-flow/ford-fulkerson': {
    time: 'O(V · E²) (Edmonds–Karp)', space: 'O(V + E)',
    run: ({ edges, source }) => { const out = edges.filter(([u]) => u === source).reduce((s, e) => s + e[2], 0); return { label: 'augmenting paths', measure: counter('augmenting paths'), op: '≤', formula: 'capacity out of the source', limit: out, note: 'each path adds at least 1 unit of flow (integer capacities)' }; },
  },
  'trees/binary-tree': {
    time: 'O(n)', space: 'O(h) recursion',
    run: ({ values }) => { const n = values.filter((v) => v !== null).length; return { label: 'nodes visited', measure: counter('nodes visited'), op: '≤', formula: 'n', limit: n, note: `n = ${n} values (positions under a missing parent are ignored)` }; },
  },
  'strings/string-operations': {
    time: 'compare O(min(|a|,|b|)) · build with + O(n²) · builder O(n)', space: 'O(n)',
    run: ({ mode, a, b }) => {
      if (mode === 'compare') return { label: 'character comparisons', measure: counter('character comparisons'), op: '≤', formula: 'min(|a|, |b|)', limit: Math.min([...a].length, [...b].length), note: 'stops at the first difference' };
      const pieces = a.split(/\s+/).filter(Boolean);
      const n = pieces.join('').length;
      return mode === 'concat'
        ? { label: 'characters copied', measure: counter('characters copied'), op: '≤', formula: 'k · n', limit: pieces.length * n, note: `k = ${pieces.length} pieces, n = ${n} characters` }
        : { label: 'characters copied', measure: counter('characters copied'), op: '=', formula: 'n', limit: n, note: `n = ${n} characters` };
    },
  },
  // DSA batch 3b — array fundamentals
  'arrays/introduction': {
    time: 'O(1) access · O(1) amortised append', space: 'O(n)',
    run: ({ initial, ops }) => { const stored = initial.length + ops.filter((o) => o.op === 'append').length; return { label: 'element copies', measure: counter('element copies'), op: '<', formula: '2 × elements ever stored', limit: 2 * Math.max(1, stored), note: 'doubling: 1 + 2 + 4 + … < 2n' }; },
  },
  'arrays/traversal': {
    time: 'O(n)', space: 'O(1)',
    run: ({ array, mode }) => (mode === 'reverse'
      ? { label: 'swaps', measure: counter('swaps'), op: '=', formula: '⌊n/2⌋', limit: Math.floor(array.length / 2), note: `n = ${array.length}` }
      : { label: 'elements visited', measure: counter('elements visited'), op: '=', formula: 'n', limit: array.length, note: `n = ${array.length}` }),
  },
  'arrays/insertion': {
    time: 'O(n − k)', space: 'O(1)',
    run: ({ array, index, capacity }) => ({ label: 'shifts', measure: counter('shifts'), op: '=', formula: 'n − k', limit: array.length === capacity ? 0 : array.length - index, note: `n = ${array.length}, k = ${index}` }),
  },
  'arrays/deletion': {
    time: 'O(n)', space: 'O(1)',
    run: ({ array }) => ({ label: 'comparisons + shifts', measure: (s) => counter('comparisons')(s) + counter('shifts')(s), op: '≤', formula: 'n', limit: array.length, note: `n = ${array.length}` }),
  },
  // DSA batch 3
  'graph-algorithms/union-find': {
    time: 'O(α(n)) amortised per operation', space: 'O(n)',
    run: ({ n, unions }) => ({ label: 'parent links followed', measure: counter('parent links followed'), op: '≤', formula: '(2·unions + 2) · ⌊log₂ n⌋', limit: (2 * unions.length + 2) * Math.floor(log2(n)), note: `union by rank keeps every tree ≤ ⌊log₂ n⌋ high (n = ${n})` }),
  },
  'graph-algorithms/kruskals-mst': {
    time: 'O(E log E)', space: 'O(V + E)',
    run: ({ edges }) => ({ label: 'edges considered', measure: counter('edges considered'), op: '≤', formula: 'E', limit: edges.length, note: `after sorting; V = ${vertices(edges)}` }),
  },
  'graph-algorithms/bellman-ford': {
    time: 'O(V · E)', space: 'O(V)',
    run: ({ edges, start }) => { const V = Math.max(start, ...edges.flatMap(([u, v]) => [u, v])) + 1; return { label: 'relaxations', measure: counter('relaxations'), op: '≤', formula: '(V − 1) · E', limit: (V - 1) * edges.length, note: `V = ${V}, E = ${edges.length}; early stop when a round changes nothing` }; },
  },
  'dp/matrix-chain': {
    time: 'O(n³)', space: 'O(n²)',
    run: ({ dims }) => { const k = dims.length - 1; return { label: 'split points tried', measure: counter('split points tried'), op: '=', formula: '(n³ − n)/6', limit: (k ** 3 - k) / 6, note: `n = ${k} matrices` }; },
  },
  // DSA batch 2
  'trie/insert': {
    time: 'O(L) per insert or search', space: 'O(total letters)',
    run: ({ words, query }) => { const ws = words.split(/[\s,]+/).filter(Boolean); const total = ws.reduce((s, w) => s + w.length, 0) + query.length; return { label: 'character steps', measure: counter('character steps'), op: '≤', formula: 'Σ|word| + |query|', limit: total, note: `${ws.length} words, query of length ${query.length}` }; },
  },
  'linked-lists/doubly-linked-list': {
    time: 'O(1) at both ends · O(n) to find a value', space: 'O(n)',
    run: ({ ops }) => ({ label: 'pointer updates', measure: counter('pointer updates'), op: '≤', formula: '3 × operations', limit: 3 * ops.length, note: 'a constant number per operation' }),
  },
  'graphs/cycle-detection': {
    time: 'O(V + E)', space: 'O(V)',
    run: ({ edges }) => ({ label: 'edges checked', measure: counter('edges checked'), op: '≤', formula: 'E', limit: edges.length, note: `V = ${vertices(edges)}, E = ${edges.length}` }),
  },
  'dp/lis': {
    time: 'O(n²) · O(n log n) with binary search', space: 'O(n)',
    run: ({ array }) => ({ label: 'comparisons', measure: counter('comparisons'), op: '=', formula: 'n(n−1)/2', limit: (array.length * (array.length - 1)) / 2, note: `n = ${array.length}` }),
  },
  // DSA batch 1
  'dp/lcs': {
    time: 'O(m·n)', space: 'O(m·n)',
    run: ({ a, b }) => ({ label: 'cells filled', measure: counter('cells filled'), op: '=', formula: 'm·n', limit: a.length * b.length, note: `m = ${a.length}, n = ${b.length}` }),
  },
  'graphs/topological-sort': {
    time: 'O(V + E)', space: 'O(V)',
    run: ({ edges }) => ({ label: 'edges processed', measure: counter('edges processed'), op: '≤', formula: 'E', limit: edges.length, note: `V = ${vertices(edges)}, E = ${edges.length}` }),
  },
  'graph-algorithms/dijkstra': {
    time: 'O(V²) with an array · O((V + E) log V) with a heap', space: 'O(V)',
    run: ({ edges }) => ({ label: 'edges relaxed', measure: counter('edges relaxed'), op: '≤', formula: 'E', limit: edges.length, note: `each edge is relaxed at most once (from its first settled end); V = ${vertices(edges)}` }),
  },
  'greedy/activity-selection': {
    time: 'O(n log n)', space: 'O(n)',
    run: ({ intervals }) => ({ label: 'comparisons', measure: counter('comparisons'), op: '=', formula: 'n − 1', limit: Math.max(0, intervals.length - 1), note: `after sorting; n = ${intervals.length}` }),
  },
  'sorting/bubble-sort': sorting('O(n²) worst · O(n) best', 'O(1)', 'comparisons', 'n(n−1)/2', (k) => (k * (k - 1)) / 2),
  'sorting/selection-sort': sorting('O(n²) always', 'O(1)', 'comparisons', 'n(n−1)/2', (k) => (k * (k - 1)) / 2, '='),
  'sorting/insertion-sort': sorting('O(n²) worst · O(n) best', 'O(1)', 'comparisons', 'n(n−1)/2', (k) => (k * (k - 1)) / 2),
  'sorting/merge-sort': sorting('O(n log n) always', 'O(n)', 'comparisons', 'n·⌈log₂ n⌉', (k) => k * Math.ceil(log2(k))),
  'sorting/quick-sort': sorting('O(n log n) average · O(n²) worst', 'O(log n) average', 'comparisons', 'n(n−1)/2', (k) => (k * (k - 1)) / 2),
  'sorting/heap-sort': sorting('O(n log n)', 'O(1)', 'comparisons', '2n·⌊log₂ n⌋ + 2n', (k) => 2 * k * Math.floor(log2(k)) + 2 * k),
  'searching-algos/linear-search': {
    time: 'O(n)', space: 'O(1)',
    run: ({ array }) => ({ label: 'comparisons', measure: counter('comparisons'), op: '≤', formula: 'n', limit: n(array), note: `n = ${n(array)}` }),
  },
  'searching-algos/binary-search': {
    time: 'O(log n)', space: 'O(1)',
    run: ({ array }) => ({ label: 'comparisons', measure: counter('comparisons'), op: '≤', formula: '⌊log₂ n⌋ + 1', limit: Math.floor(log2(n(array))) + 1, note: `n = ${n(array)}` }),
  },
  'arrays/prefix-sum': {
    time: 'O(n) to build · O(1) per query', space: 'O(n)',
    run: ({ array }) => ({ label: 'additions', measure: counter('additions'), op: '=', formula: 'n', limit: n(array), note: `n = ${n(array)}; the query itself is one subtraction` }),
  },
  'arrays/sliding-window': {
    time: 'O(n)', space: 'O(1)',
    run: ({ array, k }) => ({ label: 'operations', measure: counter('operations'), op: '=', formula: 'k + 2(n − k)', limit: k + 2 * (n(array) - k), note: `n = ${n(array)}, k = ${k}; re-adding every window would cost k(n − k + 1) = ${k * (n(array) - k + 1)}` }),
  },
  'stack/implementation': perOp(),
  'stack/balanced-parentheses': {
    time: 'O(n)', space: 'O(n)',
    run: ({ text }) => ({ label: 'pushes + pops', measure: (c) => c.pushes + c.pops, op: '≤', formula: 'n', limit: [...text].length, note: `n = ${[...text].length} characters` }),
  },
  'queue/simple-queue': perOp(),
  'queue/circular-queue': perOp(),
  'linked-lists/singly-linked-list': {
    time: 'O(1) at the head · O(n) search, tail insert, delete', space: 'O(n)',
    run: ({ initial, ops }) => {
      const longest = initial.length + ops.filter((o) => o.op.startsWith('insert')).length;
      return { label: 'nodes visited', measure: counter('nodes visited'), op: '≤', formula: 'operations × longest list', limit: ops.length * longest, note: `${ops.length} operations, at most ${longest} nodes` };
    },
  },
  'linked-lists/reversal': {
    time: 'O(n)', space: 'O(1)',
    run: ({ values }) => ({ label: 'links reversed', measure: counter('links reversed'), op: '=', formula: 'n', limit: values.length, note: `n = ${values.length}` }),
  },
  'trees/bst': {
    time: 'O(h) per operation (h = height)', space: 'O(n)',
    run: ({ initial, ops }) => {
      const h = height(buildBst([...initial, ...ops.filter((o) => o.op === 'insert').map((o) => o.arg)]));
      return { label: 'comparisons', measure: counter('comparisons'), op: '≤', formula: 'operations × height', limit: ops.length * h, note: `${ops.length} operations, height ≤ ${h} (a balanced tree of ${initial.length} keys would have height ${Math.ceil(log2(initial.length + 1))})` };
    },
  },
  'trees/tree-traversals': {
    time: 'O(n)', space: 'O(h) recursive · O(w) level order',
    run: ({ values }) => ({ label: 'visits', measure: counter('visits'), op: '=', formula: 'n', limit: new Set(values).size, note: `n = ${new Set(values).size} nodes` }),
  },
  'graphs/bfs': {
    time: 'O(V + E)', space: 'O(V)',
    run: ({ edges }) => ({ label: 'edges checked', measure: counter('edges checked'), op: '≤', formula: '2E', limit: 2 * edges.length, note: `V = ${vertices(edges)}, E = ${edges.length}; each undirected edge is seen from both ends` }),
  },
  'graphs/dfs': {
    time: 'O(V + E)', space: 'O(V)',
    run: ({ edges }) => ({ label: 'edges checked', measure: counter('edges checked'), op: '≤', formula: '2E', limit: 2 * edges.length, note: `V = ${vertices(edges)}, E = ${edges.length}; each undirected edge is seen from both ends` }),
  },
  'dp/fibonacci': {
    time: 'O(n) (naive recursion: O(φⁿ))', space: 'O(n)',
    run: ({ n: k, method }) => (method === 'memo'
      ? { label: 'calls', measure: counter('calls'), op: '=', formula: '2n − 1', limit: Math.max(1, 2 * k - 1), note: `n = ${k}` }
      : { label: 'additions', measure: counter('additions'), op: '=', formula: 'n − 1', limit: Math.max(0, k - 1), note: `n = ${k}` }),
  },
  'dp/knapsack': {
    time: 'O(n·W)', space: 'O(n·W)',
    run: ({ weights, W }) => ({ label: 'cells filled', measure: counter('cells filled'), op: '=', formula: 'n·(W + 1)', limit: weights.length * (W + 1), note: `n = ${weights.length} items, W = ${W}; brute force would try 2ⁿ = ${2 ** weights.length} subsets` }),
  },
  'hashing/hash-tables': {
    time: 'O(1 + α) average · O(n) worst', space: 'O(n + m)',
    run: ({ m, ops }) => {
      const longest = Math.max(1, ...traceChaining(m, ops).map((s) => Math.max(0, ...s.state.buckets.map((c) => c.length))));
      return { label: 'comparisons', measure: counter('comparisons'), op: '≤', formula: 'operations × longest chain', limit: ops.length * longest, note: `${ops.length} operations; the longest chain ever had ${longest} key${longest > 1 ? 's' : ''}` };
    },
  },
  'hashing/collision-handling': {
    time: 'O(1) average at low α · O(n) worst', space: 'O(m)',
    run: ({ m, ops }) => ({ label: 'probes', measure: counter('probes'), op: '≤', formula: 'operations × m', limit: ops.length * m, note: `${ops.length} operations, m = ${m} slots` }),
  },
  'recursion/call-stack': {
    time: 'O(n)', space: 'O(n) stack frames',
    run: ({ n: k, version }) => (version === 'correct'
      ? { label: 'calls', measure: counter('calls'), op: '=', formula: 'max(1, n)', limit: Math.max(1, k), note: `n = ${k}; the stack is at most ${Math.max(1, k)} frames deep` }
      : { label: 'calls', measure: counter('calls'), op: '=', formula: 'stack limit', limit: DEMO_DEPTH_LIMIT, note: 'the calls only stop because the stack runs out' }),
  },
  'recursion/backtracking': {
    time: 'O(2ⁿ) worst case', space: 'O(n)',
    run: ({ array }) => ({ label: 'calls', measure: counter('calls'), op: '≤', formula: '2ⁿ⁺¹ − 1', limit: 2 ** (array.length + 1) - 1, note: `n = ${array.length}; pruning is why the count is usually lower` }),
  },
  'strings/palindrome': {
    time: 'O(n)', space: 'O(1)',
    run: ({ text }) => ({ label: 'comparisons', measure: counter('comparisons'), op: '≤', formula: '⌊n/2⌋', limit: Math.floor([...text].length / 2), note: `n = ${[...text].length} characters` }),
  },
  'strings/frequency-counting': {
    time: 'O(n)', space: 'O(k) — one counter per distinct character',
    run: ({ mode, a, b }) => (mode === 'count'
      ? { label: 'characters read', measure: counter('characters read'), op: '=', formula: 'n', limit: [...a].length, note: `n = ${[...a].length}` }
      : { label: 'characters read', measure: counter('characters read'), op: '≤', formula: 'len(a) + len(b)', limit: [...a].length + [...b].length, note: 'it stops early on a length difference or a negative count' }),
  },
  'heap/min-heap': {
    time: 'O(log n) insert / extractMin · O(1) peek', space: 'O(n)',
    run: ({ ops }) => {
      const n = ops.filter((o) => o.op === 'insert').length;
      const h = Math.ceil(log2(n + 1));
      return { label: 'comparisons', measure: counter('comparisons'), op: '≤', formula: 'operations × 2⌈log₂(n + 1)⌉', limit: ops.length * 2 * h, note: `${ops.length} operations, at most n = ${n} values, so the height is below ${h}` };
    },
  },
  'heap/heapify': {
    time: 'O(n) bottom-up · O(n log n) by insertion', space: 'O(1)',
    run: ({ array, method }) => (method === 'insert'
      ? { label: 'comparisons', measure: counter('comparisons'), op: '≤', formula: 'n·⌊log₂ n⌋', limit: array.length * Math.floor(log2(array.length)), note: `n = ${array.length}` }
      : { label: 'swaps', measure: counter('swaps'), op: '≤', formula: 'n', limit: array.length, note: `n = ${array.length}; comparisons ≤ 2n` }),
  },
};

/** Text for the Visualize tab, e.g. "comparisons = 10 ≤ n(n−1)/2 = 10 (n = 5)". */
export function describeRun(spec, input, lastStep) {
  if (!spec?.run || !lastStep) return null;
  const r = spec.run(input);
  const value = r.measure(lastStep.counters);
  return { ...r, value, holds: r.op === '=' ? value === r.limit : value <= r.limit };
}
