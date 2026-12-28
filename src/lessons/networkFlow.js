import { traceFordFulkerson } from '../algorithms/networkFlow';
import { GraphView } from '../engine/views/StructureViews';
import { directedWeightedEdgesField, intField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const dlabel = (edges) => edges.map(([u, v, w]) => `${u}>${v}:${w}`).join(', ');
// The first shortest path 0→1→2→5 blocks 2→5; the second path must cancel 1→2: 0→3→2⇢1→4→5.
export const CANCEL = [[0, 1, 1], [1, 2, 1], [2, 5, 1], [0, 3, 1], [3, 2, 1], [1, 4, 1], [4, 5, 1]];
const CLRS = [[0, 1, 16], [0, 2, 13], [1, 3, 12], [2, 1, 4], [2, 4, 14], [3, 2, 9], [3, 5, 20], [4, 3, 7], [4, 5, 4]];
function randomNetwork(r, n = 5) {
  const edges = [];
  for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) if (r() < 0.55) edges.push([u, v, randInt(r, 1, 12)]);
  if (!edges.some(([u]) => u === 0)) edges.push([0, 1, randInt(r, 1, 12)]);
  if (!edges.some(([, v]) => v === n - 1)) edges.push([n - 2, n - 1, randInt(r, 1, 12)]);
  return edges.filter((e, k, all) => all.findIndex(([a, b]) => a === e[0] && b === e[1]) === k);
}
function ffMisconceptions({ next }) {
  const out = [];
  if (next.line === 'path') {
    const { path, bottleneck, caps } = next.vars;
    const max = Math.max(...caps);
    if (max !== bottleneck) out.push(`Augmenting path ${path.join(' → ')}: the smallest residual capacity on it (the bottleneck) is ${max}.`);           // takes the largest capacity
    const first = caps[0];
    if (first !== bottleneck && first !== max) out.push(`Augmenting path ${path.join(' → ')}: the smallest residual capacity on it (the bottleneck) is ${first}.`); // only looks at the first edge
  }
  if (next.line === 'augment') {
    const { bottleneck, total, before } = next.vars;
    if (before > 0) out.push(`Push ${bottleneck} more units along the path. Total flow ${bottleneck}.`);   // forgets the flow already sent
    out.push(`Push ${bottleneck} more units along the path. Total flow ${total + bottleneck}.`); // counts the push twice (once per direction)
  }
  return out;
}

export const fordFulkerson = {
  topicId: 'network-flow',
  subtopicId: 'ford-fulkerson',
  title: 'Ford–Fulkerson Maximum Flow (Edmonds–Karp)',
  summary: 'Push flow along augmenting paths until none is left; the final residual graph also reveals a minimum cut.',
  content: {
    introduction: `A **flow network** is a directed graph with a **capacity** on each edge, a **source** s and a **sink** t. A flow assigns each edge a value between 0 and its capacity, and every vertex except s and t passes on exactly what it receives. The **maximum flow** is the most that can travel from s to t.

**Ford–Fulkerson** repeats one step: find an **augmenting path** from s to t in the **residual graph** and push as much flow along it as its **bottleneck** (smallest residual capacity) allows.

The residual graph has two kinds of edges:

- **forward**: capacity − flow still unused on u→v;
- **backward**: flow already on u→v that may be **cancelled** (v→u), letting later paths reroute earlier decisions.

Choosing each path by **breadth-first search** (shortest path first) is the **Edmonds–Karp** rule, which guarantees O(V·E²) time.

**Max-flow min-cut theorem**: when no augmenting path is left, the vertices still reachable from s form one side of a **minimum cut**, and its capacity equals the maximum flow.`,
    motivation: 'Max flow models any "how much can get through?" question — traffic, data, water, goods — and, through the min-cut theorem, also "what is the cheapest way to separate s from t?". Matching, scheduling and segmentation problems all reduce to it.',
    realWorld: ['Network bandwidth and traffic routing', 'Bipartite matching (jobs to workers, students to projects)', 'Image segmentation (min cut)', 'Airline and sports scheduling', 'Supply chains and evacuation planning'],
    concepts: ['Capacity, flow and conservation', 'Residual graph (forward and backward edges)', 'Augmenting path and bottleneck', 'Cancelling flow with backward edges', 'BFS paths = Edmonds–Karp', 'Max-flow min-cut theorem'],
    howItWorks: ['Start with flow 0 on every edge.', 'Search the residual graph for a path from s to t (BFS).', 'Push the bottleneck amount along it: add to forward edges, cancel on reversed ones.', 'Repeat until t is unreachable; the reachable vertices define a minimum cut.'],
    complexity: {
      rows: [
        { label: 'Edmonds–Karp (BFS paths)', value: 'O(V · E²)', note: 'At most O(V·E) augmentations, each found in O(E).' },
        { label: 'Ford–Fulkerson (any path)', value: 'O(E · f)', note: 'f = maximum flow; with irrational capacities it may not even terminate.' },
        { label: 'Space', value: 'O(V + E)', note: 'Residual capacities.' },
      ],
      properties: ['Augmenting paths', 'Integral capacities give an integral maximum flow', 'Produces a minimum cut as a by-product'],
    },
    advantages: ['Simple loop around a path search', 'Integral results for integral capacities', 'Min cut for free'],
    limitations: ['Plain Ford–Fulkerson can be slow (depends on the flow value)', 'Dinic or push–relabel are faster for big graphs', 'This visualizer forbids antiparallel edges (u→v and v→u) for clarity'],
    mistakes: [
      { mistake: 'Ignoring backward residual edges.', fix: 'Without them a bad first path can block the true maximum; cancelling flow is essential.' },
      { mistake: 'Pushing the largest capacity on the path.', fix: 'Only the bottleneck (the smallest residual capacity) fits through every edge.' },
      { mistake: 'Reading the min cut from the original graph.', fix: 'Use the vertices reachable from s in the final residual graph.' },
    ],
  },
  visual: {
    fields: [directedWeightedEdgesField('edges', 'Capacities (from>to:capacity)', { maxNodes: 8, maxEdges: 14, minWeight: 1, maxWeight: 99 }), intField('source', 'Source', { min: 0, max: 7 }), intField('sink', 'Sink', { min: 0, max: 7 })],
    defaults: { edges: CLRS, source: 0, sink: 5 },
    presets: [
      { label: 'Classic network (max flow 23)', input: { edges: CLRS, source: 0, sink: 5 } },
      { label: 'A backward edge cancels flow', input: { edges: CANCEL, source: 0, sink: 5 } },
      { label: 'One narrow bridge (bottleneck)', input: { edges: [[0, 1, 10], [0, 2, 10], [1, 3, 2], [2, 3, 1], [3, 4, 10]], source: 0, sink: 4 } },
      { label: 'Sink unreachable', input: { edges: [[0, 1, 5], [2, 3, 5]], source: 0, sink: 3 } },
    ],
    random: () => ({ edges: randomNetwork(Math.random), source: 0, sink: 4 }),
    validate: ({ edges, source, sink }) => {
      if (source === sink) return 'Source and sink must be different vertices.';
      if (edges.some(([u, v]) => edges.some(([a, b]) => a === v && b === u))) return 'Antiparallel edges (both u>v and v>u) are not supported here — remove one direction.';
      const nodes = new Set(edges.flatMap(([u, v]) => [u, v]));
      if (!nodes.has(source) || !nodes.has(sink)) return 'Source and sink must appear in the edges.';
      return null;
    },
    trace: ({ edges, source, sink }) => traceFordFulkerson(edges, source, sink),
    View: GraphView,
    legend: [{ mark: 'current', label: 'Source' }, { mark: 'found', label: 'Sink' }, { mark: 'active', label: 'On the augmenting path' }, { mark: 'visited', label: 'Source side of the min cut' }],
  },
  code: {
    pseudo: `function maxFlow(cap, s, t)
  flow ← 0 everywhere                                   //@init
  loop
    path ← BFS from s to t using edges with residual > 0
    if no path then return total (reachable set = min cut)   //@done
    b ← smallest residual capacity on path              //@path
    for each edge (u, v) on path do
      push b: cancel flow on v→u first, rest on u→v
    total ← total + b                                   //@augment`,
    python: `from collections import deque


def max_flow(n, edges, s, t):
    cap = [[0] * n for _ in range(n)]
    for u, v, c in edges:
        cap[u][v] += c
    flow = [[0] * n for _ in range(n)]                 #@init
    total = 0
    while True:
        prev = [-1] * n
        prev[s] = s
        q = deque([s])
        while q and prev[t] == -1:
            u = q.popleft()
            for v in range(n):
                if prev[v] == -1 and cap[u][v] - flow[u][v] > 0:
                    prev[v] = u
                    q.append(v)
        if prev[t] == -1:
            return total                               #@done
        path, v = [], t
        while v != s:
            path.append((prev[v], v))
            v = prev[v]
        b = min(cap[u][v] - flow[u][v] for u, v in path)   #@path
        for u, v in path:
            flow[u][v] += b
            flow[v][u] -= b    # the backward residual edge
        total += b                                     #@augment


print(max_flow(6, [(0, 1, 16), (0, 2, 13), (1, 3, 12), (2, 1, 4), (2, 4, 14),
                   (3, 2, 9), (3, 5, 20), (4, 3, 7), (4, 5, 4)], 0, 5))`,
    cpp: `#include <algorithm>
#include <climits>
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int maxFlow(vector<vector<int>> cap, int s, int t) {
    int n = cap.size();
    vector<vector<int>> flow(n, vector<int>(n, 0));                   //@init
    int total = 0;
    while (true) {
        vector<int> prev(n, -1);
        prev[s] = s;
        queue<int> q; q.push(s);
        while (!q.empty() && prev[t] == -1) {
            int u = q.front(); q.pop();
            for (int v = 0; v < n; v++)
                if (prev[v] == -1 && cap[u][v] - flow[u][v] > 0) { prev[v] = u; q.push(v); }
        }
        if (prev[t] == -1) return total;                              //@done
        int b = INT_MAX;
        for (int v = t; v != s; v = prev[v]) b = min(b, cap[prev[v]][v] - flow[prev[v]][v]);   //@path
        for (int v = t; v != s; v = prev[v]) { flow[prev[v]][v] += b; flow[v][prev[v]] -= b; }
        total += b;                                                   //@augment
    }
}

int main() {
    vector<vector<int>> cap(6, vector<int>(6, 0));
    int edges[][3] = {{0, 1, 16}, {0, 2, 13}, {1, 3, 12}, {2, 1, 4}, {2, 4, 14}, {3, 2, 9}, {3, 5, 20}, {4, 3, 7}, {4, 5, 4}};
    for (auto& e : edges) cap[e[0]][e[1]] += e[2];
    cout << maxFlow(cap, 0, 5) << endl;
}`,
    java: `import java.util.*;

public class MaxFlow {
    static int maxFlow(int[][] cap, int s, int t) {
        int n = cap.length;
        int[][] flow = new int[n][n];                                   //@init
        int total = 0;
        while (true) {
            int[] prev = new int[n];
            Arrays.fill(prev, -1);
            prev[s] = s;
            ArrayDeque<Integer> q = new ArrayDeque<>(List.of(s));
            while (!q.isEmpty() && prev[t] == -1) {
                int u = q.poll();
                for (int v = 0; v < n; v++)
                    if (prev[v] == -1 && cap[u][v] - flow[u][v] > 0) { prev[v] = u; q.add(v); }
            }
            if (prev[t] == -1) return total;                              //@done
            int b = Integer.MAX_VALUE;
            for (int v = t; v != s; v = prev[v]) b = Math.min(b, cap[prev[v]][v] - flow[prev[v]][v]);   //@path
            for (int v = t; v != s; v = prev[v]) { flow[prev[v]][v] += b; flow[v][prev[v]] -= b; }
            total += b;                                                   //@augment
        }
    }

    public static void main(String[] args) {
        int[][] cap = new int[6][6];
        int[][] edges = {{0, 1, 16}, {0, 2, 13}, {1, 3, 12}, {2, 1, 4}, {2, 4, 14}, {3, 2, 9}, {3, 5, 20}, {4, 3, 7}, {4, 5, 4}};
        for (int[] e : edges) cap[e[0]][e[1]] += e[2];
        System.out.println(maxFlow(cap, 0, 5));
    }
}`,
  },
  lineNotes: {
    init: 'No flow yet: every edge has its full capacity left.',
    path: 'BFS found a shortest path with spare capacity; its weakest edge limits the push.',
    augment: 'Add the bottleneck to every forward edge (cancelling reverse flow where possible).',
    done: 'The sink is unreachable in the residual graph: the flow is maximum and the reachable set is a minimum cut.',
  },
  predict: { misconceptions: ffMisconceptions },
  practice: (rng) => [
    { id: 'ff-mcq-1', type: 'mcq', prompt: 'What does the max-flow min-cut theorem say?', options: ['The maximum flow equals the number of edges in the smallest cut', 'The maximum flow equals the minimum total capacity of a cut separating s from t', 'The maximum flow is half the total capacity', 'Flow and cuts are unrelated'], answer: 1, explanation: 'Every s–t cut limits the flow, and Ford–Fulkerson finds a flow that meets the smallest one exactly.', hint: 'Think of the narrowest "wall" between s and t.' },
    { id: 'ff-mcq-2', type: 'mcq', prompt: 'How much flow can be pushed along an augmenting path?', options: ['The largest residual capacity on it', 'The smallest residual capacity on it', 'The sum of the residual capacities', 'Always 1 unit'], answer: 1, explanation: 'Every edge of the path must carry the extra flow, so the weakest edge (bottleneck) decides.', hint: 'A chain is as strong as…' },
    { id: 'ff-mcq-3', type: 'mcq', prompt: 'What is the maximum flow of the classic network (preset 1)?', options: ['19', '23', '24', '29'], answer: 1, explanation: 'Edmonds–Karp finds 23; the cut {0, 1, 2, 4} | {3, 5} has capacity 12 + 7 + 4 = 23.', hint: 'Run the preset.', check: () => traceFordFulkerson(CLRS, 0, 5).at(-1).vars.maxFlow === 23 },
    traceState({
      id: 'ff-trace-1', trace: (i) => traceFordFulkerson(i.edges, 0, 4), input: { edges: [[0, 1, 10], [0, 2, 10], [1, 3, 2], [2, 3, 1], [3, 4, 10]] }, rng,
      randomInput: (r) => ({ edges: randomNetwork(r, 5) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.maxFlow],
      prompt: (i) => `Capacities ${dlabel(i.edges)}, source 0, sink 4. What is the maximum flow?`,
      explanation: (i) => `${traceFordFulkerson(i.edges, 0, 4).at(-1).vars.maxFlow} (equal to the capacity of a minimum cut).`,
      hint: 'Find a cut whose capacity equals some flow you can actually push.',
    }),
    predictNext({
      id: 'ff-next-1', trace: (i) => traceFordFulkerson(i.edges, 0, 5), input: { edges: CLRS }, rng,
      randomInput: (r) => ({ edges: randomNetwork(r, 6) }),
      inputLabel: (i) => `capacities ${dlabel(i.edges)}, source 0, sink 5`,
      stateLabel: (cur) => `Flows: ${cur.state.edges.map(([u, v, f]) => `${u}>${v} ${f}`).join(', ')}.`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k >= 1 && ['path', 'augment'].includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: ffMisconceptions,
    }),
    { id: 'ff-err-1', type: 'find-error', prompt: 'This max-flow sometimes stops below the true maximum. Which line is the problem?', code: `for u, v in path:
    flow[u][v] += b
# residual capacity of u->v is cap[u][v] - flow[u][v]
# (no other residual edges are considered)`, options: ['for u, v in path:', 'flow[u][v] += b', 'the residual graph has no backward edges (flow[v][u] -= b is missing)', 'cap[u][v] - flow[u][v]'], answer: 2, explanation: 'Without backward edges a poor early path can never be undone. Record flow[v][u] -= b so the residual graph can cancel it.', hint: 'Run the "A backward edge cancels flow" preset.' },
  ],
};

export default [fordFulkerson];
