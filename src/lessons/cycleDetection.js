import { traceCycleDetection } from '../algorithms/graphs';
import { GraphView } from '../engine/views/StructureViews';
import { directedEdgesField } from '../engine/fields';
import { pickOne, predictNext, traceState } from '../practice/generators';

const arrows = (edges) => edges.map(([u, v]) => `${u}→${v}`).join(', ');
function randomDigraph(r, n = 5) {
  const edges = [];
  for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && r() < 0.22) edges.push([u, v]);
  if (!edges.length) edges.push([0, 1]);
  return edges;
}
function cycleMisconceptions({ next }) {
  const { u, v } = next.vars;
  const out = [];
  if (next.line === 'black') out.push(`Edge ${u}→${v}: ${v} is GREY — it is on the current path, so ${u}→${v} closes a cycle: ${v} → ${u} → ${v}.`); // treats "visited" as "on the path"
  if (next.line === 'back-edge') out.push(`Edge ${u}→${v}: ${v} is BLACK — already fully explored and no cycle was found through it. Skip.`);
  if (next.line === 'white') out.push(`Edge ${u}→${v}: ${v} is BLACK — already fully explored and no cycle was found through it. Skip.`);
  return out;
}

export const cycleDetection = {
  topicId: 'graphs',
  subtopicId: 'cycle-detection',
  title: 'Cycle Detection (Directed Graphs)',
  summary: 'Run DFS with three colours: meeting a vertex that is still on the current path means the graph has a cycle.',
  content: {
    introduction: `A **cycle** in a directed graph is a path that returns to its start, like 1→2→3→1. Dependency graphs must have none (otherwise nothing can go first), so cycle detection is how build tools and schedulers report "circular dependency".

**Depth-first search with three colours** finds one:

- **white** — not visited yet;
- **grey** — visited and still **on the current DFS path** (its exploration has not finished);
- **black** — finished: everything reachable from it has been explored.

When DFS at u looks at an edge u→v:

- v white → explore it;
- v **grey** → v is an ancestor of u on the current path, so u→v closes a **cycle** (a "back edge");
- v black → already finished with no cycle through it, skip.

Two colours are not enough: a black vertex reached again (e.g. 0→1, 0→2→1) is **not** a cycle.`,
    motivation: 'Circular imports, deadlocked tasks and spreadsheet formulas that refer to themselves all show up as directed cycles. The three-colour DFS finds them in linear time and also produces the cycle to show the user.',
    realWorld: ['Circular dependency errors in build tools and package managers', 'Deadlock detection (wait-for graphs)', 'Spreadsheet circular-reference warnings', 'Detecting infinite loops in state machines and workflows', 'Course prerequisite validation'],
    concepts: ['Directed cycle', 'DFS recursion and the current path', 'White / grey / black colouring', 'Back edge ⇔ cycle', 'Why "visited" alone is not enough', 'O(V + E)'],
    howItWorks: ['Colour every vertex white.', 'For each white vertex, start a DFS.', 'On entering u: colour it grey.', 'For each edge u→v: white → recurse; grey → cycle found; black → skip.', 'When all of u\'s edges are done: colour it black.', 'If no grey vertex is ever met, the graph is acyclic.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V + E)', note: 'Every vertex and edge is examined at most once.' },
        { label: 'Space', value: 'O(V)', note: 'Colours plus the recursion stack (the current path).' },
        { label: 'Reporting the cycle', value: 'O(V)', note: 'The grey path from the repeated vertex is the cycle.' },
      ],
      properties: ['DFS-based', 'Finds a concrete cycle', 'Directed graphs (undirected graphs need a different rule)'],
    },
    advantages: ['Linear time', 'Returns the actual cycle, not just yes/no', 'Same DFS also gives a topological order (reverse finishing order)'],
    limitations: ['Deep graphs can overflow the recursion stack (use an explicit stack)', 'Finds one cycle, not all of them', 'For undirected graphs, "seen and not the parent" is the rule instead'],
    mistakes: [
      { mistake: 'Using one "visited" flag and reporting a cycle whenever a visited vertex is reached.', fix: 'Only a vertex on the CURRENT path (grey) closes a cycle; finished (black) vertices do not.' },
      { mistake: 'Never colouring vertices black (removing them from the path).', fix: 'When a vertex is finished it leaves the path, otherwise later branches see false cycles.' },
      { mistake: 'Starting DFS only from vertex 0.', fix: 'Restart from every vertex that is still white — the graph may have several parts.' },
    ],
  },
  visual: {
    fields: [directedEdgesField('edges', 'Directed edges', { maxNodes: 8, maxEdges: 14 })],
    defaults: { edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 2]] },
    presets: [
      { label: 'Cycle 2→3→4→2', input: { edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 2]] } },
      { label: 'Diamond: visited twice, NO cycle', input: { edges: [[0, 1], [0, 2], [1, 3], [2, 3]] } },
      { label: 'Two parts, cycle in the second', input: { edges: [[0, 1], [2, 3], [3, 4], [4, 2]] } },
      { label: 'Self-contained loop 0→1→0', input: { edges: [[0, 1], [1, 0], [1, 2]] } },
    ],
    random: () => ({ edges: randomDigraph(Math.random) }),
    trace: ({ edges }) => traceCycleDetection(edges),
    View: GraphView,
    legend: [{ mark: 'current', label: 'Being explored' }, { mark: 'frontier', label: 'Grey: on the current path' }, { mark: 'visited', label: 'Black: finished' }, { mark: 'compare', label: 'Closes the cycle' }],
  },
  code: {
    pseudo: `colour[v] ← WHITE for every v                        //@init
function dfs(u)
  colour[u] ← GREY                                     //@grey
  for each edge u→v do
    if colour[v] = GREY then return CYCLE              //@back-edge
    if colour[v] = BLACK then continue                 //@black
    if dfs(v) = CYCLE then return CYCLE                //@white
  colour[u] ← BLACK                                    //@finish
for each vertex s with colour WHITE do dfs(s)         //@restart
report CYCLE, or "acyclic" if none was found          //@cycle,done`,
    python: `def has_cycle(n, edges):
    out = [[] for _ in range(n)]
    for u, v in edges:
        out[u].append(v)
    WHITE, GREY, BLACK = 0, 1, 2
    colour = [WHITE] * n                               #@init

    def dfs(u):
        colour[u] = GREY                               #@grey
        for v in sorted(out[u]):
            if colour[v] == GREY:
                return True                            #@back-edge
            if colour[v] == BLACK:
                continue                               #@black
            if dfs(v):                                 #@white
                return True
        colour[u] = BLACK                              #@finish
        return False

    for s in range(n):
        if colour[s] == WHITE and dfs(s):              #@restart
            return True
    return False                                       #@cycle,done


print(has_cycle(5, [(0, 1), (0, 2), (1, 3), (2, 3), (3, 4), (4, 2)]),
      has_cycle(4, [(0, 1), (0, 2), (1, 3), (2, 3)]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

enum Colour { WHITE, GREY, BLACK };
vector<vector<int>> out;
vector<Colour> colour;

bool dfs(int u) {
    colour[u] = GREY;                                            //@grey
    for (int v : out[u]) {
        if (colour[v] == GREY) return true;                      //@back-edge
        if (colour[v] == BLACK) continue;                        //@black
        if (dfs(v)) return true;                                 //@white
    }
    colour[u] = BLACK;                                           //@finish
    return false;
}

bool hasCycle(int n, const vector<pair<int, int>>& edges) {
    out.assign(n, {});
    for (auto [u, v] : edges) out[u].push_back(v);
    for (auto& l : out) sort(l.begin(), l.end());
    colour.assign(n, WHITE);                                     //@init
    for (int s = 0; s < n; s++)
        if (colour[s] == WHITE && dfs(s)) return true;           //@restart
    return false;                                                //@cycle,done
}

int main() {
    cout << boolalpha << hasCycle(5, {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}, {4, 2}}) << " "
         << hasCycle(4, {{0, 1}, {0, 2}, {1, 3}, {2, 3}}) << endl;
}`,
    java: `import java.util.*;

public class CycleDetection {
    static final int WHITE = 0, GREY = 1, BLACK = 2;
    static List<List<Integer>> out;
    static int[] colour;

    static boolean dfs(int u) {
        colour[u] = GREY;                                        //@grey
        for (int v : out.get(u)) {
            if (colour[v] == GREY) return true;                  //@back-edge
            if (colour[v] == BLACK) continue;                    //@black
            if (dfs(v)) return true;                             //@white
        }
        colour[u] = BLACK;                                       //@finish
        return false;
    }

    static boolean hasCycle(int n, int[][] edges) {
        out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(new ArrayList<>());
        for (int[] e : edges) out.get(e[0]).add(e[1]);
        for (List<Integer> l : out) Collections.sort(l);
        colour = new int[n];                                     //@init
        for (int s = 0; s < n; s++)
            if (colour[s] == WHITE && dfs(s)) return true;       //@restart
        return false;                                            //@cycle,done
    }

    public static void main(String[] args) {
        System.out.println(hasCycle(5, new int[][]{{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}, {4, 2}}) + " "
                + hasCycle(4, new int[][]{{0, 1}, {0, 2}, {1, 3}, {2, 3}}));
    }
}`,
  },
  lineNotes: {
    init: 'Nothing is visited yet: every vertex is white.',
    grey: 'u joins the current DFS path.',
    'back-edge': 'v is still on the current path, so following u→v leads back to it: a cycle.',
    black: 'v and everything after it were fully explored without finding a cycle; reaching it again is fine.',
    white: 'v is new: explore it before continuing with u\'s other edges.',
    finish: 'All of u\'s edges are done: u leaves the path and becomes black.',
    restart: 'Vertices not reachable from earlier starts get their own DFS.',
    cycle: 'A back edge was found, so the graph has a cycle.',
    done: 'No back edge anywhere: the graph is acyclic.',
  },
  predict: { misconceptions: cycleMisconceptions },
  practice: (rng) => [
    { id: 'cyc-mcq-1', type: 'mcq', prompt: 'Edges 0→1, 0→2, 1→3, 2→3. DFS reaches 3 a second time. Is there a cycle?', options: ['Yes — 3 was visited twice', 'No — 3 is already black (finished), not on the current path', 'Yes — 0, 1, 3, 2 form a loop', 'Only if DFS starts at 3'], answer: 1, explanation: 'A cycle needs an edge back to a vertex on the CURRENT path. 3 was finished earlier, so 2→3 is just another way to reach it.', hint: 'What colour is 3 when it is reached from 2?', check: () => traceCycleDetection([[0, 1], [0, 2], [1, 3], [2, 3]]).at(-1).vars.cycle === false },
    { id: 'cyc-mcq-2', type: 'mcq', prompt: 'What does a GREY vertex mean?', options: ['Not visited yet', 'Visited and still on the current DFS path', 'Finished: everything after it explored', 'Part of a cycle'], answer: 1, explanation: 'Grey vertices form the current path from the DFS root to the vertex being explored.', hint: 'When does a vertex turn black?' },
    { id: 'cyc-mcq-3', type: 'mcq', prompt: 'If a directed graph has no cycle, what else can you compute from the same DFS?', options: ['Shortest paths', 'A topological order (reverse of the finishing order)', 'A minimum spanning tree', 'Nothing'], answer: 1, explanation: 'Listing vertices as they turn black and reversing the list gives a valid topological order of a DAG.', hint: 'Which vertices finish first?' },
    traceState({
      id: 'cyc-trace-1', trace: (i) => traceCycleDetection(i.edges), input: { edges: [[0, 1], [1, 2], [2, 3], [3, 1]] }, rng,
      randomInput: (r) => {
        for (;;) { const edges = randomDigraph(r, 5); if (traceCycleDetection(edges).at(-1).vars.cycle) return { edges }; }
      },
      pick: (s) => s.at(-1), select: (s) => s.vars.path,
      prompt: (i) => `Edges ${arrows(i.edges)}. DFS from 0, 1, 2, … in order, visiting smaller targets first. Type the cycle it reports, starting at the grey vertex that closes it (e.g. 1, 2, 3).`,
      explanation: (i) => `Cycle: ${traceCycleDetection(i.edges).at(-1).vars.path.join(' → ')} → back to the start.`,
      hint: 'Track the current path; the first edge to a vertex already on it closes the cycle — read the path from that vertex.',
    }),
    predictNext({
      id: 'cyc-next-1', trace: (i) => traceCycleDetection(i.edges), input: { edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 2]] }, rng,
      randomInput: (r) => ({ edges: randomDigraph(r, 5) }),
      inputLabel: (i) => `edges ${arrows(i.edges)}`,
      stateLabel: (cur) => `Colours: ${Object.entries(cur.state.sub).map(([v, c]) => `${v}:${c}`).join(', ')}; current path [${cur.state.lists[0].items.join(' → ')}].`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 1 && ['white', 'black', 'back-edge'].includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: cycleMisconceptions,
    }),
    { id: 'cyc-err-1', type: 'find-error', prompt: 'This check reports a cycle for 0→1, 0→2, 1→3, 2→3, which has none. Which line is wrong?', code: `def dfs(u):
    visited[u] = True
    for v in out[u]:
        if visited[v]:
            return True
        if dfs(v):
            return True
    return False`, options: ['visited[u] = True', 'if visited[v]: return True', 'if dfs(v): return True', 'return False'], answer: 1, explanation: 'Reaching an already finished vertex is not a cycle. Track vertices on the current path (grey) separately and report only those.', hint: 'Is reaching 3 twice a cycle?' },
  ],
};

export default [cycleDetection];
