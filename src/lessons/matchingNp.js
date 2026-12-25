import { traceHopcroftKarp, traceKonig, traceKuhn } from '../algorithms/npMatching';
import { GraphView } from '../engine/views/StructureViews';
import { intField, pairsField } from '../engine/fields';
import { messageShape, pickOne, predictNext, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const realWording = (steps, out, next) => { const shapes = new Set(steps.map((x) => messageShape(x.message))); return out.filter((m) => m && m !== next.message && shapes.has(messageShape(m))); };
const blabel = (edges) => edges.map(([l, r]) => `L${l}–R${r}`).join(', ');
const randBip = (r, a, b, p) => { const e = []; for (let l = 0; l < a; l++) for (let x = 0; x < b; x++) if (r() < p) e.push([l, x]); return e.length ? e : [[0, 0]]; };
const bipFields = [intField('a', 'Left vertices', { min: 1, max: 6 }), intField('b', 'Right vertices', { min: 1, max: 6 }), pairsField('edges', 'Edges (left:right)', { minLength: 1, maxLength: 36, min: 0, max: 5, label: 'Edges', distinct: true }, 'Pairs l:r joining left vertex Ll to right vertex Rr')];
const bipValidate = ({ a, b, edges }) => (edges.some(([l, r]) => l >= a || r >= b) ? `Left vertices are 0 … ${a - 1} and right vertices 0 … ${b - 1}.` : null);

// ── Bipartite matching (Kuhn) ───────────────────────────────────────────────
const BIP_SAMPLE = { a: 4, b: 4, edges: [[0, 0], [0, 1], [1, 0], [2, 1], [2, 2], [3, 2], [3, 3]] };
function kuhnMisconceptions({ next, steps }) {
  const { u, size, first, len } = next.vars;
  if (next.line === 'augment') {
    const out = [next.message.replace(/Matching size \d+\.$/, `Matching size ${size - 1}.`)];   // thinks flipping a path does not grow the matching
    if (len > 1) out.push(`L${u}: no augmenting path — L${u} stays unmatched. Matching size ${size - 1}.`);   // greedy: gives up when the first neighbours are taken
    return realWording(steps, out, next);
  }
  if (next.line === 'fail' && first !== undefined) return realWording(steps, [`L${u}: augmenting path of 1 edge ending at R${first} — flip it. Matching size ${size + 1}.`], next);   // steals a matched vertex
  return [];
}

export const bipartiteMatching = {
  topicId: 'graph-matching',
  subtopicId: 'bipartite-matching',
  title: 'Maximum Bipartite Matching (Augmenting Paths)',
  summary: 'Repeatedly find an augmenting path — free left vertex, alternating unmatched/matched edges, free right vertex — and flip it; when none exists the matching is maximum (Berge).',
  content: {
    introduction: `A **bipartite graph** has left vertices L and right vertices R, with edges only between the sides — workers and jobs, students and projects. A **matching** is a set of edges with no shared vertex; we want one of **maximum size**.

Greedy matching can get stuck: if L0 takes R0, then L1 (whose only neighbour is R0) is left out, even though L0 could have taken R1 instead. The fix is the **augmenting path**: a path that starts at a **free** left vertex, alternates **unmatched, matched, unmatched, …** edges, and ends at a **free** right vertex. **Flipping** it (matched ↔ unmatched) adds exactly one edge to the matching.

**Berge’s theorem:** a matching is maximum **exactly when no augmenting path exists**. **Kuhn’s algorithm** tries each left vertex once and searches for an augmenting path by DFS, letting already-matched right vertices "move" their partner elsewhere. Each search costs O(E), so the total is **O(V · E)**.`,
    motivation: 'Matching assigns resources fairly and efficiently: jobs to machines, students to schools, organ donors to recipients. Augmenting paths are the same idea as in maximum flow — a bipartite matching is a unit-capacity flow.',
    realWorld: ['Job and task assignment', 'Course, room and exam scheduling', 'Kidney-exchange and other matching markets (with extra constraints)', 'Stable marriage variants', 'Network flow formulations in operations research'],
    concepts: ['Bipartite graph', 'Matching, free vertex', 'Alternating and augmenting paths', 'Flipping a path (+1 edge)', 'Berge’s theorem', 'O(V · E)'],
    howItWorks: ['For each left vertex u: DFS over its neighbours r not yet visited in this search.', 'If r is free, match u–r: an augmenting path of one edge.', 'If r is matched to w, try to re-match w elsewhere (recursively); if that succeeds, u takes r.', 'If the search fails, u stays unmatched — and will never become matchable later.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(V · E)', note: 'One O(E) search per left vertex (edge checks ≤ V·E, checked by the complexity strip).' },
        { label: 'Hopcroft–Karp', value: 'O(E √V)', note: 'Many shortest paths per phase (next lesson).' },
        { label: 'Space', value: 'O(V + E)', note: '' },
      ],
      properties: ['Exact maximum (tested against brute force on 300 random graphs)', 'Equivalent to Ford–Fulkerson on a unit-capacity network'],
    },
    advantages: ['Short and easy to implement', 'Fast enough for thousands of vertices', 'Builds intuition for flows'],
    limitations: ['O(V · E) worst case', 'Bipartite graphs only (general graphs need Edmonds’ blossom algorithm)', 'Unweighted (weighted matching needs the Hungarian algorithm)'],
    mistakes: [
      { mistake: 'Matching greedily without rerouting.', fix: 'Let a matched right vertex’s partner look for another free vertex — that is the augmenting path.' },
      { mistake: 'Not resetting the visited marks for each new left vertex.', fix: 'Each search needs fresh marks, otherwise later searches miss paths.' },
      { mistake: 'Thinking flipping a path keeps the size.', fix: 'An augmenting path has one more unmatched than matched edge, so the matching grows by one.' },
    ],
  },
  visual: {
    fields: bipFields,
    defaults: BIP_SAMPLE,
    presets: [
      { label: 'Perfect matching needs rerouting', input: BIP_SAMPLE },
      { label: 'Three workers want the same job', input: { a: 3, b: 3, edges: [[0, 0], [1, 0], [2, 0], [2, 1]] } },
      { label: 'Long augmenting path', input: { a: 3, b: 3, edges: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 0]] } },
    ],
    random: () => ({ a: 5, b: 5, edges: randBip(Math.random, 5, 5, 0.35) }),
    validate: bipValidate,
    trace: ({ a, b, edges }) => traceKuhn(a, b, edges),
    View: GraphView,
    legend: [{ mark: 'found', label: 'Augmenting path' }, { mark: 'compare', label: 'Stays unmatched' }],
  },
  code: {
    pseudo: `matchR ← all free                                      //@init
for each left vertex u:
  clear visited; if try(u): size++                      //@augment
  else u stays unmatched                               //@fail
try(u): for r in adj[u] not visited: visit r
  if r free or try(matchR[r]): matchR[r] ← u; return true
return size                                           //@done`,
    python: `def max_matching(a, b, edges):
    adj = [[] for _ in range(a)]
    for l, r in edges:
        adj[l].append(r)
    match_r = [-1] * b                                 #@init

    def try_kuhn(u, seen):
        for r in adj[u]:
            if not seen[r]:
                seen[r] = True
                if match_r[r] == -1 or try_kuhn(match_r[r], seen):
                    match_r[r] = u
                    return True
        return False
    size = 0
    for u in range(a):
        if try_kuhn(u, [False] * b):
            size += 1                                  #@augment
        else:
            pass                                       #@fail
    return size                                        #@done


print(max_matching(4, 4, [(0, 0), (0, 1), (1, 0), (2, 1), (2, 2), (3, 2), (3, 3)]))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

int a = 4, b = 4;
vector<vector<int>> adj(a);
vector<int> matchR(b, -1);                                             //@init
vector<bool> seen;

bool tryKuhn(int u) {
    for (int r : adj[u]) {
        if (seen[r]) continue;
        seen[r] = true;
        if (matchR[r] == -1 || tryKuhn(matchR[r])) { matchR[r] = u; return true; }
    }
    return false;
}

int main() {
    int edges[][2] = {{0, 0}, {0, 1}, {1, 0}, {2, 1}, {2, 2}, {3, 2}, {3, 3}};
    for (auto& e : edges) adj[e[0]].push_back(e[1]);
    int size = 0;
    for (int u = 0; u < a; u++) {
        seen.assign(b, false);
        if (tryKuhn(u)) size++;                                        //@augment
        else { /* u stays unmatched */ }                               //@fail
    }
    cout << size << endl;                                              //@done
}`,
    java: `import java.util.*;

public class Kuhn {
    static List<List<Integer>> adj = new ArrayList<>();
    static int[] matchR; static boolean[] seen;

    static boolean tryKuhn(int u) {
        for (int r : adj.get(u)) {
            if (seen[r]) continue;
            seen[r] = true;
            if (matchR[r] == -1 || tryKuhn(matchR[r])) { matchR[r] = u; return true; }
        }
        return false;
    }

    public static void main(String[] args) {
        int a = 4, b = 4;
        int[][] edges = {{0, 0}, {0, 1}, {1, 0}, {2, 1}, {2, 2}, {3, 2}, {3, 3}};
        for (int i = 0; i < a; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) adj.get(e[0]).add(e[1]);
        matchR = new int[b]; Arrays.fill(matchR, -1);                        //@init
        int size = 0;
        for (int u = 0; u < a; u++) {
            seen = new boolean[b];
            if (tryKuhn(u)) size++;                                          //@augment
            else { /* u stays unmatched */ }                                 //@fail
        }
        System.out.println(size);                                            //@done
    }
}`,
  },
  lineNotes: {
    init: 'No edges are matched yet.',
    augment: 'An alternating path from u to a free right vertex was flipped: one more matched edge.',
    fail: 'Every right neighbour is taken and none of their partners can move.',
    done: 'No augmenting path is left for any vertex (Berge): the matching is maximum.',
  },
  predict: { misconceptions: kuhnMisconceptions },
  practice: (rng) => [
    { id: 'bim-mcq-1', type: 'mcq', prompt: 'Flipping an augmenting path changes the matching size by…', options: ['0', '+1', '+2', 'the path length'], answer: 1, explanation: 'The path has one more unmatched edge than matched edges.', hint: 'Count the edge types on the path.' },
    { id: 'bim-mcq-2', type: 'mcq', prompt: 'Berge’s theorem says a matching is maximum exactly when…', options: ['every vertex is matched', 'no augmenting path exists', 'it was built greedily', 'the graph is bipartite'], answer: 1, explanation: 'Any larger matching would create an augmenting path in the symmetric difference.', hint: 'The algorithm’s stopping rule.' },
    { id: 'bim-mcq-3', type: 'mcq', prompt: 'Maximum matching size of the default graph?', options: ['2', '3', '4', '5'], answer: 2, explanation: 'L1 can only use R0, so the augmenting path L1 → R0 → L0 → R1 moves L0 to R1; then L2–R2 and L3–R3. All four left vertices are matched.', hint: 'Run the default example.', check: () => traceKuhn(4, 4, BIP_SAMPLE.edges).at(-1).vars.size === 4 },
    traceState({
      id: 'bim-trace-1', trace: (i) => traceKuhn(i.a, i.b, i.edges), input: { a: 3, b: 3, edges: [[0, 0], [1, 0], [2, 0], [2, 1]] }, rng,
      randomInput: (r) => ({ a: 4, b: 4, edges: randBip(r, 4, 4, 0.35) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.size],
      prompt: (i) => `Bipartite graph with left L0–L${i.a - 1}, right R0–R${i.b - 1} and edges ${blabel(i.edges)}. What is the size of a maximum matching?`,
      explanation: (i) => `${traceKuhn(i.a, i.b, i.edges).at(-1).vars.size}.`,
      hint: 'Use augmenting paths: a taken right vertex can be freed if its partner can move.',
    }),
    predictNext({
      id: 'bim-next-1', trace: (i) => traceKuhn(i.a, i.b, i.edges), input: BIP_SAMPLE, rng,
      randomInput: (r) => ({ a: 5, b: 5, edges: randBip(r, 5, 5, 0.35) }),
      inputLabel: (i) => `edges ${blabel(i.edges)}`,
      pickIndex: after(['augment', 'fail'], 1),
      misconceptions: kuhnMisconceptions,
    }),
    { id: 'bim-err-1', type: 'find-error', prompt: 'This matching is too small on some graphs. Which line is wrong?', code: `for r in adj[u]:
    if not seen[r]:
        seen[r] = True
        if match_r[r] == -1:
            match_r[r] = u
            return True
return False`, options: ['for r in adj[u]:', 'if not seen[r]:', 'if match_r[r] == -1:  (never tries to move r’s partner)', 'return False'], answer: 2, explanation: 'Without "or try_kuhn(match_r[r])" this is greedy matching; augmenting paths longer than one edge are never found.', hint: 'Where does rerouting happen?' },
  ],
};

// ── Hopcroft–Karp ───────────────────────────────────────────────────────────
const HK_SAMPLE = { a: 3, b: 3, edges: [[0, 0], [0, 1], [1, 0], [2, 1], [2, 2]] };
const HK_CHAIN = { a: 5, b: 5, edges: [[0, 0], [0, 1], [1, 0], [1, 2], [2, 1], [2, 3], [3, 2], [3, 4], [4, 3]] };
function hkMisconceptions({ next, steps }) {
  if (next.line !== 'augment') return [];
  const { len, size } = next.vars;
  const out = [next.message.replace(/path of \d+ edges?/, `path of ${len + 2} edges`), next.message.replace(/Matching size \d+\.$/, `Matching size ${size - 1}.`)];   // a longer path in the same phase · thinks flipping keeps the size
  if (len > 1) out.push(next.message.replace(/Matching size \d+\.$/, `Matching size ${size - 1 + (len + 1) / 2}.`));   // adds every unmatched edge of the path
  return realWording(steps, out, next);
}

export const hopcroftKarp = {
  topicId: 'graph-matching',
  subtopicId: 'hopcroft-karp',
  title: 'Hopcroft–Karp (Phases of Shortest Augmenting Paths)',
  summary: 'Each phase finds the shortest augmenting-path length by BFS and then flips a maximal set of vertex-disjoint shortest paths; only O(√V) phases are needed, so matching takes O(E √V).',
  content: {
    introduction: `Kuhn’s algorithm (previous lesson) finds one augmenting path per search: O(V · E). **Hopcroft–Karp** finds **many** at once.

Each **phase**:

1. **BFS** from all free left vertices simultaneously over alternating edges (unmatched from the left, matched from the right). The first layer that reaches a free right vertex gives the **shortest augmenting-path length** ℓ.
2. **DFS** along the BFS layers to find a **maximal set of vertex-disjoint augmenting paths of length ℓ**, and flip them all.

After a phase, the shortest augmenting path is strictly **longer**. Once paths are longer than about √V, at most √V more augmentations remain (the matching is close to maximum). So there are **O(√V) phases** of O(E) each: **O(E √V)**. This is exactly Dinic’s algorithm on the unit-capacity matching network.`,
    motivation: 'Hopcroft–Karp is the standard fast algorithm for large bipartite matching problems and a showcase of a phase-based analysis — the same idea as Dinic’s level graphs.',
    realWorld: ['Large-scale assignment (ads to slots, riders to drivers)', 'Scheduling in operating systems and networks', 'Bioinformatics (aligning structures)', 'Sub-routines in weighted matching and graph algorithms', 'Competitive programming'],
    concepts: ['Phases', 'BFS layers over alternating edges', 'Shortest augmenting-path length ℓ', 'Vertex-disjoint augmenting paths', 'ℓ strictly increases each phase', 'O(√V) phases, O(E √V) total'],
    howItWorks: ['BFS from every free left vertex (distance 0); from a left vertex follow its edges, from a right vertex its matched edge.', 'Stop at the first layer containing a free right vertex: its depth gives ℓ.', 'For each free left vertex, DFS along layer +1 edges to a free right vertex; flip the path; never reuse a vertex in this phase.', 'Repeat until BFS finds no free right vertex.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(E √V)', note: '' },
        { label: 'Phases', value: '≤ 2√V + 1', note: 'Checked by the tests and the complexity strip.' },
        { label: 'Space', value: 'O(V + E)', note: '' },
      ],
      properties: ['Same maximum as Kuhn and brute force (tested)', 'Every path flipped in a phase has the same length'],
    },
    advantages: ['Best known simple bound for bipartite matching', 'Very fast in practice', 'Clean connection to Dinic’s flow algorithm'],
    limitations: ['More code than Kuhn', 'Unweighted bipartite graphs only', 'For small graphs Kuhn is just as good'],
    mistakes: [
      { mistake: 'Accepting a longer path in the same phase.', fix: 'Only layer-respecting (shortest) paths; longer ones wait for a later phase.' },
      { mistake: 'Letting two paths in a phase share a vertex.', fix: 'Paths must be vertex-disjoint; mark used vertices (or drop dead ends).' },
      { mistake: 'Thinking a long augmenting path adds several edges.', fix: 'Every augmenting path adds exactly one edge to the matching.' },
    ],
  },
  visual: {
    fields: bipFields,
    defaults: HK_SAMPLE,
    presets: [
      { label: 'Phase 2 needs a 5-edge path', input: HK_SAMPLE },
      { label: 'A chain: one phase is enough', input: HK_CHAIN },
      { label: 'Complete bipartite K3,3: one phase', input: { a: 3, b: 3, edges: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]] } },
      { label: 'Same graph as the Kuhn lesson', input: BIP_SAMPLE },
    ],
    random: () => ({ a: 6, b: 6, edges: randBip(Math.random, 6, 6, 0.3) }),
    validate: bipValidate,
    trace: ({ a, b, edges }) => traceHopcroftKarp(a, b, edges),
    View: GraphView,
    legend: [{ mark: 'active', label: 'Reached by this phase’s BFS' }, { mark: 'found', label: 'Augmenting path' }],
  },
  code: {
    pseudo: `matching ← empty                                      //@init
while BFS from free left vertices reaches a free right vertex:   //@bfs
  for each free left u: DFS along layers; flip the path found     //@augment
return |matching|                                     //@done`,
    python: `from collections import deque


def hopcroft_karp(a, b, edges):
    adj = [[] for _ in range(a)]
    for l, r in edges:
        adj[l].append(r)
    ml, mr = [-1] * a, [-1] * b                        #@init
    INF = float("inf")

    def bfs():
        dist = [INF] * a
        q = deque(u for u in range(a) if ml[u] == -1)
        for u in q:
            dist[u] = 0
        found = INF
        while q:
            u = q.popleft()
            if dist[u] >= found:
                continue
            for r in adj[u]:
                w = mr[r]
                if w == -1:
                    found = min(found, dist[u])
                elif dist[w] == INF:
                    dist[w] = dist[u] + 1
                    q.append(w)
        return dist, found                             #@bfs

    def dfs(u, dist, found, used):
        for r in adj[u]:
            w = mr[r]
            if not used[r] and (dist[u] == found if w == -1 else dist[w] == dist[u] + 1):
                used[r] = True
                if w == -1 or dfs(w, dist, found, used):
                    ml[u], mr[r] = r, u
                    return True
        dist[u] = INF
        return False
    size = 0
    while True:
        dist, found = bfs()
        if found == INF:
            return size                                #@done
        used = [False] * b
        for u in range(a):
            if ml[u] == -1 and dist[u] == 0 and dfs(u, dist, found, used):
                size += 1                              #@augment


print(hopcroft_karp(5, 5, [(0, 0), (0, 1), (1, 0), (1, 2), (2, 1), (2, 3), (3, 2), (3, 4), (4, 3)]))`,
    cpp: `#include <climits>
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int a = 5, b = 5, found_;
vector<vector<int>> adj(a);
vector<int> ml(a, -1), mr(b, -1), dist_;
vector<bool> used;

bool bfs() {
    dist_.assign(a, INT_MAX); queue<int> q;
    for (int u = 0; u < a; u++) if (ml[u] == -1) { dist_[u] = 0; q.push(u); }
    found_ = INT_MAX;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        if (dist_[u] >= found_) continue;
        for (int r : adj[u]) { int w = mr[r]; if (w == -1) found_ = min(found_, dist_[u]); else if (dist_[w] == INT_MAX) { dist_[w] = dist_[u] + 1; q.push(w); } }
    }
    return found_ != INT_MAX;                                          //@bfs
}
bool dfs(int u) {
    for (int r : adj[u]) {
        int w = mr[r];
        if (!used[r] && (w == -1 ? dist_[u] == found_ : dist_[w] == dist_[u] + 1)) {
            used[r] = true;
            if (w == -1 || dfs(w)) { ml[u] = r; mr[r] = u; return true; }
        }
    }
    dist_[u] = INT_MAX;
    return false;
}

int main() {
    int edges[][2] = {{0, 0}, {0, 1}, {1, 0}, {1, 2}, {2, 1}, {2, 3}, {3, 2}, {3, 4}, {4, 3}};
    for (auto& e : edges) adj[e[0]].push_back(e[1]);
    int size = 0;                                                      //@init
    while (bfs()) {
        used.assign(b, false);
        for (int u = 0; u < a; u++) if (ml[u] == -1 && dist_[u] == 0 && dfs(u)) size++;   //@augment
    }
    cout << size << endl;                                              //@done
}`,
    java: `import java.util.*;

public class HopcroftKarp {
    static int a = 5, b = 5, found;
    static List<List<Integer>> adj = new ArrayList<>();
    static int[] ml, mr, dist; static boolean[] used;
    static final int INF = Integer.MAX_VALUE;

    static boolean bfs() {
        dist = new int[a]; Arrays.fill(dist, INF); ArrayDeque<Integer> q = new ArrayDeque<>();
        for (int u = 0; u < a; u++) if (ml[u] == -1) { dist[u] = 0; q.add(u); }
        found = INF;
        while (!q.isEmpty()) {
            int u = q.poll();
            if (dist[u] >= found) continue;
            for (int r : adj.get(u)) { int w = mr[r]; if (w == -1) found = Math.min(found, dist[u]); else if (dist[w] == INF) { dist[w] = dist[u] + 1; q.add(w); } }
        }
        return found != INF;                                                 //@bfs
    }
    static boolean dfs(int u) {
        for (int r : adj.get(u)) {
            int w = mr[r];
            if (!used[r] && (w == -1 ? dist[u] == found : dist[w] == dist[u] + 1)) {
                used[r] = true;
                if (w == -1 || dfs(w)) { ml[u] = r; mr[r] = u; return true; }
            }
        }
        dist[u] = INF;
        return false;
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 0}, {0, 1}, {1, 0}, {1, 2}, {2, 1}, {2, 3}, {3, 2}, {3, 4}, {4, 3}};
        for (int i = 0; i < a; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) adj.get(e[0]).add(e[1]);
        ml = new int[a]; mr = new int[b]; Arrays.fill(ml, -1); Arrays.fill(mr, -1);
        int size = 0;                                                        //@init
        while (bfs()) {
            used = new boolean[b];
            for (int u = 0; u < a; u++) if (ml[u] == -1 && dist[u] == 0 && dfs(u)) size++;   //@augment
        }
        System.out.println(size);                                            //@done
    }
}`,
  },
  lineNotes: {
    init: 'Start with an empty matching.',
    bfs: 'Layers of alternating paths from all free left vertices at once.',
    augment: 'A shortest augmenting path, disjoint from the others flipped in this phase.',
    done: 'The BFS reaches no free right vertex: maximum matching.',
  },
  predict: { misconceptions: hkMisconceptions },
  practice: (rng) => [
    { id: 'hk-mcq-1', type: 'mcq', prompt: 'Within one Hopcroft–Karp phase, the augmenting paths flipped are…', options: ['of any length', 'all of the same, shortest length and vertex-disjoint', 'only of length 1', 'allowed to share vertices'], answer: 1, explanation: 'BFS fixes the shortest length; DFS follows the layers and uses each vertex at most once.', hint: 'What does the BFS determine?' },
    { id: 'hk-mcq-2', type: 'mcq', prompt: 'Why are there only O(√V) phases?', options: ['Each phase matches √V vertices', 'Path length grows every phase; once it exceeds √V, at most √V augmentations remain', 'BFS is O(√V)', 'Because the graph is bipartite'], answer: 1, explanation: 'After √V phases paths are longer than √V; the remaining deficiency is at most V/√V.', hint: 'Two halves of the argument.' },
    { id: 'hk-mcq-3', type: 'mcq', prompt: 'How many phases does the default graph need?', options: ['1', '2', '3', '5'], answer: 1, explanation: 'Phase 1 matches L0–R0 and L2–R1, leaving L1 blocked; phase 2 flips the 5-edge path L1 → R0 → L0 → R1 → L2 → R2.', hint: 'Run the default example.', check: () => traceHopcroftKarp(3, 3, HK_SAMPLE.edges).at(-1).vars.phases === 2 },
    traceState({
      id: 'hk-trace-1', trace: (i) => traceHopcroftKarp(i.a, i.b, i.edges), input: HK_CHAIN, rng,
      randomInput: (r) => ({ a: 4, b: 4, edges: randBip(r, 4, 4, 0.4) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.size, s.vars.phases],
      prompt: (i) => `Edges ${blabel(i.edges)}. Type the maximum matching size and the number of Hopcroft–Karp phases (BFS rounds that found an augmenting path). Within a phase, left vertices are tried in increasing order and each vertex’s edges in the listed order.`,
      explanation: (i) => { const v = traceHopcroftKarp(i.a, i.b, i.edges).at(-1).vars; return `Size ${v.size} after ${v.phases} phase(s).`; },
      hint: 'Phase 1 usually flips single edges; later phases need longer alternating paths.',
    }),
    predictNext({
      id: 'hk-next-1', trace: (i) => traceHopcroftKarp(i.a, i.b, i.edges), input: HK_SAMPLE, rng,
      randomInput: (r) => ({ a: 6, b: 6, edges: randBip(r, 6, 6, 0.3) }),
      inputLabel: (i) => `edges ${blabel(i.edges)}`,
      pickIndex: after(['augment'], 1),
      misconceptions: hkMisconceptions,
    }),
    { id: 'hk-err-1', type: 'find-error', prompt: 'This Hopcroft–Karp sometimes runs O(V) phases. Which line breaks the bound?', code: `for r in adj[u]:
    w = mr[r]
    if not used[r] and (w == -1 or dist[w] > dist[u]):
        ...`, options: ['for r in adj[u]:', 'w = mr[r]', 'dist[w] > dist[u]  (should be dist[u] + 1, and free r only at the found layer)', '...'], answer: 2, explanation: 'Following arbitrary deeper layers accepts longer paths; the analysis needs exactly-next-layer edges.', hint: 'Which edges belong to the layered graph?' },
  ],
};

// ── König: minimum vertex cover ─────────────────────────────────────────────
const KONIG_SAMPLE = { a: 4, b: 3, edges: [[0, 0], [1, 0], [2, 1], [3, 1], [3, 2]] };
const KONIG_PERFECT = { a: 4, b: 4, edges: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3]] };
function konigMisconceptions({ next, steps }) {
  if (next.line === 'cover') {
    const { zL, zR } = next.vars;
    const pick = (zs, want) => zs.map((z, i) => (z === want ? i : null)).filter((x) => x !== null);
    const msg = (lw, rw) => `Z = vertices reached. Cover = left vertices NOT in Z [${pick(zL, lw).join(', ')}] plus right vertices in Z [${pick(zR, rw).join(', ')}]: ${pick(zL, lw).length + pick(zR, rw).length} vertices.`;
    return realWording(steps, [msg(true, false), msg(false, false), msg(true, true)], next);   // the three wrong combinations of the rule
  }
  if (next.line !== 'visit') return [];
  const { l, all, matched } = next.vars;
  const msg = (rs) => `From L${l}: reach right vertices [${rs.join(', ')}] along unmatched edges.`;
  return realWording(steps, [msg(all), msg(matched)], next);   // follows the matched edge too · follows only the matched edge
}

export const minVertexCover = {
  topicId: 'graph-matching',
  subtopicId: 'min-vertex-cover',
  title: 'Minimum Vertex Cover in Bipartite Graphs (König’s Theorem)',
  summary: 'In a bipartite graph the smallest vertex cover has exactly as many vertices as a maximum matching; alternating searches from free left vertices construct it — and its complement is a maximum independent set.',
  content: {
    introduction: `A **vertex cover** is a set of vertices touching every edge. Finding a minimum one is **NP-hard** in general graphs — but in **bipartite** graphs it is easy, thanks to **König’s theorem**:

**size of a minimum vertex cover = size of a maximum matching.**

(≥ is obvious: the matched edges share no vertices, so each needs its own cover vertex.) The construction proves equality:

1. find a maximum matching M;
2. from every **unmatched left vertex**, search along **alternating paths** — left → right along **unmatched** edges, right → left along **matched** edges. Let **Z** be everything reached;
3. the cover is **(L \\ Z) ∪ (R ∩ Z)**.

Every edge is covered, and every cover vertex is the end of a different matched edge, so the cover has |M| vertices. Its **complement** is a **maximum independent set** (no edge has both ends outside a cover), of size |V| − |M| — the planned *Maximum Independent Set* subtopic is taught here.`,
    motivation: 'König’s theorem is a classic min–max duality (like max-flow min-cut). It turns an NP-hard problem into a polynomial one on bipartite graphs and appears in scheduling, chess puzzles and network design.',
    realWorld: ['Placing the fewest guards/cameras to watch every corridor (bipartite layouts)', 'Covering rows and columns of a grid (rook/queen puzzles)', 'Selecting the fewest tests that touch every fault', 'Maximum independent sets: picking non-conflicting items', 'Linear programming duality examples'],
    concepts: ['Vertex cover', 'König’s theorem |cover| = |matching|', 'Alternating search from free left vertices', 'Cover = (L \\ Z) ∪ (R ∩ Z)', 'Independent set = complement of a cover', 'NP-hard in general graphs'],
    howItWorks: ['Compute a maximum matching.', 'BFS from unmatched left vertices: left → right on unmatched edges, right → left on matched edges.', 'Take unreached left vertices and reached right vertices.', 'The rest of the vertices form a maximum independent set.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'matching + O(V + E)', note: 'O(E √V) with Hopcroft–Karp.' },
        { label: 'Alternating search', value: 'O(V + E)', note: 'Edge checks ≤ E (checked by the complexity strip).' },
        { label: 'General graphs', value: 'NP-hard', note: 'No polynomial algorithm is known.' },
      ],
      properties: ['Cover size equals brute-force minimum and the matching size (tested)', 'Complement size equals brute-force maximum independent set (tested)'],
    },
    advantages: ['Polynomial on bipartite graphs', 'Gives a certificate: matching and cover of equal size', 'Gives a maximum independent set for free'],
    limitations: ['Only for bipartite graphs', 'Weighted versions need flows / LP', 'Requires a maximum matching first'],
    mistakes: [
      { mistake: 'Following matched edges from the left side.', fix: 'Alternate: unmatched edges from left to right, matched edges from right to left.' },
      { mistake: 'Taking the reached LEFT vertices into the cover.', fix: 'Cover = left vertices NOT reached plus right vertices reached.' },
      { mistake: 'Using König on a non-bipartite graph.', fix: 'A triangle has matching 1 but needs a cover of 2.' },
    ],
  },
  visual: {
    fields: bipFields,
    defaults: KONIG_SAMPLE,
    presets: [
      { label: 'Unmatched vertices on both sides', input: KONIG_SAMPLE },
      { label: 'A zig-zag path with a perfect matching (Z is empty)', input: KONIG_PERFECT },
      { label: 'One left vertex sees everything', input: { a: 3, b: 4, edges: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [2, 1]] } },
    ],
    random: () => ({ a: 5, b: 5, edges: randBip(Math.random, 5, 5, 0.3) }),
    validate: bipValidate,
    trace: ({ a, b, edges }) => traceKonig(a, b, edges),
    View: GraphView,
    legend: [{ mark: 'visited', label: 'Reached (in Z)' }, { mark: 'current', label: 'Being expanded' }, { mark: 'found', label: 'In the vertex cover' }],
  },
  code: {
    pseudo: `M ← maximum matching                                  //@match
Z ← unmatched left vertices                           //@start
BFS: left → right on unmatched edges                  //@visit
     right → left on matched edges                    //@back
cover ← (L \\ Z) ∪ (R ∩ Z)                              //@cover
return cover; V − cover is a max independent set      //@done`,
    python: `from collections import deque


def konig(a, b, edges):
    adj = [[] for _ in range(a)]
    for l, r in edges:
        adj[l].append(r)
    ml, mr = [-1] * a, [-1] * b

    def kuhn(u, seen):
        for r in adj[u]:
            if not seen[r]:
                seen[r] = True
                if mr[r] == -1 or kuhn(mr[r], seen):
                    ml[u], mr[r] = r, u
                    return True
        return False
    for u in range(a):
        kuhn(u, [False] * b)                           #@match
    zl, zr = [ml[u] == -1 for u in range(a)], [False] * b
    q = deque(u for u in range(a) if zl[u])            #@start
    while q:
        u = q.popleft()
        for r in adj[u]:
            if ml[u] != r and not zr[r]:
                zr[r] = True                           #@visit
                w = mr[r]
                if w != -1 and not zl[w]:
                    zl[w] = True
                    q.append(w)                        #@back
    cover = [f"L{u}" for u in range(a) if not zl[u]] + [f"R{r}" for r in range(b) if zr[r]]   #@cover
    return len(cover), cover                           #@done


print(konig(4, 3, [(0, 0), (1, 0), (2, 1), (3, 1), (3, 2)]))`,
    cpp: `#include <iostream>
#include <queue>
#include <string>
#include <vector>
using namespace std;

int a = 4, b = 3;
vector<vector<int>> adj(a);
vector<int> ml(a, -1), mr(b, -1);
vector<bool> seen;
bool kuhn(int u) {
    for (int r : adj[u]) { if (seen[r]) continue; seen[r] = true; if (mr[r] == -1 || kuhn(mr[r])) { ml[u] = r; mr[r] = u; return true; } }
    return false;
}

int main() {
    int edges[][2] = {{0, 0}, {1, 0}, {2, 1}, {3, 1}, {3, 2}};
    for (auto& e : edges) adj[e[0]].push_back(e[1]);
    for (int u = 0; u < a; u++) { seen.assign(b, false); kuhn(u); }   //@match
    vector<bool> zl(a), zr(b, false); queue<int> q;
    for (int u = 0; u < a; u++) if (ml[u] == -1) { zl[u] = true; q.push(u); }   //@start
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int r : adj[u]) {
            if (ml[u] == r || zr[r]) continue;
            zr[r] = true;                                              //@visit
            int w = mr[r];
            if (w != -1 && !zl[w]) { zl[w] = true; q.push(w); }        //@back
        }
    }
    vector<string> cover;
    for (int u = 0; u < a; u++) if (!zl[u]) cover.push_back("L" + to_string(u));
    for (int r = 0; r < b; r++) if (zr[r]) cover.push_back("R" + to_string(r));   //@cover
    cout << cover.size() << " |";
    for (auto& c : cover) cout << " " << c;
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class Konig {
    static int a = 4, b = 3;
    static List<List<Integer>> adj = new ArrayList<>();
    static int[] ml, mr; static boolean[] seen;
    static boolean kuhn(int u) {
        for (int r : adj.get(u)) { if (seen[r]) continue; seen[r] = true; if (mr[r] == -1 || kuhn(mr[r])) { ml[u] = r; mr[r] = u; return true; } }
        return false;
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 0}, {1, 0}, {2, 1}, {3, 1}, {3, 2}};
        for (int i = 0; i < a; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) adj.get(e[0]).add(e[1]);
        ml = new int[a]; mr = new int[b]; Arrays.fill(ml, -1); Arrays.fill(mr, -1);
        for (int u = 0; u < a; u++) { seen = new boolean[b]; kuhn(u); }     //@match
        boolean[] zl = new boolean[a], zr = new boolean[b]; ArrayDeque<Integer> q = new ArrayDeque<>();
        for (int u = 0; u < a; u++) if (ml[u] == -1) { zl[u] = true; q.add(u); }   //@start
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int r : adj.get(u)) {
                if (ml[u] == r || zr[r]) continue;
                zr[r] = true;                                                //@visit
                int w = mr[r];
                if (w != -1 && !zl[w]) { zl[w] = true; q.add(w); }          //@back
            }
        }
        List<String> cover = new ArrayList<>();
        for (int u = 0; u < a; u++) if (!zl[u]) cover.add("L" + u);
        for (int r = 0; r < b; r++) if (zr[r]) cover.add("R" + r);         //@cover
        System.out.println(cover.size() + " " + cover);                     //@done
    }
}`,
  },
  lineNotes: {
    match: 'König needs a maximum matching first.',
    start: 'Alternating searches start at the free left vertices.',
    visit: 'From the left side, only unmatched edges.',
    back: 'From the right side, only the matched edge.',
    cover: 'Unreached left vertices and reached right vertices touch every edge.',
    done: '|cover| = |matching|; the complement is a maximum independent set.',
  },
  predict: { misconceptions: konigMisconceptions },
  practice: (rng) => [
    { id: 'konig-mcq-1', type: 'mcq', prompt: 'In a bipartite graph with a maximum matching of size 5, the minimum vertex cover has…', options: ['at least 10 vertices', 'exactly 5 vertices', 'at most 2 vertices', 'no fixed relation'], answer: 1, explanation: 'König’s theorem.', hint: 'Min–max duality.' },
    { id: 'konig-mcq-2', type: 'mcq', prompt: 'A bipartite graph has 9 vertices and a maximum matching of size 4. How large is a maximum independent set?', options: ['4', '5', '9', '13'], answer: 1, explanation: 'Complement of a minimum cover: 9 − 4 = 5.', hint: '|MIS| = |V| − |minimum cover|.' },
    { id: 'konig-mcq-3', type: 'mcq', prompt: 'Why does König’s theorem fail for a triangle?', options: ['A triangle has no matching', 'Its maximum matching is 1 but every vertex cover needs 2 vertices', 'A triangle is bipartite', 'It does not fail'], answer: 1, explanation: 'Odd cycles break bipartiteness; covers can be larger than matchings.', hint: 'Count both quantities.' },
    traceState({
      id: 'konig-trace-1', trace: (i) => traceKonig(i.a, i.b, i.edges), input: { a: 3, b: 3, edges: [[0, 0], [1, 0], [1, 1], [2, 1]] }, rng,
      randomInput: (r) => ({ a: 4, b: 4, edges: randBip(r, 4, 4, 0.35) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.cover.length, s.vars.mis],
      prompt: (i) => `Bipartite graph L0–L${i.a - 1}, R0–R${i.b - 1}, edges ${blabel(i.edges)}. Type the size of a minimum vertex cover, then the size of a maximum independent set.`,
      explanation: (i) => { const v = traceKonig(i.a, i.b, i.edges).at(-1).vars; return `Cover ${v.cover.length} (= maximum matching), independent set ${v.mis} = ${i.a + i.b} − ${v.cover.length}.`; },
      hint: 'Find a maximum matching; the rest follows from König.',
    }),
    predictNext({
      id: 'konig-next-1', trace: (i) => traceKonig(i.a, i.b, i.edges), input: KONIG_SAMPLE, rng,
      randomInput: (r) => ({ a: 5, b: 5, edges: randBip(r, 5, 5, 0.35) }),
      inputLabel: (i) => `edges ${blabel(i.edges)} (matching found by Kuhn, left vertices in order)`,
      pickIndex: after(['cover'], 1),
      misconceptions: konigMisconceptions,
    }),
    { id: 'konig-err-1', type: 'find-error', prompt: 'This König construction leaves some edges uncovered. Which line is wrong?', code: `cover = [f"L{u}" for u in range(a) if zl[u]] + \\
        [f"R{r}" for r in range(b) if zr[r]]`, options: ['the left part: uses zl[u] instead of not zl[u]', 'the right part: uses zr[r]', 'the list concatenation', 'nothing — it is correct'], answer: 0, explanation: 'The cover takes left vertices NOT reached; reached left vertices plus reached right vertices miss edges between unreached ones.', hint: 'Which left vertices belong in the cover?' },
  ],
};

export default [bipartiteMatching, hopcroftKarp, minVertexCover];
