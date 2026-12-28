import { traceArticulation, traceBridges, traceDinic, traceScc } from '../algorithms/advancedGraphs';
import { traceFordFulkerson } from '../algorithms/networkFlow';
import { GraphView } from '../engine/views/StructureViews';
import { directedEdgesField, directedWeightedEdgesField, edgesField, intField } from '../engine/fields';
import { messageShape, pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const realWording = (steps, out, next) => { const shapes = new Set(steps.map((x) => messageShape(x.message))); return out.filter((m) => m !== next.message && shapes.has(messageShape(m))); };
const dlabel = (edges) => edges.map(([u, v]) => `${u}→${v}`).join(', ');
const ulabel = (edges) => edges.map(([u, v]) => `${u}–${v}`).join(', ');
function randomEdges(r, n, m, directed) {
  const e = [];
  for (let k = 0; k < m * 4 && e.length < m; k++) { const u = randInt(r, 0, n - 1); const v = randInt(r, 0, n - 1); if (u !== v && !e.some(([a, b]) => (a === u && b === v) || (!directed && a === v && b === u))) e.push([u, v]); }
  return e;
}
const vInRange = ({ n, edges }) => (edges.some(([u, v]) => u >= n || v >= n) ? `Use vertices 0 to ${n - 1}.` : null);

// ── SCC (Kosaraju) ──────────────────────────────────────────────────────────
const SCC_SAMPLE = [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [6, 5], [6, 7], [7, 6]];
function sccMisconceptions({ cur, next, input }) {
  if (next.line !== 'component') return [];
  const assigned = new Set(Object.entries(cur.state.sub).filter(([, l]) => String(l).startsWith('SCC')).map(([v]) => Number(v)));
  const s = next.message.match(/^DFS from (\d+)/)[1] * 1;
  const adj = Array.from({ length: input.n }, () => []);
  for (const [u, v] of input.edges) adj[u].push(v);
  const seen = new Set([s]); const stack = [s];
  while (stack.length) { const u = stack.pop(); for (const v of adj[u]) if (!seen.has(v) && !assigned.has(v)) { seen.add(v); stack.push(v); } }
  const forward = [...seen].sort((a, b) => a - b);
  const msg = `DFS from ${s} in the reversed graph reaches [${forward.join(', ')}]: SCC ${next.vars.c}. Every vertex in it can reach every other.`;
  return msg !== next.message ? [msg] : [];   // forgets to reverse the edges
}

export const scc = {
  topicId: 'graph-algorithms',
  subtopicId: 'scc',
  title: 'Strongly Connected Components (Kosaraju)',
  summary: 'Two DFS passes — one on the graph to get finishing times, one on the reversed graph in reverse finishing order — split a directed graph into its strongly connected components.',
  content: {
    introduction: `In a **directed** graph, two vertices are **strongly connected** if each can reach the other. The **strongly connected components (SCCs)** are the maximal groups of mutually reachable vertices. Shrinking each SCC to a single node always leaves a **DAG** (the *condensation*), which is why SCCs are the first step of many directed-graph algorithms.

**Kosaraju’s algorithm**:

1. run DFS on the graph and record each vertex when it **finishes**;
2. **reverse every edge**;
3. process vertices in **decreasing finish time**; each DFS in the reversed graph that starts at an unassigned vertex collects exactly one SCC.

Why it works: the vertex that finishes last lies in a "source" SCC of the condensation. In the reversed graph that SCC becomes a sink, so a DFS from it cannot leak into other components. Two DFS passes: **O(V + E)**.`,
    motivation: 'SCCs find cycles of mutual dependency (modules, web pages, social circles), simplify directed graphs to DAGs, and solve 2-SAT. Kosaraju’s two passes are a beautiful use of DFS finish times.',
    realWorld: ['Detecting circular dependencies between modules or packages', 'Web graph analysis (groups of mutually linked pages)', '2-SAT solvers', 'Model checking and deadlock analysis', 'Social networks: mutual-reachability circles'],
    concepts: ['Directed reachability', 'Strong connectivity, SCCs', 'DFS finish times', 'Transpose (reversed) graph', 'Condensation is a DAG', 'O(V + E)'],
    howItWorks: ['DFS every vertex; push it onto a list when it finishes.', 'Build the transpose: reverse each edge.', 'Take vertices from the end of the finish list; for each unassigned one, DFS in the transpose and label everything reached with a new component number.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V + E)', note: 'Two DFS passes plus the transpose.' },
        { label: 'Space', value: 'O(V + E)', note: 'The reversed graph and the finish list.' },
        { label: 'Tarjan’s alternative', value: 'O(V + E), one pass', note: 'Uses low-link values like bridge finding.' },
      ],
      properties: ['Exact', 'Condensation is acyclic', 'Edges examined: each edge twice (checked by the complexity strip)'],
    },
    advantages: ['Simple to implement with two DFS', 'Linear time', 'Easy to reason about'],
    limitations: ['Needs the reversed graph (extra memory)', 'Recursive DFS can overflow on huge graphs (use an explicit stack)'],
    mistakes: [
      { mistake: 'Running the second pass on the original graph.', fix: 'Then a DFS leaks into downstream components; reverse the edges.' },
      { mistake: 'Processing the second pass in increasing finish time.', fix: 'Start with the vertex that finished LAST.' },
      { mistake: 'Treating weakly connected parts as SCCs.', fix: 'Edges must allow travel in BOTH directions between the members.' },
    ],
  },
  visual: {
    fields: [intField('n', 'Vertices (0 … n−1)', { min: 1, max: 9 }), directedEdgesField('edges', 'Directed edges', { maxNodes: 9, maxEdges: 16 })],
    defaults: { n: 8, edges: SCC_SAMPLE },
    presets: [
      { label: 'Three cycles chained together', input: { n: 8, edges: SCC_SAMPLE } },
      { label: 'A DAG: every vertex alone', input: { n: 5, edges: [[0, 1], [1, 2], [0, 3], [3, 4]] } },
      { label: 'One big cycle', input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] } },
    ],
    random: () => ({ n: 7, edges: randomEdges(Math.random, 7, 10, true) }),
    validate: vInRange,
    trace: ({ n, edges }) => traceScc(n, edges),
    View: GraphView,
    legend: [{ mark: 'active', label: 'Just finished' }, { mark: 'found', label: 'Component just found' }, { mark: 'visited', label: 'Done' }],
  },
  code: {
    pseudo: `order ← []; DFS every vertex, append it when it finishes   //@init
                                                       //@finish
reverse every edge                                     //@transpose
for v in reverse(order) do
  if v unassigned: DFS from v in the reversed graph; label all reached with a new id   //@component
return the labels                                      //@done`,
    python: `import sys
sys.setrecursionlimit(10000)


def scc(n, edges):
    adj = [[] for _ in range(n)]
    radj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
        radj[v].append(u)
    seen, order = [False] * n, []                      #@init

    def dfs1(u):
        seen[u] = True
        for v in adj[u]:
            if not seen[v]:
                dfs1(v)
        order.append(u)                                #@finish
    for s in range(n):
        if not seen[s]:
            dfs1(s)
    comp = [None] * n                                  #@transpose
    count = 0
    for s in reversed(order):
        if comp[s] is None:
            stack = [s]
            comp[s] = count
            while stack:
                u = stack.pop()
                for v in radj[u]:
                    if comp[v] is None:
                        comp[v] = count
                        stack.append(v)
            count += 1                                 #@component
    return count, comp                                 #@done


print(scc(8, [(0, 1), (1, 2), (2, 0), (2, 3), (3, 4), (4, 5), (5, 3), (6, 5), (6, 7), (7, 6)]))`,
    cpp: `#include <functional>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n = 8;
    vector<pair<int, int>> edges = {{0, 1}, {1, 2}, {2, 0}, {2, 3}, {3, 4}, {4, 5}, {5, 3}, {6, 5}, {6, 7}, {7, 6}};
    vector<vector<int>> adj(n), radj(n);
    for (auto [u, v] : edges) { adj[u].push_back(v); radj[v].push_back(u); }
    vector<bool> seen(n, false); vector<int> order;                    //@init
    function<void(int)> dfs1 = [&](int u) { seen[u] = true; for (int v : adj[u]) if (!seen[v]) dfs1(v); order.push_back(u); };   //@finish
    for (int s = 0; s < n; s++) if (!seen[s]) dfs1(s);
    vector<int> comp(n, -1); int count = 0;                            //@transpose
    for (int k = n - 1; k >= 0; k--) {
        int s = order[k];
        if (comp[s] != -1) continue;
        vector<int> st = {s}; comp[s] = count;
        while (!st.empty()) { int u = st.back(); st.pop_back(); for (int v : radj[u]) if (comp[v] == -1) { comp[v] = count; st.push_back(v); } }
        count++;                                                       //@component
    }
    cout << count << " |";
    for (int c : comp) cout << " " << c;
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class Kosaraju {
    static List<List<Integer>> adj = new ArrayList<>(), radj = new ArrayList<>();
    static boolean[] seen;
    static List<Integer> order = new ArrayList<>();

    static void dfs1(int u) { seen[u] = true; for (int v : adj.get(u)) if (!seen[v]) dfs1(v); order.add(u); }   //@finish

    public static void main(String[] args) {
        int n = 8;
        int[][] edges = {{0, 1}, {1, 2}, {2, 0}, {2, 3}, {3, 4}, {4, 5}, {5, 3}, {6, 5}, {6, 7}, {7, 6}};
        for (int i = 0; i < n; i++) { adj.add(new ArrayList<>()); radj.add(new ArrayList<>()); }
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); radj.get(e[1]).add(e[0]); }
        seen = new boolean[n];                                               //@init
        for (int s = 0; s < n; s++) if (!seen[s]) dfs1(s);
        int[] comp = new int[n]; Arrays.fill(comp, -1); int count = 0;       //@transpose
        for (int k = n - 1; k >= 0; k--) {
            int s = order.get(k);
            if (comp[s] != -1) continue;
            Deque<Integer> st = new ArrayDeque<>(List.of(s)); comp[s] = count;
            while (!st.isEmpty()) { int u = st.pop(); for (int v : radj.get(u)) if (comp[v] == -1) { comp[v] = count; st.push(v); } }
            count++;                                                         //@component
        }
        System.out.println(count + " " + Arrays.toString(comp));             //@done
    }
}`,
  },
  lineNotes: {
    init: 'First pass: an ordinary DFS over every vertex.',
    finish: 'A vertex is recorded only after all vertices reachable from it are finished.',
    transpose: 'Reversing the edges turns source components into sinks.',
    component: 'Started from the latest-finishing unassigned vertex, this DFS cannot leave its component.',
    done: 'Every vertex belongs to exactly one SCC.',
  },
  predict: { misconceptions: sccMisconceptions },
  practice: (rng) => [
    { id: 'scc-mcq-1', type: 'mcq', prompt: 'How many SCCs does the default graph (0→1→2→0, 2→3, 3→4→5→3, 6→5, 6⇄7) have?', options: ['2', '3', '4', '8'], answer: 1, explanation: '{0, 1, 2}, {3, 4, 5} and {6, 7}.', hint: 'Look for cycles; one-way links do not merge components.', check: () => traceScc(8, SCC_SAMPLE).at(-1).vars.count === 3 },
    { id: 'scc-mcq-2', type: 'mcq', prompt: 'In the second pass, which vertex is processed first?', options: ['The one that finished first', 'The one that finished last', 'Vertex 0', 'Any vertex'], answer: 1, explanation: 'It lies in a source component; in the reversed graph that is a sink, so its DFS stays inside.', hint: 'Decreasing finish time.' },
    { id: 'scc-mcq-3', type: 'mcq', prompt: 'What does shrinking every SCC to a single node always produce?', options: ['A tree', 'A DAG', 'A complete graph', 'An undirected graph'], answer: 1, explanation: 'A cycle between components would merge them into one SCC.', hint: 'Could two components reach each other?' },
    traceState({
      id: 'scc-trace-1', trace: (i) => traceScc(i.n, i.edges), input: { n: 6, edges: [[0, 1], [1, 0], [1, 2], [2, 3], [3, 2], [4, 5]] }, rng,
      randomInput: (r) => ({ n: 7, edges: randomEdges(r, 7, randInt(r, 6, 11), true) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.count],
      prompt: (i) => `Directed graph on vertices 0–${i.n - 1} with edges ${dlabel(i.edges)}. How many strongly connected components does it have?`,
      explanation: (i) => `${traceScc(i.n, i.edges).at(-1).vars.count}.`,
      hint: 'Group vertices that can reach each other in both directions; single vertices count too.',
    }),
    predictNext({
      id: 'scc-next-1', trace: (i) => traceScc(i.n, i.edges), input: { n: 8, edges: SCC_SAMPLE }, rng,
      randomInput: (r) => ({ n: 7, edges: randomEdges(r, 7, 11, true) }),
      inputLabel: (i) => `edges ${dlabel(i.edges)}`,
      pickIndex: after(['component'], 2),
      misconceptions: sccMisconceptions,
    }),
    { id: 'scc-err-1', type: 'find-error', prompt: 'This Kosaraju merges different components. Which line is wrong?', code: `for s in reversed(order):
    if comp[s] is None:
        dfs_label(adj, s, count)   # labels everything reachable
        count += 1`, options: ['for s in reversed(order):', 'if comp[s] is None:', 'dfs_label(adj, s, count)  (uses the original graph)', 'count += 1'], answer: 2, explanation: 'The second pass must use the reversed graph (radj); in the original graph a DFS leaks into downstream components.', hint: 'Which graph does pass 2 search?' },
  ],
};

// ── Bridges and articulation points ─────────────────────────────────────────
const BRIDGE_SAMPLE = [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 5], [5, 3], [5, 6]];
function flipMisconceptions(kind) {
  // Reaches the opposite verdict for the same numbers (compares the wrong way / uses the wrong rule).
  return ({ next, steps }) => {
    const { u, v, lowV, tinU } = next.vars;
    if (u === undefined || lowV === undefined || next.message.startsWith('Back at the root')) return [];
    const lowU = Number(String(next.state.sub[u]).split('low ')[1]);
    const out = [];
    if (kind === 'bridges') {
      if (next.line === 'bridge') out.push(`Back at ${u} from ${v}: low[${v}] = ${lowV} ≤ tin[${u}] = ${tinU} — the subtree of ${v} has another way up, so ${u}–${v} is not a bridge. low[${u}] = ${lowU}.`);
      if (next.line === 'no-bridge') out.push(`Back at ${u} from ${v}: low[${v}] = ${lowV} > tin[${u}] = ${tinU} — nothing below ${v} reaches ${u} or above, so ${u}–${v} is a BRIDGE.`);
    } else {
      if (next.line === 'cut') out.push(`Back at ${u} from ${v}: low[${v}] = ${lowV} < tin[${u}] = ${tinU} — the subtree of ${v} reaches above ${u}. low[${u}] = ${lowU}.`);
      if (next.line === 'not-cut') out.push(`Back at ${u} from ${v}: low[${v}] = ${lowV} ≥ tin[${u}] = ${tinU} — the subtree of ${v} cannot get around ${u}, so ${u} is an ARTICULATION POINT.`);
    }
    return realWording(steps, out, next);
  };
}

function lowLinkLesson(kind) {
  const isBridge = kind === 'bridges';
  const trace = isBridge ? traceBridges : traceArticulation;
  const mis = flipMisconceptions(kind);
  const answerOf = (i) => (isBridge ? trace(i.n, i.edges).at(-1).vars.bridges.length : trace(i.n, i.edges).at(-1).vars.cut.length);
  return {
    topicId: 'graph-algorithms',
    subtopicId: isBridge ? 'bridges' : 'articulation',
    title: isBridge ? 'Bridges (Tarjan’s Low-Link)' : 'Articulation Points (Tarjan’s Low-Link)',
    summary: isBridge ? 'An edge is a bridge if removing it disconnects the graph. One DFS with discovery times and low-links finds them all in O(V + E).' : 'A vertex is an articulation point if removing it disconnects the graph. One DFS with discovery times and low-links finds them all in O(V + E).',
    content: {
      introduction: `${isBridge ? 'A **bridge** is an edge whose removal increases the number of connected components — a single point of failure in a network.' : 'An **articulation point** (cut vertex) is a vertex whose removal increases the number of connected components — a single point of failure in a network.'} Testing every ${isBridge ? 'edge' : 'vertex'} by deleting it costs O(${isBridge ? 'E' : 'V'} · (V + E)); **Tarjan’s low-link method** finds all of them in **one DFS**.

During the DFS each vertex gets a discovery time **tin[v]**. The **low-link** low[v] is the smallest tin reachable from v’s DFS subtree using tree edges downwards and **at most one back edge** upwards:

low[v] = min( tin[v], tin[w] for back edges v–w, low[c] for DFS children c ).

${isBridge ? 'For a tree edge u–v (v a child of u): **u–v is a bridge exactly when low[v] > tin[u]** — nothing in v’s subtree can climb back to u or above without that edge.' : 'For a non-root vertex u with DFS child v: **u is an articulation point exactly when low[v] ≥ tin[u]** — v’s subtree cannot get around u. The **root** is an articulation point exactly when it has **two or more DFS children**.'}`,
      motivation: 'Finding single points of failure is essential for reliable networks, power grids, transport and software dependency graphs. The low-link idea is also the heart of Tarjan’s SCC algorithm and biconnected components.',
      realWorld: ['Network reliability: links or routers whose failure splits the network', 'Power grids and road networks', 'Biconnected components in circuit design', 'Social networks: people who connect otherwise separate groups', 'Compilers: dominance and control-flow analysis'],
      concepts: ['DFS tree, tree edges and back edges', 'Discovery time tin', 'Low-link low[v]', isBridge ? 'Bridge condition low[v] > tin[u]' : 'Cut-vertex condition low[v] ≥ tin[u]', isBridge ? 'Edges on cycles are never bridges' : 'Special rule for the DFS root', 'O(V + E)'],
      howItWorks: ['DFS from every unvisited vertex; set tin[v] = low[v] = timer++.', 'For a back edge v–w (w already visited, not the parent edge): low[v] = min(low[v], tin[w]).', 'After returning from child c: low[v] = min(low[v], low[c]).', isBridge ? 'If low[c] > tin[v], the edge v–c is a bridge.' : 'If v is not the root and low[c] ≥ tin[v], v is an articulation point; the root is one if it has ≥ 2 children.'],
      complexity: {
        rows: [
          { label: 'Time', value: 'O(V + E)', note: 'One DFS; each edge examined twice.' },
          { label: 'Space', value: 'O(V)', note: 'tin, low and the recursion stack.' },
          { label: `Naive (remove each ${isBridge ? 'edge' : 'vertex'})`, value: `O(${isBridge ? 'E' : 'V'} · (V + E))`, note: 'Used by the tests as the independent reference.' },
        ],
        properties: ['Undirected graphs', 'Handles disconnected graphs', 'Parallel edges need the edge id (not the parent vertex) to be skipped'],
      },
      advantages: ['Linear time', 'Finds every bridge and cut vertex in one pass', 'Extends to biconnected components'],
      limitations: ['Recursive DFS depth', 'Undirected graphs only', 'Subtle conditions (≥ vs >, root rule)'],
      mistakes: isBridge
        ? [{ mistake: 'Using low[v] ≥ tin[u] for bridges.', fix: 'That is the articulation condition; a bridge needs the strict low[v] > tin[u].' }, { mistake: 'Skipping the parent VERTEX instead of the parent EDGE.', fix: 'With parallel edges the second copy is a back edge; skip by edge id.' }, { mistake: 'Updating low from a back edge with low[w] instead of tin[w].', fix: 'Use tin[w] for back edges (low[w] is fine only for tree children).' }]
        : [{ mistake: 'Applying the low[v] ≥ tin[u] rule to the root.', fix: 'The root always satisfies it; use "two or more DFS children" instead.' }, { mistake: 'Using the strict > of the bridge test.', fix: 'Cut vertices need ≥: a back edge exactly to u still cannot bypass u.' }, { mistake: 'Counting a vertex several times.', fix: 'A vertex may satisfy the condition for several children; record it once.' }],
    },
    visual: {
      fields: [intField('n', 'Vertices (0 … n−1)', { min: 1, max: 9 }), edgesField('edges', 'Edges', { maxNodes: 9, maxEdges: 14 })],
      defaults: { n: 7, edges: BRIDGE_SAMPLE },
      presets: [
        { label: 'Two triangles joined by an edge, plus a tail', input: { n: 7, edges: BRIDGE_SAMPLE } },
        { label: 'A path: everything is critical', input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4]] } },
        { label: 'A cycle: nothing is critical', input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] } },
        { label: isBridge ? 'Star: every edge is a bridge' : 'Star: the centre is the only cut vertex', input: { n: 5, edges: [[0, 1], [0, 2], [0, 3], [0, 4]] } },
      ],
      random: () => ({ n: 7, edges: randomEdges(Math.random, 7, 8, false) }),
      validate: vInRange,
      trace: ({ n, edges }) => trace(n, edges),
      View: GraphView,
      legend: isBridge ? [{ mark: 'current', label: 'Current vertex' }, { mark: 'compare', label: 'Back-edge target / bridge end' }, { mark: 'visited', label: 'Visited' }] : [{ mark: 'current', label: 'Current vertex' }, { mark: 'found', label: 'Articulation point' }, { mark: 'visited', label: 'Visited' }],
    },
    code: isBridge ? {
      pseudo: `tin, low ← −1; timer ← 0                               //@init
dfs(u, parentEdge): tin[u] ← low[u] ← timer++          //@visit
  for each edge (u, v, id) ≠ parentEdge:
    if v visited: low[u] ← min(low[u], tin[v])         //@back-edge
    else dfs(v, id); low[u] ← min(low[u], low[v])
      if low[v] > tin[u]: u–v is a bridge              //@bridge
      else: not a bridge                               //@no-bridge
                                                       //@done`,
      python: `import sys
sys.setrecursionlimit(10000)


def bridges(n, edges):
    adj = [[] for _ in range(n)]
    for i, (u, v) in enumerate(edges):
        adj[u].append((v, i))
        adj[v].append((u, i))
    tin, low, out, timer = [-1] * n, [-1] * n, [], [0]   #@init

    def dfs(u, parent_edge):
        tin[u] = low[u] = timer[0]                     #@visit
        timer[0] += 1
        for v, i in adj[u]:
            if i == parent_edge:
                continue
            if tin[v] != -1:
                low[u] = min(low[u], tin[v])           #@back-edge
            else:
                dfs(v, i)
                low[u] = min(low[u], low[v])
                if low[v] > tin[u]:
                    out.append((min(u, v), max(u, v)))   #@bridge
                else:
                    pass                               #@no-bridge
    for s in range(n):
        if tin[s] == -1:
            dfs(s, -1)
    return sorted(out)                                 #@done


print(bridges(7, [(0, 1), (1, 2), (2, 0), (1, 3), (3, 4), (4, 5), (5, 3), (5, 6)]))`,
      cpp: `#include <algorithm>
#include <functional>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n = 7;
    vector<pair<int, int>> edges = {{0, 1}, {1, 2}, {2, 0}, {1, 3}, {3, 4}, {4, 5}, {5, 3}, {5, 6}};
    vector<vector<pair<int, int>>> adj(n);
    for (int i = 0; i < (int)edges.size(); i++) { adj[edges[i].first].push_back({edges[i].second, i}); adj[edges[i].second].push_back({edges[i].first, i}); }
    vector<int> tin(n, -1), low(n, -1); int timer = 0; vector<pair<int, int>> out;   //@init
    function<void(int, int)> dfs = [&](int u, int pe) {
        tin[u] = low[u] = timer++;                                     //@visit
        for (auto [v, i] : adj[u]) {
            if (i == pe) continue;
            if (tin[v] != -1) low[u] = min(low[u], tin[v]);            //@back-edge
            else {
                dfs(v, i); low[u] = min(low[u], low[v]);
                if (low[v] > tin[u]) out.push_back({min(u, v), max(u, v)});   //@bridge
                else { /* not a bridge */ }                            //@no-bridge
            }
        }
    };
    for (int s = 0; s < n; s++) if (tin[s] == -1) dfs(s, -1);
    sort(out.begin(), out.end());
    for (auto [a, b] : out) cout << a << "-" << b << " ";
    cout << endl;                                                      //@done
}`,
      java: `import java.util.*;

public class Bridges {
    static List<List<int[]>> adj = new ArrayList<>();
    static int[] tin, low; static int timer = 0;
    static List<String> out = new ArrayList<>();

    static void dfs(int u, int pe) {
        tin[u] = low[u] = timer++;                                           //@visit
        for (int[] vi : adj.get(u)) {
            int v = vi[0], i = vi[1];
            if (i == pe) continue;
            if (tin[v] != -1) low[u] = Math.min(low[u], tin[v]);             //@back-edge
            else {
                dfs(v, i); low[u] = Math.min(low[u], low[v]);
                if (low[v] > tin[u]) out.add(Math.min(u, v) + "-" + Math.max(u, v));   //@bridge
                else { /* not a bridge */ }                                  //@no-bridge
            }
        }
    }

    public static void main(String[] args) {
        int n = 7;
        int[][] edges = {{0, 1}, {1, 2}, {2, 0}, {1, 3}, {3, 4}, {4, 5}, {5, 3}, {5, 6}};
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < edges.length; i++) { adj.get(edges[i][0]).add(new int[] {edges[i][1], i}); adj.get(edges[i][1]).add(new int[] {edges[i][0], i}); }
        tin = new int[n]; low = new int[n]; Arrays.fill(tin, -1);           //@init
        for (int s = 0; s < n; s++) if (tin[s] == -1) dfs(s, -1);
        Collections.sort(out);
        System.out.println(out);                                             //@done
    }
}`,
    } : {
      pseudo: `tin, low ← −1; timer ← 0                               //@init
dfs(u, parentEdge): tin[u] ← low[u] ← timer++          //@visit
  for each edge (u, v, id) ≠ parentEdge:
    if v visited: low[u] ← min(low[u], tin[v])         //@back-edge
    else dfs(v, id); low[u] ← min(low[u], low[v]); children++
      if u is not the root and low[v] ≥ tin[u]: u is a cut vertex   //@cut
      else: not decided by v                           //@not-cut
  if u is the root and children ≥ 2: u is a cut vertex //@root-cut
                                                       //@done`,
      python: `import sys
sys.setrecursionlimit(10000)


def articulation_points(n, edges):
    adj = [[] for _ in range(n)]
    for i, (u, v) in enumerate(edges):
        adj[u].append((v, i))
        adj[v].append((u, i))
    tin, low, cut, timer = [-1] * n, [-1] * n, set(), [0]   #@init

    def dfs(u, parent_edge):
        tin[u] = low[u] = timer[0]                     #@visit
        timer[0] += 1
        children = 0
        for v, i in adj[u]:
            if i == parent_edge:
                continue
            if tin[v] != -1:
                low[u] = min(low[u], tin[v])           #@back-edge
            else:
                dfs(v, i)
                children += 1
                low[u] = min(low[u], low[v])
                if parent_edge != -1 and low[v] >= tin[u]:
                    cut.add(u)                         #@cut
                else:
                    pass                               #@not-cut
        if parent_edge == -1 and children >= 2:
            cut.add(u)                                 #@root-cut
    for s in range(n):
        if tin[s] == -1:
            dfs(s, -1)
    return sorted(cut)                                 #@done


print(articulation_points(7, [(0, 1), (1, 2), (2, 0), (1, 3), (3, 4), (4, 5), (5, 3), (5, 6)]))`,
      cpp: `#include <algorithm>
#include <functional>
#include <iostream>
#include <set>
#include <vector>
using namespace std;

int main() {
    int n = 7;
    vector<pair<int, int>> edges = {{0, 1}, {1, 2}, {2, 0}, {1, 3}, {3, 4}, {4, 5}, {5, 3}, {5, 6}};
    vector<vector<pair<int, int>>> adj(n);
    for (int i = 0; i < (int)edges.size(); i++) { adj[edges[i].first].push_back({edges[i].second, i}); adj[edges[i].second].push_back({edges[i].first, i}); }
    vector<int> tin(n, -1), low(n, -1); int timer = 0; set<int> cut;   //@init
    function<void(int, int)> dfs = [&](int u, int pe) {
        tin[u] = low[u] = timer++;                                     //@visit
        int children = 0;
        for (auto [v, i] : adj[u]) {
            if (i == pe) continue;
            if (tin[v] != -1) low[u] = min(low[u], tin[v]);            //@back-edge
            else {
                dfs(v, i); children++; low[u] = min(low[u], low[v]);
                if (pe != -1 && low[v] >= tin[u]) cut.insert(u);        //@cut
                else { /* not decided by v */ }                        //@not-cut
            }
        }
        if (pe == -1 && children >= 2) cut.insert(u);                  //@root-cut
    };
    for (int s = 0; s < n; s++) if (tin[s] == -1) dfs(s, -1);
    for (int c : cut) cout << c << " ";
    cout << endl;                                                      //@done
}`,
      java: `import java.util.*;

public class Articulation {
    static List<List<int[]>> adj = new ArrayList<>();
    static int[] tin, low; static int timer = 0;
    static TreeSet<Integer> cut = new TreeSet<>();

    static void dfs(int u, int pe) {
        tin[u] = low[u] = timer++;                                           //@visit
        int children = 0;
        for (int[] vi : adj.get(u)) {
            int v = vi[0], i = vi[1];
            if (i == pe) continue;
            if (tin[v] != -1) low[u] = Math.min(low[u], tin[v]);             //@back-edge
            else {
                dfs(v, i); children++; low[u] = Math.min(low[u], low[v]);
                if (pe != -1 && low[v] >= tin[u]) cut.add(u);                 //@cut
                else { /* not decided by v */ }                              //@not-cut
            }
        }
        if (pe == -1 && children >= 2) cut.add(u);                           //@root-cut
    }

    public static void main(String[] args) {
        int n = 7;
        int[][] edges = {{0, 1}, {1, 2}, {2, 0}, {1, 3}, {3, 4}, {4, 5}, {5, 3}, {5, 6}};
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < edges.length; i++) { adj.get(edges[i][0]).add(new int[] {edges[i][1], i}); adj.get(edges[i][1]).add(new int[] {edges[i][0], i}); }
        tin = new int[n]; low = new int[n]; Arrays.fill(tin, -1);           //@init
        for (int s = 0; s < n; s++) if (tin[s] == -1) dfs(s, -1);
        System.out.println(cut);                                             //@done
    }
}`,
    },
    lineNotes: isBridge ? { init: 'Nothing visited yet.', visit: 'Discovery time and an initial low-link.', 'back-edge': 'A back edge lets the subtree climb to an ancestor.', bridge: 'The child’s subtree cannot climb above it without this edge.', 'no-bridge': 'Another route exists: the edge lies on a cycle.', done: 'Every edge was examined twice: O(V + E).' } : { init: 'Nothing visited yet.', visit: 'Discovery time and an initial low-link.', 'back-edge': 'A back edge lets the subtree climb to an ancestor.', cut: 'The child’s subtree depends on u to reach the rest of the graph.', 'not-cut': 'This child’s subtree can bypass u.', 'root-cut': 'Two DFS subtrees under the root meet only at the root.', done: 'Every edge was examined twice: O(V + E).' },
    predict: { misconceptions: mis },
    practice: (rng) => [
      isBridge
        ? { id: 'brg-mcq-1', type: 'mcq', prompt: 'Which edges of a graph can never be bridges?', options: ['Edges touching a leaf', 'Edges that lie on a cycle', 'The first edge found by DFS', 'Edges of the DFS tree'], answer: 1, explanation: 'A cycle offers a second route between the two endpoints.', hint: 'What does removing a cycle edge leave?' }
        : { id: 'art-mcq-1', type: 'mcq', prompt: 'When is the DFS root an articulation point?', options: ['Always', 'Never', 'When it has two or more DFS children', 'When low[root] = 0'], answer: 2, explanation: 'Its subtrees can only connect through the root.', hint: 'The root has no ancestors to escape to.' },
      isBridge
        ? { id: 'brg-mcq-2', type: 'mcq', prompt: 'Tree edge u–v (v a child). It is a bridge exactly when…', options: ['low[v] ≥ tin[u]', 'low[v] > tin[u]', 'low[u] > tin[v]', 'tin[v] > tin[u]'], answer: 1, explanation: 'Nothing in v’s subtree reaches u or above without this edge.', hint: 'Strict or not?' }
        : { id: 'art-mcq-2', type: 'mcq', prompt: 'Non-root u with DFS child v. u is a cut vertex when…', options: ['low[v] > tin[u]', 'low[v] ≥ tin[u]', 'low[u] ≥ tin[v]', 'v is a leaf'], answer: 1, explanation: 'Even a back edge exactly to u cannot bypass u.', hint: 'Compare with the bridge test.' },
      isBridge
        ? { id: 'brg-mcq-3', type: 'mcq', prompt: 'In the default graph (triangle 0-1-2, edge 1-3, triangle 3-4-5, edge 5-6), which edges are bridges?', options: ['1–3 only', '1–3 and 5–6', '5–6 only', 'All edges'], answer: 1, explanation: 'The triangle edges lie on cycles; 1–3 and 5–6 are the only connections.', hint: 'Run the default example.', check: () => traceBridges(7, BRIDGE_SAMPLE).at(-1).vars.bridges.join() === '1-3,5-6' }
        : { id: 'art-mcq-3', type: 'mcq', prompt: 'In the default graph (triangle 0-1-2, edge 1-3, triangle 3-4-5, edge 5-6), which vertices are articulation points?', options: ['1 and 3', '1, 3 and 5', '3 and 5', 'None'], answer: 1, explanation: 'Removing 1, 3 or 5 cuts something off.', hint: 'Run the default example.', check: () => traceArticulation(7, BRIDGE_SAMPLE).at(-1).vars.cut.join() === '1,3,5' },
      traceState({
        id: isBridge ? 'brg-trace-1' : 'art-trace-1', trace: (i) => trace(i.n, i.edges), input: { n: 6, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5]] }, rng,
        randomInput: (r) => ({ n: 7, edges: randomEdges(r, 7, randInt(r, 6, 9), false) }),
        pick: (s) => s.at(-1), select: (s) => (isBridge ? [s.vars.bridges.length] : [s.vars.cut.length]),
        prompt: (i) => `Undirected graph on vertices 0–${i.n - 1}, edges ${ulabel(i.edges)}. How many ${isBridge ? 'bridges' : 'articulation points'} does it have?`,
        explanation: (i) => { const v = trace(i.n, i.edges).at(-1).vars; return isBridge ? `${answerOf(i)}: ${v.bridges.join(', ') || 'none'}.` : `${answerOf(i)}: ${v.cut.join(', ') || 'none'}.`; },
        hint: isBridge ? 'An edge is a bridge if removing it disconnects its endpoints.' : 'A vertex is a cut vertex if removing it splits the rest of its component.',
      }),
      predictNext({
        id: isBridge ? 'brg-next-1' : 'art-next-1', trace: (i) => trace(i.n, i.edges), input: { n: 7, edges: BRIDGE_SAMPLE }, rng,
        randomInput: (r) => ({ n: 7, edges: [...BRIDGE_SAMPLE.slice(0, 5), ...randomEdges(r, 7, 4, false)].filter((e, k, all) => all.findIndex(([a, b]) => (a === e[0] && b === e[1]) || (a === e[1] && b === e[0])) === k) }),
        inputLabel: (i) => `edges ${ulabel(i.edges)}`,
        pickIndex: after(isBridge ? ['bridge', 'no-bridge'] : ['cut', 'not-cut'], 2),
        misconceptions: mis,
      }),
      isBridge
        ? { id: 'brg-err-1', type: 'find-error', prompt: 'This bridge finder reports edges of cycles as bridges. Which line is wrong?', code: `dfs(v, i)
low[u] = min(low[u], low[v])
if low[v] >= tin[u]:
    out.append((u, v))`, options: ['dfs(v, i)', 'low[u] = min(low[u], low[v])', 'if low[v] >= tin[u]:', 'out.append((u, v))'], answer: 2, explanation: 'Bridges need the strict test low[v] > tin[u]; with ≥, a back edge exactly to u still counts.', hint: 'Strict or not?' }
        : { id: 'art-err-1', type: 'find-error', prompt: 'This finder always reports the DFS root as a cut vertex. Which line is wrong?', code: `dfs(v, i)
low[u] = min(low[u], low[v])
if low[v] >= tin[u]:
    cut.add(u)`, options: ['dfs(v, i)', 'low[u] = min(low[u], low[v])', 'if low[v] >= tin[u]:  (no root exception)', 'cut.add(u)'], answer: 2, explanation: 'The root always satisfies low[v] ≥ tin[root]; it is a cut vertex only with ≥ 2 DFS children.', hint: 'What is special about the root?' },
    ],
  };
}
export const bridges = lowLinkLesson('bridges');
export const articulation = lowLinkLesson('articulation');

// ── Dinic ───────────────────────────────────────────────────────────────────
const DINIC_SAMPLE = [[0, 1, 10], [0, 2, 10], [1, 2, 2], [1, 3, 4], [1, 4, 8], [2, 4, 9], [3, 5, 10], [4, 3, 6], [4, 5, 10]];
function dinicMisconceptions({ next, input }) {
  if (next.line !== 'augment') return [];
  const { path, pushed, total } = next.vars;
  const first = input.edges.find(([u, v]) => u === path[0] && v === path[1]);
  if (!first || first[2] === pushed) return [];
  return [`Level-graph path ${path.join(' → ')}: push ${first[2]}. Total ${total - pushed + first[2]}.`];   // pushes the first edge’s capacity instead of the bottleneck
}

export const dinic = {
  topicId: 'network-flow',
  subtopicId: 'dinic',
  title: 'Dinic’s Maximum Flow',
  summary: 'Build a BFS level graph, push a blocking flow along shortest paths only, repeat — at most V phases, O(V²E) overall and much faster in practice.',
  content: {
    introduction: `Ford–Fulkerson (see *Ford–Fulkerson*) augments one path at a time. **Dinic’s algorithm** organises the work into **phases**:

1. **BFS** from the source in the residual graph assigns every vertex a **level** (its distance from the source). If the sink is unreachable, the flow is maximum.
2. Keep only edges from level L to level L + 1 — the **level graph**, a DAG of shortest paths.
3. Push a **blocking flow**: repeatedly find a path in the level graph with DFS and push its bottleneck, until no source-to-sink path remains in the level graph. A per-vertex pointer skips dead edges so each is tried once per phase.

Each phase strictly increases the source-sink distance, so there are at most **V − 1 phases**. Total **O(V²E)**, and **O(E√V)** on unit-capacity networks such as bipartite matching (that special case is Hopcroft–Karp).`,
    motivation: 'Dinic is the practical max-flow algorithm of choice in competitive programming and many libraries: short, fast, and it explains why shortest augmenting paths matter.',
    realWorld: ['Bipartite matching and assignment (unit capacities)', 'Network bandwidth and logistics', 'Image segmentation via min cut', 'Project selection and closure problems', 'Scheduling with capacities'],
    concepts: ['Residual graph', 'BFS levels', 'Level graph (DAG of shortest paths)', 'Blocking flow', 'Current-edge pointer', 'At most V − 1 phases'],
    howItWorks: ['Repeat: BFS levels from the source in the residual graph; stop if the sink is unreachable.', 'DFS from the source using only level-increasing edges; push the bottleneck; undo flow on reverse edges first.', 'Continue DFS until the level graph is blocked, then start a new phase.'],
    complexity: {
      rows: [
        { label: 'General networks', value: 'O(V² E)', note: '≤ V − 1 phases, O(VE) per blocking flow.' },
        { label: 'Unit capacities', value: 'O(E √V)', note: 'e.g. bipartite matching.' },
        { label: 'Space', value: 'O(V + E)', note: 'Residual capacities and levels.' },
      ],
      properties: ['Phases ≤ V (checked by the tests)', 'Same answer as any max-flow algorithm (tested against Edmonds–Karp)'],
    },
    advantages: ['Much faster than plain Ford–Fulkerson in practice', 'Good worst-case bound', 'Elegant on unit networks'],
    limitations: ['More code than Edmonds–Karp', 'Push–relabel can win on dense graphs', 'Recursion in the DFS'],
    mistakes: [
      { mistake: 'Allowing edges to the same level or backwards in the DFS.', fix: 'Only level[v] = level[u] + 1 edges belong to the level graph.' },
      { mistake: 'Restarting edge scans from scratch for every path.', fix: 'Keep a current-edge pointer per vertex; dead edges stay dead within a phase.' },
      { mistake: 'Pushing more than the bottleneck.', fix: 'The amount is the minimum residual capacity along the path.' },
    ],
  },
  visual: {
    fields: [directedWeightedEdgesField('edges', 'Capacities (from>to:capacity)', { maxNodes: 8, maxEdges: 14, minWeight: 1, maxWeight: 99 }), intField('source', 'Source', { min: 0, max: 7 }), intField('sink', 'Sink', { min: 0, max: 7 })],
    defaults: { edges: DINIC_SAMPLE, source: 0, sink: 5 },
    presets: [
      { label: 'Six-vertex network (max flow 19)', input: { edges: DINIC_SAMPLE, source: 0, sink: 5 } },
      { label: 'Classic Ford–Fulkerson network', input: { edges: [[0, 1, 16], [0, 2, 13], [1, 3, 12], [2, 1, 4], [2, 4, 14], [3, 2, 9], [3, 5, 20], [4, 3, 7], [4, 5, 4]], source: 0, sink: 5 } },
      { label: 'Two phases: the longer path only appears in phase 2', input: { edges: [[0, 1, 1], [1, 3, 1], [0, 2, 1], [2, 4, 1], [4, 3, 1]], source: 0, sink: 3 } },
    ],
    random: () => { const e = []; for (let u = 0; u < 5; u++) for (let v = u + 1; v < 6; v++) if (Math.random() < 0.5) e.push([u, v, 1 + Math.floor(Math.random() * 9)]); if (!e.some(([u]) => u === 0)) e.push([0, 1, 5]); if (!e.some(([, v]) => v === 5)) e.push([4, 5, 5]); return { edges: e, source: 0, sink: 5 }; },
    validate: ({ edges, source, sink }) => (source === sink ? 'Source and sink must differ.' : edges.some(([u, v]) => edges.some(([a, b]) => a === v && b === u)) ? 'Antiparallel edges are not supported here.' : !edges.some(([u, v]) => u === source || v === source) || !edges.some(([u, v]) => u === sink || v === sink) ? 'Source and sink must appear in the edges.' : null),
    trace: ({ edges, source, sink }) => traceDinic(edges, source, sink),
    View: GraphView,
    legend: [{ mark: 'current', label: 'Source' }, { mark: 'found', label: 'Sink' }],
  },
  code: {
    pseudo: `flow ← 0                                              //@init
loop
  level ← BFS distances in the residual graph          //@levels
  if sink unreachable then return flow                 //@done
  while DFS finds a path using level+1 edges only:
    push its bottleneck                                //@augment
  the level graph is blocked: next phase              //@blocked`,
    python: `from collections import deque


def dinic(n, edges, s, t):
    cap = [[0] * n for _ in range(n)]
    for u, v, c in edges:
        cap[u][v] += c
    flow = 0                                           #@init

    def bfs():
        level = [-1] * n
        level[s] = 0
        q = deque([s])
        while q:
            u = q.popleft()
            for v in range(n):
                if level[v] < 0 and cap[u][v] > 0:
                    level[v] = level[u] + 1
                    q.append(v)
        return level                                   #@levels

    def dfs(u, pushed, level, it):
        if u == t:
            return pushed
        while it[u] < n:
            v = it[u]
            if level[v] == level[u] + 1 and cap[u][v] > 0:
                d = dfs(v, min(pushed, cap[u][v]), level, it)
                if d:
                    cap[u][v] -= d
                    cap[v][u] += d
                    return d
            it[u] += 1
        return 0
    while True:
        level = bfs()
        if level[t] < 0:
            return flow                                #@done
        it = [0] * n
        while True:
            d = dfs(s, float("inf"), level, it)
            if not d:
                break                                  #@blocked
            flow += d                                  #@augment


print(dinic(6, [(0, 1, 10), (0, 2, 10), (1, 2, 2), (1, 3, 4), (1, 4, 8), (2, 4, 9), (3, 5, 10), (4, 3, 6), (4, 5, 10)], 0, 5))`,
    cpp: `#include <algorithm>
#include <climits>
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int n; vector<vector<int>> cap; vector<int> level_, it_;

bool bfs(int s, int t) {
    level_.assign(n, -1); level_[s] = 0; queue<int> q; q.push(s);
    while (!q.empty()) { int u = q.front(); q.pop(); for (int v = 0; v < n; v++) if (level_[v] < 0 && cap[u][v] > 0) { level_[v] = level_[u] + 1; q.push(v); } }
    return level_[t] >= 0;                                             //@levels
}
int dfs(int u, int t, int pushed) {
    if (u == t) return pushed;
    for (; it_[u] < n; it_[u]++) {
        int v = it_[u];
        if (level_[v] == level_[u] + 1 && cap[u][v] > 0) {
            int d = dfs(v, t, min(pushed, cap[u][v]));
            if (d) { cap[u][v] -= d; cap[v][u] += d; return d; }
        }
    }
    return 0;
}

int main() {
    n = 6; cap.assign(n, vector<int>(n, 0));
    int edges[][3] = {{0, 1, 10}, {0, 2, 10}, {1, 2, 2}, {1, 3, 4}, {1, 4, 8}, {2, 4, 9}, {3, 5, 10}, {4, 3, 6}, {4, 5, 10}};
    for (auto& e : edges) cap[e[0]][e[1]] += e[2];
    int flow = 0;                                                      //@init
    while (bfs(0, 5)) {
        it_.assign(n, 0);
        while (int d = dfs(0, 5, INT_MAX)) flow += d;                  //@augment
    }                                                                  //@blocked
    cout << flow << endl;                                              //@done
}`,
    java: `import java.util.*;

public class Dinic {
    static int n; static int[][] cap; static int[] level, it;

    static boolean bfs(int s, int t) {
        level = new int[n]; Arrays.fill(level, -1); level[s] = 0;
        ArrayDeque<Integer> q = new ArrayDeque<>(List.of(s));
        while (!q.isEmpty()) { int u = q.poll(); for (int v = 0; v < n; v++) if (level[v] < 0 && cap[u][v] > 0) { level[v] = level[u] + 1; q.add(v); } }
        return level[t] >= 0;                                                //@levels
    }
    static int dfs(int u, int t, int pushed) {
        if (u == t) return pushed;
        for (; it[u] < n; it[u]++) {
            int v = it[u];
            if (level[v] == level[u] + 1 && cap[u][v] > 0) {
                int d = dfs(v, t, Math.min(pushed, cap[u][v]));
                if (d > 0) { cap[u][v] -= d; cap[v][u] += d; return d; }
            }
        }
        return 0;
    }

    public static void main(String[] args) {
        n = 6; cap = new int[n][n];
        int[][] edges = {{0, 1, 10}, {0, 2, 10}, {1, 2, 2}, {1, 3, 4}, {1, 4, 8}, {2, 4, 9}, {3, 5, 10}, {4, 3, 6}, {4, 5, 10}};
        for (int[] e : edges) cap[e[0]][e[1]] += e[2];
        int flow = 0;                                                        //@init
        while (bfs(0, 5)) {
            it = new int[n];
            for (int d; (d = dfs(0, 5, Integer.MAX_VALUE)) > 0; ) flow += d;  //@augment
        }                                                                    //@blocked
        System.out.println(flow);                                            //@done
    }
}`,
  },
  lineNotes: {
    init: 'No flow yet.',
    levels: 'BFS distances define which edges may be used this phase.',
    augment: 'A shortest path in the level graph: push its bottleneck.',
    blocked: 'Every level-graph path is saturated somewhere: rebuild the levels.',
    done: 'The sink is unreachable in the residual graph: the flow is maximum.',
  },
  predict: { misconceptions: dinicMisconceptions },
  practice: (rng) => [
    { id: 'din-mcq-1', type: 'mcq', prompt: 'Which edges may a Dinic DFS use within one phase?', options: ['Any residual edge', 'Only edges from level L to level L + 1', 'Only edges into the sink', 'Only edges with full capacity'], answer: 1, explanation: 'The level graph contains exactly the edges on shortest paths.', hint: 'Shortest paths only.' },
    { id: 'din-mcq-2', type: 'mcq', prompt: 'Why are there at most V − 1 phases?', options: ['Each phase saturates one vertex', 'Each phase increases the source-to-sink distance in the residual graph', 'BFS visits each vertex once', 'The flow doubles each phase'], answer: 1, explanation: 'After a blocking flow, no shortest path of the old length remains; distances are at most V − 1.', hint: 'What does a blocking flow destroy?' },
    { id: 'din-mcq-3', type: 'mcq', prompt: 'Maximum flow of the default network?', options: ['14', '18', '19', '20'], answer: 2, explanation: 'The cut {0, 2} | {1, 3, 4, 5} has capacity 10 (0→1) + 9 (2→4) = 19, and Dinic pushes exactly 19 (so does Edmonds–Karp).', hint: 'Run the default example.', check: () => traceDinic(DINIC_SAMPLE, 0, 5).at(-1).vars.maxFlow === 19 && traceFordFulkerson(DINIC_SAMPLE, 0, 5).at(-1).vars.maxFlow === 19 },
    traceState({
      id: 'din-trace-1', trace: (i) => traceDinic(i.edges, 0, 5), input: { edges: DINIC_SAMPLE }, rng,
      randomInput: (r) => { const e = []; for (let u = 0; u < 5; u++) for (let v = u + 1; v < 6; v++) if (r() < 0.55) e.push([u, v, randInt(r, 1, 12)]); if (!e.some(([u]) => u === 0)) e.push([0, 1, 5]); if (!e.some(([, v]) => v === 5)) e.push([4, 5, 5]); return { edges: e }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.maxFlow, s.counters.phases],
      prompt: (i) => `Capacities ${i.edges.map(([u, v, c]) => `${u}>${v}:${c}`).join(', ')}, source 0, sink 5. Type the maximum flow and the number of Dinic phases (BFS rounds that reach the sink).`,
      explanation: (i) => { const s = traceDinic(i.edges, 0, 5).at(-1); return `Max flow ${s.vars.maxFlow} in ${s.counters.phases} phase(s).`; },
      hint: 'Each phase uses only shortest paths; the next phase finds longer ones.',
    }),
    predictNext({
      id: 'din-next-1', trace: (i) => traceDinic(i.edges, 0, 5), input: { edges: DINIC_SAMPLE }, rng,
      randomInput: (r) => { const e = []; for (let u = 0; u < 5; u++) for (let v = u + 1; v < 6; v++) if (r() < 0.6) e.push([u, v, randInt(r, 1, 12)]); e.push([0, 5, 1]); return { edges: e.filter((x, k, all) => all.findIndex(([a, b]) => a === x[0] && b === x[1]) === k) }; },
      inputLabel: (i) => `capacities ${i.edges.map(([u, v, c]) => `${u}>${v}:${c}`).join(', ')}, source 0, sink 5`,
      pickIndex: after(['augment'], 2),
      misconceptions: dinicMisconceptions,
    }),
    { id: 'din-err-1', type: 'find-error', prompt: 'This "Dinic" sometimes loops forever inside a phase. Which line is wrong?', code: `if level[v] == level[u] + 1 and cap[u][v] > 0:
    ...
# DFS:
if level[v] >= level[u] and cap[u][v] > 0:
    d = dfs(v, min(pushed, cap[u][v]))`, options: ['the first condition', 'if level[v] >= level[u] and cap[u][v] > 0:', 'd = dfs(v, min(pushed, cap[u][v]))', 'Nothing is wrong'], answer: 1, explanation: 'Allowing same-level edges creates cycles in the "level graph". Use level[v] == level[u] + 1.', hint: 'Which edges form the level graph?' },
  ],
};

export default [scc, bridges, articulation, dinic];
