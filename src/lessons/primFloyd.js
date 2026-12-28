import { traceFloydWarshall, tracePrim } from '../algorithms/graphAlgorithms';
import { DPView, GraphView } from '../engine/views/StructureViews';
import { directedWeightedEdgesField, intField, weightedEdgesField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const wlabel = (edges) => edges.map(([u, v, w]) => `${u}-${v}:${w}`).join(', ');
const dlabel = (edges) => edges.map(([u, v, w]) => `${u}>${v}:${w}`).join(', ');
const nextAt = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
function randomConnected(r, n = 6) {
  const edges = [];
  for (let v = 1; v < n; v++) edges.push([randInt(r, 0, v - 1), v, randInt(r, 1, 12)]);
  for (let k = 0; k < 4; k++) {
    const u = randInt(r, 0, n - 1); const v = randInt(r, 0, n - 1);
    if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([Math.min(u, v), Math.max(u, v), randInt(r, 1, 12)]);
  }
  return edges;
}

// ── Prim ────────────────────────────────────────────────────────────────────
function primMisconceptions({ next }) {
  const out = [];
  if (next.line === 'pick' && next.vars.via !== null) {
    const { u, total, key } = next.vars;
    const before = total - key;
    for (const [v, k, p] of next.vars.candidates) {
      if (v !== u && p !== null) out.push(`Pick ${v}: the smallest key outside the tree (${k}, edge ${p}-${v}). MST weight ${before + k}.`); // not the minimum key
    }
  }
  if (next.line === 'update' && next.vars.ku > 0) {
    const { u, v, w, old, ku } = next.vars;
    out.push(`Edge ${u}-${v} (${w}) is cheaper than key[${v}] = ${old}: set key[${v}] = ${ku + w}, parent ${u}.`); // Dijkstra's rule (distance from the start)
  }
  return out.slice(0, 3);
}

export const prim = {
  topicId: 'graph-algorithms',
  subtopicId: 'prims-mst',
  title: 'Prim’s Minimum Spanning Tree',
  summary: 'Grow one tree from a start vertex, always adding the cheapest edge that connects a new vertex to it.',
  content: {
    introduction: `**Prim’s algorithm** builds a minimum spanning tree (MST) by growing a single tree. It keeps, for every vertex v outside the tree, **key[v]** — the weight of the cheapest edge joining v to the tree so far.

Each round it **picks the outside vertex with the smallest key**, adds it (with that edge) to the tree, and then **updates the keys** of its neighbours: if edge u–v is cheaper than key[v], key[v] = weight(u, v).

Prim and Kruskal both produce an MST (the **cut property** guarantees it): Kruskal sorts all edges and joins components; Prim grows one component. Prim looks like Dijkstra, with one crucial difference — **key[v] is a single edge weight**, not a distance from the start.`,
    motivation: 'Prim’s algorithm is the natural choice for dense graphs and shows how one greedy idea (cheapest edge across the cut) can be implemented with very different data structures (an array for O(V²), a heap for O(E log V)).',
    realWorld: ['Network design (cables, pipelines) on dense graphs', 'Maze generation (randomised Prim)', 'Clustering and approximation algorithms', 'Approximating travelling-salesman tours'],
    concepts: ['Growing one tree', 'key[v] = cheapest edge into the tree', 'Cut property', 'Prim vs Kruskal', 'Prim vs Dijkstra (edge weight vs path length)', 'O(V²) array vs O(E log V) heap'],
    howItWorks: ['Set key[start] = 0 and every other key to ∞.', 'Repeat: pick the vertex u outside the tree with the smallest key and add it.', 'For each neighbour v of u still outside the tree: if weight(u, v) < key[v], set key[v] = weight(u, v) and parent[v] = u.', 'Stop when every vertex is in the tree (or the remaining keys are ∞: the graph is disconnected).'],
    complexity: {
      rows: [
        { label: 'Array version', value: 'O(V²)', note: 'V rounds, each scanning all keys — best for dense graphs.' },
        { label: 'Binary-heap version', value: 'O(E log V)', note: 'Best for sparse graphs.' },
        { label: 'Space', value: 'O(V)', note: 'key, parent and in-tree arrays.' },
      ],
      properties: ['Greedy', 'Optimal (cut property)', 'Needs a connected graph for a full tree'],
    },
    advantages: ['Simple O(V²) version needs no sorting or union-find', 'Excellent for dense graphs', 'Can stop early once the needed vertices are joined'],
    limitations: ['Spans only the start vertex’s component', 'The heap version needs decrease-key or lazy deletion', 'Undirected graphs only'],
    mistakes: [
      { mistake: 'Setting key[v] = key[u] + w (Dijkstra’s rule).', fix: 'Prim keeps the cheapest single EDGE into the tree: key[v] = w.' },
      { mistake: 'Updating vertices already in the tree.', fix: 'Only outside vertices have keys that matter.' },
      { mistake: 'Always extending from the most recently added vertex.', fix: 'Pick the minimum key over ALL outside vertices.' },
    ],
  },
  visual: {
    fields: [weightedEdgesField('edges', 'Weighted edges', { maxNodes: 8, maxEdges: 14, maxWeight: 99 }), intField('start', 'Start vertex', { min: 0, max: 7 })],
    defaults: { edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2], [4, 5, 6], [3, 5, 7]], start: 0 },
    presets: [
      { label: 'Six cities (same graph as Kruskal)', input: { edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2], [4, 5, 6], [3, 5, 7]], start: 0 } },
      { label: 'Dense: complete graph on 5', input: { edges: [[0, 1, 2], [0, 2, 3], [0, 3, 1], [0, 4, 4], [1, 2, 5], [1, 3, 6], [1, 4, 2], [2, 3, 3], [2, 4, 7], [3, 4, 5]], start: 2 } },
      { label: 'Prim is not Dijkstra', input: { edges: [[0, 1, 5], [0, 2, 3], [2, 1, 3]], start: 0 } },
      { label: 'Disconnected graph', input: { edges: [[0, 1, 2], [1, 2, 3], [3, 4, 1]], start: 0 } },
    ],
    random: () => ({ edges: randomConnected(Math.random), start: 0 }),
    validate: ({ edges, start }) => (edges.some(([u, v]) => u === start || v === start) ? null : `Vertex ${start} has no edges — pick a start vertex that appears in the graph.`),
    trace: ({ edges, start }) => tracePrim(edges, start),
    View: GraphView,
    legend: [{ mark: 'found', label: 'Just added' }, { mark: 'active', label: 'Key improved' }, { mark: 'visited', label: 'In the tree' }],
  },
  code: {
    pseudo: `function prim(V, adj, s)
  key[v] ← ∞, inTree[v] ← false for all v; key[s] ← 0   //@init
  repeat V times
    u ← the vertex not in the tree with the smallest key
    if key[u] = ∞ then stop (disconnected)               //@unreachable
    inTree[u] ← true; total ← total + key[u]            //@pick
    for each edge (u, v, w) do
      if not inTree[v] and w < key[v] then
        key[v] ← w; parent[v] ← u                       //@update
  return total                                         //@done`,
    python: `import math


def prim(n, edges, start):
    adj = [[] for _ in range(n)]
    for u, v, w in edges:
        adj[u].append((v, w))
        adj[v].append((u, w))
    key = [math.inf] * n
    in_tree = [False] * n
    key[start] = 0                                     #@init
    total = 0
    for _ in range(n):
        u = min((v for v in range(n) if not in_tree[v]), key=lambda v: key[v])
        if key[u] == math.inf:
            break                                      #@unreachable
        in_tree[u] = True
        total += key[u]                                #@pick
        for v, w in adj[u]:
            if not in_tree[v] and w < key[v]:
                key[v] = w                             #@update
    return total                                       #@done


print(prim(6, [(0, 1, 4), (0, 2, 3), (1, 2, 1), (1, 3, 2), (2, 3, 4), (3, 4, 2), (4, 5, 6), (3, 5, 7)], 0))`,
    cpp: `#include <climits>
#include <iostream>
#include <utility>
#include <vector>
using namespace std;

int prim(int n, const vector<vector<pair<int, int>>>& adj, int start) {
    vector<int> key(n, INT_MAX);
    vector<bool> inTree(n, false);
    key[start] = 0;                                                    //@init
    int total = 0;
    for (int round = 0; round < n; round++) {
        int u = -1;
        for (int v = 0; v < n; v++) if (!inTree[v] && (u == -1 || key[v] < key[u])) u = v;
        if (key[u] == INT_MAX) break;                                  //@unreachable
        inTree[u] = true; total += key[u];                             //@pick
        for (auto [v, w] : adj[u])
            if (!inTree[v] && w < key[v]) key[v] = w;                  //@update
    }
    return total;                                                      //@done
}

int main() {
    int n = 6;
    vector<vector<pair<int, int>>> adj(n);
    int edges[][3] = {{0, 1, 4}, {0, 2, 3}, {1, 2, 1}, {1, 3, 2}, {2, 3, 4}, {3, 4, 2}, {4, 5, 6}, {3, 5, 7}};
    for (auto& e : edges) { adj[e[0]].push_back({e[1], e[2]}); adj[e[1]].push_back({e[0], e[2]}); }
    cout << prim(n, adj, 0) << endl;
}`,
    java: `import java.util.*;

public class Prim {
    static int prim(int n, int[][] edges, int start) {
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(new int[] {e[1], e[2]}); adj.get(e[1]).add(new int[] {e[0], e[2]}); }
        int[] key = new int[n];
        boolean[] inTree = new boolean[n];
        Arrays.fill(key, Integer.MAX_VALUE);
        key[start] = 0;                                                    //@init
        int total = 0;
        for (int round = 0; round < n; round++) {
            int u = -1;
            for (int v = 0; v < n; v++) if (!inTree[v] && (u == -1 || key[v] < key[u])) u = v;
            if (key[u] == Integer.MAX_VALUE) break;                        //@unreachable
            inTree[u] = true; total += key[u];                             //@pick
            for (int[] vw : adj.get(u))
                if (!inTree[vw[0]] && vw[1] < key[vw[0]]) key[vw[0]] = vw[1];   //@update
        }
        return total;                                                      //@done
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1, 4}, {0, 2, 3}, {1, 2, 1}, {1, 3, 2}, {2, 3, 4}, {3, 4, 2}, {4, 5, 6}, {3, 5, 7}};
        System.out.println(prim(6, edges, 0));
    }
}`,
  },
  lineNotes: {
    init: 'Only the start vertex can be reached for free.',
    unreachable: 'Every outside vertex has key ∞: the rest of the graph is not connected.',
    pick: 'The cheapest edge crossing from the tree to the outside — safe by the cut property.',
    update: 'A cheaper single edge into the tree was found for this neighbour.',
    done: 'The tree spans the component with minimum total weight.',
  },
  predict: { misconceptions: primMisconceptions },
  practice: (rng) => [
    { id: 'pr-mcq-1', type: 'mcq', prompt: 'What does key[v] mean in Prim’s algorithm?', options: ['The distance from the start vertex to v', 'The weight of the cheapest edge joining v to the tree so far', 'The number of edges on the path to v', 'The degree of v'], answer: 1, explanation: 'Prim compares single edges; Dijkstra compares whole path lengths.', hint: 'Prim is about edges, not paths.' },
    { id: 'pr-mcq-2', type: 'mcq', prompt: 'Edges 0-1:5, 0-2:3, 2-1:3, start 0. Which edge does Prim use to reach 1?', options: ['0-1 (5)', '2-1 (3)', 'Both', 'Neither'], answer: 1, explanation: 'After adding 2, key[1] = min(5, 3) = 3 via 2-1. Dijkstra would compare 5 with 3 + 3 = 6 and keep 0-1.', hint: 'Run the "Prim is not Dijkstra" preset.', check: () => tracePrim([[0, 1, 5], [0, 2, 3], [2, 1, 3]], 0).at(-1).vars.total === 6 },
    { id: 'pr-mcq-3', type: 'mcq', prompt: 'Which version of Prim is best for a dense graph (E ≈ V²)?', options: ['Array, O(V²)', 'Binary heap, O(E log V)', 'Both are the same', 'Neither works on dense graphs'], answer: 0, explanation: 'With E ≈ V², the heap version is O(V² log V); the array version is O(V²).', hint: 'Substitute E = V².' },
    traceState({
      id: 'pr-trace-1', trace: (i) => tracePrim(i.edges, 0), input: { edges: [[0, 1, 2], [0, 2, 6], [1, 2, 3], [1, 3, 8], [2, 3, 4]] }, rng,
      randomInput: (r) => ({ edges: randomConnected(r, 5) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.total],
      prompt: (i) => `Edges ${wlabel(i.edges)}, start 0. What is the total weight of Prim’s minimum spanning tree?`,
      explanation: (i) => `${tracePrim(i.edges, 0).at(-1).vars.total}.`,
      hint: 'Grow from 0, always adding the cheapest edge that reaches a new vertex.',
    }),
    predictNext({
      id: 'pr-next-1', trace: (i) => tracePrim(i.edges, 0), input: { edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2]] }, rng,
      randomInput: (r) => ({ edges: randomConnected(r, 6) }),
      inputLabel: (i) => `edges ${wlabel(i.edges)}, start 0`,
      stateLabel: (cur) => `Keys: ${Object.entries(cur.state.sub).map(([v, k]) => `${v}: ${k}`).join(', ')}.`,
      pickIndex: nextAt(['pick', 'update']),
      misconceptions: primMisconceptions,
    }),
    { id: 'pr-err-1', type: 'find-error', prompt: 'This "Prim" sometimes returns a tree that is not minimum. Which line is wrong?', code: `for v, w in adj[u]:
    if not in_tree[v] and key[u] + w < key[v]:
        key[v] = key[u] + w`, options: ['for v, w in adj[u]:', 'if not in_tree[v] and key[u] + w < key[v]:', 'key[v] = key[u] + w', 'Both the condition and the assignment'], answer: 3, explanation: 'Adding key[u] turns it into Dijkstra (shortest paths). Prim compares and stores the single edge weight w.', hint: 'What should key[v] hold?' },
  ],
};

// ── Floyd–Warshall ──────────────────────────────────────────────────────────
function randomDigraph(r, n = 4) {
  const edges = [];
  for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && r() < 0.4) edges.push([u, v, randInt(r, 1, 9)]);
  if (!edges.length) edges.push([0, 1, 3]);
  return edges;
}
function fwMisconceptions({ cur, next }) {
  if (next.line !== 'relax') return [];
  const { i, j, k, a, b, d } = next.vars;
  const out = [];
  const sym = cur.state.table[j]?.[i];
  if (i !== j && sym !== undefined) out.push(`dist[${i}][${k}] + dist[${k}][${j}] = ${a} + ${b} = ${d} < ${sym}: route ${j} → ${i} through ${k}.`); // treats the graph as undirected
  out.push(`dist[${i}][${k}] + dist[${k}][${j}] = ${a} + ${b} = ${Math.max(a, b)} < ${next.vars.old}: route ${i} → ${j} through ${k}.`); // takes the longer half instead of the sum
  return out.filter((m) => !m.includes(`= ${d} < ${d}`));
}

export const floydWarshall = {
  topicId: 'graph-algorithms',
  subtopicId: 'floyd-warshall',
  title: 'Floyd–Warshall All-Pairs Shortest Paths',
  summary: 'Shortest distances between every pair of vertices with a three-line dynamic program over "allowed intermediate vertices".',
  content: {
    introduction: `**Floyd–Warshall** computes the shortest distance between **every pair** of vertices of a directed weighted graph (negative edges allowed, negative cycles detected).

It is dynamic programming over which vertices a path may pass through. After phase k, **dist[i][j]** is the shortest path from i to j that uses only vertices 0 … k in between. Moving from phase k − 1 to k there are two choices: avoid k, or go through it:

**dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])**

Three nested loops — **k outermost** — and the table is updated in place. If some dist[i][i] becomes negative, vertex i lies on a negative cycle.`,
    motivation: 'When you need distances between all pairs (routing tables, transitive closure, "how far is every city from every other"), running Dijkstra from every vertex is fiddly and fails with negative weights. Floyd–Warshall is three loops and handles negative edges.',
    realWorld: ['Routing tables in small networks', 'Distance tables between cities', 'Transitive closure (reachability) of relations', 'Detecting arbitrage (negative cycles)', 'Precomputing all distances in games and puzzles'],
    concepts: ['All-pairs shortest paths', 'DP over allowed intermediate vertices', 'k must be the outer loop', 'In-place update', 'Negative cycle: dist[i][i] < 0', 'O(V³) time, O(V²) space'],
    howItWorks: ['Initialise dist with 0 on the diagonal, the edge weights, and ∞ elsewhere.', 'For k = 0 … V − 1, for every i and j: if dist[i][k] + dist[k][j] < dist[i][j], update dist[i][j].', 'Finally, any negative dist[i][i] reveals a negative cycle.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V³)', note: 'Exactly V³ checks.' },
        { label: 'Space', value: 'O(V²)', note: 'The distance matrix (updated in place).' },
        { label: 'vs V × Dijkstra', value: 'O(V·E log V)', note: 'Better for sparse graphs without negative edges.' },
      ],
      properties: ['Dynamic programming', 'Negative edges allowed', 'Detects negative cycles'],
    },
    advantages: ['Very short, hard to get wrong', 'All pairs at once', 'Handles negative edges'],
    limitations: ['O(V³): only for a few hundred vertices', 'O(V²) memory', 'Paths need an extra "next" matrix to be reconstructed'],
    mistakes: [
      { mistake: 'Putting the k loop inside the i and j loops.', fix: 'k must be outermost: phase k needs every pair finished for phase k − 1.' },
      { mistake: 'Adding ∞ + w with fixed-width integers.', fix: 'Skip pairs where dist[i][k] or dist[k][j] is ∞, or use a large-but-safe sentinel.' },
      { mistake: 'Treating a directed graph as symmetric.', fix: 'dist[i][j] and dist[j][i] are different entries.' },
    ],
  },
  visual: {
    fields: [directedWeightedEdgesField('edges', 'Directed weighted edges', { maxNodes: 6, maxEdges: 14 })],
    defaults: { edges: [[0, 1, 3], [0, 3, 7], [1, 0, 8], [1, 2, 2], [2, 0, 5], [2, 3, 1], [3, 0, 2]] },
    presets: [
      { label: 'Four vertices (textbook)', input: { edges: [[0, 1, 3], [0, 3, 7], [1, 0, 8], [1, 2, 2], [2, 0, 5], [2, 3, 1], [3, 0, 2]] } },
      { label: 'Negative edge, no negative cycle', input: { edges: [[0, 1, 4], [0, 2, 1], [2, 1, -2], [1, 3, 2]] } },
      { label: 'Negative cycle', input: { edges: [[0, 1, 1], [1, 2, -1], [2, 0, -1]] } },
      { label: 'A chain: paths appear phase by phase', input: { edges: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1]] } },
    ],
    random: () => ({ edges: randomDigraph(Math.random) }),
    trace: ({ edges }) => traceFloydWarshall(edges),
    View: DPView,
    legend: [{ mark: 'active', label: 'Entry improved' }, { mark: 'compare', label: 'The two halves through k' }, { mark: 'eliminated', label: 'Negative cycle' }],
  },
  code: {
    pseudo: `function floydWarshall(V, edges)
  dist[i][j] ← 0 if i = j, w(i, j) if there is an edge, else ∞   //@init
  for k ← 0 to V − 1 do                                //@phase
    for i ← 0 to V − 1 do
      for j ← 0 to V − 1 do
        if dist[i][k] + dist[k][j] < dist[i][j] then
          dist[i][j] ← dist[i][k] + dist[k][j]         //@relax
  if dist[i][i] < 0 for some i then report negative cycle   //@negative-cycle
  return dist                                          //@done`,
    python: `import math


def floyd_warshall(n, edges):
    dist = [[0 if i == j else math.inf for j in range(n)] for i in range(n)]
    for u, v, w in edges:
        dist[u][v] = min(dist[u][v], w)                #@init
    for k in range(n):                                 #@phase
        for i in range(n):
            for j in range(n):
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] = dist[i][k] + dist[k][j]   #@relax
    if any(dist[i][i] < 0 for i in range(n)):
        return None                                    #@negative-cycle
    return dist                                        #@done


print(floyd_warshall(4, [(0, 1, 3), (0, 3, 7), (1, 0, 8), (1, 2, 2), (2, 0, 5), (2, 3, 1), (3, 0, 2)]))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

const long long INF = 1e15;

int main() {
    int n = 4;
    vector<vector<long long>> dist(n, vector<long long>(n, INF));
    for (int i = 0; i < n; i++) dist[i][i] = 0;
    int edges[][3] = {{0, 1, 3}, {0, 3, 7}, {1, 0, 8}, {1, 2, 2}, {2, 0, 5}, {2, 3, 1}, {3, 0, 2}};
    for (auto& e : edges) dist[e[0]][e[1]] = min(dist[e[0]][e[1]], (long long)e[2]);   //@init
    for (int k = 0; k < n; k++)                                                         //@phase
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
                if (dist[i][k] < INF && dist[k][j] < INF && dist[i][k] + dist[k][j] < dist[i][j])
                    dist[i][j] = dist[i][k] + dist[k][j];                              //@relax
    for (int i = 0; i < n; i++) if (dist[i][i] < 0) { cout << "negative cycle" << endl; return 0; }   //@negative-cycle
    for (auto& row : dist) { for (long long d : row) cout << d << " "; cout << "| "; }   //@done
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class FloydWarshall {
    static final long INF = Long.MAX_VALUE / 4;

    public static void main(String[] args) {
        int n = 4;
        long[][] dist = new long[n][n];
        for (long[] row : dist) Arrays.fill(row, INF);
        for (int i = 0; i < n; i++) dist[i][i] = 0;
        int[][] edges = {{0, 1, 3}, {0, 3, 7}, {1, 0, 8}, {1, 2, 2}, {2, 0, 5}, {2, 3, 1}, {3, 0, 2}};
        for (int[] e : edges) dist[e[0]][e[1]] = Math.min(dist[e[0]][e[1]], e[2]);       //@init
        for (int k = 0; k < n; k++)                                                      //@phase
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++)
                    if (dist[i][k] + dist[k][j] < dist[i][j]) dist[i][j] = dist[i][k] + dist[k][j];   //@relax
        for (int i = 0; i < n; i++) if (dist[i][i] < 0) { System.out.println("negative cycle"); return; }   //@negative-cycle
        System.out.println(Arrays.deepToString(dist));                                  //@done
    }
}`,
  },
  lineNotes: {
    init: 'Direct edges only: no intermediate vertex allowed yet.',
    phase: 'Now paths may also pass through vertex k.',
    relax: 'Going through k is shorter than the best path found so far.',
    'negative-cycle': 'A vertex that can reach itself at negative cost lies on a negative cycle.',
    done: 'Every entry is the shortest distance from its row vertex to its column vertex.',
  },
  predict: { misconceptions: fwMisconceptions },
  practice: (rng) => [
    { id: 'fw-mcq-1', type: 'mcq', prompt: 'Which loop must be the outermost in Floyd–Warshall?', options: ['i (from)', 'j (to)', 'k (intermediate vertex)', 'Any order works'], answer: 2, explanation: 'Phase k uses results of phase k − 1 for every pair, so k is outermost.', hint: 'What does each phase allow?' },
    { id: 'fw-mcq-2', type: 'mcq', prompt: 'After Floyd–Warshall, dist[2][2] = −3. What does it mean?', options: ['Vertex 2 is unreachable', 'Vertex 2 lies on a negative cycle', 'An overflow happened', 'Nothing — diagonal entries are ignored'], answer: 1, explanation: 'Going from 2 back to 2 costs less than 0: there is a negative cycle through 2.', hint: 'The diagonal starts at 0.' },
    { id: 'fw-mcq-3', type: 'mcq', prompt: 'In the textbook preset, what is the shortest distance from 1 to 0?', options: ['8', '7', '5', '3'], answer: 2, explanation: '1 → 2 → 3 → 0 costs 2 + 1 + 2 = 5, better than the direct 8.', hint: 'Run the preset.', check: () => traceFloydWarshall([[0, 1, 3], [0, 3, 7], [1, 0, 8], [1, 2, 2], [2, 0, 5], [2, 3, 1], [3, 0, 2]]).at(-1).vars.dist[1][0] === 5 },
    traceState({
      id: 'fw-trace-1', trace: (i) => traceFloydWarshall(i.edges, 3), input: { edges: [[0, 1, 4], [1, 2, 1], [0, 2, 9], [2, 0, 2]] }, rng,
      randomInput: (r) => ({ edges: randomDigraph(r, 3).filter(([u, v]) => u < 3 && v < 3).concat([[0, 1, 5], [1, 2, 4]]).filter((e, k, all) => all.findIndex(([a, b]) => a === e[0] && b === e[1]) === k) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.dist[0].map((x) => (x === '∞' ? -1 : x)),
      prompt: (i) => `Directed edges ${dlabel(i.edges)} on vertices 0, 1, 2. Type the shortest distances from 0: dist[0][0], dist[0][1], dist[0][2] (−1 for unreachable).`,
      explanation: (i) => `${traceFloydWarshall(i.edges, 3).at(-1).vars.dist[0].join(', ')}.`,
      hint: 'Try every path through the intermediate vertices.',
    }),
    predictNext({
      id: 'fw-next-1', trace: (i) => traceFloydWarshall(i.edges), input: { edges: [[0, 1, 3], [0, 3, 7], [1, 0, 8], [1, 2, 2], [2, 0, 5], [2, 3, 1], [3, 0, 2]] }, rng,
      randomInput: (r) => ({ edges: randomDigraph(r, 4) }),
      inputLabel: (i) => `directed edges ${dlabel(i.edges)}`,
      stateLabel: (cur) => `dist rows: ${cur.state.table.map((row, k) => `${k}: [${row.join(', ')}]`).join('; ')}.`,
      pickIndex: nextAt(['relax'], 3),
      misconceptions: fwMisconceptions,
    }),
    { id: 'fw-err-1', type: 'find-error', prompt: 'This Floyd–Warshall misses some shortest paths. Which line is wrong?', code: `for i in range(n):
    for j in range(n):
        for k in range(n):
            if dist[i][k] + dist[k][j] < dist[i][j]:
                dist[i][j] = dist[i][k] + dist[k][j]`, options: ['for i in range(n):', 'for k in range(n):  (as the innermost loop)', 'if dist[i][k] + dist[k][j] < dist[i][j]:', 'dist[i][j] = dist[i][k] + dist[k][j]'], answer: 1, explanation: 'With k innermost, dist[i][k] and dist[k][j] may not be final yet when dist[i][j] is decided. k must be the outer loop.', hint: 'Which loop defines the phases?' },
  ],
};

export default [prim, floydWarshall];
