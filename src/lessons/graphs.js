import { graphSize, traceBfs, traceDfs } from '../algorithms/graphs';
import { GraphView } from '../engine/views/StructureViews';
import { edgesField, intField } from '../engine/fields';
import { predictNext } from '../practice/generators';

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
  practice: () => [
    { id: 'bfs-mcq-1', type: 'mcq', prompt: 'Which data structure gives BFS its level-by-level order?', options: ['Stack', 'Queue', 'Priority queue', 'Hash map'], answer: 1, explanation: 'First discovered, first processed — all distance-k vertices are processed before any distance-(k+1) vertex.', hint: 'FIFO or LIFO?' },
    { id: 'bfs-mcq-2', type: 'mcq', prompt: 'On which kind of graph does BFS directly give shortest paths?', options: ['Weighted with positive weights', 'Unweighted (or all edges equal weight)', 'Graphs with negative weights', 'Only trees'], answer: 1, explanation: 'BFS minimises the number of edges. With different weights, use Dijkstra.', hint: 'What does BFS count?' },
    { id: 'bfs-mcq-3', type: 'mcq', prompt: 'What is the time complexity of BFS with adjacency lists?', options: ['O(V)', 'O(E)', 'O(V + E)', 'O(V · E)'], answer: 2, explanation: 'Every vertex is dequeued once and every adjacency list is scanned once.', hint: 'Count vertex work and edge work separately.' },
    { id: 'bfs-trace-1', type: 'trace', prompt: 'Edges 0-1, 0-2, 1-3, 1-4, 2-5, 2-6 (neighbours in ascending order). Type the BFS visit order from 0.', answer: traceBfs([[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]], 0).at(-1).state.lists[1].items, explanation: 'Level 0: 0; level 1: 1, 2; level 2: 3, 4, 5, 6.', hint: 'Finish each level before the next.' },
    { id: 'bfs-out-1', type: 'predict-output', prompt: 'Edges 0-1, 1-2, 2-3, 3-4, 4-5, 5-0 (a 6-cycle). What is the BFS distance from 0 to 3?', options: ['1', '2', '3', '5'], answer: 2, explanation: 'Both ways around the cycle take 3 edges.', hint: 'Count edges along the shorter way.', check: () => traceBfs([[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]], 0).at(-1).state.sub[3] === 'd=3' },
    predictNext({ id: 'bfs-next-1', trace: (i) => traceBfs(i.edges, i.start), input: { edges: [[0, 1], [0, 2], [1, 2], [2, 3]], start: 0 }, inputLabel: 'edges 0-1, 0-2, 1-2, 2-3; start 0', pickIndex: (s) => s.findIndex((x) => x.line === 'dequeue' && x.vars.u === 1) }),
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
  practice: () => [
    { id: 'dfs-mcq-1', type: 'mcq', prompt: 'What stores "where to go back to" in recursive DFS?', options: ['A queue', 'The call stack', 'A heap', 'The visited set'], answer: 1, explanation: 'Each recursive call waits on the call stack; returning from a call is backtracking.', hint: 'What happens when a function returns?' },
    { id: 'dfs-mcq-2', type: 'mcq', prompt: 'Which task is DFS NOT suitable for on its own?', options: ['Detecting a cycle', 'Topological sorting', 'Finding the fewest-edge path', 'Counting connected components'], answer: 2, explanation: 'DFS finds some path, not necessarily the shortest. BFS gives fewest edges.', hint: 'Which search explores by distance?' },
    { id: 'dfs-mcq-3', type: 'mcq', prompt: 'What happens if DFS forgets to check "visited" on a graph with a cycle?', options: ['It is just slower', 'It recurses forever (stack overflow)', 'It skips some vertices', 'Nothing'], answer: 1, explanation: 'It keeps going around the cycle, calling itself without end.', hint: 'Follow 0 → 1 → 2 → 0 → …' },
    { id: 'dfs-trace-1', type: 'trace', prompt: 'Edges 0-1, 0-2, 1-3, 1-4, 2-5, 2-6 (neighbours ascending). Type the DFS visit order from 0.', answer: traceDfs([[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]], 0).at(-1).state.lists[1].items, explanation: 'Go deep: 0 → 1 → 3, back to 1 → 4, back to 0 → 2 → 5, back → 6.', hint: 'Always take the smallest unvisited neighbour and go deeper.' },
    { id: 'dfs-out-1', type: 'predict-output', prompt: 'Edges 0-1, 0-2, 1-3, 2-3, 3-4 from 0: compare BFS and DFS visit orders. Which is the DFS order?', options: ['0, 1, 2, 3, 4', '0, 1, 3, 2, 4', '0, 2, 3, 1, 4', '0, 1, 3, 4, 2'], answer: 1, explanation: 'DFS: 0 → 1 → 3 → (2 is unvisited, smaller than 4) 2, back to 3 → 4. BFS would be 0, 1, 2, 3, 4.', hint: 'From 3, the neighbours are 1, 2, 4 — which unvisited one comes first?', check: () => traceDfs([[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]], 0).at(-1).state.lists[1].items.join() === '0,1,3,2,4' },
    predictNext({ id: 'dfs-next-1', trace: (i) => traceDfs(i.edges, i.start), input: { edges: [[0, 1], [1, 2], [0, 3]], start: 0 }, inputLabel: 'edges 0-1, 1-2, 0-3; start 0', pickIndex: (s) => s.findIndex((x) => x.line === 'visit' && x.vars.u === 2) }),
  ],
};

export default [bfs, dfs];
