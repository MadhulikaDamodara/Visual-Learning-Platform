import { traceTreeIndependentSet, traceTsp } from '../algorithms/advancedDp';
import { BstView, DPView } from '../engine/views/StructureViews';
import { levelOrderField, weightedEdgesField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const wlabel = (edges) => edges.map(([u, v, w]) => `${u}-${v}:${w}`).join(', ');
const lo = (v) => `[${v.map((x) => x ?? 'null').join(', ')}]`;
const nextAt = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const complete = (r, n) => { const e = []; for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) e.push([u, v, randInt(r, 1, 20)]); return e; };
const SQUARE = [[0, 1, 10], [0, 2, 15], [0, 3, 20], [1, 2, 35], [1, 3, 25], [2, 3, 30]];

// ── Bitmask DP: travelling salesman (Held–Karp) ─────────────────────────────
function tspMisconceptions({ next }) {
  if (next.line !== 'cell') return [];
  const { mask, prevMask, j, best, cands } = next.vars;
  const out = [];
  const msg = (k, d, w) => `dp[${mask}][${j}]: arrive at ${j} from the best city k of ${prevMask}: min over k of dp[${prevMask}][k] + w(k, ${j}) = dp[${prevMask}][${k}] + ${w} = ${d + w}.`;
  const byDp = [...cands].sort((a, b) => a[1] - b[1])[0];      // ignores the last edge
  const byEdge = [...cands].sort((a, b) => a[2] - b[2])[0];    // nearest neighbour (greedy)
  for (const [k, d, w] of [byDp, byEdge]) if (k !== undefined && d + w !== best) out.push(msg(k, d, w));
  return out;
}

export const tsp = {
  topicId: 'advanced-dp',
  subtopicId: 'bitmask-dp',
  title: 'Bitmask DP: the Travelling Salesman (Held–Karp)',
  summary: 'Use a bitmask of visited cities as part of the DP state to find the cheapest round trip in O(2ⁿ · n²) instead of O(n!).',
  content: {
    introduction: `**Bitmask DP** stores a **set** as the bits of an integer: bit i is 1 when element i is in the set. With n ≤ 20 or so, every subset fits in one number, and a DP can be indexed by "which elements have been used so far".

The classic example is the **travelling salesman problem (TSP)**: visit every city exactly once and return to the start, as cheaply as possible. Trying every order costs O(n!). The **Held–Karp** DP observes that to extend a partial route you only need to know **which cities were visited** and **where you are now** — not the order:

**dp[S][j]** = cheapest path that starts at city 0, visits exactly the cities in S, and ends at j.

**dp[S][j] = min over k in S∖{j} of dp[S∖{j}][k] + w(k, j)**, with dp[{0}][0] = 0. The answer closes the loop: min over j of dp[all][j] + w(j, 0).`,
    motivation: 'Many problems ask for the best ordering or the best subset of a small set (assigning n tasks, visiting n places, covering n requirements). Bitmask DP turns factorial or exponential brute force into something feasible for n up to about 20.',
    realWorld: ['Delivery and pick-up route planning for a few stops', 'Drilling or soldering paths in circuit-board manufacturing', 'Assigning n jobs to n workers (assignment by bitmask)', 'Planning a visit order in games and puzzles', 'Set cover and scheduling with small n'],
    concepts: ['Sets as bitmasks (bit i = element i)', 'mask | (1 << i), mask & (1 << i), mask ^ (1 << i)', 'State = (visited set, current city)', 'Processing subsets in increasing size', 'Reconstructing the tour', 'O(2ⁿ · n²) vs O(n!)'],
    howItWorks: ['dp[{0}][0] = 0; everything else ∞.', 'For every set S containing 0 (smallest sets first) and every j in S, j ≠ 0: dp[S][j] = min over k of dp[S without j][k] + w(k, j).', 'Answer: min over j of dp[all cities][j] + w(j, 0).', 'Remember the best k for each cell to read the tour backwards.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(2ⁿ · n²)', note: '2ⁿ sets × n end cities × n predecessors.' },
        { label: 'Space', value: 'O(2ⁿ · n)', note: 'One entry per (set, end city).' },
        { label: 'Brute force', value: 'O(n!)', note: 'n = 15: 15! ≈ 1.3 × 10¹² tours vs 2¹⁵ · 15² ≈ 7.4 × 10⁶ steps.' },
      ],
      properties: ['Exact (optimal)', 'Exponential — only for small n', 'TSP is NP-hard: no polynomial algorithm is known'],
    },
    advantages: ['Exact optimum, far faster than trying every order', 'Bit operations make set handling cheap', 'The same pattern solves assignment, Hamiltonian paths and covering problems'],
    limitations: ['Memory and time explode beyond n ≈ 20–25', 'Large instances need heuristics or approximation (nearest neighbour, 2-opt, Christofides)', 'This visualizer is limited to 5 cities'],
    mistakes: [
      { mistake: 'Storing only the visited set, not the current city.', fix: 'The cost of the next step depends on where you are: the state needs both.' },
      { mistake: 'Going to the nearest unvisited city (greedy).', fix: 'Nearest neighbour is a heuristic and can be far from optimal; the DP tries every predecessor.' },
      { mistake: 'Writing 1 << i + 1 for "bit i+1".', fix: '+ binds tighter than <<; write 1 << (i + 1).' },
    ],
  },
  visual: {
    fields: [weightedEdgesField('edges', 'Roads between cities (city-city:cost)', { maxNodes: 5, maxEdges: 10, maxWeight: 99 })],
    defaults: { edges: SQUARE },
    presets: [
      { label: 'Four cities (best tour 80)', input: { edges: SQUARE } },
      { label: 'Five cities where greedy fails', input: { edges: [[0, 1, 1], [0, 2, 3], [0, 3, 9], [0, 4, 2], [1, 2, 2], [1, 3, 7], [1, 4, 8], [2, 3, 1], [2, 4, 9], [3, 4, 2]] } },
      { label: 'Missing road: fewer tours possible', input: { edges: [[0, 1, 4], [0, 2, 6], [1, 3, 5], [2, 3, 3], [1, 2, 2]] } },
      { label: 'No tour exists', input: { edges: [[0, 1, 1], [1, 2, 1], [2, 3, 1]] } },
    ],
    random: () => ({ edges: complete(Math.random, 4) }),
    validate: ({ edges }) => (Math.max(...edges.flatMap(([u, v]) => [u, v])) < 2 ? 'Use at least three cities (0, 1, 2 …).' : null),
    trace: ({ edges }) => traceTsp(edges),
    View: DPView,
    legend: [{ mark: 'active', label: 'Cell being computed' }, { mark: 'compare', label: 'Best predecessor' }, { mark: 'found', label: 'Start / last city of the best tour' }],
  },
  code: {
    pseudo: `dp[{0}][0] ← 0; all other dp ← ∞                     //@init
for each set S containing 0, in increasing size do
  for each j in S, j ≠ 0 do
    dp[S][j] ← min over k in S−{j} of dp[S−{j}][k] + w(k, j)   //@cell
best ← min over j of dp[ALL][j] + w(j, 0)
if best = ∞ then no tour exists                       //@no-tour
return best                                          //@done`,
    python: `import math


def tsp(n, edges):
    w = [[math.inf] * n for _ in range(n)]
    for u, v, c in edges:
        w[u][v] = w[v][u] = min(w[u][v], c)
    dp = [[math.inf] * n for _ in range(1 << n)]
    dp[1][0] = 0                                       #@init
    for mask in sorted(range(1 << n), key=lambda m: bin(m).count("1")):
        if not mask & 1:
            continue
        for j in range(1, n):
            if mask & (1 << j):
                prev = mask ^ (1 << j)
                dp[mask][j] = min(dp[prev][k] + w[k][j] for k in range(n) if prev & (1 << k))   #@cell
    best = min(dp[(1 << n) - 1][j] + w[j][0] for j in range(1, n))
    if best == math.inf:
        return None                                    #@no-tour
    return best                                        #@done


print(tsp(4, [(0, 1, 10), (0, 2, 15), (0, 3, 20), (1, 2, 35), (1, 3, 25), (2, 3, 30)]))`,
    cpp: `#include <algorithm>
#include <climits>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n = 4;
    const long long INF = LLONG_MAX / 4;
    vector<vector<long long>> w(n, vector<long long>(n, INF));
    int edges[][3] = {{0, 1, 10}, {0, 2, 15}, {0, 3, 20}, {1, 2, 35}, {1, 3, 25}, {2, 3, 30}};
    for (auto& e : edges) w[e[0]][e[1]] = w[e[1]][e[0]] = e[2];
    vector<vector<long long>> dp(1 << n, vector<long long>(n, INF));
    dp[1][0] = 0;                                                          //@init
    for (int mask = 1; mask < (1 << n); mask++) {          // numeric order: every subset comes before its supersets
        if (!(mask & 1)) continue;
        for (int j = 1; j < n; j++) {
            if (!(mask & (1 << j))) continue;
            int prev = mask ^ (1 << j);
            for (int k = 0; k < n; k++)
                if ((prev & (1 << k)) && dp[prev][k] < INF && w[k][j] < INF)
                    dp[mask][j] = min(dp[mask][j], dp[prev][k] + w[k][j]);   //@cell
        }
    }
    long long best = INF;
    for (int j = 1; j < n; j++) if (dp[(1 << n) - 1][j] < INF && w[j][0] < INF) best = min(best, dp[(1 << n) - 1][j] + w[j][0]);
    if (best == INF) { cout << "no tour" << endl; return 0; }               //@no-tour
    cout << best << endl;                                                  //@done
}`,
    java: `import java.util.Arrays;

public class Tsp {
    public static void main(String[] args) {
        int n = 4;
        final long INF = Long.MAX_VALUE / 4;
        long[][] w = new long[n][n];
        for (long[] row : w) Arrays.fill(row, INF);
        int[][] edges = {{0, 1, 10}, {0, 2, 15}, {0, 3, 20}, {1, 2, 35}, {1, 3, 25}, {2, 3, 30}};
        for (int[] e : edges) { w[e[0]][e[1]] = e[2]; w[e[1]][e[0]] = e[2]; }
        long[][] dp = new long[1 << n][n];
        for (long[] row : dp) Arrays.fill(row, INF);
        dp[1][0] = 0;                                                          //@init
        for (int mask = 1; mask < (1 << n); mask++) {
            if ((mask & 1) == 0) continue;
            for (int j = 1; j < n; j++) {
                if ((mask & (1 << j)) == 0) continue;
                int prev = mask ^ (1 << j);
                for (int k = 0; k < n; k++)
                    if ((prev & (1 << k)) != 0 && dp[prev][k] < INF && w[k][j] < INF)
                        dp[mask][j] = Math.min(dp[mask][j], dp[prev][k] + w[k][j]);   //@cell
            }
        }
        long best = INF;
        for (int j = 1; j < n; j++) if (dp[(1 << n) - 1][j] < INF && w[j][0] < INF) best = Math.min(best, dp[(1 << n) - 1][j] + w[j][0]);
        if (best == INF) { System.out.println("no tour"); return; }           //@no-tour
        System.out.println(best);                                              //@done
    }
}`,
  },
  lineNotes: {
    init: 'Standing at city 0, having visited only city 0, costs nothing.',
    cell: 'To end at j having visited S, the previous city k must be in S without j: try every k.',
    'no-tour': 'Some city cannot be reached or left: no round trip exists.',
    done: 'Close the loop back to city 0 from the best last city.',
  },
  predict: { misconceptions: tspMisconceptions },
  practice: (rng) => [
    { id: 'tsp-mcq-1', type: 'mcq', prompt: 'Which bitmask represents the set {0, 2, 3}?', options: ['0b0111 (7)', '0b1101 (13)', '0b1011 (11)', '0b1110 (14)'], answer: 1, explanation: 'Bits 0, 2 and 3 set: 1 + 4 + 8 = 13.', hint: 'Bit i has value 2ⁱ.' },
    { id: 'tsp-mcq-2', type: 'mcq', prompt: 'Why does the DP state need the current city as well as the visited set?', options: ['To save memory', 'Because the cost of the next move depends on where you are', 'To avoid cycles', 'It does not — the set is enough'], answer: 1, explanation: 'Two routes through the same set can end in different cities, and the next edge cost differs.', hint: 'What does w(k, j) depend on?' },
    { id: 'tsp-mcq-3', type: 'mcq', prompt: 'What is the cheapest tour of the four-city preset?', options: ['65', '80', '85', '95'], answer: 1, explanation: '0 → 1 → 3 → 2 → 0: 10 + 25 + 30 + 15 = 80.', hint: 'Run the preset.', check: () => traceTsp(SQUARE).at(-1).vars.cost === 80 },
    traceState({
      id: 'tsp-trace-1', trace: (i) => traceTsp(i.edges), input: { edges: [[0, 1, 2], [0, 2, 9], [0, 3, 10], [1, 2, 6], [1, 3, 4], [2, 3, 3]] }, rng,
      randomInput: (r) => ({ edges: complete(r, 4) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.cost],
      prompt: (i) => `Cities 0–3 with roads ${wlabel(i.edges)}. What does the cheapest round trip from city 0 cost?`,
      explanation: (i) => { const v = traceTsp(i.edges).at(-1).vars; return `${v.cost}, for example ${v.tour.join(' → ')}.`; },
      hint: 'With 4 cities there are only 3 different tours (up to direction).',
    }),
    predictNext({
      id: 'tsp-next-1', trace: (i) => traceTsp(i.edges), input: { edges: [[0, 1, 1], [0, 2, 3], [0, 3, 9], [0, 4, 2], [1, 2, 2], [1, 3, 7], [1, 4, 8], [2, 3, 1], [2, 4, 9], [3, 4, 2]] }, rng,
      randomInput: (r) => ({ edges: complete(r, 4) }),
      inputLabel: (i) => `roads ${wlabel(i.edges)}`,
      pickIndex: nextAt(['cell'], 3),
      misconceptions: tspMisconceptions,
    }),
    { id: 'tsp-err-1', type: 'find-error', prompt: 'This bitmask DP reads dp values that are not computed yet. Which line is wrong?', code: `for mask in range((1 << n) - 1, 0, -1):
    for j in range(1, n):
        if mask & (1 << j):
            prev = mask ^ (1 << j)
            dp[mask][j] = min(dp[prev][k] + w[k][j] for k in range(n) if prev & (1 << k))`, options: ['for mask in range((1 << n) - 1, 0, -1):', 'if mask & (1 << j):', 'prev = mask ^ (1 << j)', 'dp[mask][j] = min(...)'], answer: 0, explanation: 'prev is a smaller number than mask, so masks must be processed in increasing order (or by increasing size).', hint: 'Which is bigger, prev or mask?' },
  ],
};

// ── Tree DP: maximum-weight independent set ─────────────────────────────────
const randomTree = (r, n = 9) => { const v = [randInt(r, 1, 20)]; for (let i = 1; i < n; i++) v.push(r() < 0.25 ? null : randInt(r, 1, 20)); return v; };
function treeDpMisconceptions({ next }) {
  if (next.line !== 'combine') return [];
  const { node, take, skip, ls, rs, bestL, bestR } = next.vars;
  const T = (a) => `${node}: T = ${node} + S(children) = ${node} + ${a} = ${node + a}`;
  const S = (a, b) => `S = best of each child = ${a} + ${b} = ${a + b}.`;
  return [
    `${T(bestL + bestR)}; ${S(bestL, bestR)}`,   // takes the node AND the best of each child
    `${T(ls + rs)}; ${S(ls, rs)}`,               // a skipped node only adds the children's S values
  ].filter((m) => m !== next.message && !(m.includes(`= ${take};`) && m.endsWith(`= ${skip}.`)));
}

export const treeDp = {
  topicId: 'advanced-dp',
  subtopicId: 'tree-dp',
  title: 'Tree DP: Maximum-Weight Independent Set',
  summary: 'Solve a problem on a tree by combining two answers per node — "take it" and "skip it" — from its children, in post-order.',
  content: {
    introduction: `**Tree DP** computes a value for every node from the values of its **children**, so it runs in **post-order**. Often each node needs **more than one** number, one for each situation its parent might care about.

Example: choose nodes of a tree with the **largest total value** such that **no chosen node is the parent of another chosen node** (a maximum-weight **independent set** — "house robber" on a tree). For each node v keep two values:

- **T(v)** — best total in v’s subtree when v **is taken**: v + Σ S(child), because the children must be skipped;
- **S(v)** — best total when v is **skipped**: Σ max(T(child), S(child)), because each child may do whatever is best.

The answer is **max(T(root), S(root))**. Every node is processed once: **O(n)**, compared with O(2ⁿ) for trying every subset.`,
    motivation: 'Trees appear in file systems, organisation charts, networks and parse trees. Tree DP is how you optimise over them: placing cameras, selecting employees for a party without their managers, computing diameters, or counting configurations.',
    realWorld: ['Inviting employees to a party without their direct managers ("party planning")', 'Placing guards or cameras on a tree network', 'Choosing non-adjacent houses to rob in a tree-shaped street (house robber III)', 'Network design on tree topologies', 'Compilers: optimal instruction selection on expression trees'],
    concepts: ['Post-order processing', 'Several DP values per node (states)', 'Combining children independently', 'Reconstructing the chosen set', 'O(n) time, O(h) recursion', 'Independent sets'],
    howItWorks: ['Visit children before their parent (post-order).', 'Leaf: T = value, S = 0.', 'Internal node: T = value + Σ S(children); S = Σ max(T(child), S(child)).', 'Answer: max(T(root), S(root)); walk down again to see which nodes were taken.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'Constant work per node and edge.' },
        { label: 'Space', value: 'O(n)', note: 'Two values per node; recursion depth O(h).' },
        { label: 'Brute force', value: 'O(2ⁿ · n)', note: 'Every subset, checking it is independent.' },
      ],
      properties: ['Post-order DP', 'Exact', 'On general graphs this problem is NP-hard — trees make it easy'],
    },
    advantages: ['Linear time', 'Easy to extend to more states (e.g. "covered by a child")', 'Works on any rooted tree, not only binary ones'],
    limitations: ['Needs a tree (no cycles); general graphs are much harder', 'Deep trees need iterative post-order to avoid stack overflow', 'Each new problem needs the right choice of states'],
    mistakes: [
      { mistake: 'Taking a node and then the best of its children.', fix: 'A taken node forces its children to be skipped: T uses S(child).' },
      { mistake: 'Making S use only the children’s S values.', fix: 'A skipped node leaves each child free: use max(T, S) per child.' },
      { mistake: 'Greedily taking all nodes on alternate levels.', fix: 'Levels can be the wrong split; the DP decides node by node.' },
    ],
  },
  visual: {
    fields: [levelOrderField('values', 'Tree in level order (node values)', { maxLength: 15, min: 1, max: 99 })],
    defaults: { values: [3, 4, 5, 1, 3, null, 1] },
    presets: [
      { label: 'House robber III [3, 4, 5, 1, 3, null, 1]', input: { values: [3, 4, 5, 1, 3, null, 1] } },
      { label: 'Alternate levels are wrong here', input: { values: [10, 1, 1, 20, null, null, 30] } },
      { label: 'A heavy root', input: { values: [50, 10, 10, 10, 10, 10, 10] } },
      { label: 'Chain (like house robber on a street)', input: { values: [2, 7, null, 9, null, 3, null, 1] } },
    ],
    random: () => ({ values: randomTree(Math.random) }),
    trace: ({ values }) => traceTreeIndependentSet(values),
    View: BstView,
    legend: [{ mark: 'active', label: 'Node being computed' }, { mark: 'compare', label: 'Its children' }, { mark: 'found', label: 'Chosen in the best set' }],
  },
  code: {
    pseudo: `start the post-order walk at the root                //@init
function solve(v)  →  (T, S)
  if v is a leaf then return (v.value, 0)            //@leaf
  T ← v.value + Σ S(child)
  S ← Σ max(T(child), S(child))                      //@combine
  return (T, S)
answer ← max(T(root), S(root))                       //@done`,
    python: `class Node:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def solve(node):
    """Return (take, skip) for this subtree."""
    if node is None:
        return 0, 0
    lt, ls = solve(node.left)
    rt, rs = solve(node.right)
    if node.left is None and node.right is None:
        return node.val, 0                             #@leaf
    take = node.val + ls + rs
    skip = max(lt, ls) + max(rt, rs)                   #@combine
    return take, skip


root = Node(3, Node(4, Node(1), Node(3)), Node(5, None, Node(1)))   #@init
print(max(solve(root)))                                #@done`,
    cpp: `#include <algorithm>
#include <iostream>
#include <utility>
using namespace std;

struct Node { int val; Node* left; Node* right; };

pair<int, int> solve(Node* n) {           // {take, skip}
    if (!n) return {0, 0};
    auto [lt, ls] = solve(n->left);
    auto [rt, rs] = solve(n->right);
    if (!n->left && !n->right) return {n->val, 0};                      //@leaf
    return {n->val + ls + rs, max(lt, ls) + max(rt, rs)};               //@combine
}

int main() {
    Node a{1, nullptr, nullptr}, b{3, nullptr, nullptr}, c{1, nullptr, nullptr};
    Node l{4, &a, &b}, r{5, nullptr, &c}, root{3, &l, &r};             //@init
    auto [t, s] = solve(&root);
    cout << max(t, s) << endl;                                          //@done
}`,
    java: `public class TreeDp {
    static class Node { int val; Node left, right; Node(int v, Node l, Node r) { val = v; left = l; right = r; } }

    /** Returns {take, skip}. */
    static int[] solve(Node n) {
        if (n == null) return new int[] {0, 0};
        int[] l = solve(n.left), r = solve(n.right);
        if (n.left == null && n.right == null) return new int[] {n.val, 0};             //@leaf
        return new int[] {n.val + l[1] + r[1], Math.max(l[0], l[1]) + Math.max(r[0], r[1])};   //@combine
    }

    public static void main(String[] args) {
        Node root = new Node(3, new Node(4, new Node(1, null, null), new Node(3, null, null)), new Node(5, null, new Node(1, null, null)));   //@init
        int[] ts = solve(root);
        System.out.println(Math.max(ts[0], ts[1]));                          //@done
    }
}`,
  },
  lineNotes: {
    init: 'Root the tree; the walk will finish every child before its parent.',
    leaf: 'A leaf alone: take it (its value) or skip it (0).',
    combine: 'Taking v forces its children out; skipping v lets each child choose its better option.',
    done: 'The root’s better option is the best total for the whole tree.',
  },
  predict: { misconceptions: treeDpMisconceptions },
  practice: (rng) => [
    { id: 'tdp-mcq-1', type: 'mcq', prompt: 'If node v is taken, which values of its children may be used?', options: ['T(child) only', 'S(child) only', 'max(T(child), S(child))', 'None'], answer: 1, explanation: 'A chosen node cannot have a chosen child, so every child must be skipped.', hint: 'What does "independent" forbid?' },
    { id: 'tdp-mcq-2', type: 'mcq', prompt: 'In what order must the nodes be processed?', options: ['Pre-order (parent first)', 'Post-order (children first)', 'Level order', 'Any order'], answer: 1, explanation: 'T and S of a node are built from the children’s values.', hint: 'Which values does a node need?' },
    { id: 'tdp-mcq-3', type: 'mcq', prompt: 'Best total for the tree [3, 4, 5, 1, 3, null, 1]?', options: ['7', '8', '9', '10'], answer: 2, explanation: 'Take 4 and 5: 9 (better than 3 + 1 + 3 + 1 = 8).', hint: 'Run the preset.', check: () => traceTreeIndependentSet([3, 4, 5, 1, 3, null, 1]).at(-1).vars.best === 9 },
    traceState({
      id: 'tdp-trace-1', trace: (i) => traceTreeIndependentSet(i.values), input: { values: [10, 1, 1, 20, null, null, 30] }, rng,
      randomInput: (r) => ({ values: randomTree(r) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.best],
      prompt: (i) => `Tree ${lo(i.values)} (level order, null = no child). What is the largest total of chosen nodes if no chosen node is the parent of another?`,
      explanation: (i) => `${traceTreeIndependentSet(i.values).at(-1).vars.best}.`,
      hint: 'For each node compute T (take) and S (skip) from its children.',
    }),
    predictNext({
      id: 'tdp-next-1', trace: (i) => traceTreeIndependentSet(i.values), input: { values: [3, 4, 5, 1, 3, null, 1] }, rng,
      randomInput: (r) => ({ values: randomTree(r) }),
      inputLabel: (i) => `tree ${lo(i.values)}`,
      pickIndex: nextAt(['combine'], 2),
      misconceptions: treeDpMisconceptions,
    }),
    { id: 'tdp-err-1', type: 'find-error', prompt: 'This tree DP sometimes chooses a parent and its child together. Which line is wrong?', code: `def solve(node):
    if node is None:
        return 0, 0
    lt, ls = solve(node.left)
    rt, rs = solve(node.right)
    take = node.val + max(lt, ls) + max(rt, rs)
    skip = max(lt, ls) + max(rt, rs)
    return take, skip`, options: ['if node is None:', 'lt, ls = solve(node.left)', 'take = node.val + max(lt, ls) + max(rt, rs)', 'skip = max(lt, ls) + max(rt, rs)'], answer: 2, explanation: 'Taking the node must exclude its children: take = node.val + ls + rs.', hint: 'Which child values are allowed when the node is taken?' },
  ],
};

export default [tsp, treeDp];
