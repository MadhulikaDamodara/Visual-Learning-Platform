import { traceHeapify, traceMinHeap } from '../algorithms/heaps';
import HeapView from '../engine/views/HeapView';
import { listField, opsField, selectField } from '../engine/fields';
import { randomDistinct } from '../engine/inputs';
import { pickOne, predictNext, randInt, shuffled, traceState } from '../practice/generators';

const unique = (steps, k) => steps.filter((s) => s.message === steps[k].message).length === 1;
const nextIs = (lines) => (steps, rng) => {
  const idx = steps.map((s, k) => (k > 0 && lines.includes(steps[k + 1]?.line) && unique(steps, k) ? k : -1)).filter((k) => k > 0);
  return idx.length ? pickOne(rng, idx) : -1;
};
const opsLabel = (ops) => ops.map((o) => (o.arg === undefined ? o.op : `${o.op} ${o.arg}`)).join(', ');
const parent = (i) => Math.floor((i - 1) / 2);
const list = (a) => `[${a.join(', ')}]`;
function randomHeapOps(rng) {
  const values = shuffled(rng, Array.from({ length: 30 }, (_, k) => k + 1));
  const ops = [];
  for (let k = 0; k < 7; k++) ops.push(k < 3 || rng() < 0.65 ? { op: 'insert', arg: values.pop() } : { op: 'extractMin' });
  return ops;
}

// ── Misconceptions shared by both heap lessons ──────────────────────────────
function siftMisconceptions(cur, next) {
  const a = cur.state.array;
  const size = cur.state.heapSize;
  const i = cur.vars.i;
  const out = [];
  if (next.line === 'sift-up' && i > 0) {
    const p = parent(i);
    const wrongP = Math.floor(i / 2) !== p && Math.floor(i / 2) < size ? Math.floor(i / 2) : null;
    out.push(a[i] < a[p] ? `${a[i]} ≥ its parent ${a[p]} (index ${p}) → the heap property holds; stop.` : `${a[i]} < its parent ${a[p]} (index ${p}) → swap them; ${a[i]} moves up to index ${p}.`); // misjudges the comparison
    if (wrongP !== null) out.push(a[i] < a[wrongP] ? `${a[i]} < its parent ${a[wrongP]} (index ${wrongP}) → swap them; ${a[i]} moves up to index ${wrongP}.` : `${a[i]} ≥ its parent ${a[wrongP]} (index ${wrongP}) → the heap property holds; stop.`); // parent = i/2 (1-based formula)
    if (p > 0) out.push(`${a[i]} reached the root (index 0) — it is the new minimum; stop.`); // jumps to the root
  } else if (next.line === 'sift-down') {
    const l = 2 * i + 1;
    const r = l + 1;
    if (l < size) {
      const kids = r < size ? `children ${a[l]} and ${a[r]}` : `only child ${a[l]}`;
      const small = r < size && a[r] < a[l] ? r : l;
      const big = small === l && r < size ? r : l;
      if (big !== small) out.push(`${a[i]} at index ${i} has ${kids}. The smaller child ${a[big]} < ${a[i]} → swap them; ${a[i]} moves down to index ${big}.`); // swaps with the larger child (max-heap thinking)
      out.push(a[small] < a[i] ? `${a[i]} at index ${i} has ${kids}. The smaller child ${a[small]} ≥ ${a[i]} → the heap property holds; stop.` : `${a[i]} at index ${i} has ${kids}. The smaller child ${a[small]} < ${a[i]} → swap them; ${a[i]} moves down to index ${small}.`);
      out.push(`${a[i]} at index ${i} has no children — stop.`);
    }
  }
  return out;
}

function minHeapMisconceptions({ cur, next }) {
  const out = siftMisconceptions(cur, next);
  const a = cur.state.array;
  if (next.line === 'extract' && a.length > 1) {
    const last = a.at(-1);
    const child = a.length > 2 ? Math.min(a[1], a[2]) : a[1];
    out.push(`extractMin: the minimum is the root, ${last}. Move the last element ${a[0]} to the root (size ${a.length - 1}) and sift it down.`); // thinks the last element is the minimum
    out.push(`extractMin: the minimum is the root, ${a[0]}. Move the last element ${child} to the root (size ${a.length - 1}) and sift it down.`); // promotes the smaller child instead of the last element
  } else if (next.line === 'insert') {
    const x = next.vars.op.split(' ')[1];
    out.push(`insert ${x}: put it at the end, index 0 (the next free leaf), then sift it up.`); // puts the new value at the root
    out.push(`insert ${x}: put it at the end, index ${a.length + 1} (the next free leaf), then sift it up.`);
  }
  return out;
}

function heapifyMisconceptions({ cur, next }) {
  const out = siftMisconceptions(cur, next);
  const a = cur.state.array;
  const n = a.length;
  if (next.line === 'heapify-node') {
    const i = next.vars.i;
    if (i + 2 < n) out.push(`Sift down from index ${i + 2} (value ${a[i + 2]}). Both subtrees below it are already heaps.`); // goes the wrong way
    if (i - 1 >= 0) out.push(`Sift down from index ${i - 1} (value ${a[i - 1]}). Both subtrees below it are already heaps.`); // skips a parent
    if (i + 1 < n) out.push(`Sift down from index ${i + 1} (value ${a[i + 1]}). Both subtrees below it are already heaps.`);
  }
  return out;
}

// ═════════════════════════════════════════════════════════════════════════════
export const minHeap = {
  topicId: 'heap',
  subtopicId: 'min-heap',
  title: 'Min-Heap and Priority Queue',
  summary: 'A complete binary tree stored in an array where every parent is ≤ its children: the minimum is always at the root.',
  content: {
    introduction: `A **min-heap** is a complete binary tree in which **every parent is ≤ its children**, so the smallest value is always at the **root**. It is stored in an array with no pointers: the children of index i are **2i + 1** and **2i + 2**, and its parent is **⌊(i − 1)/2⌋**.

- **insert(x)**: put x in the next free leaf (the end of the array) and **sift it up** while it is smaller than its parent.
- **extractMin()**: take the root, move the **last** element to the root, and **sift it down**, swapping with the **smaller** child.
- **peek()**: read the root.

This is exactly a **priority queue**: values come out smallest first, whatever order they went in.`,
    motivation: 'Whenever a program repeatedly needs "the most urgent item next" — the next event in a simulation, the closest unvisited node in Dijkstra, the next job by priority — a heap gives it in O(log n) instead of searching a whole list.',
    realWorld: ['Priority queues: Python heapq, Java PriorityQueue, C++ priority_queue', "Dijkstra's and Prim's algorithms", 'Event-driven simulation and timers', 'Operating-system schedulers', 'Top-k / k smallest items from a stream', 'Merging k sorted lists'],
    concepts: ['Heap property: parent ≤ children', 'Complete binary tree stored in an array', 'Parent and child index formulas', 'Sift up after insert, sift down after extract', 'Height ⌊log₂ n⌋ → O(log n) operations', 'Not sorted: only the root is known to be the minimum'],
    howItWorks: [
      'insert(x): append x at index n and compare it with its parent ⌊(i − 1)/2⌋; swap while it is smaller.',
      'extractMin(): save a[0], move the last element to index 0 and shrink the heap.',
      'Sift down: compare with the children 2i + 1 and 2i + 2; swap with the SMALLER child while it is smaller than the value.',
      'peek(): return a[0] without changing anything.',
    ],
    complexity: {
      rows: [
        { label: 'insert', value: 'O(log n)', note: 'At most one swap per level on the way up.' },
        { label: 'extractMin', value: 'O(log n)', note: 'At most one swap (two comparisons) per level on the way down.' },
        { label: 'peek', value: 'O(1)', note: 'The minimum is always at index 0.' },
        { label: 'Space', value: 'O(n)', note: 'Just the array.' },
      ],
      properties: ['Complete binary tree', 'Array-based (no pointers)', 'Partially ordered'],
    },
    advantages: ['O(log n) insert and extract, O(1) peek', 'Compact array storage, cache friendly', 'Simple to implement'],
    limitations: ['Searching for an arbitrary value is O(n)', 'Not sorted: iterating the array does not give sorted order', 'Changing a priority needs the element\'s index (decrease-key) to be tracked'],
    mistakes: [
      { mistake: 'Swapping with the LARGER child when sifting down a min-heap.', fix: 'Always swap with the smaller child; otherwise the smaller child ends up below a bigger parent.' },
      { mistake: 'Using parent = i/2 with 0-based indices.', fix: 'With the root at index 0 the parent is ⌊(i − 1)/2⌋ (i/2 is the 1-based formula).' },
      { mistake: 'Moving a child (instead of the last element) to the root in extractMin.', fix: 'Moving the last element keeps the tree complete; then sift it down.' },
      { mistake: 'Assuming the heap array is sorted.', fix: 'Only parent ≤ child is guaranteed. Extract repeatedly (heap sort) to get sorted order.' },
    ],
  },
  visual: {
    fields: [opsField('ops', 'Operations', { insert: 1, extractMin: 0, peek: 0 }, { maxOps: 12, min: 0, max: 99 }, 'insert x, extractMin, peek')],
    defaults: { ops: [{ op: 'insert', arg: 8 }, { op: 'insert', arg: 3 }, { op: 'insert', arg: 10 }, { op: 'insert', arg: 1 }, { op: 'insert', arg: 6 }, { op: 'peek' }, { op: 'extractMin' }, { op: 'extractMin' }] },
    presets: [
      { label: 'Insert 8, 3, 10, 1, 6 then extract twice', input: { ops: [{ op: 'insert', arg: 8 }, { op: 'insert', arg: 3 }, { op: 'insert', arg: 10 }, { op: 'insert', arg: 1 }, { op: 'insert', arg: 6 }, { op: 'peek' }, { op: 'extractMin' }, { op: 'extractMin' }] } },
      { label: 'Decreasing inserts: every value climbs to the root', input: { ops: [9, 7, 5, 3, 1].map((v) => ({ op: 'insert', arg: v })) } },
      { label: 'Priority queue: values come out sorted', input: { ops: [5, 2, 9, 1, 7].map((v) => ({ op: 'insert', arg: v })).concat(Array(5).fill({ op: 'extractMin' })) } },
      { label: 'Extract from an empty heap', input: { ops: [{ op: 'extractMin' }, { op: 'insert', arg: 4 }, { op: 'extractMin' }, { op: 'peek' }] } },
    ],
    random: () => ({ ops: randomHeapOps(Math.random) }),
    trace: ({ ops }) => traceMinHeap(ops),
    View: HeapView,
    legend: [{ mark: 'active', label: 'New / moved value' }, { mark: 'swap', label: 'Swapped' }, { mark: 'compare', label: 'Compared' }, { mark: 'found', label: 'In place' }],
  },
  code: {
    pseudo: `procedure insert(x)
  append x to a; i ← n − 1                          //@insert
  while i > 0 and a[i] < a[⌊(i − 1)/2⌋] do          //@sift-up
    swap a[i] and its parent; i ← ⌊(i − 1)/2⌋

function extractMin()
  min ← a[0]; a[0] ← last element; n ← n − 1        //@extract
  i ← 0
  while i has a child do
    c ← index of the smaller child of i
    if a[c] ≥ a[i] then break                       //@sift-down
    swap a[i], a[c]; i ← c
  return min

function peek()
  return a[0]                                       //@peek`,
    python: `class MinHeap:
    def __init__(self):
        self.a = []

    def insert(self, x):
        self.a.append(x)                                  #@insert
        i = len(self.a) - 1
        while i > 0 and self.a[i] < self.a[(i - 1) // 2]: #@sift-up
            p = (i - 1) // 2
            self.a[i], self.a[p] = self.a[p], self.a[i]
            i = p

    def extract_min(self):
        if not self.a:
            raise IndexError("empty heap")
        smallest, last = self.a[0], self.a.pop()          #@extract
        if self.a:
            self.a[0] = last
            i, n = 0, len(self.a)
            while 2 * i + 1 < n:
                c = 2 * i + 1
                if c + 1 < n and self.a[c + 1] < self.a[c]:
                    c += 1
                if self.a[c] >= self.a[i]:                #@sift-down
                    break
                self.a[i], self.a[c] = self.a[c], self.a[i]
                i = c
        return smallest

    def peek(self):
        return self.a[0]                                  #@peek


h = MinHeap()
for x in [8, 3, 10, 1, 6]:
    h.insert(x)
print(h.a, h.peek())
print([h.extract_min() for _ in range(5)])`,
    cpp: `#include <iostream>
#include <stdexcept>
#include <utility>
#include <vector>
using namespace std;

class MinHeap {
public:
    vector<int> a;
    void insert(int x) {
        a.push_back(x);                                          //@insert
        size_t i = a.size() - 1;
        while (i > 0 && a[i] < a[(i - 1) / 2]) {                 //@sift-up
            swap(a[i], a[(i - 1) / 2]);
            i = (i - 1) / 2;
        }
    }
    int extractMin() {
        if (a.empty()) throw out_of_range("empty heap");
        int smallest = a[0]; a[0] = a.back(); a.pop_back();     //@extract
        size_t i = 0, n = a.size();
        while (2 * i + 1 < n) {
            size_t c = 2 * i + 1;
            if (c + 1 < n && a[c + 1] < a[c]) c++;
            if (a[c] >= a[i]) break;                             //@sift-down
            swap(a[i], a[c]);
            i = c;
        }
        return smallest;
    }
    int peek() const { return a.at(0); }                        //@peek
};

int main() {
    MinHeap h;
    for (int x : {8, 3, 10, 1, 6}) h.insert(x);
    for (int v : h.a) cout << v << " ";
    cout << "| peek " << h.peek() << "\\n";
    for (int k = 0; k < 5; k++) cout << h.extractMin() << " ";
    cout << "\\n";
    return 0;
}`,
    java: `import java.util.ArrayList;
import java.util.List;

public class MinHeap {
    private final List<Integer> a = new ArrayList<>();

    void insert(int x) {
        a.add(x);                                                     //@insert
        int i = a.size() - 1;
        while (i > 0 && a.get(i) < a.get((i - 1) / 2)) {              //@sift-up
            int p = (i - 1) / 2;
            int t = a.get(i); a.set(i, a.get(p)); a.set(p, t);
            i = p;
        }
    }

    int extractMin() {
        int smallest = a.get(0);
        int last = a.remove(a.size() - 1);                            //@extract
        if (!a.isEmpty()) {
            a.set(0, last);
            int i = 0, n = a.size();
            while (2 * i + 1 < n) {
                int c = 2 * i + 1;
                if (c + 1 < n && a.get(c + 1) < a.get(c)) c++;
                if (a.get(c) >= a.get(i)) break;                      //@sift-down
                int t = a.get(i); a.set(i, a.get(c)); a.set(c, t);
                i = c;
            }
        }
        return smallest;
    }

    int peek() { return a.get(0); }                                   //@peek

    public static void main(String[] args) {
        MinHeap h = new MinHeap();
        for (int x : new int[] {8, 3, 10, 1, 6}) h.insert(x);
        System.out.println(h.a + " peek " + h.peek());
        StringBuilder out = new StringBuilder();
        for (int k = 0; k < 5; k++) out.append(h.extractMin()).append(' ');
        System.out.println(out.toString().trim());
    }
}`,
  },
  lineNotes: {
    insert: 'Add the new value at the end of the array — the next free leaf — so the tree stays complete.',
    'sift-up': 'Compare with the parent ⌊(i − 1)/2⌋. Smaller → swap and continue upward; otherwise the heap property already holds.',
    extract: 'The minimum is the root. Replace it with the LAST element (keeps the tree complete), shrink the heap, then sift down.',
    'sift-down': 'Find the smaller child. If it is smaller than the current value, swap and continue downward; otherwise stop.',
    peek: 'The minimum is always at index 0 — O(1).',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: minHeapMisconceptions },
  practice: (rng) => [
    { id: 'mh-mcq-1', type: 'mcq', prompt: 'In a min-heap stored in an array (root at index 0), what is the parent of index 9?', options: ['4', '5', '3', '8'], answer: 0, explanation: 'parent(i) = ⌊(i − 1)/2⌋ = ⌊8/2⌋ = 4. (⌊9/2⌋ = 4 here too, but i/2 is wrong in general: for i = 2 it gives 1 instead of 0.)', hint: 'Use ⌊(i − 1)/2⌋.', check: (q) => Math.floor((9 - 1) / 2) === Number(q.options[q.answer]) },
    { id: 'mh-mcq-2', type: 'mcq', prompt: 'Which statement about a min-heap array is always true?', options: ['a[0] is the smallest value, but the rest is not necessarily sorted', 'The array is sorted in ascending order', 'a[n − 1] is the largest value', 'Every left child is smaller than its right sibling'], answer: 0, explanation: 'Only parent ≤ child is guaranteed. For example [1, 5, 2] is a valid min-heap but not sorted.', hint: 'Try [1, 5, 2].' },
    { id: 'mh-out-1', type: 'predict-output', prompt: 'Insert 5, 3, 8, 1 into an empty min-heap. What is the array afterwards?', options: ['[1, 3, 8, 5]', '[1, 3, 5, 8]', '[3, 5, 8, 1]', '[1, 5, 8, 3]'], answer: 0, explanation: '5 → [5]; 3 swaps with 5 → [3, 5]; 8 stays → [3, 5, 8]; 1 swaps with 5 then with 3 → [1, 3, 8, 5].', hint: 'Each new value starts at the end and climbs while smaller than its parent.', check: (q) => list(traceMinHeap([5, 3, 8, 1].map((v) => ({ op: 'insert', arg: v }))).at(-1).state.array) === q.options[q.answer] },
    traceState({
      id: 'mh-trace-1', trace: (ops) => traceMinHeap(ops), input: [{ op: 'insert', arg: 8 }, { op: 'insert', arg: 3 }, { op: 'insert', arg: 10 }, { op: 'insert', arg: 1 }, { op: 'extractMin' }], rng,
      randomInput: (r) => { const ops = randomHeapOps(r); return ops.some((o) => o.op === 'extractMin') ? ops : [...ops, { op: 'extractMin' }]; },
      pick: (s) => (s.at(-1).state.array.length ? s.at(-1) : null), select: (s) => s.state.array,
      prompt: (ops) => `Start with an empty min-heap and apply: ${opsLabel(ops)}. Type the heap array at the end.`,
      explanation: (ops) => `Final heap: ${list(traceMinHeap(ops).at(-1).state.array)}; extracted: ${list(traceMinHeap(ops).at(-1).state.rows[0].values)}.`,
      hint: 'Redraw the array after every operation: inserts sift up from the end; extractMin moves the last element to the root and sifts it down.',
    }),
    predictNext({
      id: 'mh-next-1', trace: (ops) => traceMinHeap(ops), input: [{ op: 'insert', arg: 8 }, { op: 'insert', arg: 3 }, { op: 'insert', arg: 10 }, { op: 'insert', arg: 1 }, { op: 'extractMin' }], rng,
      randomInput: randomHeapOps,
      inputLabel: (ops) => opsLabel(ops),
      stateLabel: (cur) => `Heap array after this step: ${list(cur.state.array)}.`,
      pickIndex: nextIs(['sift-up', 'sift-down', 'extract', 'insert']),
      misconceptions: minHeapMisconceptions,
    }),
    { id: 'mh-err-1', type: 'find-error', prompt: 'extract_min crashes with IndexError when the heap holds exactly one value. Which line is wrong?', code: `def extract_min(self):
    smallest = self.a[0]
    self.a[0] = self.a.pop()
    self.sift_down(0)
    return smallest`, options: ['smallest = self.a[0]', 'self.a[0] = self.a.pop() — with one value, pop() empties the list first', 'self.sift_down(0)', 'return smallest'], answer: 1, explanation: 'pop() removes the only element, so the list is empty and a[0] no longer exists. Pop first, and only move the last value to the root if the heap is still non-empty.', hint: 'Trace it with a = [5].' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const heapify = {
  topicId: 'heap',
  subtopicId: 'heapify',
  title: 'Heapify (Building a Heap in O(n))',
  summary: 'Turn an arbitrary array into a heap bottom-up — faster than inserting the values one by one.',
  content: {
    introduction: `**Heapify** (Floyd's method) builds a heap from an existing array **in place**. The leaves (indices ⌊n/2⌋ … n − 1) are already one-element heaps, so it **sifts down** every parent, starting from the **last parent** ⌊n/2⌋ − 1 and moving **towards the root**. When a node is sifted down, both subtrees below it are already heaps, which is exactly what sift-down needs.

The alternative — inserting the values one at a time — costs O(n log n) in the worst case. Bottom-up heapify is **O(n)**: half of the nodes are leaves and do no work, a quarter sift down at most one level, an eighth at most two levels, and so on. That sum is at most n swaps.`,
    motivation: 'Heap sort, priority-queue construction (Python\'s heapq.heapify) and "top-k" algorithms all start by building a heap. Seeing why bottom-up is O(n) is a classic example of a careful complexity analysis beating the obvious bound.',
    realWorld: ['heapq.heapify in Python, std::make_heap in C++', 'First phase of heap sort', 'Building a priority queue from a batch of jobs', 'Finding the k smallest values quickly'],
    concepts: ['Leaves are already heaps', 'Process parents from ⌊n/2⌋ − 1 down to 0', 'Sift-down needs both subtrees to be heaps', 'Σ (height of each node) ≤ n → O(n)', 'Comparison: n inserts = O(n log n)'],
    howItWorks: [
      'Let n be the array length; indices ⌊n/2⌋ … n − 1 are leaves.',
      'For i = ⌊n/2⌋ − 1 down to 0: sift a[i] down (swap with the smaller child while it is smaller).',
      'When i = 0 is done, the whole array is a min-heap.',
      'Try "Insert one by one" in the visualizer on the same input and compare the counters.',
    ],
    complexity: {
      rows: [
        { label: 'Bottom-up heapify', value: 'O(n)', note: 'At most n swaps and 2n comparisons (sum of node heights).' },
        { label: 'Insert one by one', value: 'O(n log n)', note: 'Each insert may climb the whole height ⌊log₂ n⌋.' },
        { label: 'Extra space', value: 'O(1)', note: 'In place.' },
      ],
      properties: ['In place', 'Bottom-up', 'Linear time'],
    },
    advantages: ['Linear time — asymptotically optimal (every value must be looked at)', 'In place, no extra array', 'Simple loop over sift-down'],
    limitations: ['Needs all values up front (insertion works on a stream)', 'The resulting heap is not sorted', 'Heap sort built on it is still O(n log n) overall because of the extractions'],
    mistakes: [
      { mistake: 'Looping i from 0 upward.', fix: 'Sift-down assumes both subtrees are already heaps, which is only true if the lower parents were processed first: go from ⌊n/2⌋ − 1 DOWN to 0.' },
      { mistake: 'Starting at n − 1.', fix: 'Leaves have no children, so sifting them down does nothing — start at the last parent ⌊n/2⌋ − 1.' },
      { mistake: 'Assuming heapify is O(n log n) because each sift-down is O(log n).', fix: 'Most nodes are near the bottom and sift only a few levels; the total is O(n).' },
    ],
  },
  visual: {
    fields: [
      listField('array', 'Array', { minLength: 1, maxLength: 12, min: 0, max: 99 }, '1–12 whole numbers 0–99'),
      selectField('method', 'Method', [{ value: 'bottom-up', label: 'Bottom-up heapify (O(n))' }, { value: 'insert', label: 'Insert one by one (O(n log n))' }]),
    ],
    defaults: { array: [9, 4, 7, 1, 8, 2, 5], method: 'bottom-up' },
    presets: [
      { label: '[9, 4, 7, 1, 8, 2, 5] bottom-up', input: { array: [9, 4, 7, 1, 8, 2, 5], method: 'bottom-up' } },
      { label: 'Same array, insert one by one', input: { array: [9, 4, 7, 1, 8, 2, 5], method: 'insert' } },
      { label: 'Decreasing values, bottom-up', input: { array: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], method: 'bottom-up' } },
      { label: 'Decreasing values, insert one by one', input: { array: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], method: 'insert' } },
      { label: 'Already a heap', input: { array: [1, 2, 3, 4, 5, 6, 7], method: 'bottom-up' } },
    ],
    random: () => ({ array: randomDistinct(7 + Math.floor(Math.random() * 4), 1, 60), method: Math.random() < 0.5 ? 'bottom-up' : 'insert' }),
    trace: ({ array, method }) => traceHeapify(array, method),
    View: HeapView,
    legend: [{ mark: 'sorted', label: 'Leaf (already a heap)' }, { mark: 'active', label: 'Node being processed' }, { mark: 'swap', label: 'Swapped' }, { mark: 'compare', label: 'Compared' }, { mark: 'found', label: 'In place' }],
  },
  code: {
    pseudo: `procedure buildHeap(a)                       // bottom-up, O(n)
  for i ← ⌊n/2⌋ − 1 down to 0 do                 //@heapify-node
    siftDown(a, i, n)                            //@sift-down
  return a                                       //@done

procedure buildByInserting(values)               // O(n log n)
  h ← empty heap
  for each x in values do
    append x to h                                //@insert
    sift x up                                    //@sift-up
  return h                                       //@done`,
    python: `def sift_down(a, i, n):
    while 2 * i + 1 < n:
        c = 2 * i + 1
        if c + 1 < n and a[c + 1] < a[c]:
            c += 1
        if a[c] >= a[i]:                                  #@sift-down
            return
        a[i], a[c] = a[c], a[i]
        i = c


def build_heap(a):
    n = len(a)
    for i in range(n // 2 - 1, -1, -1):                   #@heapify-node
        sift_down(a, i, n)
    return a                                              #@done


def build_by_inserting(values):
    h = []
    for x in values:
        h.append(x)                                       #@insert
        i = len(h) - 1
        while i > 0 and h[i] < h[(i - 1) // 2]:           #@sift-up
            h[i], h[(i - 1) // 2] = h[(i - 1) // 2], h[i]
            i = (i - 1) // 2
    return h                                              #@done


print(build_heap([9, 4, 7, 1, 8, 2, 5]))
print(build_by_inserting([9, 4, 7, 1, 8, 2, 5]))`,
    cpp: `#include <iostream>
#include <utility>
#include <vector>
using namespace std;

void siftDown(vector<int>& a, size_t i, size_t n) {
    while (2 * i + 1 < n) {
        size_t c = 2 * i + 1;
        if (c + 1 < n && a[c + 1] < a[c]) c++;
        if (a[c] >= a[i]) return;                               //@sift-down
        swap(a[i], a[c]);
        i = c;
    }
}

vector<int> buildHeap(vector<int> a) {
    for (int i = (int)a.size() / 2 - 1; i >= 0; i--)           //@heapify-node
        siftDown(a, i, a.size());
    return a;                                                   //@done
}

vector<int> buildByInserting(const vector<int>& values) {
    vector<int> h;
    for (int x : values) {
        h.push_back(x);                                         //@insert
        size_t i = h.size() - 1;
        while (i > 0 && h[i] < h[(i - 1) / 2]) {                //@sift-up
            swap(h[i], h[(i - 1) / 2]);
            i = (i - 1) / 2;
        }
    }
    return h;                                                   //@done
}

int main() {
    for (int v : buildHeap({9, 4, 7, 1, 8, 2, 5})) cout << v << " ";
    cout << "\\n";
    for (int v : buildByInserting({9, 4, 7, 1, 8, 2, 5})) cout << v << " ";
    cout << "\\n";
    return 0;
}`,
    java: `import java.util.Arrays;

public class Heapify {
    static void siftDown(int[] a, int i, int n) {
        while (2 * i + 1 < n) {
            int c = 2 * i + 1;
            if (c + 1 < n && a[c + 1] < a[c]) c++;
            if (a[c] >= a[i]) return;                                   //@sift-down
            int t = a[i]; a[i] = a[c]; a[c] = t;
            i = c;
        }
    }

    static int[] buildHeap(int[] a) {
        for (int i = a.length / 2 - 1; i >= 0; i--)                    //@heapify-node
            siftDown(a, i, a.length);
        return a;                                                       //@done
    }

    static int[] buildByInserting(int[] values) {
        int[] h = new int[values.length];
        for (int n = 0; n < values.length; n++) {
            h[n] = values[n];                                           //@insert
            int i = n;
            while (i > 0 && h[i] < h[(i - 1) / 2]) {                    //@sift-up
                int p = (i - 1) / 2;
                int t = h[i]; h[i] = h[p]; h[p] = t;
                i = p;
            }
        }
        return h;                                                       //@done
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(buildHeap(new int[] {9, 4, 7, 1, 8, 2, 5})));
        System.out.println(Arrays.toString(buildByInserting(new int[] {9, 4, 7, 1, 8, 2, 5})));
    }
}`,
  },
  lineNotes: {
    'heapify-node': 'Visit the parents from the last one (⌊n/2⌋ − 1) back to the root, so both subtrees of each node are already heaps.',
    'sift-down': 'Swap with the smaller child while it is smaller; stop as soon as the node is ≤ both children.',
    insert: 'One-by-one method: append the next value at the end of the heap.',
    'sift-up': 'One-by-one method: let the new value climb while it is smaller than its parent.',
    done: 'Every node now satisfies parent ≤ children: the array is a min-heap.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: heapifyMisconceptions },
  practice: (rng) => [
    { id: 'hp-mcq-1', type: 'mcq', prompt: 'Why does bottom-up heapify start at index ⌊n/2⌋ − 1?', options: ['Every index from ⌊n/2⌋ on is a leaf, and a leaf is already a heap', 'Because the root must be processed last for efficiency only', 'To skip the smallest values', 'It is arbitrary — any starting index works'], answer: 0, explanation: 'A node i has a child only if 2i + 1 < n, i.e. i ≤ ⌊n/2⌋ − 1. The rest are leaves and need no work.', hint: 'Which indices have at least one child?' },
    { id: 'hp-mcq-2', type: 'mcq', prompt: 'What is the worst-case time to build a heap of n values bottom-up, compared with inserting them one at a time?', options: ['O(n) vs O(n log n)', 'O(n log n) vs O(n)', 'Both O(n log n)', 'Both O(n)'], answer: 0, explanation: 'Bottom-up: the sum of node heights is at most n. Insertion: each of n values may climb ⌊log₂ n⌋ levels.', hint: 'Try the two "Decreasing values" presets and compare the swap counters.' },
    { id: 'hp-out-1', type: 'predict-output', prompt: 'Bottom-up heapify of [7, 6, 5, 4, 3, 2, 1] (min-heap). How many swaps are made?', options: ['3', '4', '5', '6'], answer: 1, explanation: 'Index 2 (5 ↔ 1), index 1 (6 ↔ 3), index 0 (7 ↔ 1, then 7 ↔ 2): 4 swaps.', hint: 'Process indices 2, 1, 0 in that order.', check: (q) => traceHeapify([7, 6, 5, 4, 3, 2, 1]).at(-1).counters.swaps === Number(q.options[q.answer]) },
    traceState({
      id: 'hp-trace-1', trace: (a) => traceHeapify(a), input: [9, 4, 7, 1, 8, 2, 5], rng,
      randomInput: (r) => randomDistinct(randInt(r, 6, 7), 1, 30, r),
      pick: (s) => (s.at(-1).counters.swaps >= 2 ? s.at(-1) : null), select: (s) => s.state.array,
      prompt: (a) => `Build a min-heap from ${list(a)} with bottom-up heapify. Type the array when it finishes.`,
      explanation: (a) => traceHeapify(a).filter((s) => s.line === 'heapify-node' || (s.line === 'sift-down' && s.message.includes('swap'))).map((s) => s.message.split('.')[0]).join('; ') + '.',
      hint: (a) => `Sift down indices ${Math.floor(a.length / 2) - 1}, …, 0 in that order, always swapping with the smaller child.`,
    }),
    predictNext({
      id: 'hp-next-1', trace: (a) => traceHeapify(a), input: [9, 4, 7, 1, 8, 2, 5], rng,
      randomInput: (r) => randomDistinct(randInt(r, 6, 8), 1, 40, r),
      inputLabel: (a) => `${list(a)}, bottom-up`,
      stateLabel: (cur) => `Array after this step: ${list(cur.state.array)}.`,
      pickIndex: nextIs(['heapify-node', 'sift-down']),
      misconceptions: heapifyMisconceptions,
    }),
    { id: 'hp-err-1', type: 'find-error', prompt: 'For [2, 3, 4, 1] this "heapify" returns [2, 1, 4, 3], which is not a min-heap. Which line is wrong?', code: `def build_heap(a):
    n = len(a)
    for i in range(0, n // 2):
        sift_down(a, i, n)
    return a`, options: ['n = len(a)', 'for i in range(0, n // 2):', 'sift_down(a, i, n)', 'return a'], answer: 1, explanation: 'Processing the parents top-down breaks the precondition of sift-down (both subtrees must already be heaps). Loop from n // 2 − 1 DOWN to 0.', hint: 'In which order must the parents be processed?' },
  ],
};

export default [minHeap, heapify];
