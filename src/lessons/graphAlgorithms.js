import { traceBellmanFord, traceKruskal, traceUnionFind } from '../algorithms/graphAlgorithms';
import { GraphView, UnionFindView } from '../engine/views/StructureViews';
import { directedWeightedEdgesField, edgesField, intField, weightedEdgesField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const pairs = (list) => list.map(([a, b]) => `${a}-${b}`).join(', ');
const wlabel = (edges) => edges.map(([u, v, w]) => `${u}-${v}:${w}`).join(', ');
const dlabel = (edges) => edges.map(([u, v, w]) => `${u}>${v}:${w}`).join(', ');
const nextAt = (lines, minK = 1) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};

// ── Union-find ──────────────────────────────────────────────────────────────
function randomUnions(r, n = 7, m = 5) {
  return Array.from({ length: m }, () => { const a = randInt(r, 0, n - 1); let b = randInt(r, 0, n - 1); if (a === b) b = (a + 1) % n; return [a, b]; });
}
function ufMisconceptions({ next }) {
  const out = [];
  const { a, b, ra, rb } = next.vars;
  if (next.line === 'link') out.push(`${a} and ${b} already have the same root ${ra}: they are in the same set — nothing to do.`);
  if (next.line === 'same') out.push(`Union by rank: rank[${ra}] = 0, rank[${rb}] = 0. Attach root ${a} under ${b} (equal ranks, so rank[${b}] becomes 1).`); // links the elements, not the roots
  return out;
}

export const unionFind = {
  topicId: 'graph-algorithms',
  subtopicId: 'union-find',
  title: 'Union-Find (Disjoint Set Union)',
  summary: 'Keep track of which elements are connected, with near-constant-time union and find using ranks and path compression.',
  content: {
    introduction: `A **disjoint set union (DSU)**, or **union-find**, maintains a collection of non-overlapping sets and supports two operations:

- **find(x)** — which set is x in? Answered by the set’s **representative** (its root);
- **union(a, b)** — merge the sets containing a and b.

Each set is a tree in which every element points to its **parent**; the root points to itself. find follows parent links to the root; union attaches one root under the other.

Two tricks make the trees almost flat:

- **union by rank** — attach the shorter tree under the taller one, so height stays ≤ log₂ n;
- **path compression** — after a find, point every visited element straight at the root.

Together each operation costs **O(α(n))** amortised, where α is the inverse Ackermann function (≤ 4 for any realistic n).`,
    motivation: 'Questions like "are these two computers on the same network?" or "does adding this edge create a cycle?" come up constantly. Union-find answers them in practically constant time and is the engine inside Kruskal’s MST algorithm.',
    realWorld: ['Kruskal’s minimum spanning tree', 'Network connectivity and social-network groups', 'Image segmentation (connected pixel regions)', 'Detecting cycles when adding edges', 'Percolation and grid connectivity simulations'],
    concepts: ['Disjoint sets and representatives', 'Parent array / forest of trees', 'find = walk to the root', 'union = link two roots', 'Union by rank', 'Path compression', 'Inverse Ackermann α(n)'],
    howItWorks: ['Start with parent[i] = i (every element alone).', 'find(x): follow parent until an element is its own parent; that is the root.', 'Path compression: set every element on that path to point directly at the root.', 'union(a, b): find both roots; if equal, they are already together.', 'Otherwise attach the root with the smaller rank under the other (equal ranks: pick one and increase its rank).'],
    complexity: {
      rows: [
        { label: 'find / union (both tricks)', value: 'O(α(n)) amortised', note: 'α(n) ≤ 4 for any n you will ever store.' },
        { label: 'Union by rank only', value: 'O(log n)', note: 'Tree height never exceeds ⌊log₂ n⌋.' },
        { label: 'No tricks', value: 'O(n)', note: 'Trees can degrade into a long chain.' },
        { label: 'Space', value: 'O(n)', note: 'parent and rank arrays.' },
      ],
      properties: ['Online (operations in any order)', 'Cannot split sets', 'Amortised analysis'],
    },
    advantages: ['Nearly constant time per operation', 'Tiny implementation (two arrays)', 'Perfect for incremental connectivity'],
    limitations: ['No efficient "split" or "delete from a set"', 'Answers connectivity, not paths', 'Amortised: a single operation can still be slow (once)'],
    mistakes: [
      { mistake: 'Linking the elements a and b instead of their roots.', fix: 'Always union the ROOTS returned by find, otherwise sets get split apart.' },
      { mistake: 'Comparing parent[a] == parent[b] to test connectivity.', fix: 'Compare find(a) == find(b); parents can differ even in the same set.' },
      { mistake: 'Forgetting union by rank or path compression.', fix: 'Without them a chain of n elements makes find O(n).' },
    ],
  },
  visual: {
    fields: [intField('n', 'Elements (0 … n−1)', { min: 2, max: 8 }), edgesField('unions', 'Unions (pairs to merge)', { maxNodes: 8, maxEdges: 10 }, 'Pairs like 0-1, 2-3 (each is union(a, b))'), intField('qa', 'Query: is', { min: 0, max: 7 }), intField('qb', 'connected to', { min: 0, max: 7 })],
    defaults: { n: 8, unions: [[0, 1], [2, 3], [1, 3], [4, 5], [6, 7], [5, 7], [0, 6]], qa: 2, qb: 4 },
    presets: [
      { label: 'Merge into one set', input: { n: 8, unions: [[0, 1], [2, 3], [1, 3], [4, 5], [6, 7], [5, 7], [0, 6]], qa: 2, qb: 4 } },
      { label: 'Path compression in action', input: { n: 5, unions: [[0, 1], [2, 3], [0, 2], [4, 3]], qa: 1, qb: 4 } },
      { label: 'Two separate groups', input: { n: 6, unions: [[0, 1], [1, 2], [3, 4]], qa: 0, qb: 4 } },
      { label: 'Union of the same set', input: { n: 4, unions: [[0, 1], [1, 2], [0, 2]], qa: 0, qb: 2 } },
    ],
    random: () => ({ n: 7, unions: randomUnions(Math.random), qa: 0, qb: 6 }),
    validate: ({ n, unions, qa, qb }) => (unions.some(([a, b]) => a >= n || b >= n) || qa >= n || qb >= n ? `Use elements 0 to ${n - 1}.` : null),
    trace: ({ n, unions, qa, qb }) => traceUnionFind(n, unions, [qa, qb]),
    View: UnionFindView,
    legend: [{ mark: 'compare', label: 'Visited by find' }, { mark: 'found', label: 'Root' }, { mark: 'active', label: 'Re-linked' }],
  },
  code: {
    pseudo: `parent[i] ← i, rank[i] ← 0 for all i                 //@init
function find(x)
  r ← x; while parent[r] ≠ r do r ← parent[r]          //@find
  point every node on the path straight at r           //@compress
  return r
function union(a, b)
  ra ← find(a); rb ← find(b)
  if ra = rb then return                               //@same
  attach the lower-rank root under the other; equal ranks: rank+1   //@link
connected(x, y) = find(x) = find(y)                    //@done`,
    python: `class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.rank = [0] * n                            #@init

    def find(self, x):
        root = x
        while self.parent[root] != root:
            root = self.parent[root]                   #@find
        while self.parent[x] != root:
            self.parent[x], x = root, self.parent[x]   #@compress
        return root

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False                               #@same
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1                         #@link
        return True


d = DSU(8)
for a, b in [(0, 1), (2, 3), (1, 3), (4, 5), (6, 7), (5, 7), (0, 6)]:
    d.union(a, b)
print(d.find(2) == d.find(4))                          #@done`,
    cpp: `#include <iostream>
#include <numeric>
#include <utility>
#include <vector>
using namespace std;

struct DSU {
    vector<int> parent, rnk;
    DSU(int n) : parent(n), rnk(n, 0) { iota(parent.begin(), parent.end(), 0); }   //@init
    int find(int x) {
        int root = x;
        while (parent[root] != root) root = parent[root];             //@find
        while (parent[x] != root) { int next = parent[x]; parent[x] = root; x = next; }   //@compress
        return root;
    }
    bool unite(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false;                                   //@same
        if (rnk[ra] < rnk[rb]) swap(ra, rb);
        parent[rb] = ra;
        if (rnk[ra] == rnk[rb]) rnk[ra]++;                            //@link
        return true;
    }
};

int main() {
    DSU d(8);
    for (auto [a, b] : vector<pair<int, int>>{{0, 1}, {2, 3}, {1, 3}, {4, 5}, {6, 7}, {5, 7}, {0, 6}}) d.unite(a, b);
    cout << boolalpha << (d.find(2) == d.find(4)) << endl;           //@done
}`,
    java: `public class UnionFind {
    int[] parent, rank;

    UnionFind(int n) {
        parent = new int[n];
        rank = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;                    //@init
    }

    int find(int x) {
        int root = x;
        while (parent[root] != root) root = parent[root];             //@find
        while (parent[x] != root) { int next = parent[x]; parent[x] = root; x = next; }   //@compress
        return root;
    }

    boolean union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false;                                   //@same
        if (rank[ra] < rank[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        if (rank[ra] == rank[rb]) rank[ra]++;                         //@link
        return true;
    }

    public static void main(String[] args) {
        UnionFind d = new UnionFind(8);
        int[][] unions = {{0, 1}, {2, 3}, {1, 3}, {4, 5}, {6, 7}, {5, 7}, {0, 6}};
        for (int[] u : unions) d.union(u[0], u[1]);
        System.out.println(d.find(2) == d.find(4));                    //@done
    }
}`,
  },
  lineNotes: {
    init: 'Each element is its own set and its own root.',
    find: 'Walk up parent links; the element that points to itself is the set’s representative.',
    compress: 'Shortcut the path: everything visited now points directly at the root.',
    same: 'Both have the same root, so they are already in one set.',
    link: 'Attach the shorter tree under the taller one so trees stay shallow.',
    done: 'Two elements are connected exactly when their roots are equal.',
  },
  predict: { misconceptions: ufMisconceptions },
  practice: (rng) => [
    { id: 'uf-mcq-1', type: 'mcq', prompt: 'How do you test whether a and b are in the same set?', options: ['parent[a] == parent[b]', 'find(a) == find(b)', 'rank[a] == rank[b]', 'a == b'], answer: 1, explanation: 'Only the roots are canonical; two elements of one set can have different parents.', hint: 'What identifies a set?' },
    { id: 'uf-mcq-2', type: 'mcq', prompt: 'With union by rank (and no path compression), the height of any tree is at most…', options: ['1', '⌊log₂ n⌋', '√n', 'n − 1'], answer: 1, explanation: 'A root’s rank only grows when two equal ranks merge, which at least doubles the size: rank r needs ≥ 2ʳ elements.', hint: 'How many elements does a tree of rank r contain at least?' },
    { id: 'uf-mcq-3', type: 'mcq', prompt: 'Unions 0-1, 2-3, 1-3, 4-5 on elements 0…5. How many sets remain?', options: ['1', '2', '3', '4'], answer: 1, explanation: '{0, 1, 2, 3} and {4, 5}.', hint: 'Merge step by step.', check: () => traceUnionFind(6, [[0, 1], [2, 3], [1, 3], [4, 5]], null).at(-1).vars.sets === 2 },
    traceState({
      id: 'uf-trace-1', trace: (i) => traceUnionFind(i.n, i.unions, null), input: { n: 6, unions: [[0, 1], [2, 3], [1, 3], [4, 5]] }, rng,
      randomInput: (r) => ({ n: 6, unions: randomUnions(r, 6, 4) }),
      pick: (s) => s.at(-1), select: (s) => s.state.parent,
      prompt: (i) => `Elements 0…${i.n - 1}, unions ${pairs(i.unions)} with union by rank (on a tie the first root stays the root) and path compression. Type the final parent array parent[0], parent[1], ….`,
      explanation: (i) => `parent = ${traceUnionFind(i.n, i.unions, null).at(-1).state.parent.join(', ')}.`,
      hint: 'For each union: find both roots (compressing paths), then attach the lower-rank root under the other.',
    }),
    predictNext({
      id: 'uf-next-1', trace: (i) => traceUnionFind(i.n, i.unions, null), input: { n: 5, unions: [[0, 1], [1, 2], [0, 2], [3, 4]] }, rng,
      randomInput: (r) => ({ n: 6, unions: randomUnions(r, 6, 5) }),
      inputLabel: (i) => `elements 0…${i.n - 1}, unions ${pairs(i.unions)}`,
      stateLabel: (cur) => `parent: ${cur.state.parent.join(', ')}.`,
      pickIndex: nextAt(['link', 'same'], 2),
      misconceptions: ufMisconceptions,
    }),
    { id: 'uf-err-1', type: 'find-error', prompt: 'This union sometimes splits a set apart instead of merging. Which line is wrong?', code: `def union(a, b):
    ra, rb = find(a), find(b)
    if ra == rb:
        return
    parent[a] = rb`, options: ['ra, rb = find(a), find(b)', 'if ra == rb:', 'return', 'parent[a] = rb'], answer: 3, explanation: 'Re-pointing the element a detaches it from its old tree. Link the roots: parent[ra] = rb (by rank).', hint: 'What should be attached — an element or a root?' },
  ],
};

// ── Kruskal ─────────────────────────────────────────────────────────────────
function randomWeighted(r, n = 6) {
  const edges = [];
  for (let v = 1; v < n; v++) edges.push([randInt(r, 0, v - 1), v, randInt(r, 1, 12)]);
  for (let k = 0; k < 4; k++) {
    const u = randInt(r, 0, n - 1); const v = randInt(r, 0, n - 1);
    if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([Math.min(u, v), Math.max(u, v), randInt(r, 1, 12)]);
  }
  return edges;
}
function kruskalMisconceptions({ next }) {
  const { u, v, w } = next.vars;
  const out = [];
  if (next.line === 'skip') out.push(`Edge ${u}-${v} (${w}): different sets — take it (cheapest edge joining two components) and merge the sets. MST weight ${w}.`);
  if (next.line === 'take') out.push(`Edge ${u}-${v} (${w}): ${u} and ${v} are already in the same set — adding it would close a cycle. Skip.`);
  return out;
}

export const kruskal = {
  topicId: 'graph-algorithms',
  subtopicId: 'kruskals-mst',
  title: 'Kruskal’s Minimum Spanning Tree',
  summary: 'Connect every vertex as cheaply as possible by taking edges in order of weight and skipping any that would form a cycle.',
  content: {
    introduction: `A **spanning tree** of a connected, undirected graph uses V − 1 edges to connect all V vertices with no cycle. A **minimum spanning tree (MST)** is a spanning tree with the smallest total edge weight.

**Kruskal’s algorithm** is greedy:

1. sort all edges by weight;
2. go through them from cheapest to most expensive;
3. **take** an edge if its endpoints are in **different components** (it cannot form a cycle), otherwise **skip** it;
4. stop after V − 1 edges.

"Different components?" is exactly what **union-find** answers: find(u) ≠ find(v), and taking the edge does union(u, v).

Why is it correct? The **cut property**: the cheapest edge crossing any cut between two groups of vertices belongs to some MST — and each edge Kruskal takes is the cheapest edge joining its two components.`,
    motivation: 'Laying cable, pipes or roads to connect every location as cheaply as possible is an MST problem. Kruskal’s algorithm shows how greedy choice plus the right data structure (union-find) gives an optimal answer in O(E log E).',
    realWorld: ['Designing networks: cables, pipes, roads, power lines', 'Clustering (stop before the last k − 1 edges)', 'Approximate travelling-salesman tours', 'Image segmentation', 'Circuit design (connecting pins with minimum wire)'],
    concepts: ['Spanning tree and MST', 'Greedy choice by weight', 'Cycle check with union-find', 'Cut property (why it is optimal)', 'Spanning forest for disconnected graphs', 'O(E log E)'],
    howItWorks: ['Sort the edges by weight.', 'Put every vertex in its own set.', 'For each edge (u, v): if find(u) ≠ find(v), add it to the tree and union(u, v); otherwise skip it.', 'Stop when V − 1 edges are taken (or the edges run out: the graph is disconnected).'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(E log E)', note: 'Dominated by sorting; the union-find work is O(E α(V)).' },
        { label: 'Space', value: 'O(V + E)', note: 'Sorted edge list and union-find arrays.' },
        { label: 'Edges taken', value: 'V − 1', note: 'One fewer than the number of vertices (if connected).' },
      ],
      properties: ['Greedy', 'Provably optimal (cut property)', 'Works edge by edge — good for sparse graphs'],
    },
    advantages: ['Simple once union-find is available', 'Efficient for sparse graphs', 'Naturally handles disconnected graphs (gives a minimum spanning forest)'],
    limitations: ['Needs all edges up front (sorted)', 'For dense graphs Prim’s algorithm with an array can be faster (O(V²))', 'Undirected graphs only'],
    mistakes: [
      { mistake: 'Checking for cycles with "both endpoints already visited".', fix: 'Two visited vertices may be in different components; use find(u) ≠ find(v).' },
      { mistake: 'Taking the cheapest edge from each vertex.', fix: 'That can create cycles and miss the optimum; process all edges in global weight order.' },
      { mistake: 'Expecting V − 1 edges from a disconnected graph.', fix: 'Then the result is a spanning forest with fewer edges.' },
    ],
  },
  visual: {
    fields: [weightedEdgesField('edges', 'Weighted edges', { maxNodes: 8, maxEdges: 14, maxWeight: 99 })],
    defaults: { edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2], [4, 5, 6], [3, 5, 7]] },
    presets: [
      { label: 'Six cities', input: { edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2], [4, 5, 6], [3, 5, 7]] } },
      { label: 'Equal weights', input: { edges: [[0, 1, 1], [1, 2, 1], [2, 0, 1], [2, 3, 1]] } },
      { label: 'Disconnected: spanning forest', input: { edges: [[0, 1, 2], [1, 2, 3], [3, 4, 1]] } },
      { label: 'Heavy shortcut is skipped', input: { edges: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 3, 9]] } },
    ],
    random: () => ({ edges: randomWeighted(Math.random) }),
    trace: ({ edges }) => traceKruskal(edges),
    View: GraphView,
    legend: [{ mark: 'found', label: 'Edge taken' }, { mark: 'compare', label: 'Would form a cycle' }, { mark: 'visited', label: 'In the tree' }],
  },
  code: {
    pseudo: `function kruskal(V, edges)
  sort edges by weight; make each vertex its own set   //@sort
  T ← []
  for each edge (u, v, w) in order do
    if find(u) ≠ find(v) then
      add (u, v, w) to T; union(u, v)                  //@take
    else skip (it would close a cycle)                  //@skip
    if |T| = V − 1 then stop
  return T                                             //@done`,
    python: `def kruskal(n, edges):
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    tree, total = [], 0
    for u, v, w in sorted(edges, key=lambda e: e[2]):  #@sort
        ru, rv = find(u), find(v)
        if ru != rv:
            parent[ru] = rv
            tree.append((u, v, w))
            total += w                                 #@take
        else:
            pass  # would close a cycle                #@skip
    return total, tree                                 #@done


print(kruskal(6, [(0, 1, 4), (0, 2, 3), (1, 2, 1), (1, 3, 2), (2, 3, 4), (3, 4, 2), (4, 5, 6), (3, 5, 7)]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <numeric>
#include <vector>
using namespace std;

struct Edge { int u, v, w; };
vector<int> parent;
int find(int x) { while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; }

int kruskal(int n, vector<Edge> edges) {
    parent.resize(n);
    iota(parent.begin(), parent.end(), 0);
    sort(edges.begin(), edges.end(), [](const Edge& a, const Edge& b) { return a.w < b.w; });   //@sort
    int total = 0;
    for (auto [u, v, w] : edges) {
        int ru = find(u), rv = find(v);
        if (ru != rv) { parent[ru] = rv; total += w; }              //@take
        else { /* would close a cycle */ }                          //@skip
    }
    return total;                                                   //@done
}

int main() {
    cout << kruskal(6, {{0, 1, 4}, {0, 2, 3}, {1, 2, 1}, {1, 3, 2}, {2, 3, 4}, {3, 4, 2}, {4, 5, 6}, {3, 5, 7}}) << endl;
}`,
    java: `import java.util.*;

public class Kruskal {
    static int[] parent;
    static int find(int x) { while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; }

    static int kruskal(int n, int[][] edges) {
        parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        int[][] sorted = edges.clone();
        Arrays.sort(sorted, Comparator.comparingInt(e -> e[2]));        //@sort
        int total = 0;
        for (int[] e : sorted) {
            int ru = find(e[0]), rv = find(e[1]);
            if (ru != rv) { parent[ru] = rv; total += e[2]; }           //@take
            else { /* would close a cycle */ }                          //@skip
        }
        return total;                                                   //@done
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1, 4}, {0, 2, 3}, {1, 2, 1}, {1, 3, 2}, {2, 3, 4}, {3, 4, 2}, {4, 5, 6}, {3, 5, 7}};
        System.out.println(kruskal(6, edges));
    }
}`,
  },
  lineNotes: {
    sort: 'Cheapest edges first: the greedy order.',
    take: 'The endpoints are in different components, so this edge cannot close a cycle — it is the cheapest way to join them.',
    skip: 'Both endpoints are already connected; this edge would only add a cycle.',
    done: 'V − 1 edges connect everything with the minimum total weight.',
  },
  predict: { misconceptions: kruskalMisconceptions },
  practice: (rng) => [
    { id: 'kr-mcq-1', type: 'mcq', prompt: 'How many edges does a spanning tree of a connected graph with V vertices have?', options: ['V', 'V − 1', 'E', 'V + 1'], answer: 1, explanation: 'A tree on V vertices always has exactly V − 1 edges.', hint: 'Think of a path through all vertices.' },
    { id: 'kr-mcq-2', type: 'mcq', prompt: 'Kruskal considers edge u–v. When must it be skipped?', options: ['If u or v is already in the tree', 'If find(u) = find(v)', 'If its weight is larger than the previous edge', 'Never'], answer: 1, explanation: 'Only when u and v are already connected — then the edge would close a cycle. Two tree vertices in different components can still be joined.', hint: 'What does union-find tell you?' },
    { id: 'kr-mcq-3', type: 'mcq', prompt: 'Edges 0-1:4, 0-2:3, 1-2:1, 1-3:2, 2-3:4, 3-4:2, 4-5:6, 3-5:7. What is the MST weight?', options: ['12', '14', '15', '18'], answer: 1, explanation: 'Take 1-2 (1), 1-3 (2), 3-4 (2), 0-2 (3), 4-5 (6): total 14.', hint: 'Run the default example.', check: () => traceKruskal([[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2], [4, 5, 6], [3, 5, 7]]).at(-1).vars.total === 14 },
    traceState({
      id: 'kr-trace-1', trace: (i) => traceKruskal(i.edges), input: { edges: [[0, 1, 5], [1, 2, 1], [0, 2, 2], [2, 3, 3], [1, 3, 4]] }, rng,
      randomInput: (r) => ({ edges: randomWeighted(r, 5) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.total],
      prompt: (i) => `Edges ${wlabel(i.edges)}. What is the total weight of the minimum spanning tree?`,
      explanation: (i) => `MST weight ${traceKruskal(i.edges).at(-1).vars.total}.`,
      hint: 'Sort by weight; take each edge that joins two different components.',
    }),
    predictNext({
      id: 'kr-next-1', trace: (i) => traceKruskal(i.edges), input: { edges: [[0, 1, 1], [1, 2, 2], [0, 2, 3], [2, 3, 4], [1, 3, 5]] }, rng,
      randomInput: (r) => ({ edges: randomWeighted(r, 5) }),
      inputLabel: (i) => `edges ${wlabel(i.edges)}`,
      stateLabel: (cur) => `MST so far: ${cur.state.lists[1].items.join(', ') || 'none'}.`,
      pickIndex: nextAt(['take', 'skip'], 2),
      misconceptions: kruskalMisconceptions,
    }),
    { id: 'kr-err-1', type: 'find-error', prompt: 'This Kruskal sometimes rejects an edge that belongs to the MST. Which line is wrong?', code: `for u, v, w in sorted(edges, key=lambda e: e[2]):
    if u in used and v in used:
        continue
    used.add(u); used.add(v)
    tree.append((u, v, w))`, options: ['for u, v, w in sorted(edges, key=lambda e: e[2]):', 'if u in used and v in used:', 'used.add(u); used.add(v)', 'tree.append((u, v, w))'], answer: 1, explanation: 'Both endpoints can be in the tree yet in different components. Use union-find: skip only if find(u) == find(v).', hint: 'Can two already-used vertices still need joining?' },
  ],
};

// ── Bellman–Ford ────────────────────────────────────────────────────────────
function randomDirected(r, n = 5) {
  const edges = [];
  for (let v = 1; v < n; v++) edges.push([randInt(r, 0, v - 1), v, randInt(r, -2, 9)]);
  for (let k = 0; k < 3; k++) {
    const u = randInt(r, 0, n - 1); const v = randInt(r, 0, n - 1);
    if (u !== v && v !== 0 && !edges.some(([a, b]) => a === u && b === v)) edges.push([u, v, randInt(r, 1, 9)]);
  }
  return edges;
}
function bfMisconceptions({ next }) {
  const out = [];
  if (next.line === 'relax') out.push(`End of round ${next.vars.round}: nothing changed — the distances are final (stop early).`); // gives up too early
  if (next.line === 'round') {
    const { round, changed } = next.vars;
    out.push(changed ? `End of round ${round}: nothing changed — the distances are final (stop early).` : `End of round ${round}: some distance improved, so continue.`);
  }
  return out;
}

export const bellmanFord = {
  topicId: 'graph-algorithms',
  subtopicId: 'bellman-ford',
  title: 'Bellman–Ford Shortest Paths',
  summary: 'Shortest paths that allow negative edge weights — and detect negative cycles — by relaxing every edge V − 1 times.',
  content: {
    introduction: `**Bellman–Ford** finds the shortest distance from one vertex to all others in a **directed** graph whose edges may have **negative weights**.

The idea is to **relax every edge repeatedly**: for an edge u→v with weight w, if dist[u] + w < dist[v], improve dist[v]. A shortest path uses at most V − 1 edges, and after round k every shortest path with at most k edges is found — so **V − 1 rounds** are enough.

Then one more pass: if any edge can **still** improve a distance, there is a **negative cycle** reachable from the start (going around it lowers the cost forever), and shortest paths are undefined.

Dijkstra is faster but cannot handle negative weights, because it settles vertices too early.`,
    motivation: 'Costs are sometimes negative: currency exchange (arbitrage), rewards in routing, or time gains. Bellman–Ford is the standard algorithm that both handles them and warns when a negative cycle makes "shortest" meaningless.',
    realWorld: ['Distance-vector routing protocols (RIP)', 'Currency arbitrage detection (negative cycle on −log rates)', 'Graphs with penalties and rewards', 'Difference constraints / scheduling', 'Johnson’s algorithm (reweighting for all-pairs paths)'],
    concepts: ['Edge relaxation', 'V − 1 rounds (path length bound)', 'Negative edge weights', 'Negative cycles', 'Early stopping when nothing changes', 'Why Dijkstra fails with negative edges'],
    howItWorks: ['dist[start] = 0, every other dist = ∞.', 'Repeat V − 1 times: for every edge u→v with weight w, if dist[u] + w < dist[v], set dist[v] = dist[u] + w.', 'Stop early if a whole round changes nothing.', 'Finally check every edge once more: any improvement means a negative cycle.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V · E)', note: 'Up to V − 1 rounds over all E edges (often fewer with early stopping).' },
        { label: 'Space', value: 'O(V)', note: 'dist and prev arrays.' },
        { label: 'Negative-cycle check', value: 'O(E)', note: 'One extra pass.' },
      ],
      properties: ['Handles negative weights', 'Detects negative cycles', 'Slower than Dijkstra'],
    },
    advantages: ['Works with negative edge weights', 'Detects negative cycles', 'Simple: no priority queue'],
    limitations: ['O(V·E) is slow for large graphs', 'Shortest paths do not exist when a negative cycle is reachable', 'Undirected negative edges form a negative cycle by themselves'],
    mistakes: [
      { mistake: 'Running only one pass over the edges.', fix: 'Improvements must propagate along paths; up to V − 1 rounds are needed.' },
      { mistake: 'Relaxing from a vertex whose distance is still ∞.', fix: 'Skip edges whose start is unreachable (∞ + w is not a real distance).' },
      { mistake: 'Using Dijkstra when some weights are negative.', fix: 'Dijkstra can settle a vertex before a cheaper path through a negative edge is seen.' },
    ],
  },
  visual: {
    fields: [directedWeightedEdgesField('edges', 'Directed weighted edges', { maxNodes: 8, maxEdges: 14 }), intField('start', 'Start vertex', { min: 0, max: 7 })],
    defaults: { edges: [[0, 1, 6], [0, 2, 7], [1, 2, 8], [1, 3, 5], [1, 4, -4], [2, 3, -3], [2, 4, 9], [3, 1, -2], [4, 3, 7]], start: 0 },
    presets: [
      { label: 'Negative edges, no negative cycle', input: { edges: [[0, 1, 6], [0, 2, 7], [1, 2, 8], [1, 3, 5], [1, 4, -4], [2, 3, -3], [2, 4, 9], [3, 1, -2], [4, 3, 7]], start: 0 } },
      { label: 'Negative cycle 1→2→3→1', input: { edges: [[0, 1, 1], [1, 2, 2], [2, 3, -2], [3, 1, -1]], start: 0 } },
      { label: 'Where Dijkstra fails', input: { edges: [[0, 1, 2], [0, 2, 5], [2, 1, -4]], start: 0 } },
      { label: 'All positive (stops early)', input: { edges: [[0, 1, 1], [1, 2, 1], [2, 3, 1]], start: 0 } },
    ],
    random: () => ({ edges: randomDirected(Math.random), start: 0 }),
    validate: ({ edges, start }) => (edges.some(([u, v]) => u === start || v === start) ? null : `Vertex ${start} has no edges — pick a start vertex that appears in the graph.`),
    trace: ({ edges, start }) => traceBellmanFord(edges, start),
    View: GraphView,
    legend: [{ mark: 'active', label: 'Just improved' }, { mark: 'visited', label: 'Reached' }, { mark: 'compare', label: 'Negative cycle edge' }],
  },
  code: {
    pseudo: `function bellmanFord(V, edges, s)
  dist[v] ← ∞ for all v; dist[s] ← 0                  //@init
  repeat V − 1 times
    for each edge (u, v, w) do
      if dist[u] + w < dist[v] then dist[v] ← dist[u] + w   //@relax
    if nothing changed in this round then stop          //@round
  for each edge (u, v, w) do
    if dist[u] + w < dist[v] then report negative cycle //@negative-cycle
  return dist                                          //@done`,
    python: `import math


def bellman_ford(n, edges, start):
    dist = [math.inf] * n
    dist[start] = 0                                    #@init
    for _ in range(n - 1):
        changed = False
        for u, v, w in edges:
            if dist[u] != math.inf and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w                  #@relax
                changed = True
        if not changed:
            break                                      #@round
    for u, v, w in edges:
        if dist[u] != math.inf and dist[u] + w < dist[v]:
            return None                                #@negative-cycle
    return dist                                        #@done


print(bellman_ford(5, [(0, 1, 6), (0, 2, 7), (1, 2, 8), (1, 3, 5), (1, 4, -4),
                       (2, 3, -3), (2, 4, 9), (3, 1, -2), (4, 3, 7)], 0))`,
    cpp: `#include <climits>
#include <iostream>
#include <vector>
using namespace std;

struct Edge { int u, v, w; };

vector<long long> bellmanFord(int n, const vector<Edge>& edges, int start, bool& negCycle) {
    vector<long long> dist(n, LLONG_MAX);
    dist[start] = 0;                                                  //@init
    for (int round = 0; round < n - 1; round++) {
        bool changed = false;
        for (auto [u, v, w] : edges)
            if (dist[u] != LLONG_MAX && dist[u] + w < dist[v]) { dist[v] = dist[u] + w; changed = true; }   //@relax
        if (!changed) break;                                          //@round
    }
    negCycle = false;
    for (auto [u, v, w] : edges)
        if (dist[u] != LLONG_MAX && dist[u] + w < dist[v]) negCycle = true;   //@negative-cycle
    return dist;                                                      //@done
}

int main() {
    bool neg;
    auto d = bellmanFord(5, {{0, 1, 6}, {0, 2, 7}, {1, 2, 8}, {1, 3, 5}, {1, 4, -4}, {2, 3, -3}, {2, 4, 9}, {3, 1, -2}, {4, 3, 7}}, 0, neg);
    for (long long x : d) cout << x << " ";
    cout << (neg ? "negative cycle" : "ok") << endl;
}`,
    java: `import java.util.*;

public class BellmanFord {
    static long[] bellmanFord(int n, int[][] edges, int start) {
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[start] = 0;                                                  //@init
        for (int round = 0; round < n - 1; round++) {
            boolean changed = false;
            for (int[] e : edges)
                if (dist[e[0]] != Long.MAX_VALUE && dist[e[0]] + e[2] < dist[e[1]]) { dist[e[1]] = dist[e[0]] + e[2]; changed = true; }   //@relax
            if (!changed) break;                                          //@round
        }
        for (int[] e : edges)
            if (dist[e[0]] != Long.MAX_VALUE && dist[e[0]] + e[2] < dist[e[1]]) return null;   //@negative-cycle
        return dist;                                                      //@done
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1, 6}, {0, 2, 7}, {1, 2, 8}, {1, 3, 5}, {1, 4, -4}, {2, 3, -3}, {2, 4, 9}, {3, 1, -2}, {4, 3, 7}};
        System.out.println(Arrays.toString(bellmanFord(5, edges, 0)));
    }
}`,
  },
  lineNotes: {
    init: 'Only the start has a known distance.',
    relax: 'A cheaper route to v through u was found.',
    round: 'After a full round with no change, no later round can change anything either.',
    'negative-cycle': 'An improvement after V − 1 rounds is only possible with a negative cycle.',
    done: 'No edge can improve any distance: these are the shortest distances.',
  },
  predict: { misconceptions: bfMisconceptions },
  practice: (rng) => [
    { id: 'bf-mcq-1', type: 'mcq', prompt: 'Why are V − 1 rounds enough (when there is no negative cycle)?', options: ['Because each round settles one vertex', 'A shortest path has at most V − 1 edges, and round k finds all shortest paths with ≤ k edges', 'Because Dijkstra needs V − 1 steps too', 'They are not — V² rounds are needed'], answer: 1, explanation: 'Without negative cycles a shortest path never repeats a vertex, so it has at most V − 1 edges.', hint: 'How many edges can a simple path have?' },
    { id: 'bf-mcq-2', type: 'mcq', prompt: 'Edges 0→1:2, 0→2:5, 2→1:−4, start 0. What is the shortest distance to 1?', options: ['2', '1', '−4', '5'], answer: 1, explanation: '0→2→1 costs 5 − 4 = 1, cheaper than the direct 2. Dijkstra would settle 1 at distance 2 too early.', hint: 'Run the "Where Dijkstra fails" preset.', check: () => traceBellmanFord([[0, 1, 2], [0, 2, 5], [2, 1, -4]], 0).at(-1).vars.dist[1] === 1 },
    { id: 'bf-mcq-3', type: 'mcq', prompt: 'What does an improvement in the extra (V-th) pass mean?', options: ['The algorithm needs more rounds', 'A negative cycle is reachable from the start', 'A vertex is unreachable', 'The graph is undirected'], answer: 1, explanation: 'Without a reachable negative cycle all distances are final after V − 1 rounds.', hint: 'When could distances keep decreasing forever?' },
    traceState({
      id: 'bf-trace-1', trace: (i) => traceBellmanFord(i.edges, 0), input: { edges: [[0, 1, 4], [0, 2, 5], [2, 1, -3], [1, 3, 2]] }, rng,
      randomInput: (r) => ({ edges: randomDirected(r, 4) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.dist,
      prompt: (i) => `Directed edges ${dlabel(i.edges)}, start 0. Type the shortest distances dist[0], dist[1], …`,
      explanation: (i) => `dist = ${traceBellmanFord(i.edges, 0).at(-1).vars.dist.join(', ')}.`,
      hint: 'Relax every edge, round after round, until nothing changes.',
    }),
    predictNext({
      id: 'bf-next-1', trace: (i) => traceBellmanFord(i.edges, 0), input: { edges: [[0, 1, 6], [0, 2, 7], [1, 3, 5], [2, 3, -3], [3, 1, -2]] }, rng,
      randomInput: (r) => ({ edges: randomDirected(r, 5) }),
      inputLabel: (i) => `edges ${dlabel(i.edges)}, start 0`,
      stateLabel: (cur) => `dist: ${cur.state.lists[0].items.join(', ')}.`,
      pickIndex: nextAt(['round'], 2),
      misconceptions: bfMisconceptions,
    }),
    { id: 'bf-err-1', type: 'find-error', prompt: 'This Bellman–Ford returns wrong distances on longer paths. Which line is wrong?', code: `dist = [INF] * n
dist[start] = 0
for u, v, w in edges:
    if dist[u] + w < dist[v]:
        dist[v] = dist[u] + w`, options: ['dist = [INF] * n', 'dist[start] = 0', 'for u, v, w in edges:  (a single pass)', 'dist[v] = dist[u] + w'], answer: 2, explanation: 'One pass only propagates improvements along edges in list order. Repeat the pass V − 1 times (or until nothing changes).', hint: 'How many rounds are needed?' },
  ],
};

export default [unionFind, kruskal, bellmanFord];
