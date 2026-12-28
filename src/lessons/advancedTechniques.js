import { parseOpsSqrt, traceCentroid, traceEulerTour, traceMo, traceQuickselect, traceSqrt } from '../algorithms/advancedDs';
import ArrayView from '../engine/views/ArrayView';
import { GraphView, TreeView } from '../engine/views/StructureViews';
import { edgesField, intField, listField, pairsField, textField } from '../engine/fields';
import { messageShape, pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const realWording = (steps, out, next) => { const shapes = new Set(steps.map((x) => messageShape(x.message))); return out.filter((m) => m && m !== next.message && shapes.has(messageShape(m))); };
const ulabel = (edges) => edges.map(([u, v]) => `${u}–${v}`).join(', ');
const randTree = (r, n) => Array.from({ length: n - 1 }, (_, i) => [randInt(r, 0, i), i + 1]);
const treeValidate = ({ n, edges }) => {
  if (edges.some(([u, v]) => u >= n || v >= n)) return `Use vertices 0 to ${n - 1}.`;
  if (edges.length !== n - 1) return `A tree on ${n} vertices has exactly ${n - 1} edges.`;
  const adj = Array.from({ length: n }, () => []); for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }
  const seen = new Set([0]); const st = [0]; while (st.length) { const x = st.pop(); for (const y of adj[x]) if (!seen.has(y)) { seen.add(y); st.push(y); } }
  return seen.size !== n ? 'The edges must connect all vertices (a tree).' : null;
};
const treeFields = (maxN) => [intField('n', 'Vertices (0 … n−1)', { min: 1, max: maxN }), edgesField('edges', 'Tree edges', { maxNodes: maxN, maxEdges: maxN - 1 })];

// ── Mo's algorithm ──────────────────────────────────────────────────────────
const MO_SAMPLE = { arr: [1, 2, 1, 3, 2, 2, 4, 1, 3, 5], queries: [[0, 4], [6, 9], [1, 3], [2, 8], [5, 7]] };
function moMisconceptions({ next, steps }) {
  if (next.line !== 'answer') return [];
  const { i, l, r, moves, distinct } = next.vars;
  const msg = (m, d) => `Query #${i} [${l}, ${r}]: move the window ${m} step${m === 1 ? '' : 's'}; it holds ${d} distinct value${d === 1 ? '' : 's'}.`;
  return realWording(steps, [msg(moves, r - l + 1), msg(r - l + 1, distinct)], next);   // counts elements, not distinct values · rebuilds the window from scratch
}

export const mosAlgorithm = {
  topicId: 'advanced-techniques',
  subtopicId: 'mos-algorithm',
  title: "Mo's Algorithm (Offline Range Queries)",
  summary: 'Answer many range queries offline by sorting them so that a sliding window [L, R] moves only O((n + q)√n) steps in total — here, counting distinct values.',
  content: {
    introduction: `Some range queries have no nice segment-tree formula — for example **"how many distinct values are in a[l..r]?"** Answering each query by scanning costs O(n) per query.

If all queries are known in advance (**offline**), **Mo’s algorithm** keeps a single window [L, R] with a frequency table and **moves its ends one step at a time**, adding or removing one element (O(1) each). The trick is the **order** of the queries:

- split the indices into blocks of size B ≈ √n;
- sort queries by the **block of l**, and within a block by **r** (alternating direction per block helps further).

Within one block, R moves monotonically (≤ n steps per block, √n blocks → O(n√n)), and L moves at most 2B per query (→ O(q√n)). Total **O((n + q)√n)** window moves, each O(1). Answers are stored by query index and reported in the original order.`,
    motivation: "Mo's algorithm is a go-to technique when queries are hard to combine (distinct counts, mode, sums of squares of frequencies). It is a great example of turning a smart ORDER of work into a big speed-up.",
    realWorld: ['Distinct-count and frequency queries in competitive programming', 'Offline analytics over logs (unique users per time window)', 'Batch query processing in databases', 'Tree path queries (Mo on trees with Euler tours)', 'Any add/remove-one-element statistic'],
    concepts: ['Offline processing', 'Sliding window with add/remove', 'Block size √n', 'Sorting queries by (block of l, r)', 'O((n + q)√n) pointer moves', 'Restoring the original answer order'],
    howItWorks: ['Choose B ≈ √n; sort queries by (⌊l / B⌋, r).', 'Keep counts of values in [L, R] and the number of distinct values.', 'For each query move R, then L, adding/removing one element at a time.', 'Store the answer at the query’s original index.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O((n + q)√n)', note: 'Plus O(q log q) to sort the queries.' },
        { label: 'Pointer moves', value: '≤ 2qB + n(⌈n/B⌉ + 2)', note: 'Checked by the complexity strip.' },
        { label: 'Naive', value: 'O(q · n)', note: 'Scanning each range — the independent reference in the tests.' },
        { label: 'Space', value: 'O(n + q)', note: 'Frequency table and answers.' },
      ],
      properties: ['Answers equal direct distinct counts (tested on 300 random cases)', 'Offline only'],
    },
    advantages: ['Works for statistics without merge formulas', 'Simple add/remove logic', 'Big speed-up over naive scanning'],
    limitations: ['Offline: all queries must be known first', 'Updates need the heavier "Mo with updates"', 'Slower than O(log n) structures when those apply'],
    mistakes: [
      { mistake: 'Processing queries in input order.', fix: 'Sort by (block of l, r); otherwise the window can jump O(n) per query.' },
      { mistake: 'Counting elements instead of distinct values.', fix: 'Increase the distinct count only when a value’s frequency goes 0 → 1.' },
      { mistake: 'Shrinking before expanding with an empty window.', fix: 'Expand first (R, then L), then shrink, so counts never go negative.' },
    ],
  },
  visual: {
    fields: [listField('arr', 'Array', { minLength: 1, maxLength: 12, min: 0, max: 9 }), pairsField('queries', 'Queries (l:r)', { minLength: 1, maxLength: 6, min: 0, max: 11, label: 'Queries' })],
    defaults: MO_SAMPLE,
    presets: [
      { label: 'Ten values, five queries', input: MO_SAMPLE },
      { label: 'All the same value', input: { arr: [7, 7, 7, 7, 7, 7], queries: [[0, 5], [2, 3], [1, 4]] } },
      { label: 'Nested queries', input: { arr: [1, 2, 3, 4, 5, 6, 7, 8], queries: [[0, 7], [1, 6], [2, 5], [3, 4]] } },
    ],
    random: () => { const n = 10; return { arr: Array.from({ length: n }, () => Math.floor(Math.random() * 5)), queries: Array.from({ length: 4 }, () => { const l = Math.floor(Math.random() * n); return [l, l + Math.floor(Math.random() * (n - l))]; }) }; },
    validate: ({ arr, queries }) => (queries.some(([l, r]) => l > r || r >= arr.length) ? `Each query needs 0 ≤ l ≤ r ≤ ${arr.length - 1}.` : null),
    trace: ({ arr, queries }) => traceMo(arr, queries),
    View: ArrayView,
    legend: [],
  },
  code: {
    pseudo: `sort queries by (block of l, r)                      //@sort
for each query: move R, then L, one step at a time; answer = distinct   //@answer
report answers in the original order                 //@done`,
    python: `from math import isqrt


def mo_distinct(a, queries):
    B = max(1, round(len(a) ** 0.5))
    order = sorted(range(len(queries)), key=lambda i: (queries[i][0] // B, queries[i][1] if (queries[i][0] // B) % 2 == 0 else -queries[i][1]))   #@sort
    cnt, distinct, L, R = {}, 0, 0, -1
    ans = [0] * len(queries)

    def add(x):
        nonlocal distinct
        cnt[x] = cnt.get(x, 0) + 1
        distinct += cnt[x] == 1

    def remove(x):
        nonlocal distinct
        cnt[x] -= 1
        distinct -= cnt[x] == 0
    for i in order:
        l, r = queries[i]
        while R < r:
            R += 1
            add(a[R])
        while L > l:
            L -= 1
            add(a[L])
        while R > r:
            remove(a[R])
            R -= 1
        while L < l:
            remove(a[L])
            L += 1
        ans[i] = distinct                              #@answer
    return ans                                         #@done


print(mo_distinct([1, 2, 1, 3, 2, 2, 4, 1, 3, 5], [(0, 4), (6, 9), (1, 3), (2, 8), (5, 7)]))`,
    cpp: `#include <algorithm>
#include <cmath>
#include <iostream>
#include <map>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {1, 2, 1, 3, 2, 2, 4, 1, 3, 5};
    vector<pair<int, int>> q = {{0, 4}, {6, 9}, {1, 3}, {2, 8}, {5, 7}};
    int B = max(1, (int)lround(sqrt((double)a.size())));
    vector<int> order(q.size());
    for (size_t i = 0; i < q.size(); i++) order[i] = i;
    sort(order.begin(), order.end(), [&](int x, int y) {
        int bx = q[x].first / B, by = q[y].first / B;
        if (bx != by) return bx < by;
        return bx % 2 ? q[x].second > q[y].second : q[x].second < q[y].second;
    });                                                                //@sort
    map<int, int> cnt; int distinct = 0, L = 0, R = -1;
    vector<int> ans(q.size());
    auto add = [&](int x) { if (++cnt[x] == 1) distinct++; };
    auto rem = [&](int x) { if (--cnt[x] == 0) distinct--; };
    for (int i : order) {
        auto [l, r] = q[i];
        while (R < r) add(a[++R]);
        while (L > l) add(a[--L]);
        while (R > r) rem(a[R--]);
        while (L < l) rem(a[L++]);
        ans[i] = distinct;                                             //@answer
    }
    for (int x : ans) cout << x << " ";
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class MoAlgorithm {
    public static void main(String[] args) {
        int[] a = {1, 2, 1, 3, 2, 2, 4, 1, 3, 5};
        int[][] q = {{0, 4}, {6, 9}, {1, 3}, {2, 8}, {5, 7}};
        int B = Math.max(1, (int) Math.round(Math.sqrt(a.length)));
        Integer[] order = new Integer[q.length];
        for (int i = 0; i < q.length; i++) order[i] = i;
        Arrays.sort(order, (x, y) -> {
            int bx = q[x][0] / B, by = q[y][0] / B;
            if (bx != by) return bx - by;
            return bx % 2 == 1 ? q[y][1] - q[x][1] : q[x][1] - q[y][1];
        });                                                                  //@sort
        Map<Integer, Integer> cnt = new HashMap<>();
        int distinct = 0, L = 0, R = -1;
        int[] ans = new int[q.length];
        for (int i : order) {
            int l = q[i][0], r = q[i][1];
            while (R < r) { R++; if (cnt.merge(a[R], 1, Integer::sum) == 1) distinct++; }
            while (L > l) { L--; if (cnt.merge(a[L], 1, Integer::sum) == 1) distinct++; }
            while (R > r) { if (cnt.merge(a[R], -1, Integer::sum) == 0) distinct--; R--; }
            while (L < l) { if (cnt.merge(a[L], -1, Integer::sum) == 0) distinct--; L++; }
            ans[i] = distinct;                                               //@answer
        }
        System.out.println(Arrays.toString(ans));                            //@done
    }
}`,
  },
  lineNotes: {
    sort: 'The order of the queries is the whole trick.',
    answer: 'Small window moves between consecutive queries; each move updates the counts in O(1).',
    done: 'Answers go back to the input order.',
  },
  predict: { misconceptions: moMisconceptions },
  practice: (rng) => [
    { id: 'mo-mcq-1', type: 'mcq', prompt: "Why does Mo's algorithm sort the queries?", options: ['To answer them in input order', 'So the window [L, R] moves only O((n + q)√n) steps in total', 'Because the array must be sorted', 'To remove duplicates'], answer: 1, explanation: 'Grouping by block of l keeps L local and lets R sweep monotonically per block.', hint: 'What is expensive?' },
    { id: 'mo-mcq-2', type: 'mcq', prompt: "Mo's algorithm requires the queries to be…", options: ['online (answered one at a time as they arrive)', 'offline (all known in advance)', 'sorted by length', 'non-overlapping'], answer: 1, explanation: 'Reordering needs the full list of queries.', hint: 'Reordering.' },
    { id: 'mo-mcq-3', type: 'mcq', prompt: 'Distinct values in a[2..8] of the default array [1, 2, 1, 3, 2, 2, 4, 1, 3, 5]?', options: ['3', '4', '5', '7'], answer: 1, explanation: 'a[2..8] = 1, 3, 2, 2, 4, 1, 3 → {1, 2, 3, 4}.', hint: 'Write out the slice.', check: () => traceMo(MO_SAMPLE.arr, MO_SAMPLE.queries).at(-1).vars.answers[3] === 4 },
    traceState({
      id: 'mo-trace-1', trace: (i) => traceMo(i.arr, i.queries), input: { arr: [3, 3, 1, 2, 1, 4], queries: [[0, 2], [1, 5], [3, 4]] }, rng,
      randomInput: (r) => { const n = randInt(r, 6, 9); return { arr: Array.from({ length: n }, () => randInt(r, 1, 4)), queries: Array.from({ length: 3 }, () => { const l = randInt(r, 0, n - 1); return [l, randInt(r, l, n - 1)]; }) }; },
      pick: (s) => s.at(-1), select: (s) => s.vars.answers,
      prompt: (i) => `Array [${i.arr.join(', ')}]. For the queries ${i.queries.map(([l, r]) => `[${l}, ${r}]`).join(', ')}, type the number of distinct values in each, in this order.`,
      explanation: (i) => `${traceMo(i.arr, i.queries).at(-1).vars.answers.join(', ')}.`,
      hint: 'Count values that appear at least once in each slice.',
    }),
    predictNext({
      id: 'mo-next-1', trace: (i) => traceMo(i.arr, i.queries), input: MO_SAMPLE, rng,
      randomInput: (r) => { const n = 10; return { arr: Array.from({ length: n }, () => randInt(r, 1, 5)), queries: Array.from({ length: 5 }, () => { const l = randInt(r, 0, n - 1); return [l, randInt(r, l, n - 1)]; }) }; },
      inputLabel: (i) => `array [${i.arr.join(', ')}], queries ${i.queries.map(([l, r], k) => `#${k} [${l}, ${r}]`).join(', ')}`,
      pickIndex: after(['answer'], 1),
      misconceptions: moMisconceptions,
    }),
    { id: 'mo-err-1', type: 'find-error', prompt: 'This Mo implementation reports too many distinct values. Which line is wrong?', code: `def add(x):
    cnt[x] = cnt.get(x, 0) + 1
    distinct += 1`, options: ['def add(x):', 'cnt[x] = cnt.get(x, 0) + 1', 'distinct += 1  (should only increase when cnt[x] becomes 1)', 'nothing'], answer: 2, explanation: 'A repeated value is not new; increase only on the 0 → 1 transition.', hint: 'When is a value new?' },
  ],
};

// ── Square-root decomposition ───────────────────────────────────────────────
const SQRT_SAMPLE = { arr: [4, 2, 7, 1, 3, 8, 5, 6, 2, 9], ops: 'q 1 8; u 5 0; q 3 9; q 0 2' };
function sqrtMisconceptions({ next, steps }) {
  if (next.line !== 'query') return [];
  const { a, b } = next.vars;
  const arr = next.state.array; const n = arr.length; const B = Math.max(1, Math.ceil(Math.sqrt(n)));
  const blockSum = (k) => arr.slice(k * B, k * B + B).reduce((s, x) => s + x, 0);
  const touching = []; for (let k = Math.floor(a / B); k <= Math.floor(b / B); k++) touching.push(k);
  const overSum = touching.reduce((s, k) => s + blockSum(k), 0);
  const realSum = arr.slice(a, b + 1).reduce((s, x) => s + x, 0);
  const msg = (sum, full, singles) => `Sum a[${a}..${b}] = ${sum}: whole blocks [${full.join(', ')}] plus ${singles} single element${singles === 1 ? '' : 's'} (${full.length + singles} pieces).`;
  return realWording(steps, [msg(overSum, touching, 0), msg(realSum, [], b - a + 1)], next);   // adds partly-covered blocks whole · never uses the block sums
}

export const sqrtDecomposition = {
  topicId: 'advanced-techniques',
  subtopicId: 'sqrt-decomposition',
  title: 'Square-Root Decomposition (Block Sums)',
  summary: 'Cut the array into √n blocks and store each block’s sum: a range sum uses at most two partial blocks plus whole blocks, O(√n); a point update fixes one block sum in O(1).',
  content: {
    introduction: `Prefix sums answer range sums in O(1) but an update costs O(n). Scanning is O(1) to update but O(n) to query. **Square-root decomposition** balances the two.

Split the n elements into blocks of size **B = ⌈√n⌉** and store **the sum of each block**:

- **query [l, r]:** add single elements at the ragged ends and **whole block sums** in the middle — at most 2B singles plus n/B blocks: **O(√n)**;
- **point update a[i] = v:** change the element and adjust its block’s sum by the difference: **O(1)**.

The same idea (precompute something per block of size √n) works for many problems: range minimum, counting values below x (sorted blocks), and it underlies Mo’s algorithm. Segment and Fenwick trees do better (O(log n)), but √n blocks are simpler and more flexible.`,
    motivation: '"Split into √n blocks" is one of the most versatile tricks in algorithm design: easy to code, easy to adapt to unusual queries, and often fast enough.',
    realWorld: ['Range queries with unusual operations', 'Bucketing in databases and histograms', 'Mo’s algorithm block ordering', 'Batch processing ("rebuild every √n updates")', 'Game engines: spatial buckets'],
    concepts: ['Blocks of size ⌈√n⌉', 'Precomputed block aggregates', 'Partial vs whole blocks', 'Balancing query and update cost', 'O(√n) query, O(1) update', 'Comparison with prefix sums and segment trees'],
    howItWorks: ['B = ⌈√n⌉; block k covers indices kB … kB + B − 1; store its sum.', 'Query: walk i from l to r; if i starts a block fully inside [l, r], add the block sum and jump B; else add a[i] and step 1.', 'Update: block[i / B] += v − a[i]; a[i] = v.'],
    complexity: {
      rows: [
        { label: 'Query', value: 'O(√n)', note: '≤ 2B singles + ⌈n/B⌉ blocks.' },
        { label: 'Point update', value: 'O(1)', note: '' },
        { label: 'Build', value: 'O(n)', note: '' },
        { label: 'Pieces touched', value: '≤ ops · (2B + ⌈n/B⌉)', note: 'Checked by the complexity strip.' },
      ],
      properties: ['Answers equal a plain array with the same updates (tested on 300 random sequences)'],
    },
    advantages: ['Very simple', 'Adapts to many query types', 'O(1) updates'],
    limitations: ['O(√n) queries — slower than O(log n) trees for large n', 'Block size tuning matters in practice', 'Range updates need lazy tags per block'],
    mistakes: [
      { mistake: 'Adding whole block sums for blocks only partly inside the range.', fix: 'Use a block sum only when the entire block lies in [l, r].' },
      { mistake: 'Updating a[i] but not the block sum.', fix: 'Adjust the block sum by the difference v − a[i].' },
      { mistake: 'Never using the block sums.', fix: 'Then a query is O(n) again.' },
    ],
  },
  visual: {
    fields: [listField('arr', 'Array', { minLength: 1, maxLength: 16, min: -9, max: 20 }), textField('ops', 'Operations (q l r = sum, u i v = set)', { maxLength: 80, allowed: /^[uq\d\s;]+$/, allowedLabel: 'q, u, numbers, spaces and ;' }, 'e.g. q 1 8; u 5 0; q 3 9')],
    defaults: SQRT_SAMPLE,
    presets: [
      { label: 'Ten values, three queries and an update', input: SQRT_SAMPLE },
      { label: 'Query a single block exactly', input: { arr: [1, 2, 3, 4, 5, 6, 7, 8, 9], ops: 'q 3 5; q 0 8' } },
      { label: 'Updates between queries', input: { arr: [5, 5, 5, 5, 5, 5], ops: 'q 0 5; u 2 10; u 3 0; q 1 4' } },
    ],
    random: () => { const n = 12; const ops = []; for (let k = 0; k < 4; k++) { if (Math.random() < 0.3) ops.push(`u ${Math.floor(Math.random() * n)} ${Math.floor(Math.random() * 10)}`); else { const l = Math.floor(Math.random() * n); ops.push(`q ${l} ${l + Math.floor(Math.random() * (n - l))}`); } } return { arr: Array.from({ length: n }, () => Math.floor(Math.random() * 10)), ops: ops.join('; ') }; },
    validate: ({ arr, ops }) => { const p = parseOpsSqrt(ops); if (!p.length) return 'Give at least one operation.'; if (p.length > 8) return 'At most 8 operations.'; for (const { op, a, b } of p) { if (op !== 'q' && op !== 'u') return 'Each operation starts with q or u.'; if (!Number.isInteger(a) || !Number.isInteger(b)) return 'Each operation needs two numbers.'; if (op === 'q' && (a > b || b >= arr.length)) return `Queries need 0 ≤ l ≤ r ≤ ${arr.length - 1}.`; if (op === 'u' && (a >= arr.length || b < -9 || b > 20)) return `Updates need an index below ${arr.length} and a value from −9 to 20.`; } return null; },
    trace: ({ arr, ops }) => traceSqrt(arr, parseOpsSqrt(ops)),
    View: ArrayView,
    legend: [],
  },
  code: {
    pseudo: `B ← ⌈√n⌉; block[k] ← sum of block k                   //@build
update(i, v): block[i / B] += v − a[i]; a[i] ← v      //@update
query(l, r): singles at the ends + whole block sums   //@query
                                                      //@done`,
    python: `from math import ceil, sqrt


class Blocks:
    def __init__(self, a):
        self.a, self.B = list(a), max(1, ceil(sqrt(len(a))))
        self.block = [sum(self.a[k:k + self.B]) for k in range(0, len(a), self.B)]   #@build

    def update(self, i, v):
        self.block[i // self.B] += v - self.a[i]
        self.a[i] = v                                  #@update

    def query(self, l, r):
        s, i = 0, l
        while i <= r:
            if i % self.B == 0 and i + self.B - 1 <= r:
                s += self.block[i // self.B]
                i += self.B
            else:
                s += self.a[i]
                i += 1
        return s                                       #@query


b = Blocks([4, 2, 7, 1, 3, 8, 5, 6, 2, 9])
out = [b.query(1, 8)]
b.update(5, 0)
out += [b.query(3, 9), b.query(0, 2)]
print(out)                                             #@done`,
    cpp: `#include <cmath>
#include <iostream>
#include <vector>
using namespace std;

vector<int> a = {4, 2, 7, 1, 3, 8, 5, 6, 2, 9}, block;
int B;
void update(int i, int v) { block[i / B] += v - a[i]; a[i] = v; }         //@update
int query(int l, int r) {
    int s = 0, i = l;
    while (i <= r) {
        if (i % B == 0 && i + B - 1 <= r) { s += block[i / B]; i += B; }
        else s += a[i++];
    }
    return s;                                                          //@query
}

int main() {
    int n = a.size(); B = max(1, (int)ceil(sqrt((double)n)));
    block.assign((n + B - 1) / B, 0);
    for (int i = 0; i < n; i++) block[i / B] += a[i];                  //@build
    cout << query(1, 8) << " ";
    update(5, 0);
    cout << query(3, 9) << " " << query(0, 2) << endl;                 //@done
}`,
    java: `import java.util.*;

public class SqrtDecomposition {
    static int[] a = {4, 2, 7, 1, 3, 8, 5, 6, 2, 9}, block;
    static int B;
    static void update(int i, int v) { block[i / B] += v - a[i]; a[i] = v; }   //@update
    static int query(int l, int r) {
        int s = 0, i = l;
        while (i <= r) {
            if (i % B == 0 && i + B - 1 <= r) { s += block[i / B]; i += B; }
            else s += a[i++];
        }
        return s;                                                            //@query
    }

    public static void main(String[] args) {
        int n = a.length; B = Math.max(1, (int) Math.ceil(Math.sqrt(n)));
        block = new int[(n + B - 1) / B];
        for (int i = 0; i < n; i++) block[i / B] += a[i];                    //@build
        List<Integer> out = new ArrayList<>(List.of(query(1, 8)));
        update(5, 0);
        out.add(query(3, 9)); out.add(query(0, 2));
        System.out.println(out);                                             //@done
    }
}`,
  },
  lineNotes: {
    build: 'One pass computes every block sum.',
    update: 'Only one block sum changes.',
    query: 'Whole blocks in the middle, single elements at the ends.',
    done: 'Each query touched O(√n) pieces.',
  },
  predict: { misconceptions: sqrtMisconceptions },
  practice: (rng) => [
    { id: 'sqd-mcq-1', type: 'mcq', prompt: 'With n = 100 and blocks of 10, at most how many pieces does a range-sum query touch?', options: ['10', 'about 28 (≤ 9 + 10 + 9)', '100', '1'], answer: 1, explanation: 'Up to B − 1 singles at each end plus up to n/B whole blocks.', hint: 'Two ragged ends and the middle.' },
    { id: 'sqd-mcq-2', type: 'mcq', prompt: 'Cost of a point update in square-root decomposition (sum queries)?', options: ['O(1)', 'O(√n)', 'O(log n)', 'O(n)'], answer: 0, explanation: 'Change the element and its block sum.', hint: 'Which stored values change?' },
    { id: 'sqd-mcq-3', type: 'mcq', prompt: 'Default example: first query, sum of a[1..8] of [4, 2, 7, 1, 3, 8, 5, 6, 2, 9]?', options: ['32', '34', '36', '38'], answer: 1, explanation: '2 + 7 + 1 + 3 + 8 + 5 + 6 + 2 = 34.', hint: 'Add the slice.', check: () => traceSqrt(SQRT_SAMPLE.arr, parseOpsSqrt(SQRT_SAMPLE.ops)).at(-1).vars.answers[0] === 34 },
    traceState({
      id: 'sqd-trace-1', trace: (i) => traceSqrt(i.arr, parseOpsSqrt(i.ops)), input: { arr: [1, 2, 3, 4, 5, 6, 7, 8, 9], ops: 'q 2 7; u 4 0; q 2 7' }, rng,
      randomInput: (r) => { const n = randInt(r, 7, 12); const l = randInt(r, 0, n - 2); const rr = randInt(r, l + 1, n - 1); return { arr: Array.from({ length: n }, () => randInt(r, 0, 9)), ops: `q ${l} ${rr}; u ${randInt(r, l, rr)} ${randInt(r, 0, 9)}; q ${l} ${rr}` }; },
      pick: (s) => s.at(-1), select: (s) => s.vars.answers,
      prompt: (i) => `Array [${i.arr.join(', ')}], operations "${i.ops}" (q l r = sum of a[l..r], u i v = set a[i] = v). Type the query answers in order.`,
      explanation: (i) => `${traceSqrt(i.arr, parseOpsSqrt(i.ops)).at(-1).vars.answers.join(', ')}.`,
      hint: 'Apply the update before the second query.',
    }),
    predictNext({
      id: 'sqd-next-1', trace: (i) => traceSqrt(i.arr, parseOpsSqrt(i.ops)), input: SQRT_SAMPLE, rng,
      randomInput: (r) => { const n = randInt(r, 9, 14); const ops = Array.from({ length: 3 }, () => { const l = randInt(r, 0, n - 4); return `q ${l} ${randInt(r, l + 3, n - 1)}`; }); return { arr: Array.from({ length: n }, () => randInt(r, 0, 9)), ops: ops.join('; ') }; },
      inputLabel: (i) => `array [${i.arr.join(', ')}], operations ${i.ops}`,
      pickIndex: after(['query'], 1),
      misconceptions: sqrtMisconceptions,
    }),
    { id: 'sqd-err-1', type: 'find-error', prompt: 'This block-sum query returns too large values. Which line is wrong?', code: `while i <= r:
    if i % B == 0:
        s += block[i // B]
        i += B
    else:
        s += a[i]
        i += 1`, options: ['while i <= r:', 'if i % B == 0:  (the block may stick out past r)', 's += a[i]', 'i += 1'], answer: 1, explanation: 'Use the block sum only if i + B − 1 ≤ r.', hint: 'Is the whole block inside the range?' },
  ],
};

// ── Centroid decomposition ──────────────────────────────────────────────────
const CEN_SAMPLE = { n: 9, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [3, 7], [7, 8]] };
function centroidMisconceptions({ next, steps, input }) {
  if (next.line !== 'centroid') return [];
  const { c, total, lvl } = next.vars;
  const adj = Array.from({ length: input.n }, () => []); for (const [u, v] of input.edges) { adj[u].push(v); adj[v].push(u); }
  const removedBefore = new Set(Object.keys(next.state.sub).map(Number).filter((v) => v !== c));
  const comp = []; const seen = new Set([c]); const stack = [c];
  while (stack.length) { const x = stack.pop(); comp.push(x); for (const y of adj[x]) if (!removedBefore.has(y) && !seen.has(y)) { seen.add(y); stack.push(y); } }
  const piecesOf = (x) => adj[x].filter((v) => !removedBefore.has(v) && seen.has(v)).map((v) => { const s2 = new Set([v]); const st = [v]; while (st.length) { const y = st.pop(); for (const z of adj[y]) if (z !== x && !removedBefore.has(z) && !s2.has(z)) { s2.add(z); st.push(z); } } return s2.size; });
  const msg = (x) => `Component of ${total} vertices: centroid ${x} (level ${lvl}); removing it leaves pieces of sizes [${piecesOf(x).join(', ')}], each ≤ ${Math.floor(total / 2)}.`;
  const deg = (x) => adj[x].filter((v) => !removedBefore.has(v)).length;
  const maxDeg = [...comp].sort((p, q) => deg(q) - deg(p) || p - q)[0];
  const smallest = Math.min(...comp); const largest = Math.max(...comp);
  return realWording(steps, [msg(maxDeg), msg(smallest), msg(largest)], next);   // picks the highest-degree vertex · picks an arbitrary (first or last) vertex
}

export const centroidDecomposition = {
  topicId: 'advanced-techniques',
  subtopicId: 'centroid-decomp',
  title: 'Centroid Decomposition',
  summary: 'Remove a centroid (a vertex leaving pieces of at most half the size), then recurse on every piece. The resulting centroid tree has depth O(log n), so every path problem splits into O(log n) levels.',
  content: {
    introduction: `A **centroid** of a tree with m vertices is a vertex whose removal leaves pieces of **at most m/2** vertices each. Every tree has one: start anywhere and walk towards a neighbour whose subtree is larger than m/2 until none exists.

**Centroid decomposition:**

1. find a centroid c of the tree and remove it;
2. recursively decompose each remaining piece; the centroids of the pieces become **children of c** in the **centroid tree**.

Each piece is at most half the size of its parent component, so the centroid tree has depth **at most ⌊log₂ n⌋ + 1**, and the total work is O(n log n).

Why it helps: for any two vertices u and v, the **path u–v passes through the centroid of the smallest component containing both** — their lowest common ancestor in the centroid tree. So questions about **all paths** ("how many paths have length k?", "nearest marked vertex") become O(log n) levels of simple work per vertex.`,
    motivation: 'Centroid decomposition is the divide-and-conquer of trees. It turns hard "all paths" problems into O(n log n) or O(n log² n) algorithms and supports fast nearest-marked-vertex queries.',
    realWorld: ['Counting paths with a given length or weight in trees', 'Nearest marked vertex queries (e.g. nearest open facility)', 'Distance queries in tree networks', 'Divide and conquer on tree-structured data', 'Competitive programming (very common)'],
    concepts: ['Centroid: pieces ≤ m/2', 'Finding a centroid by walking to the heavy side', 'Recursive decomposition', 'Centroid tree of depth ≤ ⌊log₂ n⌋ + 1', 'Every path passes through a common centroid ancestor', 'O(n log n) total'],
    howItWorks: ['Compute subtree sizes of the current component.', 'Walk from the start towards any child with size > m/2 until none remains: that vertex is a centroid.', 'Mark it removed, record its level and centroid-tree parent.', 'Recurse into each neighbouring piece.'],
    complexity: {
      rows: [
        { label: 'Decomposition', value: 'O(n log n)', note: 'Size computations ≤ n(⌊log₂ n⌋ + 1) (checked by the complexity strip).' },
        { label: 'Centroid tree depth', value: '≤ ⌊log₂ n⌋ + 1', note: 'Tested on 300 random trees.' },
        { label: 'Space', value: 'O(n)', note: '' },
      ],
      properties: ['Every piece ≤ half its component (tested)', 'Each vertex becomes a centroid exactly once'],
    },
    advantages: ['Logarithmic depth for any tree shape', 'Turns path problems into per-level work', 'Conceptually simple divide and conquer'],
    limitations: ['Mostly for static trees', 'Per-level work must be designed for each problem', 'Recursion and bookkeeping overhead'],
    mistakes: [
      { mistake: 'Choosing the highest-degree vertex.', fix: 'A star-like vertex can still leave a huge piece; check the piece sizes.' },
      { mistake: 'Using the root of the whole tree at every level.', fix: 'Each component needs its own centroid.' },
      { mistake: 'Forgetting to ignore removed vertices when computing sizes.', fix: 'Sizes are measured inside the current component only.' },
    ],
  },
  visual: {
    fields: treeFields(12),
    defaults: CEN_SAMPLE,
    presets: [
      { label: 'A tree with branches', input: CEN_SAMPLE },
      { label: 'A path of 8 vertices', input: { n: 8, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]] } },
      { label: 'A star', input: { n: 6, edges: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]] } },
    ],
    random: () => ({ n: 10, edges: randTree(Math.random, 10) }),
    validate: treeValidate,
    trace: ({ n, edges }) => traceCentroid(n, edges),
    View: GraphView,
    legend: [{ mark: 'found', label: 'Centroid just chosen' }, { mark: 'visited', label: 'Already removed' }],
  },
  code: {
    pseudo: `decompose(component of start, parent):                //@init
  c ← centroid (walk to the heavy side while > m/2)    //@centroid
  remove c; record parent; recurse into each piece
return the centroid tree                              //@done`,
    python: `import sys
sys.setrecursionlimit(10000)


def centroid_decomposition(n, edges):
    adj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
        adj[v].append(u)
    removed, parent, level = [False] * n, [-1] * n, [-1] * n   #@init

    def sizes(u, p, sz):
        sz[u] = 1
        for v in adj[u]:
            if v != p and not removed[v]:
                sizes(v, u, sz)
                sz[u] += sz[v]

    def solve(start, par, lvl):
        sz = {}
        sizes(start, -1, sz)
        total, c, p = sz[start], start, -1
        while True:
            heavy = next((v for v in adj[c] if v != p and not removed[v] and sz[v] > total / 2 and sz[v] < sz[c]), None)
            if heavy is None:
                break
            p, c = c, heavy
        removed[c], parent[c], level[c] = True, par, lvl   #@centroid
        for v in adj[c]:
            if not removed[v]:
                solve(v, c, lvl + 1)
    solve(0, -1, 0)
    return parent, max(level) + 1                      #@done


print(centroid_decomposition(9, [(0, 1), (1, 2), (2, 3), (3, 4), (2, 5), (5, 6), (3, 7), (7, 8)]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <map>
#include <vector>
using namespace std;

int n = 9;
vector<vector<int>> adj(n);
vector<bool> removed_(n, false);
vector<int> parent_(n, -1), level_(n, -1);                             //@init

int sizes(int u, int p, map<int, int>& sz) { sz[u] = 1; for (int v : adj[u]) if (v != p && !removed_[v]) sz[u] += sizes(v, u, sz); return sz[u]; }
void solve(int start, int par, int lvl) {
    map<int, int> sz; int total = sizes(start, -1, sz), c = start, p = -1;
    while (true) {
        int heavy = -1;
        for (int v : adj[c]) if (v != p && !removed_[v] && 2 * sz[v] > total && sz[v] < sz[c]) heavy = v;
        if (heavy == -1) break;
        p = c; c = heavy;
    }
    removed_[c] = true; parent_[c] = par; level_[c] = lvl;             //@centroid
    for (int v : adj[c]) if (!removed_[v]) solve(v, c, lvl + 1);
}

int main() {
    int edges[][2] = {{0, 1}, {1, 2}, {2, 3}, {3, 4}, {2, 5}, {5, 6}, {3, 7}, {7, 8}};
    for (auto& e : edges) { adj[e[0]].push_back(e[1]); adj[e[1]].push_back(e[0]); }
    solve(0, -1, 0);
    for (int p : parent_) cout << p << " ";
    cout << "| " << *max_element(level_.begin(), level_.end()) + 1 << endl;   //@done
}`,
    java: `import java.util.*;

public class CentroidDecomposition {
    static int n = 9;
    static List<List<Integer>> adj = new ArrayList<>();
    static boolean[] removed = new boolean[n];
    static int[] parent = new int[n], level = new int[n];

    static int sizes(int u, int p, Map<Integer, Integer> sz) { int s = 1; for (int v : adj.get(u)) if (v != p && !removed[v]) s += sizes(v, u, sz); sz.put(u, s); return s; }
    static void solve(int start, int par, int lvl) {
        Map<Integer, Integer> sz = new HashMap<>(); int total = sizes(start, -1, sz), c = start, p = -1;
        while (true) {
            int heavy = -1;
            for (int v : adj.get(c)) if (v != p && !removed[v] && 2 * sz.get(v) > total && sz.get(v) < sz.get(c)) heavy = v;
            if (heavy == -1) break;
            p = c; c = heavy;
        }
        removed[c] = true; parent[c] = par; level[c] = lvl;                  //@centroid
        for (int v : adj.get(c)) if (!removed[v]) solve(v, c, lvl + 1);
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1}, {1, 2}, {2, 3}, {3, 4}, {2, 5}, {5, 6}, {3, 7}, {7, 8}};
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        Arrays.fill(parent, -1);                                             //@init
        solve(0, -1, 0);
        System.out.println(Arrays.toString(parent) + " " + (Arrays.stream(level).max().getAsInt() + 1));   //@done
    }
}`,
  },
  lineNotes: {
    init: 'Nothing removed yet.',
    centroid: 'No neighbouring piece is bigger than half: this vertex is a centroid.',
    done: 'The centroid tree has logarithmic depth.',
  },
  predict: { misconceptions: centroidMisconceptions },
  practice: (rng) => [
    { id: 'cen-mcq-1', type: 'mcq', prompt: 'What defines a centroid of a tree with m vertices?', options: ['The vertex of highest degree', 'A vertex whose removal leaves pieces of at most m/2 vertices', 'The root', 'A leaf'], answer: 1, explanation: 'That property gives the logarithmic depth.', hint: 'Piece sizes.' },
    { id: 'cen-mcq-2', type: 'mcq', prompt: 'Why is the centroid tree’s depth O(log n)?', options: ['Trees are balanced', 'Each recursive component has at most half the vertices of its parent component', 'Because of DFS', 'It is O(n)'], answer: 1, explanation: 'Halving at every level gives ⌊log₂ n⌋ + 1 levels at most.', hint: 'Halving.' },
    { id: 'cen-mcq-3', type: 'mcq', prompt: 'Which vertex is the first centroid of the path 0–1–2–3–4–5–6?', options: ['0', '2', '3', '6'], answer: 2, explanation: 'Removing 3 leaves two paths of 3 vertices (≤ 7/2).', hint: 'The middle of a path.', check: () => traceCentroid(7, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]).find((s) => s.line === 'centroid').vars.c === 3 },
    traceState({
      id: 'cen-trace-1', trace: (i) => traceCentroid(i.n, i.edges), input: { n: 7, edges: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [4, 6]] }, rng,
      randomInput: (r) => { const n = randInt(r, 6, 10); return { n, edges: randTree(r, n) }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.level.indexOf(0), s.vars.depth],
      prompt: (i) => `Tree on 0–${i.n - 1} with edges ${ulabel(i.edges)}. Starting the search at vertex 0, which vertex becomes the first (top-level) centroid, and what is the depth of the centroid tree?`,
      explanation: (i) => { const v = traceCentroid(i.n, i.edges).at(-1).vars; return `Centroid ${v.level.indexOf(0)}, depth ${v.depth}.`; },
      hint: 'Walk from 0 towards any neighbour whose side has more than half of the vertices.',
    }),
    predictNext({
      id: 'cen-next-1', trace: (i) => traceCentroid(i.n, i.edges), input: CEN_SAMPLE, rng,
      randomInput: (r) => ({ n: 10, edges: randTree(r, 10) }),
      inputLabel: (i) => `tree edges ${ulabel(i.edges)}`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k >= 1 && steps[k + 1]?.line === 'centroid' && steps[k + 1].vars.total >= 4 ? k : -1)).filter((k) => k >= 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: centroidMisconceptions,
    }),
    { id: 'cen-err-1', type: 'find-error', prompt: 'This decomposition can have depth Θ(n). Which line is wrong?', code: `def solve(start, par, lvl):
    c = start                      # use the component's first vertex
    removed[c] = True
    for v in adj[c]:
        if not removed[v]:
            solve(v, c, lvl + 1)`, options: ['def solve(start, par, lvl):', 'c = start  (not a centroid)', 'removed[c] = True', 'the recursive loop'], answer: 1, explanation: 'Removing an arbitrary vertex (e.g. the end of a path) leaves a piece of size m − 1; the depth becomes linear.', hint: 'What guarantees halving?' },
  ],
};

// ── Euler tour ──────────────────────────────────────────────────────────────
const EUL_SAMPLE = { n: 7, edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [5, 6]], values: [5, 3, 8, 1, 4, 2, 7], root: 0, q: 1 };
function eulerMisconceptions({ next, steps }) {
  if (next.line !== 'exit') return [];
  const { u, tin, tout } = next.vars;
  const msg = (x) => `Leave ${u}: tout = ${x}. Its subtree is exactly positions [${tin}, ${x}].`;
  return realWording(steps, [msg(tin), msg(tout + 1)], next);   // forgets the descendants · uses the next timer value
}

export const eulerTour = {
  topicId: 'advanced-techniques',
  subtopicId: 'euler-tour',
  title: 'Euler Tour Technique (Flattening a Tree)',
  summary: 'Record each vertex’s entry time tin and exit time tout in a DFS. Every subtree becomes the contiguous range [tin, tout] of a flat array, so subtree queries become array range queries.',
  content: {
    introduction: `Subtree queries — "sum of the values in the subtree of v", "add 5 to every node under v" — look hard on a tree. The **Euler tour technique** turns them into **array range queries**.

Run a DFS from the root with a counter:

- on **entering** v, set **tin[v]** = counter and place v’s value at position tin[v] of a flat array; counter += 1;
- on **leaving** v (after all its children), set **tout[v]** = counter − 1, the last position used inside its subtree.

Because DFS visits a whole subtree before leaving it, **the subtree of v occupies exactly positions [tin[v], tout[v]]** — a contiguous range. Now a **Fenwick tree** or **segment tree** on the flat array answers subtree sums and supports point updates in O(log n). Also: u is an ancestor of v **iff tin[u] ≤ tin[v] ≤ tout[u]** — an O(1) ancestor test.`,
    motivation: 'Flattening is one of the most reused tree tricks: it reduces subtree problems to arrays, gives O(1) ancestor checks, and combines with LCA, HLD and Mo’s algorithm on trees.',
    realWorld: ['Subtree sums / updates in organisation charts or file systems', 'O(1) ancestor tests (e.g. permission hierarchies)', 'LCA via Euler tour + sparse table', 'Mo’s algorithm on trees', 'Interval labelling of XML/JSON documents'],
    concepts: ['DFS entry/exit times', 'Subtree = contiguous range', 'Flat array + Fenwick/segment tree', 'Ancestor test tin[u] ≤ tin[v] ≤ tout[u]', 'O(n) preprocessing', 'O(log n) subtree queries'],
    howItWorks: ['DFS from the root (children in increasing order here).', 'On entry: tin[v] = timer; flat[timer] = value[v]; timer += 1.', 'On exit: tout[v] = timer − 1.', 'Subtree query of v = range query on flat[tin[v] … tout[v]].'],
    complexity: {
      rows: [
        { label: 'Flattening', value: 'O(n)', note: 'One DFS; visits = n (checked by the complexity strip).' },
        { label: 'Subtree query / point update', value: 'O(log n)', note: 'With a Fenwick or segment tree.' },
        { label: 'Ancestor test', value: 'O(1)', note: 'Compare tin/tout.' },
      ],
      properties: ['Subtree range sums equal sums over the subtree found by search (tested on 300 random trees)'],
    },
    advantages: ['Reuses array data structures on trees', 'Simple one-pass preprocessing', 'Constant-time ancestor tests'],
    limitations: ['Only subtrees are contiguous — paths are not (use HLD for paths)', 'Rebuilding needed if the tree shape changes', 'Recursive DFS depth on deep trees'],
    mistakes: [
      { mistake: 'Setting tout when entering the vertex.', fix: 'tout is known only after all descendants have been visited.' },
      { mistake: 'Using tout = timer instead of timer − 1.', fix: 'Then the range includes the next vertex outside the subtree.' },
      { mistake: 'Expecting a path u–v to be a range.', fix: 'Paths need heavy-light decomposition or LCA tricks.' },
    ],
  },
  visual: {
    fields: [...treeFields(10), listField('values', 'Values (one per vertex)', { minLength: 1, maxLength: 10, min: -9, max: 20 }), intField('root', 'Root', { min: 0, max: 9 }), intField('q', 'Subtree to query', { min: 0, max: 9 })],
    defaults: EUL_SAMPLE,
    presets: [
      { label: 'Seven vertices, subtree of 1', input: EUL_SAMPLE },
      { label: 'Whole tree (query the root)', input: { ...EUL_SAMPLE, q: 0 } },
      { label: 'Rooted at 5', input: { ...EUL_SAMPLE, root: 5, q: 2 } },
    ],
    random: () => { const n = 8; return { n, edges: randTree(Math.random, n), values: Array.from({ length: n }, () => Math.floor(Math.random() * 10)), root: 0, q: Math.floor(Math.random() * n) }; },
    validate: (i) => treeValidate(i) ?? (i.values.length !== i.n ? `Give exactly ${i.n} values.` : i.root >= i.n || i.q >= i.n ? `Root and query vertex must be below ${i.n}.` : null),
    trace: ({ n, edges, values, root, q }) => traceEulerTour(n, edges, values, root, q),
    View: TreeView,
    legend: [{ mark: 'active', label: 'Being entered' }, { mark: 'visited', label: 'Finished' }, { mark: 'found', label: 'Queried subtree root' }],
  },
  code: {
    pseudo: `dfs(v): tin[v] ← timer; flat[timer++] ← value[v]      //@enter
        for children c: dfs(c)
        tout[v] ← timer − 1                            //@exit
subtree(v) = flat[tin[v] … tout[v]]                    //@query
                                                      //@done`,
    python: `import sys
sys.setrecursionlimit(10000)


def euler_tour(n, edges, values, root):
    adj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
        adj[v].append(u)
    tin, tout, flat = [0] * n, [0] * n, []

    def dfs(u, p):
        tin[u] = len(flat)
        flat.append(values[u])                         #@enter
        for v in sorted(adj[u]):
            if v != p:
                dfs(v, u)
        tout[u] = len(flat) - 1                        #@exit
    dfs(root, -1)
    return tin, tout, flat


tin, tout, flat = euler_tour(7, [(0, 1), (0, 2), (1, 3), (1, 4), (2, 5), (5, 6)], [5, 3, 8, 1, 4, 2, 7], 0)
print(flat, sum(flat[tin[1]:tout[1] + 1]))             #@query
print(tin, tout)                                       #@done`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int n = 7;
vector<vector<int>> adj(n);
vector<int> vals = {5, 3, 8, 1, 4, 2, 7}, tin(n), tout(n), flat;

void dfs(int u, int p) {
    tin[u] = flat.size(); flat.push_back(vals[u]);                     //@enter
    for (int v : adj[u]) if (v != p) dfs(v, u);
    tout[u] = flat.size() - 1;                                         //@exit
}

int main() {
    int edges[][2] = {{0, 1}, {0, 2}, {1, 3}, {1, 4}, {2, 5}, {5, 6}};
    for (auto& e : edges) { adj[e[0]].push_back(e[1]); adj[e[1]].push_back(e[0]); }
    for (auto& a : adj) sort(a.begin(), a.end());
    dfs(0, -1);
    int s = 0; for (int i = tin[1]; i <= tout[1]; i++) s += flat[i];
    for (int x : flat) cout << x << " ";
    cout << "| " << s << endl;                                         //@query
    for (int i = 0; i < n; i++) cout << tin[i] << ":" << tout[i] << " ";
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class EulerTour {
    static int n = 7;
    static List<List<Integer>> adj = new ArrayList<>();
    static int[] vals = {5, 3, 8, 1, 4, 2, 7}, tin = new int[n], tout = new int[n];
    static List<Integer> flat = new ArrayList<>();

    static void dfs(int u, int p) {
        tin[u] = flat.size(); flat.add(vals[u]);                             //@enter
        for (int v : adj.get(u)) if (v != p) dfs(v, u);
        tout[u] = flat.size() - 1;                                           //@exit
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {1, 4}, {2, 5}, {5, 6}};
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        for (List<Integer> a : adj) Collections.sort(a);
        dfs(0, -1);
        int s = 0; for (int i = tin[1]; i <= tout[1]; i++) s += flat.get(i);
        System.out.println(flat + " " + s);                                  //@query
        System.out.println(Arrays.toString(tin) + " " + Arrays.toString(tout));   //@done
    }
}`,
  },
  lineNotes: {
    enter: 'The next free position belongs to this vertex.',
    exit: 'All descendants have been placed: the subtree ends here.',
    query: 'A subtree is one contiguous range of the flat array.',
    done: 'Use any array range structure on the flat array.',
  },
  predict: { misconceptions: eulerMisconceptions },
  practice: (rng) => [
    { id: 'eul-mcq-1', type: 'mcq', prompt: 'Why is a subtree a contiguous range after an Euler tour?', options: ['Because the tree is binary', 'DFS finishes a whole subtree before leaving it', 'Because values are sorted', 'It is not'], answer: 1, explanation: 'All descendants of v get timer values between v’s entry and exit.', hint: 'Order of a DFS.' },
    { id: 'eul-mcq-2', type: 'mcq', prompt: 'How do you test whether u is an ancestor of v in O(1)?', options: ['depth[u] < depth[v]', 'tin[u] ≤ tin[v] ≤ tout[u]', 'u < v', 'tout[u] < tin[v]'], answer: 1, explanation: 'v lies in u’s subtree range.', hint: 'Nested ranges.' },
    { id: 'eul-mcq-3', type: 'mcq', prompt: 'Default tree: sum of the values in the subtree of vertex 1?', options: ['3', '7', '8', '12'], answer: 2, explanation: 'Vertices 1, 3, 4 with values 3 + 1 + 4 = 8.', hint: 'Children of 1 are 3 and 4.', check: () => traceEulerTour(EUL_SAMPLE.n, EUL_SAMPLE.edges, EUL_SAMPLE.values, 0, 1).at(-1).vars.sum === 8 },
    traceState({
      id: 'eul-trace-1', trace: (i) => traceEulerTour(i.n, i.edges, i.values, i.root, i.q), input: EUL_SAMPLE, rng,
      randomInput: (r) => { const n = randInt(r, 5, 8); return { n, edges: randTree(r, n), values: Array.from({ length: n }, () => randInt(r, 0, 9)), root: 0, q: randInt(r, 0, n - 1) }; },
      pick: (s) => s.find((x) => x.line === 'query'), select: (s) => [s.vars.tin, s.vars.tout],
      prompt: (i) => `Tree on 0–${i.n - 1} with edges ${ulabel(i.edges)}, rooted at ${i.root}; DFS visits children in increasing order, starting the timer at 0. Type tin and tout of vertex ${i.q}.`,
      explanation: (i) => { const v = traceEulerTour(i.n, i.edges, i.values, i.root, i.q).at(-1).vars; return `tin = ${v.tin[i.q]}, tout = ${v.tout[i.q]}.`; },
      hint: 'tout = tin + (subtree size − 1).',
    }),
    predictNext({
      id: 'eul-next-1', trace: (i) => traceEulerTour(i.n, i.edges, i.values, i.root, i.q), input: EUL_SAMPLE, rng,
      randomInput: (r) => { const n = randInt(r, 6, 9); return { n, edges: randTree(r, n), values: Array.from({ length: n }, () => randInt(r, 0, 9)), root: 0, q: 0 }; },
      inputLabel: (i) => `tree edges ${ulabel(i.edges)}, root ${i.root}`,
      pickIndex: after(['exit'], 2),
      misconceptions: eulerMisconceptions,
    }),
    { id: 'eul-err-1', type: 'find-error', prompt: 'Subtree sums include a vertex outside the subtree. Which line is wrong?', code: `def dfs(u, p):
    tin[u] = len(flat); flat.append(val[u])
    for v in adj[u]:
        if v != p: dfs(v, u)
    tout[u] = len(flat)`, options: ['tin[u] = len(flat); flat.append(val[u])', 'for v in adj[u]:', 'if v != p: dfs(v, u)', 'tout[u] = len(flat)  (should be len(flat) − 1)'], answer: 3, explanation: 'len(flat) is the NEXT free position, which belongs to another vertex.', hint: 'Last used position.' },
  ],
};
// ── Randomized quickselect ──────────────────────────────────────────────────
const QS_SAMPLE = { arr: [9, 3, 7, 1, 8, 2, 6, 5, 4], k: 4, seed: 7 };
function qsMisconceptions({ next, steps }) {
  if (next.line !== 'partition') return [];
  const { store, side } = next.vars;
  const out = [];
  const k = Number(next.message.match(/Index (\d+) is/)?.[1]);
  if (side !== 'here') out.push(next.message.replace(`is to the ${side}`, `is to the ${side === 'left' ? 'right' : 'left'}`));   // keeps the wrong side
  const s2 = store + 1;
  const side2 = k === s2 ? null : k < s2 ? 'left' : 'right';
  if (side2 && Number.isFinite(k)) out.push(next.message.replace(/(\d+) smaller elements? go left; the pivot lands at index \d+\. .*$/, (m, c) => `${Number(c) + 1} smaller element${Number(c) + 1 === 1 ? '' : 's'} go left; the pivot lands at index ${s2}. Index ${k} is to the ${side2}: keep only that side.`));   // counts the pivot as smaller
  return realWording(steps, out, next);
}

export const randomized = {
  topicId: 'advanced-techniques',
  subtopicId: 'randomized',
  title: 'Randomized Algorithms: Quickselect (Las Vegas)',
  summary: 'Find the k-th smallest element by partitioning around a random pivot and recursing into one side. The answer is always correct; only the running time is random — expected O(n).',
  content: {
    introduction: `**Randomized algorithms** use random choices to be simple and fast on **every** input in expectation, instead of being fast only on "nice" inputs.

Two kinds:

- **Las Vegas:** always correct; the **running time** is random (randomized quicksort, quickselect, treaps).
- **Monte Carlo:** always fast; the **answer** may be wrong with small probability (Miller–Rabin primality, Karger’s min cut, Bloom filters).

**Quickselect** finds the element that would be at index k after sorting:

1. pick a **random pivot** in the current range and partition: smaller elements to the left, the pivot at its final index p;
2. if p = k, done; if k < p recurse **left only**, else **right only**.

Unlike quicksort it recurses into **one** side, so expected work is n + n/2 + n/4 + … = **O(n)**. A fixed pivot rule (e.g. always the last element) is O(n²) on sorted input; with random pivots no input is bad on average — an adversary cannot predict the coin flips. (The lesson uses a seeded generator so the steps can be replayed.)`,
    motivation: 'Randomization is a key design tool: it defeats worst-case inputs, simplifies data structures (treaps, skip lists, hashing) and gives fast approximate answers. Quickselect is the classic O(n) selection algorithm used for medians and percentiles.',
    realWorld: ['Medians and percentiles (std::nth_element)', 'Randomized quicksort in standard libraries', 'Hashing with random seeds (defeats collision attacks)', 'Monte Carlo simulations and primality testing', 'Load balancing by random choice'],
    concepts: ['Las Vegas vs Monte Carlo', 'Random pivot', 'Partitioning (Lomuto)', 'Recurse into one side only', 'Expected O(n), worst O(n²)', 'No bad inputs, only unlucky coin flips'],
    howItWorks: ['Range [lo, hi] starts as the whole array.', 'Pick a random index in [lo, hi] as pivot; partition so smaller elements come first; the pivot lands at index p.', 'If p = k return it; if k < p set hi = p − 1, else lo = p + 1.', 'Repeat until found.'],
    complexity: {
      rows: [
        { label: 'Expected time', value: 'O(n)', note: 'n + n/2 + n/4 + … on average.' },
        { label: 'Worst case', value: 'O(n²)', note: 'Extremely unlucky pivots; comparisons ≤ n(n − 1)/2 (checked by the complexity strip).' },
        { label: 'Deterministic alternative', value: 'O(n) worst', note: 'Median of medians (larger constants).' },
        { label: 'Space', value: 'O(1) extra', note: 'In place.' },
      ],
      properties: ['Always returns the correct element for any seed (tested on 400 random arrays)'],
    },
    advantages: ['Linear expected time', 'Simple and in place', 'No input is systematically bad'],
    limitations: ['Rare slow runs are possible', 'Needs a good random source', 'Reorders the array'],
    mistakes: [
      { mistake: 'Recursing into both sides.', fix: 'That is quicksort; quickselect needs only the side containing k.' },
      { mistake: 'Using a fixed pivot position.', fix: 'Sorted or adversarial input then gives quadratic time; pick at random.' },
      { mistake: 'Mixing up Las Vegas and Monte Carlo.', fix: 'Quickselect’s answer is always right; only its speed varies.' },
    ],
  },
  visual: {
    fields: [listField('arr', 'Array', { minLength: 1, maxLength: 12, min: -20, max: 50 }), intField('k', 'k (0-based rank)', { min: 0, max: 11 }), intField('seed', 'Random seed', { min: 1, max: 999 })],
    defaults: QS_SAMPLE,
    presets: [
      { label: 'Median of nine values', input: QS_SAMPLE },
      { label: 'Same array, another seed', input: { ...QS_SAMPLE, seed: 42 } },
      { label: 'Sorted input is not a problem', input: { arr: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], k: 0, seed: 3 } },
    ],
    random: () => ({ arr: Array.from({ length: 10 }, () => Math.floor(Math.random() * 40)), k: Math.floor(Math.random() * 10), seed: 1 + Math.floor(Math.random() * 999) }),
    validate: ({ arr, k }) => (k >= arr.length ? `k must be below ${arr.length}.` : null),
    trace: ({ arr, k, seed }) => traceQuickselect(arr, k, seed),
    View: ArrayView,
    legend: [{ mark: 'compare', label: 'Random pivot' }, { mark: 'found', label: 'Pivot’s final place / answer' }],
  },
  code: {
    pseudo: `lo ← 0; hi ← n − 1                                    //@init
loop: p ← random index in [lo, hi]                    //@pivot
      partition around a[p]; pivot lands at s           //@partition
      if s = k: return a[s]; else keep the side with k
return a[lo]                                          //@found
                                                      //@done`,
    python: `import random


def quickselect(a, k, rng):
    a = list(a)
    lo, hi = 0, len(a) - 1                             #@init
    while lo < hi:
        p = rng.randint(lo, hi)                        #@pivot
        a[p], a[hi] = a[hi], a[p]
        s = lo
        for i in range(lo, hi):
            if a[i] < a[hi]:
                a[i], a[s] = a[s], a[i]
                s += 1
        a[s], a[hi] = a[hi], a[s]                      #@partition
        if s == k:
            return a[s]
        if k < s:
            hi = s - 1
        else:
            lo = s + 1
    return a[lo]                                       #@found


rng = random.Random(7)
print(quickselect([9, 3, 7, 1, 8, 2, 6, 5, 4], 4, rng), sorted([9, 3, 7, 1, 8, 2, 6, 5, 4])[4])   #@done`,
    cpp: `#include <algorithm>
#include <iostream>
#include <random>
#include <vector>
using namespace std;

int quickselect(vector<int> a, int k, mt19937& rng) {
    int lo = 0, hi = a.size() - 1;                                     //@init
    while (lo < hi) {
        int p = uniform_int_distribution<int>(lo, hi)(rng);            //@pivot
        swap(a[p], a[hi]);
        int s = lo;
        for (int i = lo; i < hi; i++) if (a[i] < a[hi]) swap(a[i], a[s++]);
        swap(a[s], a[hi]);                                             //@partition
        if (s == k) return a[s];
        if (k < s) hi = s - 1; else lo = s + 1;
    }
    return a[lo];                                                      //@found
}

int main() {
    mt19937 rng(7);
    vector<int> a = {9, 3, 7, 1, 8, 2, 6, 5, 4};
    vector<int> s = a; sort(s.begin(), s.end());
    cout << quickselect(a, 4, rng) << " " << s[4] << endl;             //@done
}`,
    java: `import java.util.*;

public class Quickselect {
    static int quickselect(int[] a0, int k, Random rng) {
        int[] a = a0.clone();
        int lo = 0, hi = a.length - 1;                                       //@init
        while (lo < hi) {
            int p = lo + rng.nextInt(hi - lo + 1);                           //@pivot
            int t = a[p]; a[p] = a[hi]; a[hi] = t;
            int s = lo;
            for (int i = lo; i < hi; i++) if (a[i] < a[hi]) { t = a[i]; a[i] = a[s]; a[s] = t; s++; }
            t = a[s]; a[s] = a[hi]; a[hi] = t;                               //@partition
            if (s == k) return a[s];
            if (k < s) hi = s - 1; else lo = s + 1;
        }
        return a[lo];                                                        //@found
    }

    public static void main(String[] args) {
        int[] a = {9, 3, 7, 1, 8, 2, 6, 5, 4};
        int[] s = a.clone(); Arrays.sort(s);
        System.out.println(quickselect(a, 4, new Random(7)) + " " + s[4]);   //@done
    }
}`,
  },
  lineNotes: {
    init: 'Search the whole array.',
    pivot: 'A random pivot makes every input behave like an average input.',
    partition: 'The pivot reaches its final sorted position; k lies on one side.',
    found: 'The range shrank to the answer.',
    done: 'Correct for every random choice (Las Vegas).',
  },
  predict: { misconceptions: qsMisconceptions },
  practice: (rng) => [
    { id: 'rnd-mcq-1', type: 'mcq', prompt: 'Quickselect with random pivots is a…', options: ['Monte Carlo algorithm: fast, sometimes wrong', 'Las Vegas algorithm: always correct, random running time', 'Deterministic algorithm', 'Approximation algorithm'], answer: 1, explanation: 'Randomness only affects the time.', hint: 'Can the answer be wrong?' },
    { id: 'rnd-mcq-2', type: 'mcq', prompt: 'Why is quickselect expected O(n) while quicksort is O(n log n)?', options: ['It uses a better pivot', 'It recurses into only one side: n + n/2 + n/4 + … = O(n)', 'It does not partition', 'It sorts first'], answer: 1, explanation: 'Geometric series instead of a full recursion tree.', hint: 'How many sides are recursed into?' },
    { id: 'rnd-mcq-3', type: 'mcq', prompt: 'Which algorithm is Monte Carlo?', options: ['Randomized quicksort', 'Quickselect', 'Miller–Rabin primality test', 'Treap insertion'], answer: 2, explanation: 'It may declare a composite number "probably prime" with small probability.', hint: 'Which can give a wrong answer?' },
    traceState({
      id: 'rnd-trace-1', trace: (i) => traceQuickselect(i.arr, i.k, i.seed), input: QS_SAMPLE, rng,
      randomInput: (r) => { const n = randInt(r, 6, 10); return { arr: Array.from({ length: n }, () => randInt(r, 0, 40)), k: randInt(r, 0, n - 1), seed: randInt(r, 1, 999) }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.value],
      prompt: (i) => `Randomized quickselect on [${i.arr.join(', ')}] with k = ${i.k} (0-based). Whatever pivots it picks, which value does it return?`,
      explanation: (i) => `${traceQuickselect(i.arr, i.k, i.seed).at(-1).vars.value}: the element at index ${i.k} of the sorted array — independent of the random choices.`,
      hint: 'Las Vegas: the answer does not depend on the coin flips.',
    }),
    predictNext({
      id: 'rnd-next-1', trace: (i) => traceQuickselect(i.arr, i.k, i.seed), input: QS_SAMPLE, rng,
      randomInput: (r) => ({ arr: Array.from({ length: 11 }, () => randInt(r, 0, 40)), k: randInt(r, 0, 10), seed: randInt(r, 1, 999) }),
      inputLabel: (i) => `array [${i.arr.join(', ')}], k = ${i.k}, seed ${i.seed}`,
      pickIndex: after(['partition'], 1),
      misconceptions: qsMisconceptions,
    }),
    { id: 'rnd-err-1', type: 'find-error', prompt: 'This quickselect is O(n²) on sorted input. Which line causes it?', code: `while lo < hi:
    p = hi                     # pivot index
    s = partition(a, lo, hi, p)
    ...`, options: ['while lo < hi:', 'p = hi  (fixed pivot position)', 's = partition(a, lo, hi, p)', '...'], answer: 1, explanation: 'On sorted input the last element is always the maximum: each round removes one element. Choose p at random.', hint: 'Where does randomness come in?' },
  ],
};

export default [mosAlgorithm, sqrtDecomposition, centroidDecomposition, eulerTour, randomized];
