import { traceFenwick, traceSegmentTree } from '../algorithms/rangeTrees';
import ArrayView from '../engine/views/ArrayView';
import { BstView } from '../engine/views/StructureViews';
import { intField, listField, selectField } from '../engine/fields';
import { messageShape, pickOne, predictNext, randInt, traceState } from '../practice/generators';

const lowbit = (i) => i & -i;
const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const randomArray = (r, n = 8) => Array.from({ length: n }, () => randInt(r, 1, 9));

// ── Fenwick tree ────────────────────────────────────────────────────────────
function fenwickMisconceptions({ next, input, steps }) {
  const out = [];
  const n = input.values.length;
  if (next.line === 'build' || next.line === 'update') {
    const { i, delta } = next.vars;
    const down = []; for (let k = i; k > 0; k -= lowbit(k)) down.push(k);
    if (down.join() !== next.vars.path.join()) {
      const why = next.message.split(': add')[0];
      out.push(`${why}: add ${delta} to tree[${down.join('], tree[')}] (i += i & −i: ${down.join(' → ')}).`);   // walks the query direction
    }
  }
  if (next.line === 'query' && next.vars.path.length) {
    const { i } = next.vars;
    const tree = next.state.array;   // tree[k] at index k (index 0 unused)
    const up = []; for (let k = i; k <= n; k += lowbit(k)) up.push(k);
    if (up.join() !== next.vars.path.join()) {
      const label = next.message.split(': prefix(')[0];
      const sum = up.reduce((t, k) => t + tree[k], 0);
      out.push(`${label}: prefix(${i}) = tree[${up.join('] + tree[')}] = ${up.map((k) => tree[k]).join(' + ')} = ${sum} (i −= i & −i: ${up.join(' → ')}).`);   // walks the update direction
    }
  }
  const shapes = new Set((steps ?? []).map((x) => messageShape(x.message)));
  return out.filter((m) => m !== next.message && (!steps || shapes.has(messageShape(m))));   // only wordings a real step of this trace uses
}

export const fenwick = {
  topicId: 'advanced-trees',
  subtopicId: 'fenwick-tree',
  title: 'Fenwick Tree (Binary Indexed Tree)',
  summary: 'Prefix sums that can also be updated: both operations in O(log n), using the lowest set bit of each index to decide which range a cell stores.',
  content: {
    introduction: `A plain **prefix-sum array** answers range sums in O(1) but needs O(n) to update one element. A **Fenwick tree** (binary indexed tree, BIT) balances both at **O(log n)** with an array of the same size and a few lines of code.

Indices are **1-based**. Cell **tree[i]** stores the sum of the **lowbit(i)** elements ending at i, where **lowbit(i) = i & −i** is the value of i’s lowest set bit: tree[6] (110₂) covers a[5…6], tree[8] covers a[1…8].

- **prefix(i)**: add tree[i], then jump **i −= lowbit(i)**, until i = 0 — at most log₂ n jumps, each removing a bit.
- **update(i, Δ)**: add Δ to tree[i], then jump **i += lowbit(i)** — every cell whose range contains i.
- **range sum(l, r)** = prefix(r) − prefix(l − 1).`,
    motivation: 'Running totals that change — leaderboards, frequency tables, inversion counting, order statistics — need both fast updates and fast prefix queries. The Fenwick tree is the shortest data structure that does both.',
    realWorld: ['Live leaderboards and ranking (how many scores are below x?)', 'Counting inversions in an array', 'Cumulative frequency tables in arithmetic coding', '2-D versions for image and grid sums', 'Competitive programming staple'],
    concepts: ['1-based indexing', 'lowbit(i) = i & −i', 'Implicit tree of ranges', 'Prefix query: i −= lowbit(i)', 'Point update: i += lowbit(i)', 'Range sum = prefix(r) − prefix(l − 1)'],
    howItWorks: ['tree[i] = sum of a[i − lowbit(i) + 1 … i].', 'Build by calling update(i, a[i]) for every i (or in O(n) with a smarter pass).', 'Query a prefix by walking down: i −= i & −i.', 'Update by walking up: i += i & −i.'],
    complexity: {
      rows: [
        { label: 'Prefix / range query', value: 'O(log n)', note: 'One jump per set bit of i.' },
        { label: 'Point update', value: 'O(log n)', note: 'At most ⌊log₂ n⌋ + 1 cells change.' },
        { label: 'Build', value: 'O(n log n) (O(n) possible)', note: 'n updates.' },
        { label: 'Space', value: 'O(n)', note: 'One array.' },
      ],
      properties: ['Invertible operations only (sums, XOR)', 'Very small constant factor', '1-based'],
    },
    advantages: ['Tiny code, fast in practice', 'O(log n) query and update', 'Same memory as the input'],
    limitations: ['Range minimum/maximum is not directly supported (needs an invertible operation)', 'Range updates need a second tree', 'Index 0 cannot be used (lowbit(0) = 0 loops forever)'],
    mistakes: [
      { mistake: 'Using 0-based indices.', fix: 'lowbit(0) = 0, so the loop never moves. Shift indices by one.' },
      { mistake: 'Walking the wrong way (i += lowbit in a query).', fix: 'Queries go DOWN (i −= lowbit), updates go UP (i += lowbit).' },
      { mistake: 'Computing range(l, r) as prefix(r) − prefix(l).', fix: 'That drops a[l]; use prefix(l − 1).' },
    ],
  },
  visual: {
    fields: [listField('values', 'Array a[1…n]', { minLength: 1, maxLength: 8, min: -9, max: 99 }), selectField('op', 'Then', [{ value: 'prefix', label: 'prefix sum a[1…x]' }, { value: 'range', label: 'range sum a[x…y]' }, { value: 'update', label: 'update a[x] += y' }]), intField('x', 'x', { min: 1, max: 8 }), intField('y', 'y', { min: -99, max: 99 })],
    defaults: { values: [3, 2, -1, 6, 5, 4, -3, 3], op: 'range', x: 3, y: 7 },
    presets: [
      { label: 'Range sum a[3…7]', input: { values: [3, 2, -1, 6, 5, 4, -3, 3], op: 'range', x: 3, y: 7 } },
      { label: 'Prefix sum a[1…7] (three jumps)', input: { values: [3, 2, -1, 6, 5, 4, -3, 3], op: 'prefix', x: 7, y: 0 } },
      { label: 'Update a[3] += 10 (walks up)', input: { values: [3, 2, -1, 6, 5, 4, -3, 3], op: 'update', x: 3, y: 10 } },
    ],
    random: () => ({ values: randomArray(Math.random), op: 'range', x: 2, y: 6 }),
    validate: ({ values, op, x, y }) => (x > values.length ? `x must be between 1 and ${values.length}.` : op === 'range' && (y < x || y > values.length) ? `For a range, x ≤ y ≤ ${values.length}.` : null),
    trace: ({ values, op, x, y }) => traceFenwick(values, op, x, y),
    View: ArrayView,
    legend: [{ mark: 'active', label: 'Cell updated' }, { mark: 'found', label: 'Cell added to the answer' }],
  },
  code: {
    pseudo: `tree[1…n] ← 0                                       //@init
for i ← 1 to n do update(i, a[i])                    //@build
function update(i, Δ): while i ≤ n: tree[i] += Δ; i += i & −i   //@update
function prefix(i): s ← 0; while i > 0: s += tree[i]; i −= i & −i; return s   //@query
range(l, r) = prefix(r) − prefix(l − 1)              //@combine
                                                     //@done`,
    python: `class Fenwick:
    def __init__(self, values):
        self.n = len(values)
        self.tree = [0] * (self.n + 1)                 #@init
        for i, v in enumerate(values, start=1):
            self.update(i, v)                          #@build

    def update(self, i, delta):
        while i <= self.n:
            self.tree[i] += delta                      #@update
            i += i & -i

    def prefix(self, i):
        s = 0
        while i > 0:
            s += self.tree[i]                          #@query
            i -= i & -i
        return s

    def range_sum(self, l, r):
        return self.prefix(r) - self.prefix(l - 1)     #@combine


f = Fenwick([3, 2, -1, 6, 5, 4, -3, 3])
before = f.range_sum(3, 7)
f.update(3, 10)
print(before, f.range_sum(3, 7))                       #@done`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

struct Fenwick {
    int n; vector<long long> tree;
    Fenwick(const vector<int>& a) : n(a.size()), tree(a.size() + 1, 0) {   //@init
        for (int i = 1; i <= n; i++) update(i, a[i - 1]);                  //@build
    }
    void update(int i, long long d) { for (; i <= n; i += i & -i) tree[i] += d; }   //@update
    long long prefix(int i) const { long long s = 0; for (; i > 0; i -= i & -i) s += tree[i]; return s; }   //@query
    long long rangeSum(int l, int r) const { return prefix(r) - prefix(l - 1); }   //@combine
};

int main() {
    Fenwick f({3, 2, -1, 6, 5, 4, -3, 3});
    long long before = f.rangeSum(3, 7);
    f.update(3, 10);
    cout << before << " " << f.rangeSum(3, 7) << endl;                      //@done
}`,
    java: `public class Fenwick {
    final int n; final long[] tree;

    Fenwick(int[] a) {
        n = a.length; tree = new long[n + 1];                                //@init
        for (int i = 1; i <= n; i++) update(i, a[i - 1]);                    //@build
    }

    void update(int i, long d) { for (; i <= n; i += i & -i) tree[i] += d; }   //@update
    long prefix(int i) { long s = 0; for (; i > 0; i -= i & -i) s += tree[i]; return s; }   //@query
    long rangeSum(int l, int r) { return prefix(r) - prefix(l - 1); }       //@combine

    public static void main(String[] args) {
        Fenwick f = new Fenwick(new int[] {3, 2, -1, 6, 5, 4, -3, 3});
        long before = f.rangeSum(3, 7);
        f.update(3, 10);
        System.out.println(before + " " + f.rangeSum(3, 7));                 //@done
    }
}`,
  },
  lineNotes: {
    init: 'All cells start at 0.',
    build: 'Each element is added to every cell whose range contains it.',
    update: 'Walk up: i += i & −i reaches every cell covering position i.',
    query: 'Walk down: i −= i & −i peels off one covered range at a time.',
    combine: 'A range is the difference of two prefixes.',
    done: 'Queries and updates both touched O(log n) cells.',
  },
  predict: { misconceptions: fenwickMisconceptions },
  practice: (rng) => [
    { id: 'fw2-mcq-1', type: 'mcq', prompt: 'Which elements does tree[12] (1100₂) cover?', options: ['a[12]', 'a[9…12]', 'a[1…12]', 'a[8…12]'], answer: 1, explanation: 'lowbit(12) = 4, so tree[12] covers 4 elements ending at 12: a[9…12].', hint: 'Lowest set bit of 12.' },
    { id: 'fw2-mcq-2', type: 'mcq', prompt: 'Which cells does prefix(7) read?', options: ['7, 6, 4', '7, 8', '1 … 7', '4, 6, 7, 8'], answer: 0, explanation: '7 → 7 − 1 = 6 → 6 − 2 = 4 → 4 − 4 = 0.', hint: 'i −= i & −i.' },
    { id: 'fw2-mcq-3', type: 'mcq', prompt: 'Why can a Fenwick tree not use index 0?', options: ['It wastes memory', 'lowbit(0) = 0, so the loops would never move', 'Index 0 is reserved for the length', 'It can — 0-based works the same'], answer: 1, explanation: '0 & −0 = 0: i += 0 or i −= 0 loops forever.', hint: 'Compute 0 & −0.' },
    traceState({
      id: 'fw2-trace-1', trace: (i) => traceFenwick(i.values, 'prefix', i.x), input: { values: [3, 2, -1, 6, 5, 4, -3, 3], x: 7 }, rng,
      randomInput: (r) => { const n = randInt(r, 4, 8); return { values: randomArray(r, n), x: randInt(r, 2, n) }; },
      pick: (s) => s.findLast((x) => x.line === 'query'), select: (s) => s.vars.path,
      prompt: (i) => `Array of length ${i.values.length}. Which tree indices does prefix(${i.x}) read, in order?`,
      explanation: (i) => { const p = []; for (let k = i.x; k > 0; k -= lowbit(k)) p.push(k); return `${p.join(' → ')} (i −= i & −i).`; },
      hint: 'Repeatedly subtract the lowest set bit.',
    }),
    predictNext({
      id: 'fw2-next-1', trace: (i) => traceFenwick(i.values, 'update', i.x, i.y), input: { values: [3, 2, -1, 6, 5, 4, -3, 3], x: 3, y: 10 }, rng,
      randomInput: (r) => ({ values: randomArray(r), x: randInt(r, 1, 7), y: randInt(r, 1, 9) }),
      inputLabel: (i) => `array [${i.values.join(', ')}] (1-based), then a[${i.x}] += ${i.y}`,
      pickIndex: after(['build', 'update'], 2),
      misconceptions: fenwickMisconceptions,
    }),
    { id: 'fw2-err-1', type: 'find-error', prompt: 'This Fenwick query returns wrong prefix sums. Which line is wrong?', code: `def prefix(self, i):
    s = 0
    while i <= self.n:
        s += self.tree[i]
        i += i & -i
    return s`, options: ['s = 0', 'while i <= self.n:  …  i += i & -i', 's += self.tree[i]', 'return s'], answer: 1, explanation: 'That is the update walk. A prefix query walks down: while i > 0: … i -= i & -i.', hint: 'Which direction does a query go?' },
  ],
};

// ── Segment tree ────────────────────────────────────────────────────────────
function segMisconceptions({ next, input }) {
  const { l, r, sum } = next.vars;
  const out = [];
  const [x, y] = [input.x, input.y];
  if (next.line === 'inside') out.push(`[${l}..${r}] overlaps [${x}..${y}] partly: ask both children.`);   // goes deeper than needed
  if (next.line === 'split' || next.line === 'outside') out.push(`[${l}..${r}] lies completely inside [${x}..${y}]: use its stored sum ${sum ?? '?'} without going deeper.`);
  return out.filter((m) => !m.includes('?'));
}

export const segmentTree = {
  topicId: 'advanced-trees',
  subtopicId: 'segment-tree',
  title: 'Segment Tree (Range Sum Queries)',
  summary: 'A binary tree of ranges: each node stores the sum of its range, so any range sum and any point update take O(log n).',
  content: {
    introduction: `A **segment tree** stores an array as a binary tree of **ranges**. The root covers [0..n−1]; each node’s two children split its range in half; leaves are single elements. Every node stores an aggregate of its range — here the **sum** (it could be min, max, gcd, …).

**Query sum(x..y)**: starting at the root, a node is

- **outside** the query range → contributes 0, stop;
- **completely inside** → contributes its stored sum, stop (no need to look deeper);
- **partly overlapping** → ask both children.

At most about 4 nodes per level are visited, so a query is **O(log n)**.

**Update a[i] = v**: change the leaf, then recompute each ancestor from its two children on the way back up — **O(log n)** nodes.

Unlike a Fenwick tree it works for **any associative operation** (min, max, gcd), and with **lazy propagation** it also supports range updates.`,
    motivation: 'Segment trees answer "what is the sum / min / max of this range?" on data that keeps changing — the core of many competitive-programming problems, interval scheduling, and database/graphics range queries.',
    realWorld: ['Range minimum/maximum queries on changing data', 'Interval scheduling and booking systems', 'Computational geometry (sweep lines, rectangle union)', 'Game development (spatial ranges)', 'Competitive programming staple'],
    concepts: ['Recursive range splitting (mid = (l + r) / 2)', 'Node = aggregate of its range', 'Inside / outside / partial overlap', 'O(log n) query and update', 'Array storage (node k has children 2k+1, 2k+2)', 'Lazy propagation (range updates)'],
    howItWorks: ['Build: leaves hold the array values; every internal node = left child + right child.', 'Query: return the stored sum for nodes fully inside, 0 for nodes outside, and recurse for partial overlaps.', 'Update: change one leaf and recompute its ancestors.'],
    complexity: {
      rows: [
        { label: 'Build', value: 'O(n)', note: 'About 2n nodes, each computed once.' },
        { label: 'Range query', value: 'O(log n)', note: 'At most ~4 nodes per level.' },
        { label: 'Point update', value: 'O(log n)', note: 'One root-to-leaf path.' },
        { label: 'Space', value: 'O(n)', note: 'Up to 4n array slots.' },
      ],
      properties: ['Any associative operation', 'Supports range updates with lazy propagation', 'Larger constant than a Fenwick tree'],
    },
    advantages: ['General: sum, min, max, gcd, …', 'O(log n) queries and updates', 'Extensible (lazy propagation, persistence)'],
    limitations: ['More code and memory than a Fenwick tree', 'Recursion overhead', 'Off-by-one errors in the range logic are common'],
    mistakes: [
      { mistake: 'Recursing into nodes that are completely inside the query.', fix: 'Use the stored sum: that is what makes it O(log n).' },
      { mistake: 'Forgetting to recompute ancestors after an update.', fix: 'Every node on the leaf-to-root path must be rebuilt from its children.' },
      { mistake: 'Allocating only 2n slots for an array-based tree.', fix: 'For arbitrary n use 4n slots.' },
    ],
  },
  visual: {
    fields: [listField('values', 'Array a[0…n−1]', { minLength: 2, maxLength: 8, min: -9, max: 99 }), selectField('op', 'Then', [{ value: 'query', label: 'sum of a[x..y]' }, { value: 'update', label: 'set a[x] = y' }]), intField('x', 'x', { min: 0, max: 7 }), intField('y', 'y', { min: -99, max: 99 })],
    defaults: { values: [5, 8, 6, 3, 2, 7, 2, 6], op: 'query', x: 2, y: 6 },
    presets: [
      { label: 'Sum of a[2..6]', input: { values: [5, 8, 6, 3, 2, 7, 2, 6], op: 'query', x: 2, y: 6 } },
      { label: 'Whole array: the root alone', input: { values: [5, 8, 6, 3, 2, 7, 2, 6], op: 'query', x: 0, y: 7 } },
      { label: 'Update a[4] = 10', input: { values: [5, 8, 6, 3, 2, 7, 2, 6], op: 'update', x: 4, y: 10 } },
      { label: 'Odd length (6 elements)', input: { values: [1, 3, 5, 7, 9, 11], op: 'query', x: 1, y: 3 } },
    ],
    random: () => ({ values: randomArray(Math.random), op: 'query', x: 1, y: 5 }),
    validate: ({ values, op, x, y }) => (x >= values.length ? `x must be between 0 and ${values.length - 1}.` : op === 'query' && (y < x || y >= values.length) ? `For a query, x ≤ y ≤ ${values.length - 1}.` : null),
    trace: ({ values, op, x, y }) => traceSegmentTree(values, op, x, y),
    View: BstView,
    legend: [{ mark: 'found', label: 'Fully inside: stored sum used' }, { mark: 'compare', label: 'Partial overlap: split' }, { mark: 'eliminated', label: 'Outside: ignored' }, { mark: 'active', label: 'Recomputed by the update' }],
  },
  code: {
    pseudo: `build(node, l, r): leaf = a[l], else sum of the two halves   //@build
query(node, l, r, x, y):
  if r < x or l > y then return 0                     //@outside
  if x ≤ l and r ≤ y then return sum[node]            //@inside
  return query(left half) + query(right half)         //@split
update(node, l, r, i, v):
  if l = r then sum[node] ← v                         //@update-leaf
  else update the half containing i; sum[node] ← left + right   //@update-combine
                                                      //@done`,
    python: `class SegmentTree:
    def __init__(self, a):
        self.n = len(a)
        self.t = [0] * (4 * self.n)
        self._build(a, 1, 0, self.n - 1)

    def _build(self, a, k, l, r):
        if l == r:
            self.t[k] = a[l]
            return
        m = (l + r) // 2
        self._build(a, 2 * k, l, m)
        self._build(a, 2 * k + 1, m + 1, r)
        self.t[k] = self.t[2 * k] + self.t[2 * k + 1]  #@build

    def query(self, x, y, k=1, l=0, r=None):
        r = self.n - 1 if r is None else r
        if r < x or l > y:
            return 0                                   #@outside
        if x <= l and r <= y:
            return self.t[k]                           #@inside
        m = (l + r) // 2
        return self.query(x, y, 2 * k, l, m) + self.query(x, y, 2 * k + 1, m + 1, r)   #@split

    def update(self, i, v, k=1, l=0, r=None):
        r = self.n - 1 if r is None else r
        if l == r:
            self.t[k] = v                              #@update-leaf
            return
        m = (l + r) // 2
        if i <= m:
            self.update(i, v, 2 * k, l, m)
        else:
            self.update(i, v, 2 * k + 1, m + 1, r)
        self.t[k] = self.t[2 * k] + self.t[2 * k + 1]  #@update-combine


st = SegmentTree([5, 8, 6, 3, 2, 7, 2, 6])
before = st.query(2, 6)
st.update(4, 10)
print(before, st.query(2, 6))                          #@done`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

struct SegmentTree {
    int n; vector<long long> t;
    SegmentTree(const vector<int>& a) : n(a.size()), t(4 * a.size(), 0) { build(a, 1, 0, n - 1); }
    void build(const vector<int>& a, int k, int l, int r) {
        if (l == r) { t[k] = a[l]; return; }
        int m = (l + r) / 2;
        build(a, 2 * k, l, m); build(a, 2 * k + 1, m + 1, r);
        t[k] = t[2 * k] + t[2 * k + 1];                                   //@build
    }
    long long query(int x, int y, int k, int l, int r) const {
        if (r < x || l > y) return 0;                                     //@outside
        if (x <= l && r <= y) return t[k];                                //@inside
        int m = (l + r) / 2;
        return query(x, y, 2 * k, l, m) + query(x, y, 2 * k + 1, m + 1, r);   //@split
    }
    void update(int i, int v, int k, int l, int r) {
        if (l == r) { t[k] = v; return; }                                 //@update-leaf
        int m = (l + r) / 2;
        if (i <= m) update(i, v, 2 * k, l, m); else update(i, v, 2 * k + 1, m + 1, r);
        t[k] = t[2 * k] + t[2 * k + 1];                                   //@update-combine
    }
};

int main() {
    SegmentTree st({5, 8, 6, 3, 2, 7, 2, 6});
    long long before = st.query(2, 6, 1, 0, 7);
    st.update(4, 10, 1, 0, 7);
    cout << before << " " << st.query(2, 6, 1, 0, 7) << endl;              //@done
}`,
    java: `public class SegmentTree {
    final int n; final long[] t;

    SegmentTree(int[] a) { n = a.length; t = new long[4 * n]; build(a, 1, 0, n - 1); }

    void build(int[] a, int k, int l, int r) {
        if (l == r) { t[k] = a[l]; return; }
        int m = (l + r) / 2;
        build(a, 2 * k, l, m); build(a, 2 * k + 1, m + 1, r);
        t[k] = t[2 * k] + t[2 * k + 1];                                       //@build
    }

    long query(int x, int y, int k, int l, int r) {
        if (r < x || l > y) return 0;                                         //@outside
        if (x <= l && r <= y) return t[k];                                    //@inside
        int m = (l + r) / 2;
        return query(x, y, 2 * k, l, m) + query(x, y, 2 * k + 1, m + 1, r);   //@split
    }

    void update(int i, int v, int k, int l, int r) {
        if (l == r) { t[k] = v; return; }                                     //@update-leaf
        int m = (l + r) / 2;
        if (i <= m) update(i, v, 2 * k, l, m); else update(i, v, 2 * k + 1, m + 1, r);
        t[k] = t[2 * k] + t[2 * k + 1];                                       //@update-combine
    }

    public static void main(String[] args) {
        SegmentTree st = new SegmentTree(new int[] {5, 8, 6, 3, 2, 7, 2, 6});
        long before = st.query(2, 6, 1, 0, 7);
        st.update(4, 10, 1, 0, 7);
        System.out.println(before + " " + st.query(2, 6, 1, 0, 7));          //@done
    }
}`,
  },
  lineNotes: {
    build: 'Every node is the sum of its two halves.',
    outside: 'No overlap with the query: contributes nothing.',
    inside: 'Fully covered: the stored sum is exactly what is needed.',
    split: 'Partial overlap: the answer comes from the two children.',
    'update-leaf': 'The changed element itself.',
    'update-combine': 'Recompute this ancestor from its children.',
    done: 'Only O(log n) nodes were visited.',
  },
  predict: { misconceptions: segMisconceptions },
  practice: (rng) => [
    { id: 'seg-mcq-1', type: 'mcq', prompt: 'A node’s range lies completely inside the query range. What does the query do?', options: ['Recurse into both children', 'Return the node’s stored sum', 'Return 0', 'Update the node'], answer: 1, explanation: 'The stored sum is exactly the contribution; going deeper would only waste time.', hint: 'Why store sums at all?' },
    { id: 'seg-mcq-2', type: 'mcq', prompt: 'Which operation can a segment tree support that a plain Fenwick tree cannot easily?', options: ['Prefix sums', 'Point updates', 'Range minimum queries', 'Range sums'], answer: 2, explanation: 'Minimum is not invertible, so prefix differences do not work; a segment tree combines min directly.', hint: 'Can you "subtract" a minimum?' },
    { id: 'seg-mcq-3', type: 'mcq', prompt: 'Sum of a[2..6] in [5, 8, 6, 3, 2, 7, 2, 6]?', options: ['18', '20', '21', '26'], answer: 1, explanation: '6 + 3 + 2 + 7 + 2 = 20.', hint: 'Run the first preset.', check: () => traceSegmentTree([5, 8, 6, 3, 2, 7, 2, 6], 'query', 2, 6).at(-1).vars.result === 20 },
    traceState({
      id: 'seg-trace-1', trace: (i) => traceSegmentTree(i.values, 'query', i.x, i.y), input: { values: [5, 8, 6, 3, 2, 7, 2, 6], x: 1, y: 5 }, rng,
      randomInput: (r) => { const x = randInt(r, 0, 4); return { values: randomArray(r), x, y: randInt(r, x + 1, 7) }; },
      pick: (s) => s.at(-1), select: (s) => [s.counters['nodes visited']],
      prompt: (i) => `Segment tree over [${i.values.join(', ')}]. How many nodes does the query sum(a[${i.x}..${i.y}]) visit (including the root)?`,
      explanation: (i) => `${traceSegmentTree(i.values, 'query', i.x, i.y).at(-1).counters['nodes visited']} nodes: partial overlaps split, inside and outside nodes stop.`,
      hint: 'Walk from the root: split on partial overlap, stop when inside or outside.',
    }),
    predictNext({
      id: 'seg-next-1', trace: (i) => traceSegmentTree(i.values, 'query', i.x, i.y), input: { values: [5, 8, 6, 3, 2, 7, 2, 6], x: 2, y: 6 }, rng,
      randomInput: (r) => { const x = randInt(r, 1, 3); return { values: randomArray(r), x, y: randInt(r, x + 2, 6) }; },
      inputLabel: (i) => `array [${i.values.join(', ')}], query sum(a[${i.x}..${i.y}])`,
      pickIndex: after(['inside', 'split', 'outside'], 2),
      misconceptions: segMisconceptions,
    }),
    { id: 'seg-err-1', type: 'find-error', prompt: 'After update(i, v) later queries still return old sums for big ranges. Which line is missing its job?', code: `def update(self, i, v, k=1, l=0, r=None):
    r = self.n - 1 if r is None else r
    if l == r:
        self.t[k] = v
        return
    m = (l + r) // 2
    if i <= m:
        self.update(i, v, 2 * k, l, m)
    else:
        self.update(i, v, 2 * k + 1, m + 1, r)`, options: ['if l == r:', 'self.t[k] = v', 'if i <= m:', 'nothing recomputes self.t[k] after the recursive call'], answer: 3, explanation: 'Each ancestor must be rebuilt: self.t[k] = self.t[2k] + self.t[2k+1].', hint: 'What should happen on the way back up?' },
  ],
};

export default [fenwick, segmentTree];
