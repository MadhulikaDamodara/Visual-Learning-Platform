import { rootTree, traceAvl, traceHld, traceLca, traceRedBlack, traceSparseTable } from '../algorithms/advancedTrees';
import { BstView, DPView, TreeView } from '../engine/views/StructureViews';
import { edgesField, intField, listField } from '../engine/fields';
import { randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const list = (a) => `[${a.join(', ')}]`;
const elabel = (edges) => edges.map(([u, v]) => `${u}-${v}`).join(', ');
const randomTreeEdges = (r, n) => Array.from({ length: n - 1 }, (_, k) => [randInt(r, 0, k), k + 1]);
const validateTree = ({ n, edges }) => {
  if (edges.length !== n - 1) return `A tree on ${n} nodes has exactly ${n - 1} edges (you gave ${edges.length}).`;
  if (edges.some(([u, v]) => u >= n || v >= n)) return `Use nodes 0 to ${n - 1}.`;
  return rootTree(n, edges).connected ? null : 'These edges do not connect all nodes into one tree.';
};
const SAMPLE = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [3, 6], [3, 7], [5, 8], [7, 9]];

// ── LCA (binary lifting) ────────────────────────────────────────────────────
function lcaMisconceptions({ cur, next }) {
  const parent = cur.state.parent;
  if (next.line === 'lift' && next.vars.j > 0) {
    const { j, from } = next.vars;
    return [`Bit ${j} of the difference is set: jump ${2 ** j} up, ${from} → ${parent[from]}.`];   // jumps one level instead of 2^j
  }
  if (next.line === 'jump-both' && next.vars.j > 0) {
    const fu = cur.vars.u; const fv = cur.vars.v;
    if (fu !== undefined && parent[fu] !== -1 && parent[fv] !== -1 && parent[fu] !== parent[fv]) return [`up[${next.vars.j}]: ${fu} → ${parent[fu]} and ${fv} → ${parent[fv]} differ, so the LCA is still above — jump both ${2 ** next.vars.j} up.`];
  }
  return [];
}

export const lca = {
  topicId: 'trees',
  subtopicId: 'lca',
  title: 'Lowest Common Ancestor (Binary Lifting)',
  summary: 'Precompute each node’s 2^j-th ancestors; then any LCA (or k-th ancestor) query climbs in O(log n) jumps instead of one level at a time.',
  content: {
    introduction: `In a rooted tree, the **lowest common ancestor** LCA(u, v) is the deepest node that is an ancestor of both u and v (a node counts as its own ancestor). It answers questions such as "where do these two paths meet?", and the distance between u and v is depth(u) + depth(v) − 2·depth(LCA).

Climbing one parent at a time costs O(depth) per query. **Binary lifting** precomputes a jump table:

**up[0][v] = parent(v)**, and **up[j][v] = up[j − 1][ up[j − 1][v] ]** — two jumps of 2^(j−1) make one jump of 2^j.

A query then works in two phases:

1. **Equalise depths**: lift the deeper node by the depth difference, one jump per set bit of the difference (any k-th ancestor query works the same way).
2. **Lift both together**: for j from large to small, jump both nodes if up[j][u] ≠ up[j][v] — that jump stays below the LCA. Afterwards u and v are children of the LCA.

Table: O(n log n) time and space; each query: **O(log n)**.`,
    motivation: 'LCA queries appear in network routing, version control (the merge base of two branches is an LCA in the commit graph), taxonomy and file-system paths, and as a building block for distances on trees. Binary lifting is also the general trick for "jump k steps" in any function graph.',
    realWorld: ['git merge-base: the common ancestor of two commits', 'Distances between nodes of a tree (routing, phylogenetic trees)', 'Taxonomies: the most specific common category', 'k-th ancestor queries in hierarchies', 'Competitive programming: tree path queries'],
    concepts: ['Rooted tree, depth, ancestor', 'Jump table up[j][v]', 'Doubling: up[j] from up[j − 1]', 'Equalising depths by the bits of the difference', 'Jumping both while the targets differ', 'O(n log n) preprocessing, O(log n) per query'],
    howItWorks: ['Root the tree, compute depths (BFS/DFS).', 'Fill up[0] with parents, then each row from the previous one.', 'Lift the deeper node by the depth difference.', 'If equal, done; otherwise for j high → low jump both when up[j][u] ≠ up[j][v]; the answer is parent(u).'],
    complexity: {
      rows: [
        { label: 'Preprocessing', value: 'O(n log n)', note: 'log n rows of n entries.' },
        { label: 'Query', value: 'O(log n)', note: 'At most 2 log n jumps.' },
        { label: 'Naive climbing', value: 'O(depth) per query', note: 'O(n) on a path-shaped tree.' },
        { label: 'Space', value: 'O(n log n)', note: 'The jump table.' },
      ],
      properties: ['Works for k-th ancestor too', 'Online queries', 'Euler tour + sparse table gives O(1) queries (see Euler Tour Technique / Sparse Table)'],
    },
    advantages: ['Simple and general (k-th ancestor, path queries)', 'Fast queries', 'Online: no need to know queries in advance'],
    limitations: ['O(n log n) memory', 'Static trees: changes need rebuilding', 'O(1)-query methods exist (Euler tour + RMQ)'],
    mistakes: [
      { mistake: 'Jumping both nodes before their depths are equal.', fix: 'First lift the deeper node by exactly the depth difference.' },
      { mistake: 'Jumping when up[j][u] = up[j][v].', fix: 'Equal targets may already be ABOVE the LCA; only jump when they differ.' },
      { mistake: 'Forgetting the case where one node is the other’s ancestor.', fix: 'After equalising, check u = v before the second phase.' },
    ],
  },
  visual: {
    fields: [intField('n', 'Nodes (0 … n−1)', { min: 2, max: 12 }), edgesField('edges', 'Tree edges', { maxNodes: 12, maxEdges: 11 }, 'n − 1 pairs like 0-1, 0-2 (rooted at 0)'), intField('u', 'u', { min: 0, max: 11 }), intField('v', 'v', { min: 0, max: 11 })],
    defaults: { n: 10, edges: SAMPLE, u: 6, v: 9 },
    presets: [
      { label: 'LCA(6, 9) = 3', input: { n: 10, edges: SAMPLE, u: 6, v: 9 } },
      { label: 'Different subtrees: LCA(9, 8) = 0', input: { n: 10, edges: SAMPLE, u: 9, v: 8 } },
      { label: 'Ancestor: LCA(1, 7) = 1', input: { n: 10, edges: SAMPLE, u: 1, v: 7 } },
      { label: 'Long path: jumps in powers of two', input: { n: 12, edges: Array.from({ length: 11 }, (_, i) => [i, i + 1]), u: 11, v: 3 } },
    ],
    random: () => ({ n: 10, edges: randomTreeEdges(Math.random, 10), u: 9, v: 5 }),
    validate: (i) => validateTree(i) ?? (i.u >= i.n || i.v >= i.n ? `u and v must be between 0 and ${i.n - 1}.` : null),
    trace: ({ n, edges, u, v }) => traceLca(n, edges, u, v),
    View: TreeView,
    legend: [{ mark: 'active', label: 'Current u and v' }, { mark: 'compare', label: 'Left behind by a jump' }, { mark: 'found', label: 'LCA' }],
  },
  code: {
    pseudo: `root the tree at 0; compute depth[]                   //@init
up[0][v] ← parent(v); up[j][v] ← up[j−1][up[j−1][v]]   //@table
function lca(u, v)
  if depth[u] < depth[v] then swap u, v                //@query
  lift u by depth[u] − depth[v] (one jump per set bit) //@lift
  if u = v then return u                               //@done
  for j ← LOG − 1 down to 0 do
    if up[j][u] ≠ up[j][v] then u ← up[j][u]; v ← up[j][v]   //@jump-both
    else keep u and v                                  //@skip
  return parent(u)`,
    python: `from collections import deque


def build(n, edges, root=0):
    adj = [[] for _ in range(n)]
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    parent, depth = [-1] * n, [0] * n
    seen, q = [False] * n, deque([root])
    seen[root] = True
    while q:
        a = q.popleft()
        for b in adj[a]:
            if not seen[b]:
                seen[b], parent[b], depth[b] = True, a, depth[a] + 1
                q.append(b)                            #@init
    LOG = max(1, (n - 1).bit_length())
    up = [parent[:]]
    for j in range(1, LOG):
        up.append([-1 if p == -1 else up[j - 1][p] for p in up[j - 1]])   #@table
    return up, depth


def lca(up, depth, u, v):
    if depth[u] < depth[v]:
        u, v = v, u                                    #@query
    diff, j = depth[u] - depth[v], 0
    while diff:
        if diff & 1:
            u = up[j][u]                               #@lift
        diff, j = diff >> 1, j + 1
    if u == v:
        return u                                       #@done
    for j in range(len(up) - 1, -1, -1):
        if up[j][u] != up[j][v]:
            u, v = up[j][u], up[j][v]                  #@jump-both
        else:
            pass                                       #@skip
    return up[0][u]


up, depth = build(10, [(0, 1), (0, 2), (1, 3), (1, 4), (2, 5), (3, 6), (3, 7), (5, 8), (7, 9)])
print(lca(up, depth, 6, 9), lca(up, depth, 9, 8), lca(up, depth, 1, 7))`,
    cpp: `#include <iostream>
#include <queue>
#include <utility>
#include <vector>
using namespace std;

int n, LOG;
vector<vector<int>> up;
vector<int> depth;

void build(const vector<pair<int, int>>& edges) {
    vector<vector<int>> adj(n);
    for (auto [a, b] : edges) { adj[a].push_back(b); adj[b].push_back(a); }
    vector<int> parent(n, -1); depth.assign(n, 0);
    vector<bool> seen(n, false); seen[0] = true;
    queue<int> q; q.push(0);
    while (!q.empty()) { int a = q.front(); q.pop(); for (int b : adj[a]) if (!seen[b]) { seen[b] = true; parent[b] = a; depth[b] = depth[a] + 1; q.push(b); } }   //@init
    LOG = 1; while ((1 << LOG) < n) LOG++;
    up.assign(LOG, vector<int>(n, -1)); up[0] = parent;
    for (int j = 1; j < LOG; j++) for (int v = 0; v < n; v++) up[j][v] = up[j - 1][v] == -1 ? -1 : up[j - 1][up[j - 1][v]];   //@table
}

int lca(int u, int v) {
    if (depth[u] < depth[v]) swap(u, v);                               //@query
    for (int diff = depth[u] - depth[v], j = 0; diff; diff >>= 1, j++) if (diff & 1) u = up[j][u];   //@lift
    if (u == v) return u;                                              //@done
    for (int j = LOG - 1; j >= 0; j--)
        if (up[j][u] != up[j][v]) { u = up[j][u]; v = up[j][v]; }      //@jump-both
        else { /* keep */ }                                            //@skip
    return up[0][u];
}

int main() {
    n = 10;
    build({{0, 1}, {0, 2}, {1, 3}, {1, 4}, {2, 5}, {3, 6}, {3, 7}, {5, 8}, {7, 9}});
    cout << lca(6, 9) << " " << lca(9, 8) << " " << lca(1, 7) << endl;
}`,
    java: `import java.util.*;

public class Lca {
    static int n, LOG;
    static int[][] up;
    static int[] depth;

    static void build(int[][] edges) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        int[] parent = new int[n]; Arrays.fill(parent, -1); depth = new int[n];
        boolean[] seen = new boolean[n]; seen[0] = true;
        ArrayDeque<Integer> q = new ArrayDeque<>(List.of(0));
        while (!q.isEmpty()) { int a = q.poll(); for (int b : adj.get(a)) if (!seen[b]) { seen[b] = true; parent[b] = a; depth[b] = depth[a] + 1; q.add(b); } }   //@init
        LOG = 1; while ((1 << LOG) < n) LOG++;
        up = new int[LOG][]; up[0] = parent;
        for (int j = 1; j < LOG; j++) { up[j] = new int[n]; for (int v = 0; v < n; v++) up[j][v] = up[j - 1][v] == -1 ? -1 : up[j - 1][up[j - 1][v]]; }   //@table
    }

    static int lca(int u, int v) {
        if (depth[u] < depth[v]) { int t = u; u = v; v = t; }                //@query
        for (int diff = depth[u] - depth[v], j = 0; diff > 0; diff >>= 1, j++) if ((diff & 1) == 1) u = up[j][u];   //@lift
        if (u == v) return u;                                                 //@done
        for (int j = LOG - 1; j >= 0; j--)
            if (up[j][u] != up[j][v]) { u = up[j][u]; v = up[j][v]; }         //@jump-both
            else { /* keep */ }                                               //@skip
        return up[0][u];
    }

    public static void main(String[] args) {
        n = 10;
        build(new int[][] {{0, 1}, {0, 2}, {1, 3}, {1, 4}, {2, 5}, {3, 6}, {3, 7}, {5, 8}, {7, 9}});
        System.out.println(lca(6, 9) + " " + lca(9, 8) + " " + lca(1, 7));
    }
}`,
  },
  lineNotes: {
    init: 'Depths come from one BFS from the root.',
    table: 'Doubling: a 2^j jump is two 2^(j−1) jumps.',
    query: 'Make u the deeper node.',
    lift: 'Each set bit of the depth difference is one jump.',
    'jump-both': 'Different targets: the jump stays below the LCA, so it is safe.',
    skip: 'Equal targets might be above the LCA: do not jump.',
    done: 'The nodes met (or one was an ancestor of the other).',
  },
  predict: { misconceptions: lcaMisconceptions },
  practice: (rng) => [
    { id: 'lca-mcq-1', type: 'mcq', prompt: 'How is up[j][v] computed from row j − 1?', options: ['up[j−1][v] + 1', 'up[j−1][ up[j−1][v] ]', 'parent(up[j−1][v])', 'up[j−1][v] · 2'], answer: 1, explanation: 'Two jumps of 2^(j−1) levels make one jump of 2^j.', hint: 'Doubling.' },
    { id: 'lca-mcq-2', type: 'mcq', prompt: 'Why must both nodes NOT jump when up[j][u] = up[j][v]?', options: ['It would be too slow', 'The common target may be above the LCA', 'The table has no such entry', 'They may jump either way'], answer: 1, explanation: 'Any common ancestor gives equal targets, including ones above the lowest one.', hint: 'Lowest common ancestor.' },
    { id: 'lca-mcq-3', type: 'mcq', prompt: 'In the default tree (edges 0-1, 0-2, 1-3, 1-4, 2-5, 3-6, 3-7, 5-8, 7-9), what is LCA(6, 9)?', options: ['0', '1', '3', '7'], answer: 2, explanation: '6 is a child of 3, 9 is a grandchild of 3 via 7.', hint: 'Run the default example.', check: () => traceLca(10, SAMPLE, 6, 9).at(-1).vars.lca === 3 },
    traceState({
      id: 'lca-trace-1', trace: (i) => traceLca(i.n, i.edges, i.u, i.v), input: { n: 10, edges: SAMPLE, u: 9, v: 4 }, rng,
      randomInput: (r) => { const n = randInt(r, 7, 11); return { n, edges: randomTreeEdges(r, n), u: randInt(r, 1, n - 1), v: randInt(r, 1, n - 1) }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.lca],
      prompt: (i) => `Tree on ${i.n} nodes rooted at 0, edges ${elabel(i.edges)}. What is LCA(${i.u}, ${i.v})?`,
      explanation: (i) => `${traceLca(i.n, i.edges, i.u, i.v).at(-1).vars.lca}.`,
      hint: 'Walk both nodes up to the root and find the first node on both paths.',
    }),
    predictNext({
      id: 'lca-next-1', trace: (i) => traceLca(i.n, i.edges, i.u, i.v), input: { n: 12, edges: Array.from({ length: 11 }, (_, i) => [i, i + 1]), u: 11, v: 3 }, rng,
      randomInput: (r) => { const n = 12; return { n, edges: randomTreeEdges(r, n), u: randInt(r, 6, 11), v: randInt(r, 1, 11) }; },
      inputLabel: (i) => `tree edges ${elabel(i.edges)} (root 0), LCA(${i.u}, ${i.v})`,
      pickIndex: after(['lift', 'jump-both']),
      misconceptions: lcaMisconceptions,
    }),
    { id: 'lca-err-1', type: 'find-error', prompt: 'This LCA returns a node that is too high in some trees. Which line is wrong?', code: `if depth[u] < depth[v]: u, v = v, u
u = kth_ancestor(u, depth[u] - depth[v])
if u == v: return u
for j in reversed(range(LOG)):
    if up[j][u] == up[j][v]:
        u, v = up[j][u], up[j][v]
return up[0][u]`, options: ['if depth[u] < depth[v]: u, v = v, u', 'u = kth_ancestor(u, depth[u] - depth[v])', 'if up[j][u] == up[j][v]:', 'return up[0][u]'], answer: 2, explanation: 'Jump only when the targets DIFFER (up[j][u] != up[j][v]); equal targets can be above the LCA.', hint: 'When is a joint jump safe?' },
  ],
};

// ── AVL tree ────────────────────────────────────────────────────────────────
function avlMisconceptions({ next }) {
  if (next.line !== 'rotate') return [];
  const { v, at, newTop } = next.vars;
  const kind = next.message.match(/Case (.*?);/)[1];
  return [at, v].filter((w) => w !== newTop).map((w) => `Insert ${v}: node ${at} becomes unbalanced (bf ${next.message.match(/bf ([+-]?\d+)/)[1]}). Case ${kind}; ${w} becomes the root of this subtree.`);
}

export const avl = {
  topicId: 'trees',
  subtopicId: 'avl-tree',
  title: 'AVL Tree (Self-Balancing BST)',
  summary: 'After each insertion, rotate any node whose subtrees differ in height by more than one — the tree stays O(log n) high, so search, insert and delete stay O(log n).',
  content: {
    introduction: `A plain binary search tree can degenerate into a chain (insert 1, 2, 3, … in order) and then every operation is O(n). An **AVL tree** (Adelson-Velsky and Landis, 1962) adds one rule:

for every node, the **balance factor** bf = height(left) − height(right) is **−1, 0 or +1**.

After a normal BST insertion, the nodes on the path back to the root update their heights. The first node with |bf| = 2 is fixed by a **rotation** — a local restructuring that keeps the in-order (sorted) order:

- **LL** (inserted into the left child’s left subtree): one **right rotation**;
- **RR**: one **left rotation**;
- **LR**: left rotation at the child, then right rotation (a double rotation);
- **RL**: right rotation at the child, then left rotation.

One (single or double) rotation per insertion is enough, and the height is always at most about **1.44 log₂ n**.`,
    motivation: 'Ordered maps and sets (sorted keys with fast search, insert and delete, plus range queries) need a balanced tree. AVL trees are the original, strictest self-balancing BST and the clearest way to learn rotations.',
    realWorld: ['Ordered maps/sets in libraries (AVL or red-black trees)', 'In-memory database indexes', 'Interval and order-statistic trees', 'Read-heavy lookup tables (AVL is more tightly balanced than red-black)', 'Teaching rotations used by all balanced trees'],
    concepts: ['BST property', 'Height and balance factor', 'Left and right rotations', 'LL, RR, LR, RL cases', 'Updating heights bottom-up', 'Height ≤ 1.44 log₂(n + 2)'],
    howItWorks: ['Insert as in a normal BST.', 'On the way back up, recompute each node’s height and balance factor.', 'At the first node with |bf| = 2, apply the rotation for its case.', 'The subtree regains its old height, so nodes higher up need no changes.'],
    complexity: {
      rows: [
        { label: 'Search / insert / delete', value: 'O(log n)', note: 'Height is O(log n).' },
        { label: 'Rotations per insert', value: 'at most 2 (one double rotation)', note: 'Deletes may need O(log n).' },
        { label: 'Height', value: '≤ 1.44 log₂(n + 2)', note: 'Checked by the tests.' },
        { label: 'Space', value: 'O(n)', note: 'One height (or balance) per node.' },
      ],
      properties: ['Strictly balanced', 'In-order traversal stays sorted', 'Rotations are O(1)'],
    },
    advantages: ['Guaranteed O(log n) operations', 'Lower height than red-black trees → faster lookups', 'Rotations are simple local changes'],
    limitations: ['More rotations than red-black trees on update-heavy workloads', 'Extra height field per node', 'More code than a plain BST'],
    mistakes: [
      { mistake: 'Forgetting to update heights after a rotation.', fix: 'Update the lower node first, then the new subtree root.' },
      { mistake: 'Using a single rotation for an LR or RL case.', fix: 'A zig-zag needs two rotations; a single one just mirrors the imbalance.' },
      { mistake: 'Checking balance only at the root.', fix: 'Check every node on the insertion path, bottom-up.' },
    ],
  },
  visual: {
    fields: [listField('values', 'Insert in this order', { minLength: 1, maxLength: 12, min: 1, max: 99 })],
    defaults: { values: [10, 20, 30, 40, 50, 25] },
    presets: [
      { label: 'RR then RL: 10 20 30 40 50 25', input: { values: [10, 20, 30, 40, 50, 25] } },
      { label: 'Sorted input stays balanced: 1 … 7', input: { values: [1, 2, 3, 4, 5, 6, 7] } },
      { label: 'LR case: 30 10 20', input: { values: [30, 10, 20] } },
      { label: 'LL case: 30 20 10', input: { values: [30, 20, 10] } },
    ],
    random: () => ({ values: randomInts(8, 1, 60) }),
    trace: ({ values }) => traceAvl(values),
    View: BstView,
    legend: [{ mark: 'active', label: 'Just inserted' }, { mark: 'found', label: 'New subtree root after a rotation' }],
  },
  code: {
    pseudo: `start with an empty tree                              //@init
insert(node, v): BST insert; update height            //@insert
  bf ← height(left) − height(right)
  if bf = +2 and v < left.key  → rotate right (LL)
  if bf = −2 and v > right.key → rotate left  (RR)
  if bf = +2 otherwise → left at child, then right (LR)
  if bf = −2 otherwise → right at child, then left (RL)   //@rotate
equal keys are ignored                                //@duplicate
                                                      //@done`,
    python: `class Node:
    def __init__(self, key):
        self.key, self.left, self.right, self.h = key, None, None, 1


def h(n): return n.h if n else 0
def fix(n): n.h = 1 + max(h(n.left), h(n.right)); return n


def rot_right(y):
    x = y.left
    y.left, x.right = x.right, y
    fix(y)
    return fix(x)


def rot_left(x):
    y = x.right
    x.right, y.left = y.left, x
    fix(x)
    return fix(y)


def insert(n, key):
    if n is None:
        return Node(key)                               #@insert
    if key == n.key:
        return n                                       #@duplicate
    if key < n.key:
        n.left = insert(n.left, key)
    else:
        n.right = insert(n.right, key)
    fix(n)
    bf = h(n.left) - h(n.right)
    if bf > 1 and key < n.left.key: return rot_right(n)
    if bf < -1 and key > n.right.key: return rot_left(n)
    if bf > 1: n.left = rot_left(n.left); return rot_right(n)
    if bf < -1: n.right = rot_right(n.right); return rot_left(n)   #@rotate
    return n


root = None                                            #@init
for k in [10, 20, 30, 40, 50, 25]:
    root = insert(root, k)
print(root.key, h(root))                               #@done`,
    cpp: `#include <algorithm>
#include <iostream>
using namespace std;

struct Node { int key, h = 1; Node* left = nullptr; Node* right = nullptr; Node(int k) : key(k) {} };
int h(Node* n) { return n ? n->h : 0; }
Node* fix(Node* n) { n->h = 1 + max(h(n->left), h(n->right)); return n; }
Node* rotRight(Node* y) { Node* x = y->left; y->left = x->right; x->right = y; fix(y); return fix(x); }
Node* rotLeft(Node* x) { Node* y = x->right; x->right = y->left; y->left = x; fix(x); return fix(y); }

Node* insert(Node* n, int key) {
    if (!n) return new Node(key);                                      //@insert
    if (key == n->key) return n;                                       //@duplicate
    if (key < n->key) n->left = insert(n->left, key); else n->right = insert(n->right, key);
    fix(n);
    int bf = h(n->left) - h(n->right);
    if (bf > 1 && key < n->left->key) return rotRight(n);
    if (bf < -1 && key > n->right->key) return rotLeft(n);
    if (bf > 1) { n->left = rotLeft(n->left); return rotRight(n); }
    if (bf < -1) { n->right = rotRight(n->right); return rotLeft(n); }   //@rotate
    return n;
}

int main() {
    Node* root = nullptr;                                              //@init
    for (int k : {10, 20, 30, 40, 50, 25}) root = insert(root, k);
    cout << root->key << " " << h(root) << endl;                       //@done
}`,
    java: `public class Avl {
    static class Node { int key, h = 1; Node left, right; Node(int k) { key = k; } }
    static int h(Node n) { return n == null ? 0 : n.h; }
    static Node fix(Node n) { n.h = 1 + Math.max(h(n.left), h(n.right)); return n; }
    static Node rotRight(Node y) { Node x = y.left; y.left = x.right; x.right = y; fix(y); return fix(x); }
    static Node rotLeft(Node x) { Node y = x.right; x.right = y.left; y.left = x; fix(x); return fix(y); }

    static Node insert(Node n, int key) {
        if (n == null) return new Node(key);                                 //@insert
        if (key == n.key) return n;                                          //@duplicate
        if (key < n.key) n.left = insert(n.left, key); else n.right = insert(n.right, key);
        fix(n);
        int bf = h(n.left) - h(n.right);
        if (bf > 1 && key < n.left.key) return rotRight(n);
        if (bf < -1 && key > n.right.key) return rotLeft(n);
        if (bf > 1) { n.left = rotLeft(n.left); return rotRight(n); }
        if (bf < -1) { n.right = rotRight(n.right); return rotLeft(n); }     //@rotate
        return n;
    }

    public static void main(String[] args) {
        Node root = null;                                                    //@init
        for (int k : new int[] {10, 20, 30, 40, 50, 25}) root = insert(root, k);
        System.out.println(root.key + " " + h(root));                        //@done
    }
}`,
  },
  lineNotes: {
    init: 'An empty AVL tree.',
    insert: 'Ordinary BST insertion as a new leaf.',
    rotate: 'The first unbalanced node on the way up is repaired by its rotation case.',
    duplicate: 'Keys are unique.',
    done: 'Heights stay logarithmic whatever the insertion order.',
  },
  predict: { misconceptions: avlMisconceptions },
  practice: (rng) => [
    { id: 'avl-mcq-1', type: 'mcq', prompt: 'Inserting 30, 10, 20 into an empty AVL tree needs which rotation?', options: ['A single right rotation (LL)', 'A single left rotation (RR)', 'Left at 10, then right at 30 (LR)', 'None'], answer: 2, explanation: '20 is in the RIGHT subtree of the LEFT child of 30: the LR case. Result: 20 with children 10 and 30.', hint: 'Follow the path from 30 to 20.', check: () => traceAvl([30, 10, 20]).at(-1).vars.root.val === 20 },
    { id: 'avl-mcq-2', type: 'mcq', prompt: 'Which balance factors are allowed in an AVL tree?', options: ['Only 0', '−1, 0 and +1', '−2 … +2', 'Any, as long as the tree is a BST'], answer: 1, explanation: '|height(left) − height(right)| ≤ 1 at every node.', hint: 'The AVL rule.' },
    { id: 'avl-mcq-3', type: 'mcq', prompt: 'Inserting 1, 2, …, 7 in order: how tall is the AVL tree (in levels)?', options: ['3', '4', '5', '7'], answer: 0, explanation: 'It becomes a perfect tree with root 4: height 3. A plain BST would be a chain of height 7.', hint: 'Run the sorted preset.', check: () => traceAvl([1, 2, 3, 4, 5, 6, 7]).at(-1).vars.height === 3 },
    traceState({
      id: 'avl-trace-1', trace: (i) => traceAvl(i.values), input: { values: [10, 20, 30, 40, 50, 25] }, rng,
      randomInput: (r) => ({ values: randomInts(7, 1, 50, r) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.root.val, s.vars.height],
      prompt: (i) => `Insert ${i.values.join(', ')} into an empty AVL tree. Type the final root key and the height (in levels).`,
      explanation: (i) => { const v = traceAvl(i.values).at(-1).vars; return `Root ${v.root.val}, height ${v.height}.`; },
      hint: 'Insert one key at a time and rebalance at the lowest unbalanced node.',
    }),
    predictNext({
      id: 'avl-next-1', trace: (i) => traceAvl(i.values), input: { values: [10, 20, 30, 40, 50, 25] }, rng,
      randomInput: (r) => ({ values: [...new Set(randomInts(9, 1, 60, r))] }),
      inputLabel: (i) => `insert ${i.values.join(', ')}`,
      pickIndex: after(['rotate'], 1),
      misconceptions: avlMisconceptions,
    }),
    { id: 'avl-err-1', type: 'find-error', prompt: 'After this rotation, later balance checks use wrong heights. Which line is the problem?', code: `def rot_right(y):
    x = y.left
    y.left, x.right = x.right, y
    return x`, options: ['x = y.left', 'y.left, x.right = x.right, y', 'return x  (heights of y and x are never recomputed)', 'Nothing is wrong'], answer: 2, explanation: 'Both nodes changed subtrees: fix(y) first, then fix(x), before returning x.', hint: 'What does the balance check read?' },
  ],
};

// ── Red-black tree ──────────────────────────────────────────────────────────
function rbMisconceptions({ next }) {
  if (next.line === 'recolour') {
    const m = next.message.match(/^Uncle (\d+) is red: recolour parent (\d+) and uncle black, grandparent (\d+) red/);
    if (m) return [`Uncle ${m[1]} is red: recolour parent ${m[2]} and uncle black, grandparent ${m[3]} red, and continue checking from ${next.vars.v}.`].filter((x) => x !== next.message);   // forgets to move up
  }
  if (next.line === 'rotate-outer') {
    const m = next.message.match(/^Straight line: colour (\d+) black and (\d+) red, then rotate (\w+) at (\d+)\./);
    if (m) return [`Straight line: colour ${m[2]} black and ${m[1]} red, then rotate ${m[3]} at ${m[4]}. The violation is gone.`];   // swaps the colours
  }
  return [];
}

export const redBlack = {
  topicId: 'trees',
  subtopicId: 'red-black-tree',
  title: 'Red-Black Tree (Insertion)',
  summary: 'Colour every node red or black and keep four simple rules; insertion fixes violations with recolourings and at most two rotations, so the height stays ≤ 2 log₂(n + 1).',
  content: {
    introduction: `A **red-black tree** is a BST whose nodes are coloured **red** or **black** under four rules:

1. the **root is black**;
2. empty leaves (null) count as black;
3. a **red node never has a red child**;
4. every path from a node down to an empty leaf contains the **same number of black nodes** (its *black-height*).

Rules 3 and 4 together mean the longest path is at most twice the shortest, so the height is **≤ 2 log₂(n + 1)**.

**Insertion** adds the new key as a **red** leaf (this keeps black-heights equal). The only possible problem is a **red parent**. Looking at the **uncle** (the parent’s sibling):

- **uncle red** → recolour parent and uncle black, grandparent red, and continue from the grandparent;
- **uncle black, zig-zag** → rotate at the parent to make a straight line;
- **uncle black, straight line** → swap the colours of parent and grandparent and rotate at the grandparent — done.

Finally the root is coloured black. At most **two rotations** per insertion.`,
    motivation: 'Red-black trees are the balanced BST used by Java’s TreeMap, C++’s std::map and set, and the Linux kernel’s schedulers and memory maps. They rotate less than AVL trees on updates, at the price of slightly taller trees.',
    realWorld: ['C++ std::map / std::set', 'Java TreeMap / TreeSet', 'Linux kernel: the CFS scheduler and virtual memory areas', 'Database and file-system indexes', 'Interval trees and computational geometry'],
    concepts: ['Node colours', 'Black-height', 'No red-red edge', 'Uncle-based cases', 'Recolouring vs rotation', 'Height ≤ 2 log₂(n + 1)'],
    howItWorks: ['Insert as in a BST; colour the new node red.', 'While its parent is red: if the uncle is red, recolour and move up two levels.', 'Otherwise rotate (twice for a zig-zag) and swap colours of parent and grandparent; stop.', 'Colour the root black.'],
    complexity: {
      rows: [
        { label: 'Search / insert / delete', value: 'O(log n)', note: 'Height ≤ 2 log₂(n + 1).' },
        { label: 'Rotations per insert', value: '≤ 2', note: 'Recolourings may climb O(log n) levels.' },
        { label: 'Space', value: 'O(n)', note: 'One colour bit per node.' },
      ],
      properties: ['Looser balance than AVL', 'Few rotations', 'Rules checked by the tests on every insert sequence'],
    },
    advantages: ['Fast updates (few rotations)', 'Only one extra bit per node', 'Standard in many libraries'],
    limitations: ['Slightly taller than AVL → slightly slower lookups', 'Deletion is considerably more intricate', 'The case analysis is easy to get wrong'],
    mistakes: [
      { mistake: 'Inserting new nodes as black.', fix: 'That breaks the equal black-height rule immediately; insert red.' },
      { mistake: 'Stopping after recolouring a red uncle.', fix: 'The grandparent is now red and may have a red parent: continue from it.' },
      { mistake: 'Forgetting to colour the root black at the end.', fix: 'Recolouring can make the root red; always reset it.' },
    ],
  },
  visual: {
    fields: [listField('values', 'Insert in this order', { minLength: 1, maxLength: 12, min: 1, max: 99 })],
    defaults: { values: [10, 20, 30, 15, 25, 5, 1] },
    presets: [
      { label: 'Mixed: 10 20 30 15 25 5 1', input: { values: [10, 20, 30, 15, 25, 5, 1] } },
      { label: 'Sorted input 1 … 8', input: { values: [1, 2, 3, 4, 5, 6, 7, 8] } },
      { label: 'Zig-zag: 30 10 20', input: { values: [30, 10, 20] } },
      { label: 'Red uncle (recolour): 20 10 30 5', input: { values: [20, 10, 30, 5] } },
    ],
    random: () => ({ values: randomInts(8, 1, 60) }),
    trace: ({ values }) => traceRedBlack(values),
    View: BstView,
    legend: [{ mark: 'rb-red', label: 'Red node' }, { mark: 'rb-black', label: 'Black node' }],
  },
  code: {
    pseudo: `rules: root black · no red-red · equal black-heights     //@init
insert z as a red leaf (BST insert)                    //@insert
while parent(z) is red do
  if uncle is red: recolour parent, uncle black; grandparent red; z ← grandparent   //@recolour
  else
    if z is an inner grandchild: rotate at parent; z ← parent   //@rotate-inner
    colour parent black, grandparent red; rotate at grandparent   //@rotate-outer
colour the root black                                  //@root-black
equal keys are ignored                                 //@duplicate
                                                       //@done`,
    python: `RED, BLACK = True, False


class Node:
    def __init__(self, key, parent=None):
        self.key, self.red, self.left, self.right, self.p = key, RED, None, None, parent


class RBTree:
    def __init__(self):
        self.root = None                               #@init

    def rotate(self, x, left):
        y = x.right if left else x.left
        if left:
            x.right = y.left
            if y.left: y.left.p = x
        else:
            x.left = y.right
            if y.right: y.right.p = x
        y.p = x.p
        if not x.p: self.root = y
        elif x is x.p.left: x.p.left = y
        else: x.p.right = y
        if left: y.left = x
        else: y.right = x
        x.p = y

    def insert(self, key):
        y, x = None, self.root
        while x:
            if key == x.key:
                return                                 #@duplicate
            y, x = x, (x.left if key < x.key else x.right)
        z = Node(key, y)                               #@insert
        if not y: self.root = z
        elif key < y.key: y.left = z
        else: y.right = z
        while z.p and z.p.red:
            g = z.p.p
            left = z.p is g.left
            u = g.right if left else g.left
            if u and u.red:
                z.p.red = u.red = False
                g.red = True
                z = g                                  #@recolour
            else:
                if z is (z.p.right if left else z.p.left):
                    z = z.p
                    self.rotate(z, left)               #@rotate-inner
                z.p.red, g.red = False, True
                self.rotate(g, not left)               #@rotate-outer
        self.root.red = False                          #@root-black


t = RBTree()
for k in [10, 20, 30, 15, 25, 5, 1]:
    t.insert(k)
print(t.root.key, t.root.red)                          #@done`,
    cpp: `#include <iostream>
using namespace std;

struct Node { int key; bool red = true; Node *left = nullptr, *right = nullptr, *p = nullptr; };
Node* root = nullptr;                                                  //@init

void rotate(Node* x, bool left) {
    Node* y = left ? x->right : x->left;
    if (left) { x->right = y->left; if (y->left) y->left->p = x; }
    else { x->left = y->right; if (y->right) y->right->p = x; }
    y->p = x->p;
    if (!x->p) root = y; else if (x == x->p->left) x->p->left = y; else x->p->right = y;
    if (left) y->left = x; else y->right = x;
    x->p = y;
}

void insert(int key) {
    Node *y = nullptr, *x = root;
    while (x) { if (key == x->key) return; y = x; x = key < x->key ? x->left : x->right; }   //@duplicate
    Node* z = new Node{key}; z->p = y;                                  //@insert
    if (!y) root = z; else if (key < y->key) y->left = z; else y->right = z;
    while (z->p && z->p->red) {
        Node* g = z->p->p; bool left = z->p == g->left;
        Node* u = left ? g->right : g->left;
        if (u && u->red) { z->p->red = u->red = false; g->red = true; z = g; }   //@recolour
        else {
            if (z == (left ? z->p->right : z->p->left)) { z = z->p; rotate(z, left); }   //@rotate-inner
            z->p->red = false; g->red = true; rotate(g, !left);       //@rotate-outer
        }
    }
    root->red = false;                                                  //@root-black
}

int main() {
    for (int k : {10, 20, 30, 15, 25, 5, 1}) insert(k);
    cout << root->key << " " << root->red << endl;                     //@done
}`,
    java: `public class RedBlack {
    static class Node { int key; boolean red = true; Node left, right, p; Node(int k, Node par) { key = k; p = par; } }
    static Node root = null;                                                 //@init

    static void rotate(Node x, boolean left) {
        Node y = left ? x.right : x.left;
        if (left) { x.right = y.left; if (y.left != null) y.left.p = x; }
        else { x.left = y.right; if (y.right != null) y.right.p = x; }
        y.p = x.p;
        if (x.p == null) root = y; else if (x == x.p.left) x.p.left = y; else x.p.right = y;
        if (left) y.left = x; else y.right = x;
        x.p = y;
    }

    static void insert(int key) {
        Node y = null, x = root;
        while (x != null) { if (key == x.key) return; y = x; x = key < x.key ? x.left : x.right; }   //@duplicate
        Node z = new Node(key, y);                                            //@insert
        if (y == null) root = z; else if (key < y.key) y.left = z; else y.right = z;
        while (z.p != null && z.p.red) {
            Node g = z.p.p; boolean left = z.p == g.left;
            Node u = left ? g.right : g.left;
            if (u != null && u.red) { z.p.red = false; u.red = false; g.red = true; z = g; }   //@recolour
            else {
                if (z == (left ? z.p.right : z.p.left)) { z = z.p; rotate(z, left); }   //@rotate-inner
                z.p.red = false; g.red = true; rotate(g, !left);              //@rotate-outer
            }
        }
        root.red = false;                                                     //@root-black
    }

    public static void main(String[] args) {
        for (int k : new int[] {10, 20, 30, 15, 25, 5, 1}) insert(k);
        System.out.println(root.key + " " + root.red);                        //@done
    }
}`,
  },
  lineNotes: {
    init: 'An empty tree satisfies every rule.',
    insert: 'New nodes are red so black-heights do not change.',
    recolour: 'A red uncle lets us push the problem two levels up by recolouring.',
    'rotate-inner': 'A zig-zag is first turned into a straight line.',
    'rotate-outer': 'One rotation plus a colour swap removes the red-red edge for good.',
    'root-black': 'The root is always black.',
    duplicate: 'Keys are unique.',
    done: 'All four rules hold again.',
  },
  predict: { misconceptions: rbMisconceptions },
  practice: (rng) => [
    { id: 'rb-mcq-1', type: 'mcq', prompt: 'What colour does a newly inserted node get, and why?', options: ['Black, so the root rule holds', 'Red, so every path keeps the same number of black nodes', 'The colour of its parent', 'It alternates'], answer: 1, explanation: 'A red leaf adds no black node to any path; only the red-red rule can break.', hint: 'Which rule is hardest to repair?' },
    { id: 'rb-mcq-2', type: 'mcq', prompt: 'The new node’s parent and uncle are both red. What happens?', options: ['Rotate at the grandparent', 'Recolour parent and uncle black, grandparent red, and continue from the grandparent', 'Delete the node', 'Nothing'], answer: 1, explanation: 'Recolouring keeps black-heights; the grandparent may now conflict with its own parent.', hint: 'The red-uncle case.' },
    { id: 'rb-mcq-3', type: 'mcq', prompt: 'Insert 1 … 8 in order. What is the black-height-guaranteed bound on the height?', options: ['height ≤ log₂ 9 ≈ 3.2', 'height ≤ 2 log₂ 9 ≈ 6.3', 'height ≤ 8', 'no bound'], answer: 1, explanation: 'Red-black trees guarantee height ≤ 2 log₂(n + 1); the actual height here is 4.', hint: 'Longest path ≤ 2 × shortest.', check: () => traceRedBlack([1, 2, 3, 4, 5, 6, 7, 8]).at(-1).vars.height <= 2 * Math.log2(9) },
    traceState({
      id: 'rb-trace-1', trace: (i) => traceRedBlack(i.values), input: { values: [10, 20, 30, 15, 25, 5, 1] }, rng,
      randomInput: (r) => ({ values: randomInts(7, 1, 50, r) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.root.val, s.counters.rotations],
      prompt: (i) => `Insert ${i.values.join(', ')} into an empty red-black tree. Type the final root key and the total number of rotations.`,
      explanation: (i) => { const s = traceRedBlack(i.values).at(-1); return `Root ${s.vars.root.val}, ${s.counters.rotations} rotation(s).`; },
      hint: 'Red uncle → recolour; black uncle → rotate (twice for a zig-zag).',
    }),
    predictNext({
      id: 'rb-next-1', trace: (i) => traceRedBlack(i.values), input: { values: [10, 20, 30, 15, 25, 5, 1] }, rng,
      randomInput: (r) => ({ values: randomInts(9, 1, 60, r) }),
      inputLabel: (i) => `insert ${i.values.join(', ')}`,
      pickIndex: after(['recolour', 'rotate-outer'], 1),
      misconceptions: rbMisconceptions,
    }),
    { id: 'rb-err-1', type: 'find-error', prompt: 'This insertion sometimes leaves a red root. Which line is missing its job?', code: `while z.p and z.p.red:
    ...  # recolour or rotate
    ...
return`, options: ['while z.p and z.p.red:', 'the recolour case', 'the rotation case', 'self.root.red = False is missing before return'], answer: 3, explanation: 'Recolouring can turn the root red; always colour the root black at the end.', hint: 'Which rule is about the root?' },
  ],
};

// ── Sparse table ────────────────────────────────────────────────────────────
function sparseMisconceptions({ next, input }) {
  if (next.line === 'query') {
    const { l, r } = input;
    const len = r - l + 1;
    const k = Math.floor(Math.log2(len));
    const a = input.array;
    const blockMin = (i, kk) => Math.min(...a.slice(i, i + (1 << kk)));
    if (r - (1 << k) + 1 !== l + 1 && r - (1 << k) >= l) {
      const s2 = r - (1 << k);   // off-by-one start of the second block
      return [next.message.replace(/st\[(\d+)\]\[(\d+)\] = (-?\d+)\. Answer (-?\d+)\./, (_m, kk) => `st[${kk}][${s2}] = ${blockMin(s2, k)}. Answer ${Math.min(blockMin(l, k), blockMin(s2, k))}.`)].filter((m) => m !== next.message);
    }
  }
  return [];
}

export const sparseTable = {
  topicId: 'advanced-trees',
  subtopicId: 'sparse-table',
  title: 'Sparse Table (Range Minimum in O(1))',
  summary: 'Precompute the minimum of every block of length 2^j; any range is covered by two (overlapping) blocks, so each query reads just two cells.',
  content: {
    introduction: `A **sparse table** answers **range minimum queries** (RMQ) — min(a[l … r]) — on a **static** array in **O(1)** after O(n log n) preprocessing.

**st[j][i]** = minimum of the 2^j elements starting at i. Row 0 is the array; each later row combines two halves of the previous one:

**st[j][i] = min(st[j − 1][i], st[j − 1][i + 2^(j − 1)])**.

For a query [l, r] of length L, take **k = ⌊log₂ L⌋**. The two blocks [l, l + 2^k − 1] and [r − 2^k + 1, r] cover the whole range — they may **overlap**, which is harmless because min(x, x) = x (the operation is **idempotent**). So:

**RMQ(l, r) = min(st[k][l], st[k][r − 2^k + 1])**.

The same works for max and gcd, but not for sums (overlap would count elements twice — use prefix sums or a Fenwick tree).`,
    motivation: 'Sparse tables are the fastest static range-query structure and the engine of O(1) LCA (via an Euler tour). They show how precomputing power-of-two blocks trades memory for speed.',
    realWorld: ['O(1) LCA via Euler tour + RMQ', 'Suffix arrays: longest common prefix of two suffixes (RMQ over the LCP array)', 'Range max/min in static analytics data', 'Competitive programming', 'Bioinformatics sequence analysis'],
    concepts: ['Range minimum query', 'Power-of-two blocks', 'Doubling: row j from row j − 1', 'Idempotent operations (min, max, gcd)', 'Overlapping cover of a range', 'O(n log n) build, O(1) query'],
    howItWorks: ['Copy the array into row 0.', 'For j = 1, 2, …: st[j][i] = min(st[j−1][i], st[j−1][i + 2^(j−1)]).', 'Query [l, r]: k = ⌊log₂(r − l + 1)⌋; answer min(st[k][l], st[k][r − 2^k + 1]).'],
    complexity: {
      rows: [
        { label: 'Build', value: 'O(n log n)', note: '⌊log₂ n⌋ + 1 rows.' },
        { label: 'Query', value: 'O(1)', note: 'Two lookups and a min.' },
        { label: 'Update', value: 'not supported', note: 'Rebuild, or use a segment tree.' },
        { label: 'Space', value: 'O(n log n)', note: '' },
      ],
      properties: ['Static data only', 'Idempotent operations only (for O(1))'],
    },
    advantages: ['Constant-time queries', 'Very simple', 'No recursion'],
    limitations: ['No updates', 'O(n log n) memory', 'Sums need a different structure'],
    mistakes: [
      { mistake: 'Starting the second block at r − 2^k.', fix: 'It must END at r: start r − 2^k + 1.' },
      { mistake: 'Using the overlap trick for sums.', fix: 'Overlap counts elements twice; only idempotent operations work.' },
      { mistake: 'Recomputing log₂ with floating point for huge n.', fix: 'Precompute floor-log values in an integer table.' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array', { minLength: 1, maxLength: 12, min: -99, max: 99 }), intField('l', 'l', { min: 0, max: 11 }), intField('r', 'r', { min: 0, max: 11 })],
    defaults: { array: [5, 2, 8, 6, 3, 7, 1, 4, 9], l: 2, r: 7 },
    presets: [
      { label: 'min(a[2…7]): overlapping blocks', input: { array: [5, 2, 8, 6, 3, 7, 1, 4, 9], l: 2, r: 7 } },
      { label: 'Length is a power of two: no overlap', input: { array: [5, 2, 8, 6, 3, 7, 1, 4, 9], l: 1, r: 4 } },
      { label: 'Single element', input: { array: [7, 3, 9], l: 1, r: 1 } },
    ],
    random: () => { const a = randomInts(9, -9, 30); const l = Math.floor(Math.random() * 5); return { array: a, l, r: l + 1 + Math.floor(Math.random() * (8 - l)) }; },
    validate: ({ array, l, r }) => (l > r || r >= array.length ? `Need 0 ≤ l ≤ r ≤ ${array.length - 1}.` : null),
    trace: ({ array, l, r }) => traceSparseTable(array, l, r),
    View: DPView,
    legend: [{ mark: 'active', label: 'Row just built' }, { mark: 'found', label: 'The two cells read by the query' }],
  },
  code: {
    pseudo: `st[0] ← a                                             //@init
for j ← 1 while 2^j ≤ n do
  st[j][i] ← min(st[j−1][i], st[j−1][i + 2^(j−1)])     //@build
query(l, r): k ← ⌊log₂(r − l + 1)⌋
  return min(st[k][l], st[k][r − 2^k + 1])             //@query
                                                      //@done`,
    python: `def build(a):
    st = [a[:]]                                        #@init
    j = 1
    while (1 << j) <= len(a):
        prev, half = st[-1], 1 << (j - 1)
        st.append([min(prev[i], prev[i + half]) for i in range(len(a) - (1 << j) + 1)])   #@build
        j += 1
    return st


def query(st, l, r):
    k = (r - l + 1).bit_length() - 1
    return min(st[k][l], st[k][r - (1 << k) + 1])      #@query


st = build([5, 2, 8, 6, 3, 7, 1, 4, 9])
print(query(st, 2, 7), query(st, 1, 4))                #@done`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {5, 2, 8, 6, 3, 7, 1, 4, 9};
    int n = a.size(), K = 1;
    while ((1 << K) <= n) K++;
    vector<vector<int>> st(K, vector<int>(n));
    st[0] = a;                                                         //@init
    for (int j = 1; j < K; j++)
        for (int i = 0; i + (1 << j) <= n; i++) st[j][i] = min(st[j - 1][i], st[j - 1][i + (1 << (j - 1))]);   //@build
    auto query = [&](int l, int r) { int k = 31 - __builtin_clz(r - l + 1); return min(st[k][l], st[k][r - (1 << k) + 1]); };   //@query
    cout << query(2, 7) << " " << query(1, 4) << endl;                 //@done
}`,
    java: `public class SparseTable {
    public static void main(String[] args) {
        int[] a = {5, 2, 8, 6, 3, 7, 1, 4, 9};
        int n = a.length, K = 1;
        while ((1 << K) <= n) K++;
        int[][] st = new int[K][n];
        st[0] = a.clone();                                                   //@init
        for (int j = 1; j < K; j++)
            for (int i = 0; i + (1 << j) <= n; i++) st[j][i] = Math.min(st[j - 1][i], st[j - 1][i + (1 << (j - 1))]);   //@build
        System.out.println(query(st, 2, 7) + " " + query(st, 1, 4));         //@done
    }

    static int query(int[][] st, int l, int r) {
        int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);
        return Math.min(st[k][l], st[k][r - (1 << k) + 1]);                  //@query
    }
}`,
  },
  lineNotes: {
    init: 'Blocks of length 1 are the elements themselves.',
    build: 'A block of length 2^j is two adjacent blocks of length 2^(j−1).',
    query: 'Two blocks of the largest power of two that fits cover the range.',
    done: 'O(n log n) once, then O(1) per query.',
  },
  predict: { misconceptions: sparseMisconceptions },
  practice: (rng) => [
    { id: 'spt-mcq-1', type: 'mcq', prompt: 'Why may the two blocks of a sparse-table query overlap?', options: ['They never overlap', 'Because min is idempotent: counting an element twice does not change the minimum', 'Because the table stores sums', 'To save memory'], answer: 1, explanation: 'min(x, x) = x, so double coverage is harmless.', hint: 'What would happen with sums?' },
    { id: 'spt-mcq-2', type: 'mcq', prompt: 'For a query of length 6, which block length is used?', options: ['2', '4', '6', '8'], answer: 1, explanation: 'k = ⌊log₂ 6⌋ = 2: blocks of 4.', hint: 'Largest power of two ≤ 6.' },
    { id: 'spt-mcq-3', type: 'mcq', prompt: 'min(a[2…7]) for a = [5, 2, 8, 6, 3, 7, 1, 4, 9]?', options: ['1', '2', '3', '6'], answer: 0, explanation: 'a[6] = 1 is in the range.', hint: 'Run the default example.', check: () => traceSparseTable([5, 2, 8, 6, 3, 7, 1, 4, 9], 2, 7).at(-1).vars.answer === 1 },
    traceState({
      id: 'spt-trace-1', trace: (i) => traceSparseTable(i.array, i.l, i.r), input: { array: [4, 6, 1, 5, 7, 3, 2, 8], l: 3, r: 7 }, rng,
      randomInput: (r) => { const a = randomInts(8, 1, 30, r); const l = randInt(r, 0, 4); return { array: a, l, r: randInt(r, l + 2, 7) }; },
      pick: (s) => s.findLast((x) => x.line === 'query'), select: (s) => [s.vars.k, s.vars.answer],
      prompt: (i) => `Sparse table over [${i.array.join(', ')}]. For the query min(a[${i.l}…${i.r}]), type k (the row used) and the answer.`,
      explanation: (i) => { const s = traceSparseTable(i.array, i.l, i.r).findLast((x) => x.line === 'query'); return `k = ${s.vars.k}, answer ${s.vars.answer}.`; },
      hint: 'k = ⌊log₂(r − l + 1)⌋; then min of the two blocks.',
    }),
    predictNext({
      id: 'spt-next-1', trace: (i) => traceSparseTable(i.array, i.l, i.r), input: { array: [5, 2, 8, 6, 3, 7, 1, 4, 9], l: 2, r: 7 }, rng,
      randomInput: (r) => { const a = randomInts(9, 1, 30, r); const l = randInt(r, 0, 3); return { array: a, l, r: randInt(r, l + 3, 8) }; },
      inputLabel: (i) => `array [${i.array.join(', ')}], query min(a[${i.l}…${i.r}])`,
      pickIndex: after(['query'], 1),
      misconceptions: sparseMisconceptions,
    }),
    { id: 'spt-err-1', type: 'find-error', prompt: 'This query sometimes misses the last element of the range. Which line is wrong?', code: `def query(st, l, r):
    k = (r - l + 1).bit_length() - 1
    return min(st[k][l], st[k][r - (1 << k)])`, options: ['k = (r - l + 1).bit_length() - 1', 'return min(st[k][l], st[k][r - (1 << k)])', 'The table must be rebuilt per query', 'Nothing is wrong'], answer: 1, explanation: 'The second block must end at r, so it starts at r − 2^k + 1.', hint: 'Where does the second block end?' },
  ],
};

// ── Heavy-light decomposition ───────────────────────────────────────────────
function hldMisconceptions({ next }) {
  if (next.line !== 'segment') return [];
  const m = next.message.match(/^Chain of (\d+): .* Jump to (-?\d+), the parent of the chain head\./);
  if (!m) return [];
  return [next.message.replace(`Jump to ${m[2]}, the parent of the chain head.`, `Jump to ${m[1]}, the parent of the chain head.`)];   // stays on the chain head instead of leaving the chain
}

export const hld = {
  topicId: 'advanced-trees',
  subtopicId: 'hld',
  title: 'Heavy-Light Decomposition (Path Queries)',
  summary: 'Split a tree into heavy chains laid out contiguously in an array; any path crosses O(log n) chains, so path queries become a few range queries.',
  content: {
    introduction: `Many problems ask for an aggregate (sum, max, …) **along the path** between two nodes of a tree, often with updates in between. A segment tree handles ranges of an **array**, but a tree path is not a range — unless the tree is laid out cleverly.

**Heavy-light decomposition (HLD)**:

1. compute every subtree size; each node’s **heavy child** is the child with the largest subtree; the other edges are **light**;
2. following heavy edges splits the tree into **chains**; number the nodes in DFS order visiting the heavy child **first**, so each chain occupies a **contiguous block** of positions;
3. every light edge at least halves the subtree size, so any root-to-node path uses **O(log n) light edges**, hence crosses **O(log n) chains**.

A path query between u and v repeatedly takes the node whose chain head is deeper, adds the range [pos(head), pos(node)] and jumps above the head, until both nodes are on one chain; then one last range. With a segment tree on the positions, a query costs **O(log² n)**.`,
    motivation: 'HLD turns hard tree-path problems (path sums or maxima with updates, network capacity along routes) into array range problems that segment and Fenwick trees already solve.',
    realWorld: ['Path sums or maxima with updates in competitive programming', 'Network trees: bottleneck capacity along a route', 'Dynamic tree problems (link-cut trees build on the same idea)', 'Hierarchical cost aggregation', 'Game trees and organisation charts with weighted paths'],
    concepts: ['Subtree size', 'Heavy child / heavy edge / light edge', 'Chains and chain heads', 'Positions: chains contiguous', 'O(log n) chains per path', 'Combining with a segment tree: O(log² n)'],
    howItWorks: ['DFS 1: subtree sizes and heavy children.', 'DFS 2: assign positions, heavy child first; record each node’s chain head.', 'Query(u, v): while heads differ, take the node with the deeper head, add range [pos(head), pos(node)], move to parent(head).', 'Finally add the range between the two nodes on the shared chain.'],
    complexity: {
      rows: [
        { label: 'Decomposition', value: 'O(n)', note: 'Two DFS passes.' },
        { label: 'Chains per path', value: 'O(log n)', note: 'Each light edge halves the subtree size (checked by the tests).' },
        { label: 'Path query / update', value: 'O(log² n)', note: 'With a segment tree over positions.' },
        { label: 'Space', value: 'O(n)', note: '' },
      ],
      properties: ['Works with any range data structure', 'Static tree shape'],
    },
    advantages: ['Turns tree paths into O(log n) array ranges', 'Supports updates with a segment tree', 'Also handles subtree queries (each subtree is contiguous too)'],
    limitations: ['Code is long and error-prone', 'Tree shape must not change', 'O(log² n) rather than O(log n)'],
    mistakes: [
      { mistake: 'Choosing the heavy child by depth instead of subtree size.', fix: 'Only the size rule guarantees O(log n) light edges.' },
      { mistake: 'Not visiting the heavy child first when numbering.', fix: 'Then chains are not contiguous in the array.' },
      { mistake: 'Jumping to the chain head instead of its parent.', fix: 'The head is already counted; continue from parent(head).' },
    ],
  },
  visual: {
    fields: [intField('n', 'Nodes (0 … n−1)', { min: 2, max: 12 }), edgesField('edges', 'Tree edges', { maxNodes: 12, maxEdges: 11 }, 'n − 1 pairs (rooted at 0)'), listField('values', 'Node values', { minLength: 2, maxLength: 12, min: -99, max: 99 }), intField('u', 'u', { min: 0, max: 11 }), intField('v', 'v', { min: 0, max: 11 })],
    defaults: { n: 10, edges: SAMPLE, values: [3, 1, 4, 1, 5, 9, 2, 6, 5, 3], u: 9, v: 8 },
    presets: [
      { label: 'Path 9 → 8 across chains', input: { n: 10, edges: SAMPLE, values: [3, 1, 4, 1, 5, 9, 2, 6, 5, 3], u: 9, v: 8 } },
      { label: 'Inside one heavy chain', input: { n: 10, edges: SAMPLE, values: [3, 1, 4, 1, 5, 9, 2, 6, 5, 3], u: 0, v: 9 } },
      { label: 'Star: every edge is light', input: { n: 6, edges: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]], values: [1, 2, 3, 4, 5, 6], u: 4, v: 5 } },
    ],
    random: () => ({ n: 10, edges: randomTreeEdges(Math.random, 10), values: randomInts(10, 1, 9), u: 9, v: 4 }),
    validate: (i) => validateTree(i) ?? (i.values.length !== i.n ? `Give exactly ${i.n} values.` : i.u >= i.n || i.v >= i.n ? `u and v must be between 0 and ${i.n - 1}.` : null),
    trace: ({ n, edges, values, u, v }) => traceHld(n, edges, values, u, v),
    View: TreeView,
    legend: [{ mark: 'key', label: 'Heavy child' }, { mark: 'found', label: 'Chain segment just added' }, { mark: 'active', label: 'Path endpoints' }],
  },
  code: {
    pseudo: `size[v] ← subtree sizes; heavy[v] ← child with largest size   //@sizes
number nodes heavy-first: head[v], pos[v]             //@decompose
query(u, v): sum ← 0                                 //@query
while head[u] ≠ head[v] do
  if depth[head[u]] < depth[head[v]] then swap u, v
  sum += range(pos[head[u]], pos[u]); u ← parent[head[u]]   //@segment
sum += range between u and v on their chain
return sum                                           //@done`,
    python: `import sys
sys.setrecursionlimit(10000)


def hld(n, edges, values, root=0):
    adj = [[] for _ in range(n)]
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    parent, depth, size, heavy = [-1] * n, [0] * n, [1] * n, [-1] * n

    def dfs(v, p):
        for c in adj[v]:
            if c != p:
                parent[c], depth[c] = v, depth[v] + 1
                dfs(c, v)
                size[v] += size[c]
                if heavy[v] == -1 or size[c] > size[heavy[v]]:
                    heavy[v] = c                       #@sizes
    dfs(root, -1)
    head, pos, base, cur = [0] * n, [0] * n, [0] * n, [0]

    def decompose(v, h):
        head[v], pos[v] = h, cur[0]
        base[cur[0]] = values[v]
        cur[0] += 1
        if heavy[v] != -1:
            decompose(heavy[v], h)
        for c in adj[v]:
            if c != parent[v] and c != heavy[v]:
                decompose(c, c)                        #@decompose
    decompose(root, root)

    def path_sum(u, v):
        total = 0                                      #@query
        while head[u] != head[v]:
            if depth[head[u]] < depth[head[v]]:
                u, v = v, u
            total += sum(base[pos[head[u]]:pos[u] + 1])
            u = parent[head[u]]                        #@segment
        if depth[u] > depth[v]:
            u, v = v, u
        return total + sum(base[pos[u]:pos[v] + 1])    #@done
    return path_sum


q = hld(10, [(0, 1), (0, 2), (1, 3), (1, 4), (2, 5), (3, 6), (3, 7), (5, 8), (7, 9)], [3, 1, 4, 1, 5, 9, 2, 6, 5, 3])
print(q(9, 8), q(0, 9))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <utility>
#include <vector>
using namespace std;

int n;
vector<vector<int>> adj;
vector<int> parent_, depth_, sz, heavy, head, pos, base_, val;
int cur = 0;

void dfs(int v, int p) {
    for (int c : adj[v]) if (c != p) {
        parent_[c] = v; depth_[c] = depth_[v] + 1; dfs(c, v); sz[v] += sz[c];
        if (heavy[v] == -1 || sz[c] > sz[heavy[v]]) heavy[v] = c;       //@sizes
    }
}
void decompose(int v, int h) {
    head[v] = h; pos[v] = cur; base_[cur++] = val[v];
    if (heavy[v] != -1) decompose(heavy[v], h);
    for (int c : adj[v]) if (c != parent_[v] && c != heavy[v]) decompose(c, c);   //@decompose
}
int rangeSum(int l, int r) { int s = 0; for (int i = l; i <= r; i++) s += base_[i]; return s; }
int pathSum(int u, int v) {
    int total = 0;                                                     //@query
    while (head[u] != head[v]) {
        if (depth_[head[u]] < depth_[head[v]]) swap(u, v);
        total += rangeSum(pos[head[u]], pos[u]); u = parent_[head[u]];  //@segment
    }
    if (depth_[u] > depth_[v]) swap(u, v);
    return total + rangeSum(pos[u], pos[v]);                           //@done
}

int main() {
    n = 10; val = {3, 1, 4, 1, 5, 9, 2, 6, 5, 3};
    vector<pair<int, int>> edges = {{0, 1}, {0, 2}, {1, 3}, {1, 4}, {2, 5}, {3, 6}, {3, 7}, {5, 8}, {7, 9}};
    adj.assign(n, {}); for (auto [a, b] : edges) { adj[a].push_back(b); adj[b].push_back(a); }
    parent_.assign(n, -1); depth_.assign(n, 0); sz.assign(n, 1); heavy.assign(n, -1); head.assign(n, 0); pos.assign(n, 0); base_.assign(n, 0);
    dfs(0, -1); decompose(0, 0);
    cout << pathSum(9, 8) << " " << pathSum(0, 9) << endl;
}`,
    java: `import java.util.*;

public class Hld {
    static List<List<Integer>> adj = new ArrayList<>();
    static int[] parent, depth, size, heavy, head, pos, base, val;
    static int cur = 0;

    static void dfs(int v, int p) {
        for (int c : adj.get(v)) if (c != p) {
            parent[c] = v; depth[c] = depth[v] + 1; dfs(c, v); size[v] += size[c];
            if (heavy[v] == -1 || size[c] > size[heavy[v]]) heavy[v] = c;     //@sizes
        }
    }
    static void decompose(int v, int h) {
        head[v] = h; pos[v] = cur; base[cur++] = val[v];
        if (heavy[v] != -1) decompose(heavy[v], h);
        for (int c : adj.get(v)) if (c != parent[v] && c != heavy[v]) decompose(c, c);   //@decompose
    }
    static int rangeSum(int l, int r) { int s = 0; for (int i = l; i <= r; i++) s += base[i]; return s; }
    static int pathSum(int u, int v) {
        int total = 0;                                                       //@query
        while (head[u] != head[v]) {
            if (depth[head[u]] < depth[head[v]]) { int t = u; u = v; v = t; }
            total += rangeSum(pos[head[u]], pos[u]); u = parent[head[u]];     //@segment
        }
        if (depth[u] > depth[v]) { int t = u; u = v; v = t; }
        return total + rangeSum(pos[u], pos[v]);                             //@done
    }

    public static void main(String[] args) {
        int n = 10;
        val = new int[] {3, 1, 4, 1, 5, 9, 2, 6, 5, 3};
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {1, 4}, {2, 5}, {3, 6}, {3, 7}, {5, 8}, {7, 9}};
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        parent = new int[n]; Arrays.fill(parent, -1); depth = new int[n]; size = new int[n]; Arrays.fill(size, 1);
        heavy = new int[n]; Arrays.fill(heavy, -1); head = new int[n]; pos = new int[n]; base = new int[n];
        dfs(0, -1); decompose(0, 0);
        System.out.println(pathSum(9, 8) + " " + pathSum(0, 9));
    }
}`,
  },
  lineNotes: {
    sizes: 'The heavy child has the largest subtree.',
    decompose: 'Heavy-first numbering makes every chain a contiguous block.',
    query: 'Start with an empty sum.',
    segment: 'Add a whole chain piece in one range query, then leave the chain above its head.',
    done: 'Only O(log n) chain pieces were needed.',
  },
  predict: { misconceptions: hldMisconceptions },
  practice: (rng) => [
    { id: 'hld-mcq-1', type: 'mcq', prompt: 'Which child is a node’s heavy child?', options: ['The deepest child', 'The child with the largest subtree', 'The leftmost child', 'The child with the largest value'], answer: 1, explanation: 'The size rule makes every light edge at least halve the subtree size.', hint: 'Why are light edges rare on a path?' },
    { id: 'hld-mcq-2', type: 'mcq', prompt: 'How many chains can a path between two nodes cross?', options: ['O(1)', 'O(log n)', 'O(√n)', 'O(n)'], answer: 1, explanation: 'Each light edge halves the subtree size, so there are O(log n) of them on any root path.', hint: 'Halving.' },
    { id: 'hld-mcq-3', type: 'mcq', prompt: 'Default tree and values [3, 1, 4, 1, 5, 9, 2, 6, 5, 3]: what is the sum of the values on the path 9 → 8?', options: ['28', '30', '32', '35'], answer: 2, explanation: 'Path 9-7-3-1-0-2-5-8: 3 + 6 + 1 + 1 + 3 + 4 + 9 + 5 = 32.', hint: 'Find the path through the root 0.', check: () => traceHld(10, SAMPLE, [3, 1, 4, 1, 5, 9, 2, 6, 5, 3], 9, 8).at(-1).vars.sum === 32 },
    traceState({
      id: 'hld-trace-1', trace: (i) => traceHld(i.n, i.edges, i.values, i.u, i.v), input: { n: 10, edges: SAMPLE, values: [3, 1, 4, 1, 5, 9, 2, 6, 5, 3], u: 6, v: 4 }, rng,
      randomInput: (r) => { const n = randInt(r, 7, 10); return { n, edges: randomTreeEdges(r, n), values: randomInts(n, 1, 9, r), u: randInt(r, 1, n - 1), v: randInt(r, 1, n - 1) }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.sum],
      prompt: (i) => `Tree edges ${elabel(i.edges)} (root 0), values ${list(i.values)} (value of node k at position k). What is the sum of the values on the path from ${i.u} to ${i.v} (both ends included)?`,
      explanation: (i) => `${traceHld(i.n, i.edges, i.values, i.u, i.v).at(-1).vars.sum}.`,
      hint: 'Find the path through the lowest common ancestor and add the values.',
    }),
    predictNext({
      id: 'hld-next-1', trace: (i) => traceHld(i.n, i.edges, i.values, i.u, i.v), input: { n: 10, edges: SAMPLE, values: [3, 1, 4, 1, 5, 9, 2, 6, 5, 3], u: 9, v: 8 }, rng,
      randomInput: (r) => { const n = 11; return { n, edges: randomTreeEdges(r, n), values: randomInts(n, 1, 9, r), u: 10, v: randInt(r, 1, 9) }; },
      inputLabel: (i) => `tree edges ${elabel(i.edges)}, values ${list(i.values)}, path ${i.u} → ${i.v}`,
      pickIndex: after(['segment'], 2),
      misconceptions: hldMisconceptions,
    }),
    { id: 'hld-err-1', type: 'find-error', prompt: 'This path query counts some nodes twice and loops on others. Which line is wrong?', code: `while head[u] != head[v]:
    if depth[head[u]] < depth[head[v]]:
        u, v = v, u
    total += range_sum(pos[head[u]], pos[u])
    u = head[u]`, options: ['if depth[head[u]] < depth[head[v]]:', 'total += range_sum(pos[head[u]], pos[u])', 'u = head[u]', 'Nothing is wrong'], answer: 2, explanation: 'u must leave the chain: u = parent[head[u]]. Staying on the head re-adds it and never changes chains.', hint: 'Where should u continue?' },
  ],
};

export default [lca, avl, redBlack, sparseTable, hld];
