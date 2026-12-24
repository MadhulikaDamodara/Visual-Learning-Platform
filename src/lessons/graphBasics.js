import { traceComponents, traceRepresentation } from '../algorithms/graphBasics';
import { DPView, GraphView } from '../engine/views/StructureViews';
import { edgesField, intField, selectField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const elabel = (edges, directed) => edges.map(([u, v]) => `${u}${directed ? '→' : '–'}${v}`).join(', ');
const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
function randomEdges(r, n, m) {
  const edges = [];
  for (let k = 0; k < m * 3 && edges.length < m; k++) {
    const u = randInt(r, 0, n - 1); const v = randInt(r, 0, n - 1);
    if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([u, v]);
  }
  return edges;
}

// ── Representation ──────────────────────────────────────────────────────────
function reprMisconceptions({ next, input }) {
  const out = [];
  if (next.line === 'scan-list') {
    const { q, neighbours } = next.vars;
    out.push(`With the list: read list ${q} directly — ${input.n} entr${input.n === 1 ? 'y' : 'ies'}: [${neighbours.join(', ')}]. Same neighbours, ${input.n} vs ${input.n} reads.`); // thinks a list is as long as a matrix row
  }
  if (next.line === 'scan-row' && input.directed) {
    const { q } = next.vars;
    const incoming = input.edges.filter(([, v]) => v === q).map(([u]) => u).sort((a, b) => a - b);
    if (incoming.length) out.push(`Neighbours of ${q} with the matrix: scan the whole row ${q} — ${input.n} cells — and keep the 1s: [${incoming.join(', ')}].`); // reads the column (incoming edges)
  }
  return out.filter((m) => m !== next.message);
}

export const representation = {
  topicId: 'graphs',
  subtopicId: 'representation',
  title: 'Graph Representation: Adjacency Matrix vs Adjacency List',
  summary: 'Store a graph as a V × V table of 0s and 1s or as one neighbour list per vertex — and see which operations each makes fast.',
  content: {
    introduction: `A **graph** G = (V, E) is a set of **vertices** joined by **edges**, which may be **directed** (one-way) or **undirected** (two-way), and may carry weights. Before any graph algorithm can run, the graph must be stored. Two standard representations:

- **Adjacency matrix**: a V × V table, M[u][v] = 1 if there is an edge u → v. An undirected edge sets both M[u][v] and M[v][u]. **"Is u–v an edge?" is O(1)**, but the matrix always uses **V² cells**, and listing the neighbours of u means scanning a whole row: **O(V)**.
- **Adjacency list**: for every vertex, the list of its neighbours. It uses **O(V + E)** space (each undirected edge appears twice), and listing the neighbours of u costs **O(degree(u))**; checking one specific edge needs a scan of a list (or a hash set).

Most real graphs are **sparse** (E much smaller than V²), so BFS, DFS, Dijkstra and friends usually use adjacency lists, giving their O(V + E) running times.`,
    motivation: 'The representation decides the running time of every algorithm on top of it: BFS is O(V + E) with lists but O(V²) with a matrix. Choosing well is one of the first design decisions in any graph problem.',
    realWorld: ['Social networks (sparse: lists)', 'Road maps and routing (sparse, weighted lists)', 'Dense similarity or distance tables (matrix)', 'Floyd–Warshall and other all-pairs algorithms (matrix)', 'Web graphs and dependency graphs (lists)'],
    concepts: ['Vertices, edges, directed vs undirected', 'Adjacency matrix: V² space, O(1) edge test', 'Adjacency list: O(V + E) space, O(deg) neighbours', 'Sparse vs dense graphs', 'Degree', 'Edge list as input format'],
    howItWorks: ['Start with an all-zero V × V matrix and V empty lists.', 'For each edge u–v: set M[u][v] (and M[v][u] if undirected) and append v to list u (and u to list v).', 'Neighbours of q: scan row q of the matrix, or read list q directly.'],
    complexity: {
      rows: [
        { label: 'Space', value: 'matrix O(V²) · lists O(V + E)', note: 'For sparse graphs lists are far smaller.' },
        { label: 'Is u–v an edge?', value: 'matrix O(1) · lists O(deg(u))', note: 'Use a hash set per vertex for O(1) with lists.' },
        { label: 'Neighbours of u', value: 'matrix O(V) · lists O(deg(u))', note: 'BFS/DFS over everything: O(V²) vs O(V + E).' },
        { label: 'Add an edge', value: 'O(1) for both', note: '' },
      ],
      properties: ['Lists for sparse graphs', 'Matrix for dense graphs or constant-time edge tests'],
    },
    advantages: ['Matrix: simple, O(1) edge tests, natural for all-pairs algorithms', 'Lists: compact, fast neighbour iteration, the default for most algorithms'],
    limitations: ['Matrix: V² memory even with few edges (V = 100 000 → 10¹⁰ cells)', 'Lists: edge tests need a scan or extra hashing', 'Both need care with multi-edges and self-loops'],
    mistakes: [
      { mistake: 'Adding an undirected edge in only one direction.', fix: 'Set both M[u][v] and M[v][u] (or append to both lists).' },
      { mistake: 'Using a matrix for a huge sparse graph.', fix: 'V² memory explodes; use lists.' },
      { mistake: 'Reading the column instead of the row in a directed matrix.', fix: 'Row u lists edges OUT of u; column u lists edges INTO u.' },
    ],
  },
  visual: {
    fields: [intField('n', 'Vertices (0 … n−1)', { min: 2, max: 7 }), edgesField('edges', 'Edges', { maxNodes: 7, maxEdges: 12 }, 'Pairs like 0-1, 1-2 (u-v; read as u→v when directed)'), selectField('kind', 'Graph', [{ value: 'undirected', label: 'undirected' }, { value: 'directed', label: 'directed' }]), intField('q', 'Show neighbours of', { min: 0, max: 6 })],
    defaults: { n: 5, edges: [[0, 1], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [3, 4]], kind: 'undirected', q: 1 },
    presets: [
      { label: 'Undirected, 5 vertices', input: { n: 5, edges: [[0, 1], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [3, 4]], kind: 'undirected', q: 1 } },
      { label: 'Directed: rows are out-edges', input: { n: 4, edges: [[0, 1], [0, 2], [1, 2], [2, 0], [3, 2]], kind: 'directed', q: 2 } },
      { label: 'Sparse: 7 vertices, 3 edges', input: { n: 7, edges: [[0, 6], [2, 3], [4, 5]], kind: 'undirected', q: 0 } },
    ],
    random: () => ({ n: 6, edges: randomEdges(Math.random, 6, 6), kind: 'undirected', q: 0 }),
    validate: ({ n, edges, q }) => (edges.some(([u, v]) => u >= n || v >= n) || q >= n ? `Use vertices 0 to ${n - 1}.` : null),
    trace: ({ n, edges, kind, q }) => traceRepresentation(n, edges, kind === 'directed', q),
    View: DPView,
    legend: [{ mark: 'active', label: 'Cell just set' }, { mark: 'found', label: 'Neighbour found in the row' }, { mark: 'compare', label: 'Cell checked (0)' }],
  },
  code: {
    pseudo: `M ← V × V zeros; adj ← V empty lists                 //@init
for each edge (u, v) do
  M[u][v] ← 1; append v to adj[u]
  if undirected: M[v][u] ← 1; append u to adj[v]      //@add
neighbours via matrix: every v with M[q][v] = 1       //@scan-row
neighbours via list: adj[q]                           //@scan-list
                                                      //@done`,
    python: `def build(n, edges, directed=False):
    matrix = [[0] * n for _ in range(n)]
    adj = [[] for _ in range(n)]                       #@init
    for u, v in edges:
        matrix[u][v] = 1
        adj[u].append(v)
        if not directed:
            matrix[v][u] = 1
            adj[v].append(u)                           #@add
    return matrix, adj


matrix, adj = build(5, [(0, 1), (0, 4), (1, 2), (1, 3), (1, 4), (2, 3), (3, 4)])
row = [v for v in range(5) if matrix[1][v]]            #@scan-row
print(row, sorted(adj[1]))                             #@scan-list
#@done`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n = 5;
    vector<pair<int, int>> edges = {{0, 1}, {0, 4}, {1, 2}, {1, 3}, {1, 4}, {2, 3}, {3, 4}};
    vector<vector<int>> matrix(n, vector<int>(n, 0)), adj(n);          //@init
    for (auto [u, v] : edges) {
        matrix[u][v] = matrix[v][u] = 1;
        adj[u].push_back(v); adj[v].push_back(u);                       //@add
    }
    for (int v = 0; v < n; v++) if (matrix[1][v]) cout << v << " ";     //@scan-row
    cout << "| ";
    sort(adj[1].begin(), adj[1].end());
    for (int v : adj[1]) cout << v << " ";                              //@scan-list
    cout << endl;                                                       //@done
}`,
    java: `import java.util.*;

public class GraphRepresentation {
    public static void main(String[] args) {
        int n = 5;
        int[][] edges = {{0, 1}, {0, 4}, {1, 2}, {1, 3}, {1, 4}, {2, 3}, {3, 4}};
        int[][] matrix = new int[n][n];
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());            //@init
        for (int[] e : edges) {
            matrix[e[0]][e[1]] = matrix[e[1]][e[0]] = 1;
            adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]);              //@add
        }
        List<Integer> row = new ArrayList<>();
        for (int v = 0; v < n; v++) if (matrix[1][v] == 1) row.add(v);     //@scan-row
        List<Integer> list = new ArrayList<>(adj.get(1));
        Collections.sort(list);                                           //@scan-list
        System.out.println(row + " " + list);                             //@done
    }
}`,
  },
  lineNotes: {
    init: 'Empty matrix and empty lists.',
    add: 'Record the edge in both structures (both directions if undirected).',
    'scan-row': 'The matrix has to look at every column of the row.',
    'scan-list': 'The list already contains exactly the neighbours.',
    done: 'Matrix: V² cells, O(1) edge test. Lists: V + E entries, O(degree) neighbours.',
  },
  predict: { misconceptions: reprMisconceptions },
  practice: (rng) => [
    { id: 'repr-mcq-1', type: 'mcq', prompt: 'A graph has 10 000 vertices and 30 000 edges. Which representation uses far less memory?', options: ['Adjacency matrix', 'Adjacency list', 'Both the same', 'Neither can store it'], answer: 1, explanation: 'Matrix: 10⁸ cells. Lists: about 10 000 + 60 000 entries.', hint: 'V² vs V + E.' },
    { id: 'repr-mcq-2', type: 'mcq', prompt: 'Which operation is O(1) with a matrix but not with plain lists?', options: ['Listing all neighbours of u', 'Testing whether u–v is an edge', 'Counting the vertices', 'Adding a vertex'], answer: 1, explanation: 'M[u][v] is one lookup; a list must be scanned.', hint: 'Direct indexing.' },
    { id: 'repr-mcq-3', type: 'mcq', prompt: 'In the default undirected example, how many adjacency-list entries are stored for 7 edges?', options: ['7', '14', '25', '5'], answer: 1, explanation: 'Each undirected edge appears in two lists.', hint: 'Count both directions.', check: () => traceRepresentation(5, [[0, 1], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [3, 4]], false, 1).at(-1).vars.entries === 14 },
    traceState({
      id: 'repr-trace-1', trace: (i) => traceRepresentation(i.n, i.edges, false, i.q), input: { n: 5, edges: [[0, 1], [0, 4], [1, 2], [2, 3], [3, 4]], q: 4 }, rng,
      randomInput: (r) => { const edges = randomEdges(r, 6, 7); return { n: 6, edges, q: edges[0][randInt(r, 0, 1)] }; },
      pick: (s) => s.at(-1), select: (s) => s.vars.neighbours,
      prompt: (i) => `Undirected edges ${elabel(i.edges, false)} on vertices 0–${i.n - 1}. Type the neighbours of ${i.q} in increasing order.`,
      explanation: (i) => `[${traceRepresentation(i.n, i.edges, false, i.q).at(-1).vars.neighbours.join(', ')}].`,
      hint: 'Every edge with an endpoint at that vertex.',
    }),
    predictNext({
      id: 'repr-next-1', trace: (i) => traceRepresentation(i.n, i.edges, i.directed, i.q), input: { n: 4, edges: [[0, 1], [0, 2], [1, 2], [2, 0], [3, 2]], directed: true, q: 2 }, rng,
      randomInput: (r) => ({ n: 5, edges: randomEdges(r, 5, 6), directed: true, q: randInt(r, 0, 4) }),
      inputLabel: (i) => `${i.directed ? 'directed' : 'undirected'} edges ${elabel(i.edges, i.directed)}, neighbours of ${i.q}`,
      pickIndex: after(['scan-row', 'scan-list'], 2),
      misconceptions: reprMisconceptions,
    }),
    { id: 'repr-err-1', type: 'find-error', prompt: 'BFS on this undirected graph misses vertices. Which line is wrong?', code: `adj = [[] for _ in range(n)]
for u, v in edges:
    adj[u].append(v)
matrix[u][v] = 1`, options: ['adj = [[] for _ in range(n)]', 'for u, v in edges:', 'adj[u].append(v)  (and nothing for v)', 'matrix[u][v] = 1'], answer: 2, explanation: 'An undirected edge must also be added as adj[v].append(u); otherwise v cannot reach u.', hint: 'Undirected means both directions.' },
  ],
};

// ── Connected components ────────────────────────────────────────────────────
function ccMisconceptions({ next, input }) {
  const out = [];
  if (next.line === 'visit') {
    const { u, c, added } = next.vars;
    const all = input.edges.flatMap(([a, b]) => (a === u ? [b] : b === u ? [a] : [])).sort((x, y) => x - y);
    if (all.length > added.length) out.push(`Visit ${u}: label its unlabelled neighbours ${all.join(', ')} as C${c}.`); // forgets to skip labelled vertices
  }
  if (next.line === 'start' && next.vars.s > 0) {
    const { s, c } = next.vars;
    out.push(`Vertex ${s - 1} has no label: start component C${c} here (BFS).`); // restarts at an already labelled vertex
  }
  return out;
}

export const connectedComponents = {
  topicId: 'graphs',
  subtopicId: 'connected-components',
  title: 'Connected Components',
  summary: 'Split an undirected graph into its separate pieces by starting a BFS from every vertex that is not labelled yet.',
  content: {
    introduction: `Two vertices of an undirected graph are **connected** if some path joins them. A **connected component** is a maximal group of mutually connected vertices — the graph’s separate "islands". An isolated vertex is a component on its own.

Finding them is a direct use of BFS (or DFS): go through the vertices in order; whenever a vertex has **no label yet**, it starts a **new component**, and a BFS from it labels everything reachable with that component’s number. Every vertex and edge is handled once, so the whole graph is labelled in **O(V + E)**.

Afterwards "are u and v connected?" is a single comparison of labels. (When edges arrive one at a time, union-find answers the same question incrementally — see *Union-Find*.)`,
    motivation: 'Counting islands, grouping friends, checking whether a network is in one piece, or finding which servers a failure cut off: all are connected-components questions, and the "run BFS from every unvisited vertex" pattern is the standard way to cover a disconnected graph.',
    realWorld: ['Islands in a grid map', 'Friend groups in a social network', 'Checking network connectivity after a failure', 'Image segmentation (connected pixel regions)', 'Clustering'],
    concepts: ['Connectivity and paths', 'Components as equivalence classes', 'BFS/DFS from every unvisited vertex', 'Labelling', 'O(V + E)', 'Union-find as the incremental alternative'],
    howItWorks: ['Mark every vertex unlabelled; count = 0.', 'For v = 0 … V − 1: if v is unlabelled, give it label count and BFS from it, labelling every vertex reached; count++.', 'At the end count is the number of components; equal labels mean connected.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V + E)', note: 'Each vertex is dequeued once; each edge is checked twice.' },
        { label: 'Space', value: 'O(V)', note: 'Labels and the queue.' },
        { label: 'Query afterwards', value: 'O(1)', note: 'Compare two labels.' },
      ],
      properties: ['Works for undirected graphs', 'Directed graphs need strongly connected components instead'],
    },
    advantages: ['Linear time', 'Simple reuse of BFS/DFS', 'Constant-time connectivity queries afterwards'],
    limitations: ['Must be recomputed (or use union-find) when edges change', 'For directed graphs "connected" splits into weak and strong connectivity'],
    mistakes: [
      { mistake: 'Running BFS only from vertex 0.', fix: 'That finds just one component; loop over all vertices.' },
      { mistake: 'Labelling vertices when they are dequeued instead of when they are enqueued.', fix: 'Label on enqueue, otherwise a vertex can enter the queue several times.' },
      { mistake: 'Forgetting isolated vertices.', fix: 'They are components too — loop over all V vertices, not over the edges.' },
    ],
  },
  visual: {
    fields: [intField('n', 'Vertices (0 … n−1)', { min: 1, max: 8 }), edgesField('edges', 'Edges', { maxNodes: 8, maxEdges: 12 })],
    defaults: { n: 8, edges: [[0, 1], [1, 2], [3, 4], [5, 6], [6, 7], [5, 7]] },
    presets: [
      { label: 'Three islands', input: { n: 8, edges: [[0, 1], [1, 2], [3, 4], [5, 6], [6, 7], [5, 7]] } },
      { label: 'One connected graph', input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4]] } },
      { label: 'Isolated vertices count too', input: { n: 6, edges: [[1, 2]] } },
    ],
    random: () => ({ n: 8, edges: randomEdges(Math.random, 8, 5) }),
    validate: ({ n, edges }) => (edges.some(([u, v]) => u >= n || v >= n) ? `Use vertices 0 to ${n - 1}.` : null),
    trace: ({ n, edges }) => traceComponents(n, edges),
    View: GraphView,
    legend: [{ mark: 'current', label: 'Being visited' }, { mark: 'active', label: 'Just labelled' }, { mark: 'visited', label: 'Labelled' }],
  },
  code: {
    pseudo: `label[v] ← none for all v; count ← 0                  //@init
for v ← 0 to V − 1 do
  if label[v] = none then
    label[v] ← count; BFS from v                     //@start
      for each dequeued u: label unlabelled neighbours //@visit
    count ← count + 1
return count                                         //@done`,
    python: `from collections import deque


def components(n, edges):
    adj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
        adj[v].append(u)
    label = [None] * n                                 #@init
    count = 0
    for s in range(n):
        if label[s] is not None:
            continue
        label[s] = count                               #@start
        queue = deque([s])
        while queue:
            u = queue.popleft()
            for v in adj[u]:
                if label[v] is None:
                    label[v] = count                   #@visit
                    queue.append(v)
        count += 1
    return count, label                                #@done


print(components(8, [(0, 1), (1, 2), (3, 4), (5, 6), (6, 7), (5, 7)]))`,
    cpp: `#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    int n = 8;
    vector<pair<int, int>> edges = {{0, 1}, {1, 2}, {3, 4}, {5, 6}, {6, 7}, {5, 7}};
    vector<vector<int>> adj(n);
    for (auto [u, v] : edges) { adj[u].push_back(v); adj[v].push_back(u); }
    vector<int> label(n, -1);                                          //@init
    int count = 0;
    for (int s = 0; s < n; s++) {
        if (label[s] != -1) continue;
        label[s] = count;                                              //@start
        queue<int> q; q.push(s);
        while (!q.empty()) {
            int u = q.front(); q.pop();
            for (int v : adj[u]) if (label[v] == -1) { label[v] = count; q.push(v); }   //@visit
        }
        count++;
    }
    cout << count << " |";
    for (int l : label) cout << " " << l;                              //@done
    cout << endl;
}`,
    java: `import java.util.*;

public class Components {
    public static void main(String[] args) {
        int n = 8;
        int[][] edges = {{0, 1}, {1, 2}, {3, 4}, {5, 6}, {6, 7}, {5, 7}};
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        int[] label = new int[n];
        Arrays.fill(label, -1);                                            //@init
        int count = 0;
        for (int s = 0; s < n; s++) {
            if (label[s] != -1) continue;
            label[s] = count;                                              //@start
            ArrayDeque<Integer> q = new ArrayDeque<>(List.of(s));
            while (!q.isEmpty()) {
                int u = q.poll();
                for (int v : adj.get(u)) if (label[v] == -1) { label[v] = count; q.add(v); }   //@visit
            }
            count++;
        }
        System.out.println(count + " " + Arrays.toString(label));          //@done
    }
}`,
  },
  lineNotes: {
    init: 'Nothing is labelled yet.',
    start: 'An unlabelled vertex cannot be connected to any earlier component: it starts a new one.',
    visit: 'Spread the label to every neighbour not labelled yet.',
    done: 'Every vertex has a label; the number of labels is the number of components.',
  },
  predict: { misconceptions: ccMisconceptions },
  practice: (rng) => [
    { id: 'cc-mcq-1', type: 'mcq', prompt: 'A graph has 6 vertices and the single edge 1–2. How many connected components does it have?', options: ['1', '2', '5', '6'], answer: 2, explanation: '{1, 2} plus four isolated vertices: 5.', hint: 'Isolated vertices are components too.', check: () => traceComponents(6, [[1, 2]]).at(-1).vars.count === 5 },
    { id: 'cc-mcq-2', type: 'mcq', prompt: 'Why run BFS from every unlabelled vertex instead of only from vertex 0?', options: ['To make it faster', 'Because BFS from one vertex only reaches its own component', 'To find shortest paths', 'It is not necessary'], answer: 1, explanation: 'Vertices in other components are unreachable from 0.', hint: 'What can BFS reach?' },
    { id: 'cc-mcq-3', type: 'mcq', prompt: 'What is the time complexity of labelling all components?', options: ['O(V)', 'O(E)', 'O(V + E)', 'O(V · E)'], answer: 2, explanation: 'Every vertex is processed once and every edge twice.', hint: 'Like one BFS over the whole graph.' },
    traceState({
      id: 'cc-trace-1', trace: (i) => traceComponents(i.n, i.edges), input: { n: 8, edges: [[0, 1], [2, 3], [3, 4], [6, 7]] }, rng,
      randomInput: (r) => ({ n: 8, edges: randomEdges(r, 8, randInt(r, 2, 6)) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.count],
      prompt: (i) => `Vertices 0–${i.n - 1}, edges ${elabel(i.edges, false)}. How many connected components are there?`,
      explanation: (i) => `${traceComponents(i.n, i.edges).at(-1).vars.count}.`,
      hint: 'Group the vertices that are linked; do not forget isolated ones.',
    }),
    predictNext({
      id: 'cc-next-1', trace: (i) => traceComponents(i.n, i.edges), input: { n: 8, edges: [[0, 1], [1, 2], [3, 4], [5, 6], [6, 7], [5, 7]] }, rng,
      randomInput: (r) => ({ n: 7, edges: randomEdges(r, 7, 5) }),
      inputLabel: (i) => `vertices 0–${i.n - 1}, edges ${elabel(i.edges, false)}`,
      pickIndex: after(['visit', 'start'], 2),
      misconceptions: ccMisconceptions,
    }),
    { id: 'cc-err-1', type: 'find-error', prompt: 'This function always reports 1 component, even for disconnected graphs. Which line is wrong?', code: `label = [None] * n
count = 0
bfs_label(0, count)      # labels everything reachable from 0
count += 1
return count`, options: ['label = [None] * n', 'count = 0', 'bfs_label(0, count)  (only from vertex 0)', 'count += 1'], answer: 2, explanation: 'Loop over all vertices and start a BFS from every unlabelled one.', hint: 'Who labels the other islands?' },
  ],
};

export default [representation, connectedComponents];
