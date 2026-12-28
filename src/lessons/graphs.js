import { adjacency, graphSize, traceBfs, traceDfs, traceDijkstra, traceTopoSort } from '../algorithms/graphs';
import { GraphView } from '../engine/views/StructureViews';
import { directedEdgesField, edgesField, intField, weightedEdgesField } from '../engine/fields';
import { pickOne, predictNext, traceState } from '../practice/generators';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
/** Random connected graph on n nodes: a random tree plus a few extra edges. */
function seededGraph(rng, n = 6, extra = 2) {
  const edges = [];
  for (let v = 1; v < n; v++) edges.push([Math.floor(rng() * v), v]);
  for (let k = 0; k < extra; k++) {
    const u = Math.floor(rng() * n);
    const v = Math.floor(rng() * n);
    if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([u, v]);
  }
  return edges.map(([a, b]) => (a < b ? [a, b] : [b, a])).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
}
const edgeLabel = (edges) => edges.map(([a, b]) => `${a}-${b}`).join(', ');
const beforeLines = (lines) => (steps, rng) => {
  const idx = steps.map((s, k) => (k > 0 && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0);
  return idx.length ? pickOne(rng, idx) : -1;
};

function bfsMisconceptions({ cur, next }) {
  const adj = adjacency(cur.state.n, cur.state.edges);
  const queue = cur.state.lists[0].items;
  const dist = Object.fromEntries(Object.entries(cur.state.sub).map(([k, v]) => [k, Number(v.slice(2))]));
  const dequeueMsg = (u) => `Dequeue ${u} (distance ${dist[u]}) and visit it. Neighbours of ${u}: [${adj[u].join(', ')}].`;
  const out = [];
  if (next.line === 'check' || next.line === 'enqueue') {
    const { u, v } = next.vars;
    out.push(next.line === 'check' ? `Edge ${u}–${v}: ${v} is new. Mark it visited, distance ${dist[u] + 1}, and enqueue it.` : `Edge ${u}–${v}: ${v} is already visited/queued — skip it.`); // misreads visited
    out.push(`Edge ${u}–${v}: ${v} is new. Mark it visited, distance ${dist[u] + 2}, and enqueue it.`); // wrong distance
    if (dist[v] !== undefined || next.line === 'enqueue') out.push(`Dequeue ${v} (distance ${dist[u] + 1}) and visit it. Neighbours of ${v}: [${adj[v].join(', ')}].`); // goes deeper at once (DFS thinking)
  } else if (next.line === 'dequeue') {
    if (queue.length > 1) out.push(dequeueMsg(queue.at(-1))); // takes the newest (stack behaviour)
    for (const v of queue.slice(1, -1)) out.push(dequeueMsg(v));
  }
  return out;
}

function dfsMisconceptions({ cur, next }) {
  const adj = adjacency(cur.state.n, cur.state.edges);
  const visited = new Set(cur.state.lists[1].items);
  const stack = cur.state.lists[0].items; // call stack after the current step
  const edgeMsg = (u, v, seen = visited.has(v)) => (seen ? `Edge ${u}–${v}: ${v} already visited — skip.` : `Edge ${u}–${v}: ${v} is unvisited — go deeper: call dfs(${v}). ${u} waits on the call stack.`);
  const backtrack = (u, to) => `All neighbours of ${u} explored — return (backtrack)${to !== undefined ? ` to ${to}` : ''}.`;
  const visitMsg = (v) => `Visit ${v}: mark it visited. Neighbours: [${adj[v].join(', ')}].`;
  const out = [];
  if (next.line === 'check' || next.line === 'recurse') {
    const { u, v } = next.vars;
    out.push(edgeMsg(u, v, !visited.has(v))); // misreads visited
    const later = adj[u].find((w) => w > v && !visited.has(w));
    if (later !== undefined) out.push(edgeMsg(u, later)); // skips a neighbour
    out.push(backtrack(u, stack.at(-2))); // gives up on u too early
  } else if (next.line === 'visit') {
    const v = next.vars.u;
    const u = cur.vars.u;
    const sibling = adj[u].find((w) => w !== v && !visited.has(w));
    if (sibling !== undefined) out.push(visitMsg(sibling)); // BFS thinking: finish u's neighbours first
    out.push(`Back in dfs(${u}) after finishing ${v}; continue with ${u}'s remaining neighbours.`); // returns before exploring v
    const after = adj[u].find((w) => w > v);
    if (after !== undefined) out.push(edgeMsg(u, after)); // keeps scanning u instead of going deeper
  } else if (next.line === 'scan') {
    // cur = backtrack out of a child; the parent p is now on top of the stack
    const p = stack.at(-1);
    out.push(backtrack(p, stack.at(-2))); // forgets p's remaining neighbours
    const unvisited = [...Array(cur.state.n).keys()].find((w) => !visited.has(w));
    if (unvisited !== undefined) out.push(visitMsg(unvisited)); // jumps to an unrelated node
    if (stack.length > 1) out.push(`Back in dfs(${stack.at(-2)}) after finishing ${p}; continue with ${stack.at(-2)}'s remaining neighbours.`); // returns two levels
  } else if (next.line === 'backtrack') {
    const u = stack.at(-1);
    const seen = adj[u].find((w) => visited.has(w));
    if (seen !== undefined) out.push(edgeMsg(u, seen, false)); // forgets the visited check
    if (stack.length > 2) out.push(backtrack(u, stack[0])); // returns to the start instead of the caller
    const unvisited = [...Array(cur.state.n).keys()].find((w) => !visited.has(w));
    if (unvisited !== undefined) out.push(visitMsg(unvisited));
  }
  return out;
}

const graphFields = [
  edgesField('edges', 'Edges (undirected)', { maxNodes: 8, maxEdges: 14 }),
  intField('start', 'Start node', { min: 0, max: 7 }),
];
const validateStart = ({ edges, start }) => (start >= graphSize(edges, 0) ? `Start node ${start} does not appear in any edge (largest node is ${graphSize(edges, 0) - 1}).` : null);
const presets = [
  { label: 'Square with a tail', input: { edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]], start: 0 } },
  { label: 'Tree-shaped graph', input: { edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]], start: 0 } },
  { label: 'Cycle of 6', input: { edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]], start: 0 } },
  { label: 'Two components', input: { edges: [[0, 1], [1, 2], [3, 4]], start: 0 } },
  { label: 'Dense graph', input: { edges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 4], [2, 5], [3, 5], [4, 5], [5, 6]], start: 0 } },
];
const randomGraph = () => {
  const n = 6;
  const edges = [];
  for (let v = 1; v < n; v++) edges.push([Math.floor(Math.random() * v), v]); // random tree → connected
  for (let k = 0; k < 3; k++) {
    const u = Math.floor(Math.random() * n);
    const v = Math.floor(Math.random() * n);
    if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([u, v]);
  }
  return { edges, start: 0 };
};

const sharedGraphCode = {
  adjacencyNote: 'Adjacency lists with neighbours in ascending order, so the visit order is deterministic.',
};

export const bfs = {
  topicId: 'graphs',
  subtopicId: 'bfs',
  title: 'Breadth-First Search (BFS)',
  summary: 'Explore a graph level by level with a queue; finds fewest-edge distances.',
  content: {
    introduction: `**Breadth-first search** explores a graph outward from a start vertex in **layers**: first the start, then all its neighbours (distance 1), then their unvisited neighbours (distance 2), and so on.

It uses a **queue**: vertices are processed in the order they were discovered. A **visited** set ensures each vertex is queued only once.

Because layers are processed in order, BFS gives the **shortest path in number of edges** from the start to every reachable vertex.`,
    motivation: 'BFS answers "how few steps?" questions in unweighted graphs — degrees of separation in a social network, fewest moves in a puzzle, minimum hops in a network. It is also the template for many other graph algorithms (bipartite check, multi-source BFS, Edmonds–Karp).',
    realWorld: ['Shortest path in unweighted graphs (fewest hops / moves)', 'Social networks: friends-of-friends, degrees of separation', 'Web crawlers exploring links level by level', 'GPS and games: grid/maze shortest paths', 'Broadcasting in computer networks'],
    concepts: ['Graph = vertices + edges; adjacency list representation', 'Queue (FIFO) gives level-by-level order', 'Visited set prevents revisiting and infinite loops on cycles', 'Distance labels d(v) = d(u) + 1', 'BFS tree', 'O(V + E) time'],
    howItWorks: ['Mark the start visited with distance 0 and enqueue it.', 'While the queue is not empty: dequeue u and visit it.', 'For each neighbour v of u: if v is not visited, mark it visited, set dist[v] = dist[u] + 1 and enqueue it.', 'When the queue is empty, every vertex reachable from the start has been visited.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V + E)', note: 'Each vertex is enqueued once; each edge is examined twice (undirected).' },
        { label: 'Space', value: 'O(V)', note: 'Visited set, distances and the queue.' },
        { label: 'Shortest path (unweighted)', value: 'O(V + E)', note: 'Distances come for free.' },
        { label: 'Adjacency matrix version', value: 'O(V²)', note: 'Scanning a full row for every vertex.' },
      ],
      properties: ['Queue-based', 'Level order', 'Optimal for unweighted shortest paths'],
    },
    advantages: ['Finds fewest-edge paths', 'Linear time in the size of the graph', 'Simple iterative implementation (no recursion depth issues)'],
    limitations: ['Does not handle weighted edges — use Dijkstra', 'Can need a lot of memory for wide graphs (the whole frontier is stored)'],
    mistakes: [
      { mistake: 'Marking a vertex visited when it is DEQUEUED instead of when it is ENQUEUED.', fix: 'Then the same vertex can be queued several times. Mark it as soon as you enqueue it.' },
      { mistake: 'Using a stack by accident (e.g. list.pop() in Python).', fix: 'That turns BFS into a DFS-like order. Use a FIFO queue (deque.popleft).' },
      { mistake: 'Expecting BFS to visit unreachable vertices.', fix: 'BFS only reaches the start\'s connected component. Loop over all vertices to cover every component.' },
    ],
  },
  visual: {
    fields: graphFields,
    defaults: presets[0].input,
    presets,
    random: randomGraph,
    validate: validateStart,
    trace: ({ edges, start }) => traceBfs(edges, start),
    View: GraphView,
    legend: [{ mark: 'current', label: 'Being processed' }, { mark: 'frontier', label: 'In the queue' }, { mark: 'visited', label: 'Visited' }, { mark: 'path', label: 'BFS tree edge' }],
  },
  code: {
    pseudo: `procedure BFS(G, s)
  visited ← {s}; dist[s] ← 0; Q ← queue [s]    //@init
  while Q is not empty do
    u ← dequeue(Q)                            //@dequeue
    for each neighbour v of u do              //@scan
      if v ∉ visited then                     //@check
        visited ← visited ∪ {v}; dist[v] ← dist[u] + 1; enqueue(Q, v)   //@enqueue
  // every vertex reachable from s has been visited   //@done`,
    python: `from collections import deque


def bfs(adj, start):
    visited = {start}                     #@init
    dist = {start: 0}
    queue = deque([start])
    order = []
    while queue:
        u = queue.popleft()               #@dequeue
        order.append(u)
        for v in adj[u]:                  #@scan
            if v not in visited:          #@check
                visited.add(v)            #@enqueue
                dist[v] = dist[u] + 1
                queue.append(v)
    return order, dist                    #@done


edges = [(0, 1), (0, 2), (1, 3), (2, 3), (3, 4)]
adj = {v: [] for v in range(5)}
for u, v in edges:
    adj[u].append(v)
    adj[v].append(u)
print(bfs(adj, 0))`,
    cpp: `#include <iostream>
#include <queue>
#include <vector>
using namespace std;

vector<int> bfs(const vector<vector<int>>& adj, int start, vector<int>& dist) {
    vector<bool> visited(adj.size(), false);
    dist.assign(adj.size(), -1);
    queue<int> q;
    visited[start] = true; dist[start] = 0; q.push(start);   //@init
    vector<int> order;
    while (!q.empty()) {
        int u = q.front(); q.pop();                          //@dequeue
        order.push_back(u);
        for (int v : adj[u]) {                               //@scan
            if (!visited[v]) {                               //@check
                visited[v] = true; dist[v] = dist[u] + 1; q.push(v);   //@enqueue
            }
        }
    }
    return order;                                            //@done
}

int main() {
    vector<vector<int>> adj(5);
    int edges[][2] = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}};
    for (auto& e : edges) { adj[e[0]].push_back(e[1]); adj[e[1]].push_back(e[0]); }
    vector<int> dist;
    for (int v : bfs(adj, 0, dist)) cout << v << "(d=" << dist[v] << ") ";
    cout << endl;
}`,
    java: `import java.util.*;

public class BFS {
    static List<Integer> bfs(List<List<Integer>> adj, int start, int[] dist) {
        boolean[] visited = new boolean[adj.size()];
        Arrays.fill(dist, -1);
        Deque<Integer> q = new ArrayDeque<>();
        visited[start] = true; dist[start] = 0; q.add(start);   //@init
        List<Integer> order = new ArrayList<>();
        while (!q.isEmpty()) {
            int u = q.poll();                                   //@dequeue
            order.add(u);
            for (int v : adj.get(u)) {                          //@scan
                if (!visited[v]) {                              //@check
                    visited[v] = true; dist[v] = dist[u] + 1; q.add(v);   //@enqueue
                }
            }
        }
        return order;                                           //@done
    }

    public static void main(String[] args) {
        int n = 5;
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}};
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        int[] dist = new int[n];
        System.out.println(bfs(adj, 0, dist) + " " + Arrays.toString(dist));
    }
}`,
  },
  lineNotes: {
    init: 'The start is discovered at distance 0 and waits in the queue.',
    dequeue: 'Take the vertex that was discovered earliest — this is what makes BFS level-by-level.',
    scan: sharedGraphCode.adjacencyNote,
    check: 'Skip neighbours that are already visited or waiting in the queue.',
    enqueue: 'A newly discovered vertex is one edge further than u; mark it now so it is queued only once.',
    done: 'The queue is empty: everything reachable has been explored.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: bfsMisconceptions },
  practice: (rng) => [
    { id: 'bfs-mcq-1', type: 'mcq', prompt: 'Which data structure gives BFS its level-by-level order?', options: ['Stack', 'Queue', 'Priority queue', 'Hash map'], answer: 1, explanation: 'First discovered, first processed — all distance-k vertices are processed before any distance-(k+1) vertex.', hint: 'FIFO or LIFO?' },
    { id: 'bfs-mcq-2', type: 'mcq', prompt: 'On which kind of graph does BFS directly give shortest paths?', options: ['Weighted with positive weights', 'Unweighted (or all edges equal weight)', 'Graphs with negative weights', 'Only trees'], answer: 1, explanation: 'BFS minimises the number of edges. With different weights, use Dijkstra.', hint: 'What does BFS count?' },
    { id: 'bfs-mcq-3', type: 'mcq', prompt: 'What is the time complexity of BFS with adjacency lists?', options: ['O(V)', 'O(E)', 'O(V + E)', 'O(V · E)'], answer: 2, explanation: 'Every vertex is dequeued once and every adjacency list is scanned once.', hint: 'Count vertex work and edge work separately.' },
    traceState({
      id: 'bfs-trace-1', trace: (i) => traceBfs(i.edges, 0), input: { edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]] }, rng,
      randomInput: (r) => ({ edges: seededGraph(r, 7, 2) }),
      pick: (s) => s.at(-1), select: (s) => s.state.lists[1].items,
      prompt: (i) => `Edges ${edgeLabel(i.edges)} (undirected; neighbours in ascending order). Type the BFS visit order from 0.`,
      explanation: (i) => { const s = traceBfs(i.edges, 0).at(-1).state; const by = {}; for (const v of s.lists[1].items) (by[s.sub[v]] ??= []).push(v); return Object.entries(by).map(([d, vs]) => `${d.replace('d=', 'distance ')}: ${vs.join(', ')}`).join('; ') + '.'; },
      hint: 'Finish each level before the next: visit all neighbours of a node before going further.',
    }),
    { id: 'bfs-out-1', type: 'predict-output', prompt: 'Edges 0-1, 1-2, 2-3, 3-4, 4-5, 5-0 (a 6-cycle). What is the BFS distance from 0 to 3?', options: ['1', '2', '3', '5'], answer: 2, explanation: 'Both ways around the cycle take 3 edges.', hint: 'Count edges along the shorter way.', check: () => traceBfs([[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]], 0).at(-1).state.sub[3] === 'd=3' },
    predictNext({
      id: 'bfs-next-1', trace: (i) => traceBfs(i.edges, i.start), input: { edges: [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4]], start: 0 }, rng,
      randomInput: (r) => ({ edges: seededGraph(r), start: 0 }),
      inputLabel: (i) => `edges ${edgeLabel(i.edges)}; start ${i.start}`,
      stateLabel: (cur) => `Queue (front → rear) after this step: [${cur.state.lists[0].items.join(', ')}]; visited so far: [${cur.state.lists[1].items.join(', ')}].`,
      pickIndex: beforeLines(['check', 'enqueue', 'dequeue']),
      misconceptions: bfsMisconceptions,
    }),
  ],
};

export const dfs = {
  topicId: 'graphs',
  subtopicId: 'dfs',
  title: 'Depth-First Search (DFS)',
  summary: 'Go as deep as possible along each path before backtracking, using recursion (a stack).',
  content: {
    introduction: `**Depth-first search** starts at a vertex and keeps moving to an **unvisited neighbour**, going deeper and deeper, until it reaches a vertex with no unvisited neighbours. Then it **backtracks** to the most recent vertex that still has unexplored neighbours.

The natural implementation is **recursive**: dfs(u) marks u visited and calls dfs(v) for each unvisited neighbour v. The **call stack** remembers the path back.`,
    motivation: 'DFS is the backbone of many graph algorithms: detecting cycles, topological sorting, finding connected and strongly connected components, articulation points, maze generation and backtracking search in puzzles.',
    realWorld: ['Topological sort of tasks / build dependencies', 'Cycle detection (e.g. deadlock detection, dependency loops)', 'Maze generation and solving', 'Finding connected components (flood fill in paint programs)', 'Backtracking: Sudoku, N-Queens'],
    concepts: ['Recursion and the call stack (or an explicit stack)', 'Visited set', 'Backtracking', 'DFS tree and discovery order', 'O(V + E) time'],
    howItWorks: ['dfs(u): mark u visited (record it in the visit order).', 'For each neighbour v of u in order: if v is unvisited, call dfs(v).', 'When all neighbours are done, return — this is backtracking to the caller.', 'Call dfs(start).'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V + E)', note: 'Each vertex visited once, each edge examined twice (undirected).' },
        { label: 'Space', value: 'O(V)', note: 'Visited set + recursion stack (up to V deep on a path-shaped graph).' },
        { label: 'Adjacency matrix version', value: 'O(V²)', note: 'Scanning a full row per vertex.' },
        { label: 'Components (loop over all vertices)', value: 'O(V + E)', note: 'Still linear overall.' },
      ],
      properties: ['Stack / recursion based', 'Goes deep first', 'Not shortest-path'],
    },
    advantages: ['Simple recursive code', 'Uses memory proportional to the depth of the path', 'Foundation for topological sort, cycle detection, SCCs and backtracking'],
    limitations: ['Does NOT find shortest paths', 'Deep graphs can overflow the recursion stack — use an explicit stack', 'Visit order depends on neighbour order'],
    mistakes: [
      { mistake: 'Forgetting the visited check.', fix: 'On any cycle DFS would recurse forever. Check visited before recursing.' },
      { mistake: 'Assuming DFS gives the shortest path to each vertex.', fix: 'It finds A path, not the shortest one. Use BFS for fewest edges.' },
      { mistake: 'Marking visited after the recursive calls.', fix: 'Mark a vertex visited as soon as you enter it, or two branches may both explore it.' },
    ],
  },
  visual: {
    fields: graphFields,
    defaults: presets[0].input,
    presets,
    random: randomGraph,
    validate: validateStart,
    trace: ({ edges, start }) => traceDfs(edges, start),
    View: GraphView,
    legend: [{ mark: 'current', label: 'Current vertex' }, { mark: 'frontier', label: 'On the call stack' }, { mark: 'visited', label: 'Finished' }, { mark: 'path', label: 'DFS tree edge' }],
  },
  code: {
    pseudo: `procedure DFS(G, u)
  visited ← visited ∪ {u}            //@visit
  for each neighbour v of u do       //@scan
    if v ∉ visited then              //@check
      DFS(G, v)                      //@recurse
  return                             //@backtrack
// call DFS(G, start)                //@done`,
    python: `import sys


def dfs(adj, u, visited, order):
    visited.add(u)                          #@visit
    order.append(u)
    for v in adj[u]:                        #@scan
        if v not in visited:                #@check
            dfs(adj, v, visited, order)     #@recurse
    return order                            #@backtrack


sys.setrecursionlimit(10000)
edges = [(0, 1), (0, 2), (1, 3), (2, 3), (3, 4)]
adj = {v: [] for v in range(5)}
for a, b in edges:
    adj[a].append(b)
    adj[b].append(a)
for v in adj:
    adj[v].sort()
print(dfs(adj, 0, set(), []))               #@done`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

void dfs(const vector<vector<int>>& adj, int u, vector<bool>& visited, vector<int>& order) {
    visited[u] = true;                          //@visit
    order.push_back(u);
    for (int v : adj[u]) {                      //@scan
        if (!visited[v]) {                      //@check
            dfs(adj, v, visited, order);        //@recurse
        }
    }
}                                               //@backtrack

int main() {
    vector<vector<int>> adj(5);
    int edges[][2] = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}};
    for (auto& e : edges) { adj[e[0]].push_back(e[1]); adj[e[1]].push_back(e[0]); }
    vector<bool> visited(5, false);
    vector<int> order;
    dfs(adj, 0, visited, order);
    for (int v : order) cout << v << " ";       //@done
    cout << endl;
}`,
    java: `import java.util.*;

public class DFS {
    static void dfs(List<List<Integer>> adj, int u, boolean[] visited, List<Integer> order) {
        visited[u] = true;                      //@visit
        order.add(u);
        for (int v : adj.get(u)) {              //@scan
            if (!visited[v]) {                  //@check
                dfs(adj, v, visited, order);    //@recurse
            }
        }
    }                                           //@backtrack

    public static void main(String[] args) {
        int n = 5;
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}};
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        List<Integer> order = new ArrayList<>();
        dfs(adj, 0, new boolean[n], order);
        System.out.println(order);              //@done
    }
}`,
  },
  lineNotes: {
    visit: 'Entering a vertex: mark it visited immediately.',
    scan: 'Try the neighbours one by one (ascending order here).',
    check: 'Only unvisited neighbours are explored — this is what stops infinite loops on cycles.',
    recurse: 'Go deeper. The current vertex waits on the call stack until the recursive call returns.',
    backtrack: 'No unvisited neighbours left: return to the caller (backtrack).',
    done: 'The initial call has returned; DFS from the start is complete.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: dfsMisconceptions },
  practice: (rng) => [
    { id: 'dfs-mcq-1', type: 'mcq', prompt: 'What stores "where to go back to" in recursive DFS?', options: ['A queue', 'The call stack', 'A heap', 'The visited set'], answer: 1, explanation: 'Each recursive call waits on the call stack; returning from a call is backtracking.', hint: 'What happens when a function returns?' },
    { id: 'dfs-mcq-2', type: 'mcq', prompt: 'Which task is DFS NOT suitable for on its own?', options: ['Detecting a cycle', 'Topological sorting', 'Finding the fewest-edge path', 'Counting connected components'], answer: 2, explanation: 'DFS finds some path, not necessarily the shortest. BFS gives fewest edges.', hint: 'Which search explores by distance?' },
    { id: 'dfs-mcq-3', type: 'mcq', prompt: 'What happens if DFS forgets to check "visited" on a graph with a cycle?', options: ['It is just slower', 'It recurses forever (stack overflow)', 'It skips some vertices', 'Nothing'], answer: 1, explanation: 'It keeps going around the cycle, calling itself without end.', hint: 'Follow 0 → 1 → 2 → 0 → …' },
    traceState({
      id: 'dfs-trace-1', trace: (i) => traceDfs(i.edges, 0), input: { edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]] }, rng,
      randomInput: (r) => ({ edges: seededGraph(r, 7, 2) }),
      pick: (s) => s.at(-1), select: (s) => s.state.lists[1].items,
      prompt: (i) => `Edges ${edgeLabel(i.edges)} (undirected; neighbours ascending). Type the DFS visit order from 0.`,
      explanation: (i) => `Go as deep as possible, always taking the smallest unvisited neighbour, and backtrack when stuck: ${traceDfs(i.edges, 0).at(-1).state.lists[1].items.join(' → ')}.`,
      hint: 'Always take the smallest unvisited neighbour and go deeper; backtrack only when every neighbour is visited.',
    }),
    { id: 'dfs-out-1', type: 'predict-output', prompt: 'Edges 0-1, 0-2, 1-3, 2-3, 3-4 from 0: compare BFS and DFS visit orders. Which is the DFS order?', options: ['0, 1, 2, 3, 4', '0, 1, 3, 2, 4', '0, 2, 3, 1, 4', '0, 1, 3, 4, 2'], answer: 1, explanation: 'DFS: 0 → 1 → 3 → (2 is unvisited, smaller than 4) 2, back to 3 → 4. BFS would be 0, 1, 2, 3, 4.', hint: 'From 3, the neighbours are 1, 2, 4 — which unvisited one comes first?', check: () => traceDfs([[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]], 0).at(-1).state.lists[1].items.join() === '0,1,3,2,4' },
    predictNext({
      id: 'dfs-next-1', trace: (i) => traceDfs(i.edges, i.start), input: { edges: [[0, 1], [1, 2], [0, 3], [2, 3], [3, 4]], start: 0 }, rng,
      randomInput: (r) => ({ edges: seededGraph(r), start: 0 }),
      inputLabel: (i) => `edges ${edgeLabel(i.edges)}; start ${i.start}`,
      stateLabel: (cur) => `Call stack (bottom → top) after this step: [${cur.state.lists[0].items.join(', ')}]; visited so far: [${cur.state.lists[1].items.join(', ')}].`,
      pickIndex: beforeLines(['check', 'recurse', 'visit', 'scan', 'backtrack']),
      misconceptions: dfsMisconceptions,
    }),
  ],
};

// ── DSA batch 1: topological sort (Kahn) ────────────────────────────────────
function randomDag(r, n = 6) {
  const perm = Array.from({ length: n }, (_, i) => i).sort(() => r() - 0.5);
  const edges = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (r() < 0.35) edges.push([perm[i], perm[j]]);
  for (let i = 1; i < n; i++) if (!edges.some(([u, v]) => u === perm[i] || v === perm[i])) edges.push([perm[i - 1], perm[i]]);
  return edges;
}
const arrows = (edges) => edges.map(([u, v]) => `${u}→${v}`).join(', ');
function topoMisconceptions({ next }) {
  const out = [];
  if (next.line === 'enqueue' || next.line === 'decrement') {
    const { u, v, indeg } = next.vars;
    out.push(next.line === 'enqueue'
      ? `Remove edge ${u}→${v}: in-degree of ${v} drops to 1 — it still waits for 1 more.`
      : `Remove edge ${u}→${v}: in-degree of ${v} drops to 0, so all its prerequisites are done. Queue ${v}.`);
    out.push(`Remove edge ${u}→${v}: in-degree of ${v} drops to ${indeg + 2} — it still waits for ${indeg + 2} more.`);
  } else if (next.line === 'dequeue') {
    const { u } = next.vars;
    out.push(`Take ${u + 1} from the queue and append it to the order. Its outgoing edges: [].`);
  }
  return out;
}

export const topologicalSort = {
  topicId: 'graphs',
  subtopicId: 'topological-sort',
  title: 'Topological Sort',
  summary: 'Order the tasks of a dependency graph so that every task comes after its prerequisites (Kahn\'s algorithm).',
  content: {
    introduction: `A **directed acyclic graph (DAG)** describes dependencies: an edge u→v means "u must happen before v". A **topological order** lists every vertex so that every edge points forward.

**Kahn's algorithm** repeatedly takes a vertex with **in-degree 0** (no unfinished prerequisites):

1. Count the incoming edges of every vertex.
2. Put all vertices with in-degree 0 in a queue.
3. Take a vertex from the queue, output it, and "remove" its outgoing edges: each target's in-degree drops by 1; a target that reaches 0 joins the queue.
4. If every vertex was output, the order is valid. If some are left, they are stuck on a **cycle** — no order exists.`,
    motivation: 'Build systems, course planners, spreadsheets and package managers all need "what can I do next?". Topological sort answers it in linear time and doubles as a cycle detector.',
    realWorld: ['Build tools: compile files after the files they depend on', 'Course prerequisites: a valid semester plan', 'Spreadsheet recalculation order', 'Package managers installing dependencies first', 'Task scheduling in project management'],
    concepts: ['Directed edges and in-degree', 'DAG (no directed cycle)', 'In-degree 0 = ready', 'Queue of ready vertices', 'Cycle detection: leftovers', 'O(V + E)'],
    howItWorks: ['Compute every in-degree.', 'Queue all vertices with in-degree 0.', 'Dequeue u, append it to the order.', 'For each edge u→v: decrease in-degree of v; if it becomes 0, enqueue v.', 'Repeat until the queue is empty.', 'Fewer than V vertices output → the graph has a cycle.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V + E)', note: 'Each vertex is queued once and each edge is removed once.' },
        { label: 'Space', value: 'O(V)', note: 'In-degree array and queue (plus the adjacency lists).' },
        { label: 'Cycle detection', value: 'Free', note: 'Leftover vertices prove a cycle.' },
      ],
      properties: ['Works only on DAGs', 'Several valid orders may exist', 'Same complexity as BFS'],
    },
    advantages: ['Linear time', 'Detects cycles at no extra cost', 'Easy to explain as "do what is ready"', 'A priority queue instead of a queue gives the lexicographically smallest order'],
    limitations: ['No order exists if there is a cycle', 'The order is not unique — tests must accept any valid order', 'Needs the whole graph in memory'],
    mistakes: [
      { mistake: 'Queueing a vertex when its in-degree decreases instead of when it reaches 0.', fix: 'A vertex is ready only after ALL its prerequisites are done.' },
      { mistake: 'Forgetting vertices that start with in-degree 0 but have no edges out.', fix: 'Scan all vertices for in-degree 0 at the start.' },
      { mistake: 'Assuming there is always an answer.', fix: 'Check that the output has V vertices; otherwise report a cycle.' },
    ],
  },
  visual: {
    fields: [directedEdgesField('edges', 'Directed edges', { maxNodes: 8, maxEdges: 14 })],
    defaults: { edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [2, 5], [5, 4]] },
    presets: [
      { label: 'Build steps (diamond)', input: { edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [2, 5], [5, 4]] } },
      { label: 'Two independent chains', input: { edges: [[0, 1], [1, 2], [3, 4], [4, 5]] } },
      { label: 'Has a cycle 1→2→3→1', input: { edges: [[0, 1], [1, 2], [2, 3], [3, 1]] } },
      { label: 'Course plan', input: { edges: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5]] } },
    ],
    random: () => ({ edges: randomDag(Math.random) }),
    trace: ({ edges }) => traceTopoSort(edges),
    View: GraphView,
    legend: [{ mark: 'current', label: 'Being output' }, { mark: 'frontier', label: 'In the queue (ready)' }, { mark: 'visited', label: 'Already in the order' }, { mark: 'compare', label: 'Stuck on a cycle' }],
  },
  code: {
    pseudo: `function topoSort(V, edges)
  indeg[v] ← number of edges into v                //@indegree
  Q ← all v with indeg[v] = 0                       //@sources
  order ← []
  while Q not empty do
    u ← dequeue(Q); append u to order               //@dequeue
    for each edge u→v do
      indeg[v] ← indeg[v] − 1                        //@decrement
      if indeg[v] = 0 then enqueue(Q, v)             //@enqueue
  if |order| < V then report "cycle"                 //@cycle
  return order                                       //@done`,
    python: `from collections import deque


def topo_sort(n, edges):
    out = [[] for _ in range(n)]
    indeg = [0] * n
    for u, v in edges:
        out[u].append(v)
        indeg[v] += 1                                  #@indegree
    queue = deque(v for v in range(n) if indeg[v] == 0)  #@sources
    order = []
    while queue:
        u = queue.popleft()
        order.append(u)                                #@dequeue
        for v in sorted(out[u]):
            indeg[v] -= 1                              #@decrement
            if indeg[v] == 0:
                queue.append(v)                        #@enqueue
    if len(order) < n:
        return None                                    #@cycle
    return order                                       #@done


print(topo_sort(6, [(0, 1), (0, 2), (1, 3), (2, 3), (3, 4), (2, 5), (5, 4)]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

vector<int> topoSort(int n, const vector<pair<int, int>>& edges) {
    vector<vector<int>> out(n);
    vector<int> indeg(n, 0);
    for (auto [u, v] : edges) { out[u].push_back(v); indeg[v]++; }      //@indegree
    queue<int> q;
    for (int v = 0; v < n; v++) if (indeg[v] == 0) q.push(v);            //@sources
    vector<int> order;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        order.push_back(u);                                              //@dequeue
        sort(out[u].begin(), out[u].end());
        for (int v : out[u]) {
            indeg[v]--;                                                  //@decrement
            if (indeg[v] == 0) q.push(v);                                //@enqueue
        }
    }
    if ((int)order.size() < n) return {};                               //@cycle
    return order;                                                        //@done
}

int main() {
    for (int v : topoSort(6, {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}, {2, 5}, {5, 4}})) cout << v << " ";
    cout << endl;
}`,
    java: `import java.util.*;

public class TopoSort {
    static List<Integer> topoSort(int n, int[][] edges) {
        List<List<Integer>> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(new ArrayList<>());
        int[] indeg = new int[n];
        for (int[] e : edges) { out.get(e[0]).add(e[1]); indeg[e[1]]++; }   //@indegree
        Deque<Integer> queue = new ArrayDeque<>();
        for (int v = 0; v < n; v++) if (indeg[v] == 0) queue.add(v);       //@sources
        List<Integer> order = new ArrayList<>();
        while (!queue.isEmpty()) {
            int u = queue.poll();
            order.add(u);                                                  //@dequeue
            Collections.sort(out.get(u));
            for (int v : out.get(u)) {
                indeg[v]--;                                                //@decrement
                if (indeg[v] == 0) queue.add(v);                           //@enqueue
            }
        }
        if (order.size() < n) return null;                                 //@cycle
        return order;                                                      //@done
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}, {2, 5}, {5, 4}};
        System.out.println(topoSort(6, edges));
    }
}`,
  },
  lineNotes: {
    indegree: 'In-degree = number of unfinished prerequisites of a vertex.',
    sources: 'Vertices with in-degree 0 have no prerequisites: they can go first.',
    dequeue: 'Output the next ready vertex. Its dependants are now one step closer to ready.',
    decrement: 'Removing the edge u→v means one prerequisite of v is done.',
    enqueue: 'When the last prerequisite of v is done (in-degree 0), v becomes ready.',
    cycle: 'Vertices that never reach in-degree 0 lie on (or behind) a directed cycle.',
    done: 'Every edge goes from an earlier to a later vertex in this order.',
  },
  predict: { misconceptions: topoMisconceptions },
  practice: (rng) => [
    { id: 'topo-mcq-1', type: 'mcq', prompt: 'Which graphs have a topological order?', options: ['Every directed graph', 'Exactly the directed acyclic graphs (DAGs)', 'Only trees', 'Only graphs with one source'], answer: 1, explanation: 'A directed cycle makes every vertex on it wait for another; with no cycle, some vertex always has in-degree 0.', hint: 'What happens with 1→2→3→1?' },
    { id: 'topo-mcq-2', type: 'mcq', prompt: 'Edges 0→1, 1→2, 3→4, 4→5. Kahn\'s algorithm with a FIFO queue (smallest vertices first) outputs…', options: ['0 1 2 3 4 5', '0 3 1 4 2 5', '3 4 5 0 1 2', '0 1 3 2 4 5'], answer: 1, explanation: 'The queue starts [0, 3]; taking 0 frees 1, taking 3 frees 4, and so on — the two chains interleave.', hint: 'Run "Two independent chains" in the visualizer.', check: () => traceTopoSort([[0, 1], [1, 2], [3, 4], [4, 5]]).at(-1).vars.order.join(' ') === '0 3 1 4 2 5' },
    { id: 'topo-mcq-3', type: 'mcq', prompt: 'Kahn\'s algorithm stops with 4 of 6 vertices output. What does that mean?', options: ['The answer is the 4 vertices', 'The graph has a directed cycle', 'Two vertices are isolated', 'The queue was too small'], answer: 1, explanation: 'Remaining vertices never reached in-degree 0, which only happens when they lie on or depend on a cycle.', hint: 'Why would a vertex never become ready?' },
    traceState({
      id: 'topo-trace-1', trace: (i) => traceTopoSort(i.edges), input: { edges: [[0, 1], [0, 2], [1, 3], [2, 3]] }, rng,
      randomInput: (r) => ({ edges: randomDag(r, 5) }),
      pick: (s) => s.at(-1), select: (s) => s.state.lists[1].items,
      prompt: (i) => `Edges ${arrows(i.edges)}. Using a FIFO queue and visiting each vertex's targets in increasing order, type the topological order Kahn's algorithm outputs.`,
      explanation: (i) => `Order: ${traceTopoSort(i.edges).at(-1).state.lists[1].items.join(', ')}.`,
      hint: 'Start with all in-degree-0 vertices in increasing order; a vertex joins the queue when its in-degree reaches 0.',
    }),
    predictNext({
      id: 'topo-next-1', trace: (i) => traceTopoSort(i.edges), input: { edges: [[0, 2], [1, 2], [2, 3], [2, 4]] }, rng,
      randomInput: (r) => ({ edges: randomDag(r, 5) }),
      inputLabel: (i) => `edges ${arrows(i.edges)}`,
      stateLabel: (cur) => `Queue: [${cur.state.lists[0].items.join(', ')}]; order so far: [${cur.state.lists[1].items.join(', ')}]; ${Object.entries(cur.state.sub).map(([v, x]) => `${v}:${x}`).join(' ')}.`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 1 && ['enqueue', 'decrement'].includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: topoMisconceptions,
    }),
    { id: 'topo-err-1', type: 'find-error', prompt: 'This topological sort sometimes outputs a vertex before one of its prerequisites. Which line is wrong?', code: `for u in order_so_far:
    for v in out[u]:
        indeg[v] -= 1
        if indeg[v] < 2:
            queue.append(v)`, options: ['for u in order_so_far:', 'for v in out[u]:', 'indeg[v] -= 1', 'if indeg[v] < 2:'], answer: 3, explanation: 'v is ready only when its in-degree reaches 0. "< 2" queues it while one prerequisite is still unfinished.', hint: 'When is a vertex ready?' },
  ],
};

// ── DSA batch 1: Dijkstra ───────────────────────────────────────────────────
function randomWeighted(r, n = 6) {
  const edges = [];
  for (let v = 1; v < n; v++) edges.push([Math.floor(r() * v), v, 1 + Math.floor(r() * 9)]);
  for (let k = 0; k < 3; k++) {
    const u = Math.floor(r() * n);
    const v = Math.floor(r() * n);
    if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([Math.min(u, v), Math.max(u, v), 1 + Math.floor(r() * 9)]);
  }
  return edges;
}
const wlabel = (edges) => edges.map(([u, v, w]) => `${u}-${v}:${w}`).join(', ');
function dijkstraMisconceptions({ next }) {
  const out = [];
  if (next.line === 'relax' || next.line === 'keep') {
    const { u, v, w, cand, old } = next.vars;
    const d = cand - w;
    out.push(`Edge ${u}–${v} (weight ${w}): ${d} + ${w} = ${cand} < ${old}. Improve dist[${v}] to ${w} (via ${u}).`); // forgets dist[u]
    if (next.line === 'keep') out.push(`Edge ${u}–${v} (weight ${w}): ${d} + ${w} = ${cand} < ${old}. Improve dist[${v}] to ${cand} (via ${u}).`); // replaces a better value
    else if (old !== '∞') out.push(`Edge ${u}–${v} (weight ${w}): ${d} + ${w} = ${cand} ≥ ${old}. Keep dist[${v}] = ${old}.`); // misses an improvement (never "≥ ∞")
    // Settles v as soon as it is reached (a common mistake the lesson warns about).
    out.push(`Pick the unsettled vertex with the smallest distance: ${v} (d = ${cand}). With non-negative weights no shorter path to ${v} can appear later — settle it.`);
  } else if (next.line === 'pick') {
    const { u, d } = next.vars;
    out.push(`Pick the unsettled vertex with the smallest distance: ${u} (d = ${d + 1}). With non-negative weights no shorter path to ${u} can appear later — settle it.`);
  }
  return out;
}

export const dijkstra = {
  topicId: 'graph-algorithms',
  subtopicId: 'dijkstra',
  title: "Dijkstra's Shortest Paths",
  summary: 'Find the cheapest route from one vertex to all others in a graph with non-negative edge weights.',
  content: {
    introduction: `In a **weighted graph** every edge has a cost. **Dijkstra's algorithm** finds the cheapest path from a start vertex to every other vertex, provided **no weight is negative**.

It keeps a tentative distance **dist[v]** (∞ at first, 0 for the start) and repeats:

1. **Pick** the unsettled vertex u with the smallest dist — its distance is now final (**settled**).
2. **Relax** every edge u–v: if dist[u] + w < dist[v], a cheaper route to v was found, so update dist[v] and remember u as v's predecessor.

The predecessors form a **shortest-path tree**. Why can u be settled? Any other route to u would pass through an unsettled vertex whose dist is already ≥ dist[u], and non-negative weights can only add to it.`,
    motivation: 'BFS finds the fewest edges, but real networks have costs: distance, time, price. Dijkstra is the basis of route planners and network routing, and a classic example of a greedy algorithm that is provably correct.',
    realWorld: ['Maps and GPS navigation', 'Internet routing (OSPF link-state routing)', 'Cheapest flights and transport connections', 'Robot and game path finding (A* extends it)', 'Network latency and cost optimisation'],
    concepts: ['Weighted graph', 'Tentative distance dist[v]', 'Settled vs unsettled vertices', 'Edge relaxation', 'Greedy choice of the closest vertex', 'Shortest-path tree via predecessors', 'Non-negative weights required'],
    howItWorks: ['dist[start] = 0, every other dist = ∞.', 'Pick the unsettled vertex u with the smallest dist and settle it.', 'For each neighbour v of u: if dist[u] + w(u, v) < dist[v], set dist[v] = dist[u] + w and prev[v] = u.', 'Repeat until no reachable vertex is unsettled.', 'Follow prev[] back from any vertex to read its path.'],
    complexity: {
      rows: [
        { label: 'Time (array, shown here)', value: 'O(V²)', note: 'V picks, each scanning all vertices; good for dense graphs.' },
        { label: 'Time (binary heap)', value: 'O((V + E) log V)', note: 'The usual choice for sparse graphs.' },
        { label: 'Space', value: 'O(V)', note: 'dist, prev and settled arrays.' },
      ],
      properties: ['Greedy', 'Single source', 'Weights must be ≥ 0'],
    },
    advantages: ['Exact shortest paths for non-negative weights', 'Gives paths to every vertex in one run', 'Can stop early once the target is settled'],
    limitations: ['Wrong with negative weights (use Bellman–Ford)', 'Explores in all directions (A* uses a heuristic to focus)', 'O(V²) array version is slow for big sparse graphs'],
    mistakes: [
      { mistake: 'Settling a vertex when it is first reached.', fix: 'A vertex is final only when it is the smallest unsettled one; until then dist can still improve.' },
      { mistake: 'Using it with negative edges.', fix: 'A negative edge can make an already settled vertex cheaper later — use Bellman–Ford.' },
      { mistake: 'Relaxing with w instead of dist[u] + w.', fix: 'The candidate is the whole route: distance to u plus the edge.' },
    ],
  },
  visual: {
    fields: [weightedEdgesField('edges', 'Weighted edges', { maxNodes: 8, maxEdges: 14, maxWeight: 99 }), intField('start', 'Start vertex', { min: 0, max: 7 })],
    defaults: { edges: [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3]], start: 0 },
    presets: [
      { label: 'Detour is cheaper', input: { edges: [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3]], start: 0 } },
      { label: 'Grid-like', input: { edges: [[0, 1, 2], [1, 2, 2], [0, 3, 1], [3, 4, 5], [1, 4, 1], [2, 5, 3], [4, 5, 1]], start: 0 } },
      { label: 'Unreachable vertex', input: { edges: [[0, 1, 3], [1, 2, 3], [3, 4, 1]], start: 0 } },
      { label: 'Start in the middle', input: { edges: [[0, 1, 7], [1, 2, 1], [2, 3, 2], [3, 0, 9], [1, 3, 4]], start: 2 } },
    ],
    random: () => ({ edges: randomWeighted(Math.random), start: 0 }),
    validate: ({ edges, start }) => (edges.some(([u, v]) => u === start || v === start) ? null : `Vertex ${start} has no edges — pick a start vertex that appears in the graph.`),
    trace: ({ edges, start }) => traceDijkstra(edges, start),
    View: GraphView,
    legend: [{ mark: 'current', label: 'Being settled' }, { mark: 'frontier', label: 'Reached, not final' }, { mark: 'visited', label: 'Settled (final)' }],
  },
  code: {
    pseudo: `function dijkstra(G, s)
  dist[v] ← ∞ for all v; dist[s] ← 0                //@init
  while some reachable vertex is unsettled do
    u ← unsettled vertex with the smallest dist; settle u   //@pick
    for each edge (u, v, w) with v unsettled do
      if dist[u] + w < dist[v] then
        dist[v] ← dist[u] + w; prev[v] ← u           //@relax
      else keep dist[v]                              //@keep
  return dist, prev                                  //@done`,
    python: `import math


def dijkstra(n, edges, start):
    adj = [[] for _ in range(n)]
    for u, v, w in edges:
        adj[u].append((v, w))
        adj[v].append((u, w))
    dist = [math.inf] * n
    dist[start] = 0                                    #@init
    settled = [False] * n
    while True:
        u = min((v for v in range(n) if not settled[v] and dist[v] < math.inf),
                key=lambda v: dist[v], default=None)
        if u is None:
            break
        settled[u] = True                              #@pick
        for v, w in sorted(adj[u]):
            if settled[v]:
                continue
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w                  #@relax
            else:
                pass  # keep dist[v]                   #@keep
    return dist                                        #@done


print(dijkstra(5, [(0, 1, 4), (0, 2, 1), (2, 1, 2), (1, 3, 1), (2, 3, 5), (3, 4, 3)], 0))`,
    cpp: `#include <climits>
#include <iostream>
#include <vector>
using namespace std;

vector<long long> dijkstra(int n, const vector<vector<int>>& edges, int start) {
    vector<vector<pair<int, int>>> adj(n);
    for (auto& e : edges) { adj[e[0]].push_back({e[1], e[2]}); adj[e[1]].push_back({e[0], e[2]}); }
    vector<long long> dist(n, LLONG_MAX);
    vector<bool> settled(n, false);
    dist[start] = 0;                                                     //@init
    while (true) {
        int u = -1;
        for (int v = 0; v < n; v++)
            if (!settled[v] && dist[v] != LLONG_MAX && (u == -1 || dist[v] < dist[u])) u = v;
        if (u == -1) break;
        settled[u] = true;                                               //@pick
        for (auto [v, w] : adj[u]) {
            if (settled[v]) continue;
            if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;                 //@relax
            else { /* keep dist[v] */ }                                       //@keep
        }
    }
    return dist;                                                         //@done
}

int main() {
    for (long long d : dijkstra(5, {{0, 1, 4}, {0, 2, 1}, {2, 1, 2}, {1, 3, 1}, {2, 3, 5}, {3, 4, 3}}, 0)) cout << d << " ";
    cout << endl;
}`,
    java: `import java.util.*;

public class Dijkstra {
    static long[] dijkstra(int n, int[][] edges, int start) {
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(new int[]{e[1], e[2]}); adj.get(e[1]).add(new int[]{e[0], e[2]}); }
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        boolean[] settled = new boolean[n];
        dist[start] = 0;                                                   //@init
        while (true) {
            int u = -1;
            for (int v = 0; v < n; v++)
                if (!settled[v] && dist[v] != Long.MAX_VALUE && (u == -1 || dist[v] < dist[u])) u = v;
            if (u == -1) break;
            settled[u] = true;                                             //@pick
            for (int[] e : adj.get(u)) {
                if (settled[e[0]]) continue;
                if (dist[u] + e[1] < dist[e[0]]) dist[e[0]] = dist[u] + e[1];   //@relax
                else { /* keep dist[v] */ }                                     //@keep
            }
        }
        return dist;                                                       //@done
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1, 4}, {0, 2, 1}, {2, 1, 2}, {1, 3, 1}, {2, 3, 5}, {3, 4, 3}};
        System.out.println(Arrays.toString(dijkstra(5, edges, 0)));
    }
}`,
  },
  lineNotes: {
    init: 'Nothing is known yet except that the start is 0 away from itself.',
    pick: 'The closest unsettled vertex cannot get cheaper later (weights are ≥ 0), so its distance is final.',
    relax: 'Going through u is cheaper than the best route known so far, so update v and remember u as its predecessor.',
    keep: 'The route through u is not cheaper; the current dist[v] stays.',
    done: 'Every reachable vertex is settled; dist holds the shortest distances.',
  },
  predict: { misconceptions: dijkstraMisconceptions },
  practice: (rng) => [
    { id: 'dij-mcq-1', type: 'mcq', prompt: 'Why does Dijkstra need non-negative edge weights?', options: ['To avoid overflow', 'A negative edge could make an already settled vertex cheaper later', 'Because the graph must be undirected', 'It does not — any weights work'], answer: 1, explanation: 'Settling u assumes no later path can be shorter; a negative edge breaks that. Bellman–Ford handles negative weights.', hint: 'When is a vertex declared final?' },
    { id: 'dij-mcq-2', type: 'mcq', prompt: 'Edges 0-1:4, 0-2:1, 2-1:2, 1-3:1, 2-3:5, 3-4:3, start 0. What is the shortest distance to vertex 4?', options: ['7', '8', '9', '10'], answer: 0, explanation: '0→2 (1) →1 (3) →3 (4) →4 (7). The direct-looking routes are more expensive.', hint: 'Run the default example.', check: () => traceDijkstra([[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3]], 0).at(-1).vars.dist[4] === 7 },
    { id: 'dij-mcq-3', type: 'mcq', prompt: 'With a binary heap, Dijkstra runs in…', options: ['O(V + E)', 'O((V + E) log V)', 'O(V·E)', 'O(E²)'], answer: 1, explanation: 'Each vertex is extracted once and each edge may push one update, each costing O(log V).', hint: 'Count heap operations.' },
    traceState({
      id: 'dij-trace-1', trace: (i) => traceDijkstra(i.edges, 0), input: { edges: [[0, 1, 2], [0, 2, 6], [1, 2, 3], [2, 3, 1]] }, rng,
      randomInput: (r) => ({ edges: randomWeighted(r, 5) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.dist,
      prompt: (i) => `Edges ${wlabel(i.edges)}, start 0. Type the final shortest distances dist[0], dist[1], … in order.`,
      explanation: (i) => `Distances: ${traceDijkstra(i.edges, 0).at(-1).vars.dist.join(', ')}.`,
      hint: 'Settle the closest unsettled vertex each time and relax its edges: dist[v] = min(dist[v], dist[u] + w).',
    }),
    predictNext({
      id: 'dij-next-1', trace: (i) => traceDijkstra(i.edges, 0), input: { edges: [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1]] }, rng,
      randomInput: (r) => ({ edges: randomWeighted(r, 5) }),
      inputLabel: (i) => `edges ${wlabel(i.edges)}, start 0`,
      stateLabel: (cur) => `dist: ${cur.state.lists[1].items.join(', ')}; settled: [${cur.state.lists[0].items.join(', ')}].`,
      // Skip relaxations from the start vertex: with dist[u] = 0, "forgets dist[u]" would equal the right answer.
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 1 && ['relax', 'keep'].includes(steps[k + 1]?.line) && steps[k + 1].vars.cand > steps[k + 1].vars.w ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: dijkstraMisconceptions,
    }),
    { id: 'dij-err-1', type: 'find-error', prompt: 'This Dijkstra gives distances that are too small. Which line is wrong?', code: `while unsettled:
    u = min(unsettled, key=lambda v: dist[v])
    unsettled.remove(u)
    for v, w in adj[u]:
        if w < dist[v]:
            dist[v] = w`, options: ['u = min(unsettled, key=lambda v: dist[v])', 'unsettled.remove(u)', 'for v, w in adj[u]:', 'if w < dist[v]: dist[v] = w'], answer: 3, explanation: 'The candidate route to v is dist[u] + w, not just the last edge w.', hint: 'What is the length of the route through u?' },
  ],
};

export default [bfs, dfs, topologicalSort, dijkstra];
