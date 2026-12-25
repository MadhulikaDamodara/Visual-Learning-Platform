import { parseCnf, traceBronKerbosch, traceColouring, traceDpll, traceHamiltonian, traceReductions } from '../algorithms/npMatching';
import { DPView, GraphView } from '../engine/views/StructureViews';
import { edgesField, intField, textField } from '../engine/fields';
import { messageShape, pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const realWording = (steps, out, next) => { const shapes = new Set(steps.map((x) => messageShape(x.message))); return out.filter((m) => m && m !== next.message && shapes.has(messageShape(m))); };
const ulabel = (edges) => edges.map(([u, v]) => `${u}–${v}`).join(', ');
const randGraph = (r, n, p) => { const e = []; for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) if (r() < p) e.push([u, v]); return e; };
const graphValidate = ({ n, edges }) => (edges.some(([u, v]) => u >= n || v >= n) ? `Use vertices 0 to ${n - 1}.` : null);
const graphFields = (maxN) => [intField('n', 'Vertices (0 … n−1)', { min: 1, max: maxN }), edgesField('edges', 'Edges', { maxNodes: maxN, maxEdges: 21 })];
const adjOf = (n, edges) => { const a = Array.from({ length: n }, () => new Set()); for (const [u, v] of edges) { a[u].add(v); a[v].add(u); } return a; };

// ── SAT (DPLL) ──────────────────────────────────────────────────────────────
const SAT_SAMPLE = { cnf: '-1 2 | -1 -2 | 1 3 | -3 4', n: 4 };
const showLit = (x) => (x > 0 ? `x${x}` : `¬x${-x}`);
const cnfText = (clauses) => clauses.map((c) => `(${c.map(showLit).join(' ∨ ')})`).join(' ∧ ');
function satMisconceptions({ next, steps }) {
  if (next.line !== 'unit') return [];
  const { v, value } = next.vars;
  return realWording(steps, [next.message.replace(new RegExp(`sets x${v} = \\d\\.$`), `sets x${v} = ${1 - value}.`)], next);   // ignores the negation sign of the literal
}
const randCnf = (r, n, m) => Array.from({ length: m }, () => { const len = randInt(r, 1, 3); const c = []; while (c.length < len) { const x = randInt(r, 1, n) * (r() < 0.5 ? -1 : 1); if (!c.includes(x) && !c.includes(-x)) c.push(x); } return c; });
const cnfString = (clauses) => clauses.map((c) => c.join(' ')).join(' | ');

export const sat = {
  topicId: 'np-complete',
  subtopicId: 'sat',
  title: 'Boolean Satisfiability (SAT) with DPLL',
  summary: 'Can the variables be set so that every clause has a true literal? SAT is the first NP-complete problem; DPLL searches with unit propagation and backtracking — exponential in the worst case, fast on many real instances.',
  content: {
    introduction: `A formula in **conjunctive normal form (CNF)** is an AND of **clauses**, each an OR of **literals** (x or ¬x). Example: (x1 ∨ x2) ∧ (¬x1 ∨ x3). **SAT** asks: is there an assignment of 0/1 to the variables that makes **every** clause true?

**Cook–Levin theorem:** SAT is **NP-complete**. A proposed assignment is easy to **check** (polynomial time — that is what "in NP" means), and **every** problem in NP can be **reduced** to SAT. So a polynomial algorithm for SAT would give one for all of NP (P = NP) — none is known.

**DPLL** is the backtracking algorithm behind modern SAT solvers:

- **unit propagation:** if a clause has all literals false except one unassigned literal, that literal **must** be true;
- **decide:** otherwise pick an unassigned variable (here: the lowest-numbered) and try 1, then 0;
- **conflict:** if some clause becomes all-false, undo back to the last decision and try its other value.

Worst case O(2ⁿ · m), but propagation prunes huge parts of the search; industrial solvers (with clause learning) handle millions of variables.`,
    motivation: 'SAT is the canonical NP-complete problem and a practical workhorse: hardware and software verification, planning, scheduling and puzzles are all solved by encoding them into SAT.',
    realWorld: ['Hardware and software verification (model checking)', 'Automated planning and scheduling', 'Package dependency resolution', 'Cryptanalysis', 'Sudoku and other puzzles'],
    concepts: ['CNF: clauses and literals', 'NP: easy to verify', 'NP-completeness (Cook–Levin)', 'Unit propagation', 'Decisions and backtracking', 'Worst case exponential'],
    howItWorks: ['If some clause is all-false: conflict, undo.', 'While a clause has exactly one open literal and no true literal: make that literal true.', 'If every clause is satisfied: done.', 'Otherwise decide the lowest unassigned variable = 1, recurse; on failure try 0; if both fail, undo.'],
    complexity: {
      rows: [
        { label: 'Worst case', value: 'O(2ⁿ · m)', note: 'n variables, m clauses; search nodes ≤ 2ⁿ⁺¹ − 1 (checked by the complexity strip).' },
        { label: 'Checking an assignment', value: 'O(total literals)', note: 'Polynomial: SAT is in NP.' },
        { label: '2-SAT', value: 'O(n + m)', note: 'Clauses of two literals: solvable via SCCs.' },
      ],
      properties: ['Complete: says SAT or UNSAT correctly (tested against all 2ⁿ assignments)', 'The returned assignment satisfies every clause (tested)'],
    },
    advantages: ['Complete and simple', 'Unit propagation prunes enormously', 'Basis of CDCL solvers used in industry'],
    limitations: ['Exponential worst case', 'Variable order matters a lot', 'No clause learning in this basic version'],
    mistakes: [
      { mistake: 'Ignoring the sign in unit propagation.', fix: 'If the open literal is ¬x, set x = 0.' },
      { mistake: 'Not undoing propagated values on backtrack.', fix: 'Undo everything assigned since the decision, not just the decision.' },
      { mistake: 'Calling SAT "unsolvable".', fix: 'NP-complete means no known polynomial algorithm, not impossible: every instance can be solved, maybe slowly.' },
    ],
  },
  visual: {
    fields: [textField('cnf', 'Clauses (| separates clauses; −k means ¬xk)', { maxLength: 80, allowed: /^[-\d\s|]+$/, allowedLabel: 'numbers, minus signs, spaces and |' }, 'e.g. 1 2 | -1 3 means (x1 ∨ x2) ∧ (¬x1 ∨ x3)'), intField('n', 'Variables', { min: 1, max: 6 })],
    defaults: SAT_SAMPLE,
    presets: [
      { label: 'x1 = 1 fails, x1 = 0 works', input: SAT_SAMPLE },
      { label: 'Pure unit propagation', input: { cnf: '1 | -1 2 | -2 3 | -3 4', n: 4 } },
      { label: 'Unsatisfiable', input: { cnf: '1 2 | 1 -2 | -1 2 | -1 -2', n: 2 } },
    ],
    random: () => ({ cnf: cnfString(randCnf(Math.random, 4, 7)), n: 4 }),
    validate: ({ cnf, n }) => { const c = parseCnf(cnf); if (!c.length) return 'Give at least one clause.'; if (c.length > 9) return 'At most 9 clauses.'; if (c.some((cl) => cl.some((x) => !Number.isInteger(x) || x === 0 || Math.abs(x) > n))) return `Literals must be ±1 … ±${n}.`; return null; },
    trace: ({ cnf, n }) => traceDpll(parseCnf(cnf), n),
    View: DPView,
    legend: [{ mark: 'active', label: 'Clause driving this step' }],
  },
  code: {
    pseudo: `assignment ← empty                                    //@init
dpll():
  if a clause is all false: return false               //@conflict
  while a clause has one open literal ℓ: set ℓ true     //@unit
  if all clauses satisfied: return true
  x ← lowest unassigned; try x = 1 then x = 0           //@decide
return SAT / UNSAT                                    //@sat
                                                      //@unsat`,
    python: `def dpll(clauses, n):
    val = [None] * (n + 1)                             #@init

    def lit(x):
        v = val[abs(x)]
        return None if v is None else (v == 1) == (x > 0)

    def solve():
        trail = []
        while True:
            if any(all(lit(x) is False for x in c) for c in clauses):
                for v in trail:
                    val[v] = None
                return False                           #@conflict
            unit = next((c for c in clauses if not any(lit(x) for x in c) and sum(lit(x) is None for x in c) == 1), None)
            if unit is None:
                break
            x = next(x for x in unit if lit(x) is None)
            val[abs(x)] = 1 if x > 0 else 0            #@unit
            trail.append(abs(x))
        if all(any(lit(x) for x in c) for c in clauses):
            return True
        v = next(i for i in range(1, n + 1) if val[i] is None)
        for choice in (1, 0):
            val[v] = choice                            #@decide
            if solve():
                return True
            val[v] = None
        for w in trail:
            val[w] = None
        return False
    if solve():
        return "SAT", [1 if v is None else v for v in val[1:]]   #@sat
    return "UNSAT", []                                 #@unsat


print(dpll([[-1, 2], [-1, -2], [1, 3], [-3, 4]], 4))`,
    cpp: `#include <cstdlib>
#include <iostream>
#include <vector>
using namespace std;

vector<vector<int>> clauses = {{-1, 2}, {-1, -2}, {1, 3}, {-3, 4}};
int n = 4;
vector<int> val(n + 1, -1);                                            //@init
int lit(int x) { int v = val[abs(x)]; return v == -1 ? -1 : ((v == 1) == (x > 0)); }

bool solve() {
    vector<int> trail;
    while (true) {
        bool conflict = false; int unitLit = 0;
        for (auto& c : clauses) {
            int open = 0, last = 0; bool sat = false;
            for (int x : c) { int l = lit(x); if (l == 1) sat = true; else if (l == -1) { open++; last = x; } }
            if (!sat && open == 0) conflict = true;
            if (!sat && open == 1 && !unitLit) unitLit = last;
        }
        if (conflict) { for (int v : trail) val[v] = -1; return false; }   //@conflict
        if (!unitLit) break;
        val[abs(unitLit)] = unitLit > 0 ? 1 : 0; trail.push_back(abs(unitLit));   //@unit
    }
    bool all = true;
    for (auto& c : clauses) { bool s = false; for (int x : c) if (lit(x) == 1) s = true; if (!s) all = false; }
    if (all) return true;
    int v = 1; while (val[v] != -1) v++;
    for (int choice : {1, 0}) { val[v] = choice; if (solve()) return true; val[v] = -1; }   //@decide
    for (int w : trail) val[w] = -1;
    return false;
}

int main() {
    if (solve()) { cout << "SAT"; for (int i = 1; i <= n; i++) cout << " " << (val[i] == -1 ? 1 : val[i]); cout << endl; }   //@sat
    else cout << "UNSAT" << endl;                                      //@unsat
}`,
    java: `import java.util.*;

public class Dpll {
    static int[][] clauses = {{-1, 2}, {-1, -2}, {1, 3}, {-3, 4}};
    static int n = 4;
    static int[] val = new int[n + 1];
    static int lit(int x) { int v = val[Math.abs(x)]; return v == -1 ? -1 : ((v == 1) == (x > 0) ? 1 : 0); }

    static boolean solve() {
        List<Integer> trail = new ArrayList<>();
        while (true) {
            boolean conflict = false; int unitLit = 0;
            for (int[] c : clauses) {
                int open = 0, last = 0; boolean sat = false;
                for (int x : c) { int l = lit(x); if (l == 1) sat = true; else if (l == -1) { open++; last = x; } }
                if (!sat && open == 0) conflict = true;
                if (!sat && open == 1 && unitLit == 0) unitLit = last;
            }
            if (conflict) { for (int v : trail) val[v] = -1; return false; }   //@conflict
            if (unitLit == 0) break;
            val[Math.abs(unitLit)] = unitLit > 0 ? 1 : 0; trail.add(Math.abs(unitLit));   //@unit
        }
        boolean all = true;
        for (int[] c : clauses) { boolean s = false; for (int x : c) if (lit(x) == 1) s = true; if (!s) all = false; }
        if (all) return true;
        int v = 1; while (val[v] != -1) v++;
        for (int choice : new int[] {1, 0}) { val[v] = choice; if (solve()) return true; val[v] = -1; }   //@decide
        for (int w : trail) val[w] = -1;
        return false;
    }

    public static void main(String[] args) {
        Arrays.fill(val, -1);                                                //@init
        if (solve()) { StringBuilder sb = new StringBuilder("SAT"); for (int i = 1; i <= n; i++) sb.append(" ").append(val[i] == -1 ? 1 : val[i]); System.out.println(sb); }   //@sat
        else System.out.println("UNSAT");                                    //@unsat
    }
}`,
  },
  lineNotes: {
    init: 'All variables unassigned.',
    conflict: 'An all-false clause: this branch cannot work.',
    unit: 'Only one way left to satisfy this clause.',
    decide: 'No forced moves: guess, and be ready to undo.',
    sat: 'Every clause has a true literal.',
    unsat: 'Every branch failed.',
  },
  predict: { misconceptions: satMisconceptions },
  practice: (rng) => [
    { id: 'sat-mcq-1', type: 'mcq', prompt: 'What does "SAT is in NP" mean?', options: ['SAT cannot be solved', 'A proposed assignment can be checked in polynomial time', 'SAT takes exponential time', 'SAT is not polynomial'], answer: 1, explanation: 'NP = problems whose "yes" answers have quickly checkable certificates.', hint: 'Verify vs solve.' },
    { id: 'sat-mcq-2', type: 'mcq', prompt: 'A clause (¬x2 ∨ x5) has x5 = 0 and x2 unassigned. Unit propagation sets…', options: ['x2 = 1', 'x2 = 0', 'x5 = 1', 'nothing'], answer: 1, explanation: 'The only open literal is ¬x2, which must be true, so x2 = 0.', hint: 'Mind the negation.' },
    { id: 'sat-mcq-3', type: 'mcq', prompt: 'Is (x1 ∨ x2) ∧ (x1 ∨ ¬x2) ∧ (¬x1 ∨ x2) ∧ (¬x1 ∨ ¬x2) satisfiable?', options: ['Yes, x1 = x2 = 1', 'Yes, x1 = 1, x2 = 0', 'No', 'Only with three variables'], answer: 2, explanation: 'Each of the four assignments falsifies exactly one clause.', hint: 'Try all four assignments.', check: () => traceDpll(parseCnf('1 2 | 1 -2 | -1 2 | -1 -2'), 2).at(-1).vars.sat === false },
    traceState({
      id: 'sat-trace-1', trace: (i) => traceDpll(i.clauses, i.n), input: { clauses: [[1, 2], [-1, 2], [-2, 3]], n: 3 }, rng,
      randomInput: (r) => ({ clauses: randCnf(r, 3, randInt(r, 4, 6)), n: 3 }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.sat ? 1 : 0, s.counters.decisions],
      prompt: (i) => `Formula ${cnfText(i.clauses)}. Run DPLL (unit propagation first; otherwise decide the lowest unassigned variable, trying 1 before 0). Type 1 if satisfiable (0 if not), then the number of decisions made.`,
      explanation: (i) => { const s = traceDpll(i.clauses, i.n).at(-1); return `${s.vars.sat ? 'Satisfiable' : 'Unsatisfiable'} after ${s.counters.decisions} decision(s).`; },
      hint: 'A decision is only made when no clause is a unit clause.',
    }),
    predictNext({
      id: 'sat-next-1', trace: (i) => traceDpll(parseCnf(i.cnf), i.n), input: SAT_SAMPLE, rng,
      randomInput: (r) => ({ cnf: cnfString(randCnf(r, 4, 7)), n: 4 }),
      inputLabel: (i) => cnfText(parseCnf(i.cnf)),
      pickIndex: after(['unit'], 1),
      misconceptions: satMisconceptions,
    }),
    { id: 'sat-err-1', type: 'find-error', prompt: 'This DPLL reports UNSAT for satisfiable formulas. Which line is wrong?', code: `for choice in (1, 0):
    val[v] = choice
    if solve():
        return True
return False   # val[v] and the propagated variables are left set`, options: ['for choice in (1, 0):', 'val[v] = choice', 'if solve():', 'return False without undoing val[v] and the trail'], answer: 3, explanation: 'Stale assignments from a failed branch poison the other branches; reset them before returning.', hint: 'What must backtracking restore?' },
  ],
};

// ── Maximum clique (Bron–Kerbosch) ──────────────────────────────────────────
const CLQ_SAMPLE = { n: 6, edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [3, 4], [4, 5], [1, 4], [2, 4]] };
function cliqueMisconceptions({ next, steps }) {
  if (next.line !== 'branch') return [];
  const { v, R, P, X, nP, nX } = next.vars;
  const msg = (p, x) => `Add ${v}: R = [${[...R, v].join(', ')}], P = [${p.join(', ')}], X = [${x.join(', ')}] (keep only neighbours of ${v}).`;
  return realWording(steps, [msg(P.filter((w) => w !== v), nX), msg(nP, X)], next);   // forgets to intersect P (or X) with N(v)
}

export const clique = {
  topicId: 'np-complete',
  subtopicId: 'clique',
  title: 'Maximum Clique (Bron–Kerbosch)',
  summary: 'A clique is a set of vertices all adjacent to each other. Finding the largest is NP-hard; Bron–Kerbosch enumerates every maximal clique with the sets R (clique), P (candidates) and X (already done).',
  content: {
    introduction: `A **clique** is a set of vertices in which **every pair is joined by an edge** — a group of mutual friends. The **CLIQUE** decision problem ("is there a clique of size ≥ k?") is **NP-complete**; finding a maximum clique is NP-hard.

**Bron–Kerbosch** lists every **maximal** clique (one that cannot be extended) with three sets:

- **R** — the clique being built;
- **P** — candidates that are adjacent to everything in R;
- **X** — vertices adjacent to everything in R that were already handled (to avoid reporting the same clique twice).

For each v in P: recurse with R ∪ {v}, **P ∩ N(v)**, **X ∩ N(v)**; then move v from P to X. When P and X are both empty, R is maximal; the biggest one is the maximum clique. In the worst case a graph has 3^{n/3} maximal cliques (Moon–Moser), so no algorithm can list them all faster; pivoting improves the practical speed.`,
    motivation: 'Clique finding appears in social-network analysis, bioinformatics and chemistry. It is also the textbook example of a reduction: clique in G = independent set in the complement.',
    realWorld: ['Communities in social networks', 'Protein interaction networks', 'Chemical structure matching', 'Scheduling with mutual compatibility', 'Error-correcting code design'],
    concepts: ['Clique, maximal vs maximum', 'Sets R, P, X', 'P ∩ N(v), X ∩ N(v)', 'NP-completeness of CLIQUE', 'Complement graph ↔ independent set', 'Exponential worst case'],
    howItWorks: ['Start with R = ∅, P = V, X = ∅.', 'If P and X are empty, report R.', 'For each v in P: recurse on (R ∪ {v}, P ∩ N(v), X ∩ N(v)); then remove v from P and add it to X.'],
    complexity: {
      rows: [
        { label: 'Worst case', value: 'O(3^{n/3})', note: 'With pivoting; matches the number of maximal cliques.' },
        { label: 'This version (no pivot)', value: 'calls ≤ 2ⁿ', note: 'Each call has a different clique R (checked by the complexity strip).' },
        { label: 'Space', value: 'O(n²)', note: 'Recursion with sets.' },
      ],
      properties: ['Finds a clique of the brute-force maximum size (tested)', 'Reports each maximal clique once'],
    },
    advantages: ['Lists ALL maximal cliques', 'Simple recursion', 'Fast on sparse real-world graphs'],
    limitations: ['Exponential worst case (NP-hard problem)', 'Needs pivoting for good practical speed', 'Large dense graphs are out of reach'],
    mistakes: [
      { mistake: 'Not restricting P to neighbours of v.', fix: 'Then R grows with non-adjacent vertices and is not a clique.' },
      { mistake: 'Dropping the X set.', fix: 'Without X, non-maximal cliques are reported and work is repeated.' },
      { mistake: 'Confusing maximal with maximum.', fix: 'Maximal = cannot be extended; maximum = largest of all.' },
    ],
  },
  visual: {
    fields: graphFields(7),
    defaults: CLQ_SAMPLE,
    presets: [
      { label: 'A 4-clique hidden among triangles', input: CLQ_SAMPLE },
      { label: 'A cycle: cliques are edges', input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] } },
      { label: 'Complete graph K5', input: { n: 5, edges: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] } },
    ],
    random: () => ({ n: 6, edges: randGraph(Math.random, 6, 0.5) }),
    validate: graphValidate,
    trace: ({ n, edges }) => traceBronKerbosch(n, edges),
    View: GraphView,
    legend: [{ mark: 'found', label: 'R (clique)' }, { mark: 'active', label: 'P (candidates)' }, { mark: 'visited', label: 'X (excluded)' }],
  },
  code: {
    pseudo: `BK(R = ∅, P = V, X = ∅)                                //@init
BK(R, P, X):
  if P = X = ∅: report R                               //@report
  for v in P: BK(R ∪ {v}, P ∩ N(v), X ∩ N(v)); P −= v; X += v   //@branch
return the largest R reported                         //@done`,
    python: `def max_clique(n, edges):
    adj = [set() for _ in range(n)]
    for u, v in edges:
        adj[u].add(v)
        adj[v].add(u)
    best = []                                          #@init

    def bk(r, p, x):
        nonlocal best
        if not p and not x:
            if len(r) > len(best):
                best = r                               #@report
            return
        for v in list(p):
            bk(r + [v], [w for w in p if w in adj[v]], [w for w in x if w in adj[v]])   #@branch
            p = [w for w in p if w != v]
            x = x + [v]
    bk([], list(range(n)), [])
    return len(best), best                             #@done


print(max_clique(6, [(0, 1), (0, 2), (1, 2), (1, 3), (2, 3), (3, 4), (4, 5), (1, 4), (2, 4)]))`,
    cpp: `#include <iostream>
#include <set>
#include <vector>
using namespace std;

int n = 6;
vector<set<int>> adj(n);
vector<int> best;                                                      //@init

void bk(vector<int> r, vector<int> p, vector<int> x) {
    if (p.empty() && x.empty()) { if (r.size() > best.size()) best = r; return; }   //@report
    vector<int> P = p;
    for (int v : P) {
        vector<int> np, nx, nr = r; nr.push_back(v);
        for (int w : p) if (adj[v].count(w)) np.push_back(w);
        for (int w : x) if (adj[v].count(w)) nx.push_back(w);
        bk(nr, np, nx);                                                //@branch
        vector<int> rest; for (int w : p) if (w != v) rest.push_back(w);
        p = rest; x.push_back(v);
    }
}

int main() {
    int edges[][2] = {{0, 1}, {0, 2}, {1, 2}, {1, 3}, {2, 3}, {3, 4}, {4, 5}, {1, 4}, {2, 4}};
    for (auto& e : edges) { adj[e[0]].insert(e[1]); adj[e[1]].insert(e[0]); }
    vector<int> all; for (int i = 0; i < n; i++) all.push_back(i);
    bk({}, all, {});
    cout << best.size() << " |";
    for (int v : best) cout << " " << v;
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class BronKerbosch {
    static int n = 6;
    static List<Set<Integer>> adj = new ArrayList<>();
    static List<Integer> best = new ArrayList<>();                           //@init

    static void bk(List<Integer> r, List<Integer> p, List<Integer> x) {
        if (p.isEmpty() && x.isEmpty()) { if (r.size() > best.size()) best = r; return; }   //@report
        for (int v : new ArrayList<>(p)) {
            List<Integer> nr = new ArrayList<>(r); nr.add(v);
            List<Integer> np = new ArrayList<>(), nx = new ArrayList<>();
            for (int w : p) if (adj.get(v).contains(w)) np.add(w);
            for (int w : x) if (adj.get(v).contains(w)) nx.add(w);
            bk(nr, np, nx);                                                  //@branch
            p = new ArrayList<>(p); p.remove(Integer.valueOf(v));
            x = new ArrayList<>(x); x.add(v);
        }
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1}, {0, 2}, {1, 2}, {1, 3}, {2, 3}, {3, 4}, {4, 5}, {1, 4}, {2, 4}};
        for (int i = 0; i < n; i++) adj.add(new HashSet<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        List<Integer> all = new ArrayList<>(); for (int i = 0; i < n; i++) all.add(i);
        bk(new ArrayList<>(), all, new ArrayList<>());
        System.out.println(best.size() + " " + best);                        //@done
    }
}`,
  },
  lineNotes: {
    init: 'Every vertex is a candidate.',
    report: 'Nothing can be added (P empty) and nothing was skipped (X empty): a maximal clique.',
    branch: 'Only common neighbours can join the clique.',
    done: 'The largest maximal clique is the maximum clique.',
  },
  predict: { misconceptions: cliqueMisconceptions },
  practice: (rng) => [
    { id: 'clq-mcq-1', type: 'mcq', prompt: 'What is the difference between a maximal and a maximum clique?', options: ['None', 'Maximal cannot be extended; maximum is the largest of all', 'Maximum cannot be extended; maximal is the largest', 'Maximal cliques contain all vertices'], answer: 1, explanation: 'Every maximum clique is maximal, but not vice versa.', hint: 'Local vs global.' },
    { id: 'clq-mcq-2', type: 'mcq', prompt: 'Why does Bron–Kerbosch keep the set X?', options: ['To store the answer', 'To avoid reporting cliques that could still be extended by an already-handled vertex', 'To speed up the adjacency test', 'It is optional and never matters'], answer: 1, explanation: 'If X is non-empty, R could be extended by a vertex of X, so R is not maximal.', hint: 'When is R reported?' },
    { id: 'clq-mcq-3', type: 'mcq', prompt: 'Size of the maximum clique in the default graph?', options: ['2', '3', '4', '5'], answer: 2, explanation: '{1, 2, 3, 4} — all six edges among them exist.', hint: 'Run the default example.', check: () => traceBronKerbosch(CLQ_SAMPLE.n, CLQ_SAMPLE.edges).at(-1).vars.size === 4 },
    traceState({
      id: 'clq-trace-1', trace: (i) => traceBronKerbosch(i.n, i.edges), input: { n: 5, edges: [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4]] }, rng,
      randomInput: (r) => ({ n: 6, edges: randGraph(r, 6, 0.55) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.size],
      prompt: (i) => `Graph on vertices 0–${i.n - 1} with edges ${ulabel(i.edges)}. How many vertices does a maximum clique have?`,
      explanation: (i) => { const v = traceBronKerbosch(i.n, i.edges).at(-1).vars; return `${v.size}, e.g. [${v.best.join(', ')}].`; },
      hint: 'Look for vertices that are ALL pairwise adjacent.',
    }),
    predictNext({
      id: 'clq-next-1', trace: (i) => traceBronKerbosch(i.n, i.edges), input: CLQ_SAMPLE, rng,
      randomInput: (r) => ({ n: 6, edges: randGraph(r, 6, 0.5) }),
      inputLabel: (i) => `edges ${ulabel(i.edges)}`,
      pickIndex: after(['branch'], 2),
      misconceptions: cliqueMisconceptions,
    }),
    { id: 'clq-err-1', type: 'find-error', prompt: 'This Bron–Kerbosch reports sets that are not cliques. Which line is wrong?', code: `for v in list(p):
    bk(r + [v], [w for w in p if w != v], [w for w in x if w in adj[v]])
    p = [w for w in p if w != v]
    x = x + [v]`, options: ['for v in list(p):', 'the new P keeps every other candidate (should be P ∩ N(v))', 'p = [w for w in p if w != v]', 'x = x + [v]'], answer: 1, explanation: 'Candidates must be adjacent to v (and so to all of R ∪ {v}).', hint: 'Who may join a clique containing v?' },
  ],
};

// ── Hamiltonian cycle ───────────────────────────────────────────────────────
const HAM_SAMPLE = { n: 6, edges: [[0, 1], [0, 5], [1, 2], [1, 4], [2, 3], [2, 5], [3, 4]] };
function hamMisconceptions({ next, steps, input }) {
  if (next.line !== 'extend') return [];
  const { u, prev } = next.vars;
  const adj = adjOf(input.n, input.edges);
  const on = new Set(prev);
  const msg = (w) => `Extend from ${u} to ${w}: path [${[...prev, w].join(', ')}].`;
  const visitedNb = [...adj[u]].filter((w) => on.has(w) && w !== prev.at(-2)).sort((a, b) => a - b)[0];   // forgets the visited check
  const nonNb = Array.from({ length: input.n }, (_, w) => w).filter((w) => !on.has(w) && !adj[u].has(w))[0];   // jumps to a non-neighbour
  return realWording(steps, [visitedNb !== undefined ? msg(visitedNb) : null, nonNb !== undefined ? msg(nonNb) : null], next);
}

export const hamiltonianCycle = {
  topicId: 'np-complete',
  subtopicId: 'hamiltonian-cycle',
  title: 'Hamiltonian Cycle (Backtracking)',
  summary: 'Is there a cycle that visits every vertex exactly once? NP-complete; backtracking grows a path from vertex 0 and undoes choices at dead ends.',
  content: {
    introduction: `A **Hamiltonian cycle** visits **every vertex exactly once** and returns to the start. Compare the **Eulerian** circuit, which uses every **edge** once: Euler’s question has a simple degree test and an O(E) algorithm, but Hamilton’s is **NP-complete** — no efficient test is known.

**Backtracking** builds a path from vertex 0:

- **extend** the path with an unvisited neighbour of its last vertex (here: smallest first);
- when all n vertices are on the path, check for an edge back to 0;
- at a **dead end**, remove the last vertex and try the next choice.

In the worst case this explores up to (n − 1)! orderings. Dynamic programming over subsets (Held–Karp, see *Travelling Salesman (Bitmask DP)*) improves that to O(2ⁿ · n²) — still exponential.`,
    motivation: 'Hamiltonian cycles model tours that visit every place once — the core of the travelling-salesman problem — and are a standard NP-complete problem used in reductions.',
    realWorld: ['Route planning that visits every location (TSP)', 'Genome assembly (Hamiltonian paths in overlap graphs)', 'Circuit board drilling order', 'Puzzles: knight’s tour', 'Scheduling every task once in a cycle'],
    concepts: ['Hamiltonian vs Eulerian', 'NP-completeness', 'Backtracking: extend, check, undo', 'Pruning with visited marks', '(n − 1)! worst case', 'Held–Karp O(2ⁿ n²)'],
    howItWorks: ['path = [0].', 'If the path has n vertices: success if the last vertex is adjacent to 0.', 'Otherwise for each unvisited neighbour v of the last vertex: append, recurse, remove.', 'If no choice works, report a dead end to the caller.'],
    complexity: {
      rows: [
        { label: 'Backtracking worst case', value: 'O(n!)', note: 'Extensions tried ≤ e · (n − 1)! (checked by the complexity strip).' },
        { label: 'Held–Karp DP', value: 'O(2ⁿ · n²)', note: '' },
        { label: 'Checking a given cycle', value: 'O(n)', note: 'Polynomial: the problem is in NP.' },
      ],
      properties: ['Agrees with checking all permutations (tested)', 'Returned cycle visits every vertex once using real edges (tested)'],
    },
    advantages: ['Finds a cycle quickly when many exist', 'Simple to implement', 'Easy to add pruning rules'],
    limitations: ['Exponential in the worst case', 'Proving "no cycle" can take very long', 'Needs heuristics for large graphs'],
    mistakes: [
      { mistake: 'Forgetting the closing edge back to the start.', fix: 'A path through all vertices is not a cycle unless last–first is an edge.' },
      { mistake: 'Not checking visited vertices.', fix: 'Revisiting gives walks, not Hamiltonian cycles.' },
      { mistake: 'Confusing with Euler circuits.', fix: 'Euler: every EDGE once (easy). Hamilton: every VERTEX once (NP-complete).' },
    ],
  },
  visual: {
    fields: graphFields(7),
    defaults: HAM_SAMPLE,
    presets: [
      { label: 'Four dead ends before a cycle', input: HAM_SAMPLE },
      { label: 'Star: impossible', input: { n: 5, edges: [[0, 1], [0, 2], [0, 3], [0, 4]] } },
      { label: 'Cycle with chords', input: { n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3], [1, 4]] } },
    ],
    random: () => ({ n: 6, edges: randGraph(Math.random, 6, 0.55) }),
    validate: graphValidate,
    trace: ({ n, edges }) => traceHamiltonian(n, edges),
    View: GraphView,
    legend: [{ mark: 'visited', label: 'On the path' }, { mark: 'current', label: 'End of the path' }, { mark: 'compare', label: 'Dead end' }],
  },
  code: {
    pseudo: `path ← [0]                                            //@init
solve():
  if |path| = n: return edge(last, 0)                  //@found
  for v in neighbours(last), v unvisited:
    path.push(v); if solve(): return true              //@extend
    path.pop()
  return false (dead end)                              //@dead
report none                                           //@none
                                                      //@done`,
    python: `def hamiltonian_cycle(n, edges):
    adj = [set() for _ in range(n)]
    for u, v in edges:
        adj[u].add(v)
        adj[v].add(u)
    path, on = [0], [False] * n                        #@init
    on[0] = True

    def solve():
        u = path[-1]
        if len(path) == n:
            return 0 in adj[u]                         #@found
        for v in sorted(adj[u]):
            if not on[v]:
                path.append(v)                         #@extend
                on[v] = True
                if solve():
                    return True
                path.pop()
                on[v] = False
        return False                                   #@dead
    if solve():
        return path + [0]                              #@done
    return None                                        #@none


print(hamiltonian_cycle(6, [(0, 1), (0, 5), (1, 2), (1, 4), (2, 3), (2, 5), (3, 4)]))`,
    cpp: `#include <iostream>
#include <set>
#include <vector>
using namespace std;

int n = 6;
vector<set<int>> adj(n);
vector<int> path = {0};                                                //@init
vector<bool> on(n, false);

bool solve() {
    int u = path.back();
    if ((int)path.size() == n) return adj[u].count(0) > 0;            //@found
    for (int v : adj[u]) {
        if (on[v]) continue;
        path.push_back(v); on[v] = true;                               //@extend
        if (solve()) return true;
        path.pop_back(); on[v] = false;
    }
    return false;                                                      //@dead
}

int main() {
    int edges[][2] = {{0, 1}, {0, 5}, {1, 2}, {1, 4}, {2, 3}, {2, 5}, {3, 4}};
    for (auto& e : edges) { adj[e[0]].insert(e[1]); adj[e[1]].insert(e[0]); }
    on[0] = true;
    if (solve()) { for (int v : path) cout << v << " "; cout << 0 << endl; }   //@done
    else cout << "none" << endl;                                       //@none
}`,
    java: `import java.util.*;

public class Hamiltonian {
    static int n = 6;
    static List<TreeSet<Integer>> adj = new ArrayList<>();
    static List<Integer> path = new ArrayList<>(List.of(0));                 //@init
    static boolean[] on = new boolean[n];

    static boolean solve() {
        int u = path.get(path.size() - 1);
        if (path.size() == n) return adj.get(u).contains(0);                 //@found
        for (int v : adj.get(u)) {
            if (on[v]) continue;
            path.add(v); on[v] = true;                                       //@extend
            if (solve()) return true;
            path.remove(path.size() - 1); on[v] = false;
        }
        return false;                                                        //@dead
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1}, {0, 5}, {1, 2}, {1, 4}, {2, 3}, {2, 5}, {3, 4}};
        for (int i = 0; i < n; i++) adj.add(new TreeSet<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        on[0] = true;
        if (solve()) { List<Integer> c = new ArrayList<>(path); c.add(0); System.out.println(c); }   //@done
        else System.out.println("none");                                     //@none
    }
}`,
  },
  lineNotes: {
    init: 'Every Hamiltonian cycle passes through 0, so start there.',
    found: 'All vertices used: we only need the edge home.',
    extend: 'Commit to one unvisited neighbour; undo if it leads nowhere.',
    dead: 'No unvisited neighbour works: backtrack.',
    none: 'The whole search tree failed.',
    done: 'A Hamiltonian cycle.',
  },
  predict: { misconceptions: hamMisconceptions },
  practice: (rng) => [
    { id: 'ham-mcq-1', type: 'mcq', prompt: 'Which problem is NP-complete?', options: ['Eulerian circuit (every edge once)', 'Hamiltonian cycle (every vertex once)', 'Shortest path', 'Minimum spanning tree'], answer: 1, explanation: 'Euler circuits have a degree test; Hamiltonian cycles have no known efficient test.', hint: 'Edges vs vertices.' },
    { id: 'ham-mcq-2', type: 'mcq', prompt: 'Why may the search always start at vertex 0?', options: ['Vertex 0 has the most neighbours', 'A Hamiltonian cycle passes through every vertex, so it can be rotated to start at 0', 'It is faster', 'Vertex 0 is special in the input'], answer: 1, explanation: 'Fixing the start removes n equivalent rotations.', hint: 'Cycles have no real start.' },
    { id: 'ham-mcq-3', type: 'mcq', prompt: 'Does the star graph (0 joined to 1, 2, 3, 4) have a Hamiltonian cycle?', options: ['Yes', 'No — leaves have only one neighbour', 'Only for 4 leaves', 'It depends on the start'], answer: 1, explanation: 'Every vertex on a cycle needs two cycle neighbours.', hint: 'Degree of a leaf.', check: () => traceHamiltonian(5, [[0, 1], [0, 2], [0, 3], [0, 4]]).at(-1).vars.cycle === null },
    traceState({
      id: 'ham-trace-1', trace: (i) => traceHamiltonian(i.n, i.edges), input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 2]] }, rng,
      randomInput: (r) => ({ n: 5, edges: randGraph(r, 5, 0.65) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.cycle ?? [-1],
      prompt: (i) => `Graph on 0–${i.n - 1} with edges ${ulabel(i.edges)}. Run the backtracking search from 0 (trying neighbours in increasing order). Type the cycle it finds, starting and ending with 0 — or −1 if there is none.`,
      explanation: (i) => { const c = traceHamiltonian(i.n, i.edges).at(-1).vars.cycle; return c ? `[${c.join(', ')}].` : 'No Hamiltonian cycle: −1.'; },
      hint: 'Follow the smallest unvisited neighbour; undo at dead ends.',
    }),
    predictNext({
      id: 'ham-next-1', trace: (i) => traceHamiltonian(i.n, i.edges), input: HAM_SAMPLE, rng,
      randomInput: (r) => ({ n: 6, edges: randGraph(r, 6, 0.5) }),
      inputLabel: (i) => `edges ${ulabel(i.edges)}`,
      pickIndex: after(['extend'], 2),
      misconceptions: hamMisconceptions,
    }),
    { id: 'ham-err-1', type: 'find-error', prompt: 'This search accepts paths that are not cycles. Which line is wrong?', code: `def solve():
    if len(path) == n:
        return True
    for v in sorted(adj[path[-1]]):
        ...`, options: ['def solve():', 'return True  (no check for the edge back to 0)', 'for v in sorted(adj[path[-1]]):', '...'], answer: 1, explanation: 'A Hamiltonian PATH is not a cycle; check that the last vertex is adjacent to 0.', hint: 'What closes the cycle?' },
  ],
};

// ── Graph colouring ─────────────────────────────────────────────────────────
const COL_SAMPLE = { n: 6, edges: [[0, 1], [1, 3], [1, 4], [1, 5], [2, 3], [2, 4], [3, 4], [3, 5]], k: 3 };
function colourMisconceptions({ next, steps }) {
  if (next.line !== 'assign') return [];
  const { v, c, used } = next.vars;
  const msg = (x) => `Vertex ${v}: neighbours already use [${used.join(', ')}], so give it colour ${x}.`;
  return realWording(steps, [c !== 0 ? msg(0) : null, msg(used.length), used.length ? msg(used.at(-1)) : null], next);   // ignores neighbours · counts colours instead of finding a free one · reuses a neighbour's colour
}

export const graphColouring = {
  topicId: 'np-complete',
  subtopicId: 'graph-coloring',
  title: 'Graph Colouring (Backtracking k-Colouring)',
  summary: 'Give each vertex one of k colours so that adjacent vertices differ. 2 colours is easy (bipartite test); k ≥ 3 is NP-complete. Backtracking tries the smallest free colour and undoes at dead ends.',
  content: {
    introduction: `A **proper k-colouring** assigns each vertex a colour 0 … k − 1 so that **no edge joins two vertices of the same colour**. The smallest such k is the **chromatic number**.

- **k = 2** is easy: a graph is 2-colourable exactly when it is **bipartite** (no odd cycle) — BFS decides it in O(V + E).
- **k = 3** is already **NP-complete**. (The Four Colour Theorem says planar maps always need at most 4.)

**Backtracking** colours vertices in order 0, 1, 2, …: give each vertex the **smallest colour not used by its already-coloured neighbours**; if no colour is free, **back up** to the previous vertex and try its next colour. Worst case O(kⁿ).

Greedy colouring (never backing up) is fast but may use more colours than necessary; backtracking guarantees an answer for the given k.`,
    motivation: 'Colouring models conflicts: exams that share students cannot share a time slot, registers used at the same time need different hardware registers, neighbouring transmitters need different frequencies.',
    realWorld: ['Exam and meeting timetabling', 'Register allocation in compilers', 'Frequency assignment for radio towers', 'Map colouring', 'Sudoku (a 9-colouring of a special graph)'],
    concepts: ['Proper colouring, chromatic number', '2-colouring ⇔ bipartite', '3-colouring is NP-complete', 'Backtracking: smallest free colour', 'Greedy colouring vs exact', 'Worst case O(kⁿ)'],
    howItWorks: ['Process vertices 0 … n − 1.', 'For vertex v try colours 0 … k − 1, skipping those used by coloured neighbours.', 'Recurse to v + 1; if that fails, try v’s next colour.', 'If no colour works for v, return failure to v − 1.'],
    complexity: {
      rows: [
        { label: 'Backtracking', value: 'O(kⁿ)', note: 'Colours tried ≤ k + k² + … + kⁿ (checked by the complexity strip).' },
        { label: '2-colouring', value: 'O(V + E)', note: 'BFS bipartite test.' },
        { label: 'Checking a colouring', value: 'O(E)', note: 'Polynomial: in NP.' },
      ],
      properties: ['Agrees with trying all kⁿ colourings (tested)', 'Every reported colouring is proper (tested)'],
    },
    advantages: ['Exact for the chosen k', 'Simple', 'Easy to add heuristics (e.g. colour high-degree vertices first)'],
    limitations: ['Exponential worst case', 'Vertex order strongly affects speed', 'Finding the chromatic number needs several k'],
    mistakes: [
      { mistake: 'Giving every vertex colour 0 first without checking neighbours.', fix: 'Skip colours already used by coloured neighbours.' },
      { mistake: 'Using greedy colouring and claiming the minimum.', fix: 'Greedy can use more colours; backtracking (or other exact methods) is needed for optimality.' },
      { mistake: 'Not uncolouring on backtrack.', fix: 'Reset the vertex before returning, or later checks see stale colours.' },
    ],
  },
  visual: {
    fields: [...graphFields(7), intField('k', 'Colours k', { min: 1, max: 4 })],
    defaults: COL_SAMPLE,
    presets: [
      { label: '3 colours, two backtracks', input: COL_SAMPLE },
      { label: 'Odd cycle with 2 colours: impossible', input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]], k: 2 } },
      { label: 'K4 needs 4 colours', input: { n: 4, edges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], k: 4 } },
    ],
    random: () => ({ n: 6, edges: randGraph(Math.random, 6, 0.45), k: 3 }),
    validate: graphValidate,
    trace: ({ n, edges, k }) => traceColouring(n, edges, k),
    View: GraphView,
    legend: [{ mark: 'found', label: 'Colour 0' }, { mark: 'active', label: 'Colour 1' }, { mark: 'compare', label: 'Colour 2' }, { mark: 'visited', label: 'Colour 3' }],
  },
  code: {
    pseudo: `colour[·] ← none                                      //@init
solve(v):
  if v = n: return true
  for c in 0 … k−1 not used by coloured neighbours:
    colour[v] ← c; if solve(v + 1): return true       //@assign
  colour[v] ← none; return false                      //@backtrack
return the colouring or "impossible"                  //@done`,
    python: `def k_colouring(n, edges, k):
    adj = [set() for _ in range(n)]
    for u, v in edges:
        adj[u].add(v)
        adj[v].add(u)
    col = [-1] * n                                     #@init

    def solve(v):
        if v == n:
            return True
        used = {col[w] for w in adj[v]}
        for c in range(k):
            if c not in used:
                col[v] = c                             #@assign
                if solve(v + 1):
                    return True
        col[v] = -1                                    #@backtrack
        return False
    return col if solve(0) else None                   #@done


print(k_colouring(6, [(0, 1), (1, 3), (1, 4), (1, 5), (2, 3), (2, 4), (3, 4), (3, 5)], 3))`,
    cpp: `#include <iostream>
#include <set>
#include <vector>
using namespace std;

int n = 6, k = 3;
vector<set<int>> adj(n);
vector<int> col(n, -1);                                                //@init

bool solve(int v) {
    if (v == n) return true;
    set<int> used; for (int w : adj[v]) used.insert(col[w]);
    for (int c = 0; c < k; c++) {
        if (used.count(c)) continue;
        col[v] = c;                                                    //@assign
        if (solve(v + 1)) return true;
    }
    col[v] = -1;                                                       //@backtrack
    return false;
}

int main() {
    int edges[][2] = {{0, 1}, {1, 3}, {1, 4}, {1, 5}, {2, 3}, {2, 4}, {3, 4}, {3, 5}};
    for (auto& e : edges) { adj[e[0]].insert(e[1]); adj[e[1]].insert(e[0]); }
    if (solve(0)) { for (int c : col) cout << c << " "; cout << endl; }   //@done
    else cout << "impossible" << endl;
}`,
    java: `import java.util.*;

public class Colouring {
    static int n = 6, k = 3;
    static List<Set<Integer>> adj = new ArrayList<>();
    static int[] col = new int[n];

    static boolean solve(int v) {
        if (v == n) return true;
        Set<Integer> used = new HashSet<>(); for (int w : adj.get(v)) used.add(col[w]);
        for (int c = 0; c < k; c++) {
            if (used.contains(c)) continue;
            col[v] = c;                                                      //@assign
            if (solve(v + 1)) return true;
        }
        col[v] = -1;                                                         //@backtrack
        return false;
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1}, {1, 3}, {1, 4}, {1, 5}, {2, 3}, {2, 4}, {3, 4}, {3, 5}};
        for (int i = 0; i < n; i++) adj.add(new HashSet<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        Arrays.fill(col, -1);                                                //@init
        System.out.println(solve(0) ? Arrays.toString(col) : "impossible");  //@done
    }
}`,
  },
  lineNotes: {
    init: 'No vertex is coloured yet.',
    assign: 'The smallest colour no coloured neighbour uses.',
    backtrack: 'Every colour clashes: undo and let the previous vertex try another colour.',
    done: 'A proper colouring, or proof that k colours are not enough.',
  },
  predict: { misconceptions: colourMisconceptions },
  practice: (rng) => [
    { id: 'col-mcq-1', type: 'mcq', prompt: 'When is a graph 2-colourable?', options: ['Always', 'Exactly when it has no odd cycle (it is bipartite)', 'When it is a tree only', 'When it has an even number of vertices'], answer: 1, explanation: 'Colours alternate along any path; an odd cycle forces a clash.', hint: 'Try a triangle.' },
    { id: 'col-mcq-2', type: 'mcq', prompt: 'Which k-colouring decision problem is NP-complete?', options: ['k = 1', 'k = 2', 'k = 3', 'None'], answer: 2, explanation: '1- and 2-colouring are polynomial; 3-colouring is NP-complete.', hint: 'Where does it get hard?' },
    { id: 'col-mcq-3', type: 'mcq', prompt: 'Final colours of vertices 0–5 for the default graph with k = 3?', options: ['[0, 1, 2, 0, 1, 2]', '[0, 1, 1, 0, 2, 2]', '[0, 1, 0, 2, 0, 1]', 'impossible'], answer: 1, explanation: 'The smallest-colour choices for vertices 2–4 first run into dead ends at vertex 5; after backtracking twice the search finishes with [0, 1, 1, 0, 2, 2].', hint: 'Run the default example and watch the backtracks.', check: () => JSON.stringify(traceColouring(COL_SAMPLE.n, COL_SAMPLE.edges, 3).at(-1).vars.colours) === '[0,1,1,0,2,2]' },
    traceState({
      id: 'col-trace-1', trace: (i) => traceColouring(i.n, i.edges, i.k), input: { n: 5, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4]], k: 3 }, rng,
      randomInput: (r) => ({ n: 5, edges: randGraph(r, 5, 0.5), k: 3 }),
      pick: (s) => s.at(-1), select: (s) => s.vars.colours ?? [-1],
      prompt: (i) => `Graph on 0–${i.n - 1} with edges ${ulabel(i.edges)}, k = ${i.k}. Colour vertices in order, each with the smallest colour its coloured neighbours do not use (backtracking if needed). Type the colours of vertices 0 … ${i.n - 1}, or −1 if impossible.`,
      explanation: (i) => { const c = traceColouring(i.n, i.edges, i.k).at(-1).vars.colours; return c ? `[${c.join(', ')}].` : 'Impossible: −1.'; },
      hint: 'Smallest free colour first.',
    }),
    predictNext({
      id: 'col-next-1', trace: (i) => traceColouring(i.n, i.edges, i.k), input: COL_SAMPLE, rng,
      randomInput: (r) => ({ n: 6, edges: randGraph(r, 6, 0.5), k: 3 }),
      inputLabel: (i) => `edges ${ulabel(i.edges)}, k = ${i.k}`,
      pickIndex: after(['assign'], 2),
      misconceptions: colourMisconceptions,
    }),
    { id: 'col-err-1', type: 'find-error', prompt: 'This colouring sometimes fails although a colouring exists. Which line is wrong?', code: `for c in range(k):
    if c not in used:
        col[v] = c
        return solve(v + 1)
return False`, options: ['for c in range(k):', 'if c not in used:', 'return solve(v + 1)  (gives up after the first colour)', 'return False'], answer: 2, explanation: 'If the first free colour leads to failure, the next free colour must be tried: "if solve(v + 1): return True".', hint: 'Where is the backtracking?' },
  ],
};

// ── Reductions ──────────────────────────────────────────────────────────────
const RED_SAMPLE = { n: 6, edges: [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4], [4, 5], [3, 5]] };
function reductionMisconceptions({ next, steps }) {
  if (next.line !== 'edge') return [];
  const { u, v, ins, outs } = next.vars;
  const msg = (a, b) => `Edge ${u}–${v}: ends in S [${a.join(', ')}], so it is covered by [${b.join(', ')}] from V − S.`;
  return realWording(steps, [msg(outs, ins), msg([u, v], [])], next);   // swaps S and V − S · forgets that S is independent
}

export const reductions = {
  topicId: 'np-complete',
  subtopicId: 'reductions',
  title: 'Reductions: Independent Set ↔ Vertex Cover ↔ Clique',
  summary: 'S is independent in G ⇔ V − S is a vertex cover of G ⇔ S is a clique in the complement of G. Polynomial reductions like these are how NP-completeness spreads from one problem to another.',
  content: {
    introduction: `A **reduction** from problem A to problem B is a fast (polynomial-time) translation of every instance of A into an instance of B with the same answer. If B could be solved quickly, so could A — so B is **at least as hard** as A. That is how NP-completeness is proved: SAT ≤ 3-SAT ≤ independent set ≤ vertex cover ≤ … (Karp’s 21 problems).

Three graph problems are really one problem in disguise:

1. **Independent set**: S has no edge inside it.
2. **Vertex cover**: C touches every edge. **S is independent ⇔ V − S is a vertex cover** — an edge with no end in V − S would have both ends in S.
3. **Clique**: every pair in K is adjacent. **S is independent in G ⇔ S is a clique in the complement Ḡ** (Ḡ has exactly the edges G lacks).

So |maximum independent set| + |minimum vertex cover| = n, and maximum clique of Ḡ = maximum independent set of G. This lesson finds a maximum independent set by brute force (the problem is NP-hard) and checks both translations edge by edge.`,
    motivation: 'Reductions are the central tool of complexity theory and also practical: a vertex-cover solver gives you an independent-set solver and a clique solver for free.',
    realWorld: ['Proving new problems NP-hard', 'Reusing one solver for several problems', 'Scheduling non-conflicting tasks (independent set)', 'Monitoring every link with fewest sensors (vertex cover)', 'Finding tightly connected groups (clique)'],
    concepts: ['Polynomial-time reduction A ≤ B', 'NP-hard, NP-complete', 'Independent set ⇔ complement is a vertex cover', 'Complement graph', 'Independent set in G ⇔ clique in Ḡ', '|MIS| + |MVC| = n'],
    howItWorks: ['Find a maximum independent set S (exponential brute force here).', 'Each edge has at most one end in S, so its other end is in V − S: V − S covers every edge.', 'In the complement graph every pair of S is adjacent: S is a clique.', 'Sizes: |S|, n − |S|, |S|.'],
    complexity: {
      rows: [
        { label: 'The reductions themselves', value: 'O(n²)', note: 'Complementing a set or a graph.' },
        { label: 'Brute-force maximum independent set', value: 'O(2ⁿ · E)', note: 'All three problems are NP-hard.' },
        { label: 'Edge checks in this trace', value: '= E', note: 'Checked by the complexity strip.' },
      ],
      properties: ['V − S is a vertex cover, S is a clique of the complement (tested on random graphs)', '|MIS| + |MVC| = n'],
    },
    advantages: ['One solver answers three questions', 'Shows why these problems are equally hard', 'Gives certificates you can verify quickly'],
    limitations: ['Does not make any of the problems easy', 'Complement graphs of sparse graphs are dense', 'Approximation ratios do not transfer automatically'],
    mistakes: [
      { mistake: 'Thinking the reduction direction does not matter.', fix: 'A ≤ B shows B is at least as hard as A, not the other way round.' },
      { mistake: 'Using G instead of its complement for the clique.', fix: 'An independent set of G is a clique of Ḡ, not of G.' },
      { mistake: 'Believing |MIS| + |MVC| = n only for bipartite graphs.', fix: 'It holds for every graph; König’s equality with matchings is the bipartite-only part.' },
    ],
  },
  visual: {
    fields: graphFields(8),
    defaults: RED_SAMPLE,
    presets: [
      { label: 'Two triangles joined by an edge', input: RED_SAMPLE },
      { label: 'A path of 6 vertices', input: { n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] } },
      { label: 'A star', input: { n: 6, edges: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]] } },
    ],
    random: () => ({ n: 7, edges: randGraph(Math.random, 7, 0.4) }),
    validate: graphValidate,
    trace: ({ n, edges }) => traceReductions(n, edges),
    View: GraphView,
    legend: [{ mark: 'found', label: 'In S (independent set)' }, { mark: 'visited', label: 'In V − S (vertex cover)' }],
  },
  code: {
    pseudo: `S ← maximum independent set (brute force)              //@init
for each edge (u, v): an end outside S covers it       //@edge
V − S is a minimum vertex cover                        //@cover
S is a maximum clique of the complement graph          //@complement
                                                      //@done`,
    python: `from itertools import combinations


def reductions(n, edges):
    E = {frozenset(e) for e in edges}
    S = []
    for mask in range(1 << n):
        s = [v for v in range(n) if mask >> v & 1]
        if len(s) > len(S) and all(frozenset(p) not in E for p in combinations(s, 2)):
            S = s                                      #@init
    cover = [v for v in range(n) if v not in S]
    assert all(u in cover or v in cover for u, v in edges)   #@edge
    comp = {frozenset(p) for p in combinations(range(n), 2)} - E   #@cover
    assert all(frozenset(p) in comp for p in combinations(S, 2))   #@complement
    return len(S), len(cover), len(S)                  #@done


print(reductions(6, [(0, 1), (0, 2), (1, 2), (2, 3), (3, 4), (4, 5), (3, 5)]))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n = 6;
    vector<pair<int, int>> edges = {{0, 1}, {0, 2}, {1, 2}, {2, 3}, {3, 4}, {4, 5}, {3, 5}};
    int best = 0;
    for (int m = 0; m < (1 << n); m++) {
        bool ok = true;
        for (auto [u, v] : edges) if ((m >> u & 1) && (m >> v & 1)) ok = false;
        if (ok && __builtin_popcount(m) > __builtin_popcount(best)) best = m;   //@init
    }
    for (auto [u, v] : edges) if ((best >> u & 1) && (best >> v & 1)) cout << "not a cover" << endl;   //@edge
    int s = __builtin_popcount(best);                                  //@cover
    // In the complement graph every pair inside S is an edge, so S is a clique there.   //@complement
    cout << s << " " << n - s << " " << s << endl;                     //@done
}`,
    java: `public class Reductions {
    public static void main(String[] args) {
        int n = 6;
        int[][] edges = {{0, 1}, {0, 2}, {1, 2}, {2, 3}, {3, 4}, {4, 5}, {3, 5}};
        int best = 0;
        for (int m = 0; m < (1 << n); m++) {
            boolean ok = true;
            for (int[] e : edges) if ((m >> e[0] & 1) == 1 && (m >> e[1] & 1) == 1) ok = false;
            if (ok && Integer.bitCount(m) > Integer.bitCount(best)) best = m;   //@init
        }
        for (int[] e : edges) if ((best >> e[0] & 1) == 1 && (best >> e[1] & 1) == 1) System.out.println("not a cover");   //@edge
        int s = Integer.bitCount(best);                                      //@cover
        // In the complement graph every pair inside S is an edge, so S is a clique there.   //@complement
        System.out.println(s + " " + (n - s) + " " + s);                     //@done
    }
}`,
  },
  lineNotes: {
    init: 'Finding S is the NP-hard part; the translations are cheap.',
    edge: 'Independence means no edge lies inside S, so one end is outside S.',
    cover: 'Every edge is touched by V − S: a vertex cover.',
    complement: 'Non-adjacent in G means adjacent in the complement.',
    done: 'Three problems, one answer.',
  },
  predict: { misconceptions: reductionMisconceptions },
  practice: (rng) => [
    { id: 'red-mcq-1', type: 'mcq', prompt: 'A graph has 10 vertices and a maximum independent set of size 4. What is the size of a minimum vertex cover?', options: ['4', '6', '10', '14'], answer: 1, explanation: '10 − 4 = 6: complements of each other.', hint: '|MIS| + |MVC| = n.' },
    { id: 'red-mcq-2', type: 'mcq', prompt: 'S is an independent set of G. In the complement graph Ḡ, S is…', options: ['also independent', 'a clique', 'a vertex cover', 'a matching'], answer: 1, explanation: 'Non-edges of G are edges of Ḡ.', hint: 'Complement swaps edges and non-edges.' },
    { id: 'red-mcq-3', type: 'mcq', prompt: 'If A reduces to B in polynomial time and A is NP-hard, then…', options: ['A is easy', 'B is NP-hard', 'B is easy', 'nothing follows'], answer: 1, explanation: 'A fast algorithm for B would give one for A.', hint: 'Direction of the reduction.' },
    traceState({
      id: 'red-trace-1', trace: (i) => traceReductions(i.n, i.edges), input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4]] }, rng,
      randomInput: (r) => ({ n: 6, edges: randGraph(r, 6, 0.45) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.mis, s.vars.vc],
      prompt: (i) => `Graph on 0–${i.n - 1} with edges ${ulabel(i.edges)}. Type the size of a maximum independent set, then of a minimum vertex cover.`,
      explanation: (i) => { const v = traceReductions(i.n, i.edges).at(-1).vars; return `${v.mis} and ${v.vc} (they add up to ${i.n}).`; },
      hint: 'Find the largest set with no edge inside; the rest is the cover.',
    }),
    predictNext({
      id: 'red-next-1', trace: (i) => traceReductions(i.n, i.edges), input: RED_SAMPLE, rng,
      randomInput: (r) => ({ n: 6, edges: randGraph(r, 6, 0.45) }),
      inputLabel: (i) => `edges ${ulabel(i.edges)}`,
      pickIndex: after(['edge'], 1),
      misconceptions: reductionMisconceptions,
    }),
    { id: 'red-err-1', type: 'find-error', prompt: 'This "reduction" from independent set to clique gives wrong answers. Which line is wrong?', code: `def max_independent_set(G):
    H = G            # graph handed to the clique solver
    return max_clique(H)`, options: ['def max_independent_set(G):', 'H = G  (should be the complement of G)', 'return max_clique(H)', 'nothing'], answer: 1, explanation: 'Independent sets of G are cliques of the complement, not of G.', hint: 'Which graph has the right edges?' },
  ],
};

export default [sat, clique, hamiltonianCycle, graphColouring, reductions];
