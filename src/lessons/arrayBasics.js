import { traceDelete, traceDynamicArray, traceInsert, traceTraversal } from '../algorithms/arrayBasics';
import ArrayView from '../engine/views/ArrayView';
import { intField, listField, opsField, selectField } from '../engine/fields';
import { randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const list = (a) => `[${a.join(', ')}]`;
const nextAt = (lines, minK = 1) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};

// ── Introduction: memory layout and dynamic arrays ──────────────────────────
const DA_OPS = { append: 1, get: 1, pop: 0 };
const opsLabel = (ops) => ops.map((o) => (o.arg === undefined ? `${o.op}()` : `${o.op}(${o.arg})`)).join(', ');
const randomDaOps = (r, n = 5) => Array.from({ length: n }, () => {
  const x = r();
  return x < 0.6 ? { op: 'append', arg: randInt(r, 1, 50) } : x < 0.85 ? { op: 'get', arg: randInt(r, 0, 4) } : { op: 'pop' };
});
function daMisconceptions({ next }) {
  if (next.line !== 'get') return [];
  const { i, address, value } = next.vars;
  const base = address - 4 * i;
  return [
    `get(${i}): address = ${base} + ${i} × 4 = ${base + 4 * (i + 1)}. One calculation, no scanning: a[${i}] = ${value}.`, // counts from 1
    `get(${i}): address = ${base} + ${i} × 4 = ${base + i}. One calculation, no scanning: a[${i}] = ${value}.`,           // forgets the element size
  ];
}

export const arrayIntroduction = {
  topicId: 'arrays',
  subtopicId: 'introduction',
  title: 'Arrays: Memory, Indexing and Dynamic Arrays',
  summary: 'Why a[i] is instant (address arithmetic), why arrays are cache-friendly, and how dynamic arrays grow by doubling.',
  content: {
    introduction: `An **array** stores elements of the same type in **one contiguous block of memory**. If the block starts at address **base** and each element takes **s** bytes, element i lives at

**address(i) = base + i × s**

so reading or writing a[i] is a single calculation: **O(1) random access**, no matter how large the array is. That is also why indices start at **0** — a[0] is at the base itself.

A **static array** has a fixed capacity. A **dynamic array** (Python list, C++ vector, Java ArrayList) keeps a **size** (elements in use) and a **capacity** (slots allocated). When an append finds it full, it allocates a block **twice as large** and copies everything. Copying is O(n), but it happens so rarely that appends cost **O(1) amortised**: the copies over n appends add up to less than 2n.`,
    motivation: 'Arrays are the foundation of almost every other data structure: stacks, queues, heaps, hash tables and matrices are built on them. Understanding address arithmetic explains why arrays are fast, why indices start at 0, and why inserting in the middle is slow.',
    realWorld: ['Pixels of an image, samples of audio', 'Python lists, C++ vectors, Java ArrayLists (dynamic arrays)', 'Lookup tables indexed by a number (e.g. days of the week)', 'Matrices in scientific computing (row-major arrays)', 'Buffers in networking and file I/O'],
    concepts: ['Contiguous memory', 'address = base + i × size', 'Zero-based indexing', 'O(1) random access', 'Cache locality', 'Size vs capacity', 'Doubling and amortised O(1) append', 'Bounds checking'],
    howItWorks: ['The array is one block: element i is at base + i × size.', 'get(i): check 0 ≤ i < size, compute the address, read it.', 'append(x): if size < capacity, write x into slot size and increase size.', 'If full: allocate a block of double capacity, copy every element, then append.', 'pop(): just decrease the size — nothing moves.'],
    complexity: {
      rows: [
        { label: 'Access a[i]', value: 'O(1)', note: 'One address calculation.' },
        { label: 'Append (dynamic)', value: 'O(1) amortised', note: 'O(n) when it grows, but doubling makes that rare: total copies < 2n.' },
        { label: 'Pop from the end', value: 'O(1)', note: 'Nothing shifts.' },
        { label: 'Space', value: 'O(n)', note: 'Up to 2× the elements after a doubling.' },
      ],
      properties: ['Contiguous', 'Random access', 'Cache-friendly'],
    },
    advantages: ['Instant access by index', 'Cache-friendly: neighbours are loaded together', 'No per-element pointer overhead'],
    limitations: ['Fixed capacity (static) or occasional O(n) growth (dynamic)', 'Inserting or deleting in the middle shifts elements (O(n))', 'Needs one large free block of memory'],
    mistakes: [
      { mistake: 'Accessing a[n] for an array of size n.', fix: 'Valid indices are 0 … n − 1; Python and Java throw an error, C/C++ read garbage.' },
      { mistake: 'Growing a dynamic array by a constant (e.g. +1) each time.', fix: 'That makes n appends cost O(n²); grow by a factor (×2 or ×1.5).' },
      { mistake: 'Believing an append is always O(1).', fix: 'A single append can be O(n) when it triggers growth; it is the average that is O(1).' },
    ],
  },
  visual: {
    fields: [listField('initial', 'Starting array', { minLength: 0, maxLength: 6, min: 0, max: 99 }), opsField('ops', 'Operations', DA_OPS, { maxOps: 8 })],
    defaults: { initial: [7, 3, 9], ops: [{ op: 'get', arg: 2 }, { op: 'append', arg: 4 }, { op: 'append', arg: 8 }, { op: 'get', arg: 4 }, { op: 'pop' }, { op: 'get', arg: 5 }] },
    presets: [
      { label: 'Index, grow, pop', input: { initial: [7, 3, 9], ops: [{ op: 'get', arg: 2 }, { op: 'append', arg: 4 }, { op: 'append', arg: 8 }, { op: 'get', arg: 4 }, { op: 'pop' }, { op: 'get', arg: 5 }] } },
      { label: 'Eight appends from empty (doubling)', input: { initial: [], ops: [1, 2, 3, 4, 5, 6, 7, 8].map((v) => ({ op: 'append', arg: v })) } },
      { label: 'Out-of-range index', input: { initial: [5, 6], ops: [{ op: 'get', arg: 0 }, { op: 'get', arg: 2 }] } },
    ],
    random: () => ({ initial: randomInts(3, 1, 50), ops: randomDaOps(Math.random) }),
    trace: ({ initial, ops }) => traceDynamicArray(initial, ops),
    View: ArrayView,
    legend: [{ mark: 'found', label: 'Accessed / written' }, { mark: 'active', label: 'Copied to the new block' }, { mark: 'compare', label: 'Removed' }],
  },
  code: {
    pseudo: `block ← allocate(capacity); size ← n          //@init
function get(i)
  if i < 0 or i ≥ size then error "index out of range"   //@get-oob
  return memory[base + i · elementSize]                //@get
function append(x)
  if size = capacity then
    newBlock ← allocate(2 · capacity)                 //@grow
    copy block[0..size−1] into newBlock               //@copy
  block[size] ← x; size ← size + 1                   //@append
function pop()
  if size = 0 then error "empty"                       //@empty
  size ← size − 1                                     //@pop
                                                      //@done`,
    python: `class DynamicArray:
    def __init__(self, items):
        self.capacity = max(1, len(items))
        self.data = list(items) + [None] * (self.capacity - len(items))
        self.size = len(items)                        #@init

    def get(self, i):
        if not 0 <= i < self.size:
            raise IndexError(i)                       #@get-oob
        return self.data[i]                           #@get

    def append(self, x):
        if self.size == self.capacity:
            self.capacity *= 2                        #@grow
            self.data = self.data + [None] * (self.capacity - self.size)   #@copy
        self.data[self.size] = x
        self.size += 1                                #@append

    def pop(self):
        if self.size == 0:
            raise IndexError("empty")                 #@empty
        self.size -= 1
        return self.data[self.size]                   #@pop


a = DynamicArray([])
for x in [7, 3, 9, 4, 8]:
    a.append(x)
print(a.get(4), a.size, a.capacity)                   #@done`,
    cpp: `#include <iostream>
#include <stdexcept>
using namespace std;

class DynamicArray {
    int* data; int size_, capacity_;
public:
    DynamicArray() : data(new int[1]), size_(0), capacity_(1) {}           //@init
    ~DynamicArray() { delete[] data; }
    int get(int i) const {
        if (i < 0 || i >= size_) throw out_of_range("index");                //@get-oob
        return data[i];                                                     //@get
    }
    void append(int x) {
        if (size_ == capacity_) {
            int* bigger = new int[capacity_ * 2];                           //@grow
            for (int i = 0; i < size_; i++) bigger[i] = data[i];            //@copy
            delete[] data; data = bigger; capacity_ *= 2;
        }
        data[size_++] = x;                                                  //@append
    }
    int pop() {
        if (size_ == 0) throw out_of_range("empty");                         //@empty
        return data[--size_];                                               //@pop
    }
    int size() const { return size_; }
    int capacity() const { return capacity_; }
};

int main() {
    DynamicArray a;
    for (int x : {7, 3, 9, 4, 8}) a.append(x);
    cout << a.get(4) << " " << a.size() << " " << a.capacity() << endl;   //@done
}`,
    java: `public class DynamicArray {
    private int[] data = new int[1];
    private int size = 0;                                                   //@init

    int get(int i) {
        if (i < 0 || i >= size) throw new IndexOutOfBoundsException(i);      //@get-oob
        return data[i];                                                     //@get
    }

    void append(int x) {
        if (size == data.length) {
            int[] bigger = new int[data.length * 2];                        //@grow
            System.arraycopy(data, 0, bigger, 0, size);                     //@copy
            data = bigger;
        }
        data[size++] = x;                                                   //@append
    }

    int pop() {
        if (size == 0) throw new IllegalStateException("empty");            //@empty
        return data[--size];                                                //@pop
    }

    public static void main(String[] args) {
        DynamicArray a = new DynamicArray();
        for (int x : new int[] {7, 3, 9, 4, 8}) a.append(x);
        System.out.println(a.get(4) + " " + a.size + " " + a.data.length);    //@done
    }
}`,
  },
  lineNotes: {
    init: 'One contiguous block; size counts the elements in use, capacity the slots allocated.',
    'get-oob': 'Indices run from 0 to size − 1; anything else is rejected.',
    get: 'Address arithmetic: base + i × elementSize, then one memory read.',
    grow: 'Full: allocate a block twice as large (geometric growth keeps appends O(1) on average).',
    copy: 'Every element moves to the new block — this is the O(n) part of a growth step.',
    append: 'Room at the end: write into slot size and increase size.',
    empty: 'Nothing to remove.',
    pop: 'Removing the last element only changes the size.',
    done: 'Size and capacity after all operations.',
  },
  predict: { misconceptions: daMisconceptions },
  practice: (rng) => [
    { id: 'ai-mcq-1', type: 'mcq', prompt: 'An int array starts at address 1000 and each int takes 4 bytes. Where is a[5]?', options: ['1005', '1020', '1024', '1016'], answer: 1, explanation: '1000 + 5 × 4 = 1020. Index 0 is at the base itself.', hint: 'address = base + i × size.' },
    { id: 'ai-mcq-2', type: 'mcq', prompt: 'Why are arrays cache-friendly?', options: ['They use less memory than lists', 'Their elements are contiguous, so neighbours are loaded into the cache together', 'They are always sorted', 'They are stored in CPU registers'], answer: 1, explanation: 'The CPU loads memory in cache lines; scanning an array uses every byte it loaded.', hint: 'Where are a[i] and a[i+1] in memory?' },
    { id: 'ai-mcq-3', type: 'mcq', prompt: 'Starting with capacity 1, eight appends with doubling copy how many elements in total?', options: ['0', '7', '8', '28'], answer: 1, explanation: 'Growth happens at sizes 1, 2 and 4: 1 + 2 + 4 = 7 copies (< 2 × 8).', hint: 'Run the "Eight appends from empty" preset.', check: () => traceDynamicArray([], [1, 2, 3, 4, 5, 6, 7, 8].map((v) => ({ op: 'append', arg: v }))).at(-1).vars.copies === 7 },
    traceState({
      id: 'ai-trace-1', trace: (i) => traceDynamicArray(i.initial, i.ops), input: { initial: [], ops: [1, 2, 3, 4, 5].map((v) => ({ op: 'append', arg: v })) }, rng,
      randomInput: (r) => ({ initial: randomInts(randInt(r, 0, 3), 1, 9, r), ops: Array.from({ length: randInt(r, 3, 6) }, () => ({ op: 'append', arg: randInt(r, 1, 9) })) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.capacity, s.vars.copies],
      prompt: (i) => `A dynamic array starts as ${list(i.initial)} with capacity ${Math.max(1, i.initial.length)} and doubles when full. After ${opsLabel(i.ops)}, type the final capacity and the total number of element copies.`,
      explanation: (i) => { const v = traceDynamicArray(i.initial, i.ops).at(-1).vars; return `Capacity ${v.capacity}, ${v.copies} copies.`; },
      hint: 'Each time size reaches capacity, capacity doubles and all current elements are copied.',
    }),
    predictNext({
      id: 'ai-next-1', trace: (i) => traceDynamicArray(i.initial, i.ops), input: { initial: [7, 3, 9], ops: [{ op: 'get', arg: 1 }, { op: 'append', arg: 4 }, { op: 'get', arg: 3 }] }, rng,
      randomInput: (r) => ({ initial: randomInts(4, 1, 50, r), ops: [{ op: 'get', arg: randInt(r, 0, 3) }, { op: 'append', arg: randInt(r, 1, 50) }, { op: 'get', arg: randInt(r, 0, 4) }] }),
      inputLabel: (i) => `array ${list(i.initial)} (block at address 1000, 4-byte ints), operations ${opsLabel(i.ops)}`,
      pickIndex: nextAt(['get']),
      misconceptions: daMisconceptions,
    }),
    { id: 'ai-err-1', type: 'find-error', prompt: 'This append makes n appends cost O(n²). Which line is the problem?', code: `def append(self, x):
    if self.size == self.capacity:
        self.capacity += 1
        self.data = self.data + [None]
    self.data[self.size] = x
    self.size += 1`, options: ['if self.size == self.capacity:', 'self.capacity += 1', 'self.data[self.size] = x', 'self.size += 1'], answer: 1, explanation: 'Growing by one slot copies everything on every append: 1 + 2 + … + n = O(n²). Double the capacity instead.', hint: 'How often does the copy happen?' },
  ],
};

// ── Traversal ───────────────────────────────────────────────────────────────
function travMisconceptions({ cur, next }) {
  if (next.line === 'swap') {
    const { i, j } = next.vars;
    const a = cur.state.array;
    return j - 1 > i ? [`Swap a[${i}] and a[${j - 1}]: now a[${i}] = ${a[j - 1]} and a[${j - 1}] = ${a[i]}. Move i right and j left.`] : []; // off by one at the back
  }
  if (next.line !== 'visit' && next.line !== 'new-max') return [];
  const { i, value, sum } = next.vars;
  const prev = sum - value;
  const out = [];
  if (next.line === 'visit') out.push(`i = ${i}: sum = ${prev} + ${value} = ${sum}. ${value} > the old maximum, so max = ${value}.`);
  else out.push(`i = ${i}: sum = ${prev} + ${value} = ${sum}. ${value} is not larger than max = ${cur.vars.max}.`);
  const tail = next.line === 'new-max' ? `${value} > the old maximum, so max = ${value}.` : `${value} is not larger than max = ${next.vars.max}.`;
  if (value !== 0) out.push(`i = ${i}: sum = ${prev} + ${value} = ${prev}. ${tail}`); // forgets to add
  return out;
}

export const arrayTraversal = {
  topicId: 'arrays',
  subtopicId: 'traversal',
  title: 'Array Traversal',
  summary: 'Visit every element exactly once: accumulate a sum and a maximum in one pass, or reverse an array in place with two pointers.',
  content: {
    introduction: `**Traversal** means visiting every element of an array, usually with an index running from 0 to n − 1. It is the building block of nearly every array algorithm: summing, searching, counting, finding the maximum, copying, printing.

Two classic patterns:

- **Single-pass accumulation**: keep running values (sum, maximum, count) and update them at each element. One pass, O(n) time, O(1) extra space.
- **Two pointers**: one index from each end moving towards the middle. Swapping a[i] and a[j] until they meet **reverses the array in place** with ⌊n/2⌋ swaps.

Initialise accumulators carefully: the maximum should start at **a[0]**, not 0, or an all-negative array gives the wrong answer.`,
    motivation: 'Every array problem starts with a loop. Getting the bounds, the initial values and the update order right is the difference between correct code and off-by-one bugs.',
    realWorld: ['Totals and averages in reports', 'Finding the highest score or temperature', 'Rendering every pixel or list item', 'Reversing a buffer (e.g. undo history, string reversal)', 'Validating every field of a record'],
    concepts: ['Index loop 0 … n − 1', 'Accumulators (sum, max)', 'Correct initialisation (max = a[0])', 'Two-pointer technique', 'In-place algorithms', 'O(n) time, O(1) extra space'],
    howItWorks: ['Sum and max: start with sum = 0 and max = a[0].', 'For each index i from 0 to n − 1: add a[i] to sum; if a[i] > max, set max = a[i].', 'Reverse: start with i = 0 and j = n − 1.', 'While i < j: swap a[i] and a[j], then move i one step right and j one step left.'],
    complexity: {
      rows: [
        { label: 'Sum / max', value: 'O(n)', note: 'Every element is visited exactly once.' },
        { label: 'Reverse in place', value: 'O(n)', note: '⌊n/2⌋ swaps.' },
        { label: 'Extra space', value: 'O(1)', note: 'A few variables; no second array.' },
      ],
      properties: ['Single pass', 'In place', 'Order of visits matters only for the reversal'],
    },
    advantages: ['Simple and predictable', 'Sequential access is cache-friendly', 'Combines several results in one pass'],
    limitations: ['Always O(n): no shortcut for unsorted data', 'Must not change the array size while looping over it'],
    mistakes: [
      { mistake: 'Starting max at 0.', fix: 'For [−5, −2, −9] the answer would be 0. Start at a[0].' },
      { mistake: 'Looping to i ≤ n.', fix: 'The last index is n − 1; a[n] is out of range.' },
      { mistake: 'Reversing with i ≤ j or looping over the whole array.', fix: 'Stop when i ≥ j; swapping every pair twice restores the original order.' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array', { minLength: 1, maxLength: 10, min: -99, max: 99 }), selectField('mode', 'Task', [{ value: 'sum-max', label: 'Sum and maximum (one pass)' }, { value: 'reverse', label: 'Reverse in place (two pointers)' }])],
    defaults: { array: [4, 9, 2, 7, 5], mode: 'sum-max' },
    presets: [
      { label: 'Sum and max of [4, 9, 2, 7, 5]', input: { array: [4, 9, 2, 7, 5], mode: 'sum-max' } },
      { label: 'All negative (why max starts at a[0])', input: { array: [-5, -2, -9], mode: 'sum-max' } },
      { label: 'Reverse an even-length array', input: { array: [1, 2, 3, 4, 5, 6], mode: 'reverse' } },
      { label: 'Reverse an odd-length array', input: { array: [10, 20, 30, 40, 50], mode: 'reverse' } },
    ],
    random: () => ({ array: randomInts(7, -9, 30), mode: Math.random() < 0.5 ? 'sum-max' : 'reverse' }),
    trace: ({ array, mode }) => traceTraversal(array, mode),
    View: ArrayView,
    legend: [{ mark: 'active', label: 'Current element' }, { mark: 'found', label: 'New maximum' }, { mark: 'sorted', label: 'Already visited' }, { mark: 'swap', label: 'Swapped' }],
  },
  code: {
    pseudo: `function sumAndMax(a)
  sum ← 0; max ← a[0]                                 //@init
  for i ← 0 to n − 1 do
    sum ← sum + a[i]                                  //@visit
    if a[i] > max then max ← a[i]                     //@new-max
  return sum, max                                    //@done
function reverse(a)
  i ← 0; j ← n − 1                                   //@rev-init
  while i < j do
    swap a[i], a[j]; i ← i + 1; j ← j − 1            //@swap
  return a                                           //@rev-done`,
    python: `def sum_and_max(a):
    total, best = 0, a[0]                             #@init
    for i in range(len(a)):
        total += a[i]                                 #@visit
        if a[i] > best:
            best = a[i]                               #@new-max
    return total, best                                #@done


def reverse(a):
    i, j = 0, len(a) - 1                              #@rev-init
    while i < j:
        a[i], a[j] = a[j], a[i]                       #@swap
        i, j = i + 1, j - 1
    return a                                          #@rev-done


print(sum_and_max([4, 9, 2, 7, 5]), reverse([1, 2, 3, 4, 5, 6]))`,
    cpp: `#include <iostream>
#include <utility>
#include <vector>
using namespace std;

pair<int, int> sumAndMax(const vector<int>& a) {
    int total = 0, best = a[0];                                       //@init
    for (size_t i = 0; i < a.size(); i++) {
        total += a[i];                                                //@visit
        if (a[i] > best) best = a[i];                                 //@new-max
    }
    return {total, best};                                             //@done
}

void reverseInPlace(vector<int>& a) {
    int i = 0, j = (int)a.size() - 1;                                 //@rev-init
    while (i < j) { swap(a[i], a[j]); i++; j--; }                     //@swap
}                                                                     //@rev-done

int main() {
    auto [s, m] = sumAndMax({4, 9, 2, 7, 5});
    vector<int> r = {1, 2, 3, 4, 5, 6};
    reverseInPlace(r);
    cout << s << " " << m << " |";
    for (int x : r) cout << " " << x;
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class Traversal {
    static int[] sumAndMax(int[] a) {
        int total = 0, best = a[0];                                       //@init
        for (int i = 0; i < a.length; i++) {
            total += a[i];                                                //@visit
            if (a[i] > best) best = a[i];                                 //@new-max
        }
        return new int[] {total, best};                                   //@done
    }

    static void reverse(int[] a) {
        int i = 0, j = a.length - 1;                                      //@rev-init
        while (i < j) { int t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; }  //@swap
    }                                                                     //@rev-done

    public static void main(String[] args) {
        int[] r = {1, 2, 3, 4, 5, 6};
        reverse(r);
        System.out.println(Arrays.toString(sumAndMax(new int[] {4, 9, 2, 7, 5})) + " " + Arrays.toString(r));
    }
}`,
  },
  lineNotes: {
    init: 'Start the sum at 0 and the maximum at the first element (not 0).',
    visit: 'Add the current element to the running sum.',
    'new-max': 'A larger element replaces the maximum.',
    done: 'One pass gave both answers.',
    'rev-init': 'Two pointers: one at each end.',
    swap: 'Exchange the outer pair and move both pointers inwards.',
    'rev-done': 'The pointers met in the middle: every pair was swapped exactly once.',
  },
  predict: { misconceptions: travMisconceptions },
  practice: (rng) => [
    { id: 'at-mcq-1', type: 'mcq', prompt: 'How many elements does a full traversal of an n-element array visit?', options: ['n − 1', 'n', 'n + 1', 'log n'], answer: 1, explanation: 'Indices 0 to n − 1: n elements, each once.', hint: 'Count the indices.' },
    { id: 'at-mcq-2', type: 'mcq', prompt: 'max starts at 0. Which array gives a wrong maximum?', options: ['[3, 8, 1]', '[0, 5]', '[−5, −2, −9]', '[7]'], answer: 2, explanation: 'All elements are negative, so 0 is never replaced — but 0 is not in the array. Start at a[0].', hint: 'When is 0 larger than every element?' },
    { id: 'at-mcq-3', type: 'mcq', prompt: 'How many swaps does reversing [10, 20, 30, 40, 50] in place take?', options: ['2', '3', '4', '5'], answer: 0, explanation: '⌊5/2⌋ = 2: (10, 50) and (20, 40); the middle stays.', hint: 'Pairs from the outside in.', check: () => traceTraversal([10, 20, 30, 40, 50], 'reverse').at(-1).vars.swaps === 2 },
    traceState({
      id: 'at-trace-1', trace: (i) => traceTraversal(i.array, 'sum-max'), input: { array: [4, 9, 2, 7, 5] }, rng,
      randomInput: (r) => ({ array: randomInts(6, -9, 30, r) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.sum, s.vars.max],
      prompt: (i) => `Traverse ${list(i.array)} once. Type the sum and the maximum.`,
      explanation: (i) => { const v = traceTraversal(i.array, 'sum-max').at(-1).vars; return `sum = ${v.sum}, max = ${v.max}.`; },
      hint: 'Keep a running total and the largest value seen so far.',
    }),
    predictNext({
      id: 'at-next-1', trace: (i) => traceTraversal(i.array, 'sum-max'), input: { array: [4, 9, 2, 11, 5] }, rng,
      randomInput: (r) => ({ array: randomInts(6, -9, 30, r) }),
      inputLabel: (i) => `array ${list(i.array)}, sum and maximum`,
      stateLabel: (cur) => `sum = ${cur.vars.sum}, max = ${cur.vars.max}.`,
      pickIndex: nextAt(['visit', 'new-max'], 2),
      misconceptions: travMisconceptions,
    }),
    { id: 'at-err-1', type: 'find-error', prompt: 'This reversal returns the array unchanged. Which line is wrong?', code: `def reverse(a):
    n = len(a)
    for i in range(n):
        a[i], a[n - 1 - i] = a[n - 1 - i], a[i]
    return a`, options: ['n = len(a)', 'for i in range(n):', 'a[i], a[n - 1 - i] = a[n - 1 - i], a[i]', 'return a'], answer: 1, explanation: 'Looping over all n indices swaps every pair twice, undoing the reversal. Loop only over the first half: range(n // 2).', hint: 'How many times is each pair swapped?' },
  ],
};

// ── Insertion ───────────────────────────────────────────────────────────────
function insMisconceptions({ next, input }) {
  const k = input.index;
  const a = input.array;
  const write = (at) => `Slot ${at} is free: write a[${at}] = ${input.value}. Size is now ${a.length + 1}.`;
  if (next.line === 'shift') {
    const { i } = next.vars;
    return [
      `Shift a[${i}] = ${a[i]} one place right into a[${i + 2}] (going from the END, so nothing is overwritten before it moves).`, // off by one target
      i + 1 !== k ? write(i + 1) : null,                                                                                    // writes into the first freed slot
    ].filter(Boolean);
  }
  if (next.line === 'write') {
    return [
      k > 0 ? `Shift a[${k - 1}] = ${a[k - 1]} one place right into a[${k}] (going from the END, so nothing is overwritten before it moves).` : null, // one shift too many
      write(k + 1),                                                                                                          // off by one
    ].filter(Boolean);
  }
  return [];
}

export const arrayInsertion = {
  topicId: 'arrays',
  subtopicId: 'insertion',
  title: 'Array Insertion',
  summary: 'Insert a value at any index by shifting the elements after it one place to the right — from the end, so nothing is overwritten.',
  content: {
    introduction: `An array has no gaps, so inserting **value** at **index k** means making room first: every element from k to n − 1 moves **one place right**, then a[k] = value.

The shifting must go **from the end backwards** (i = n − 1 down to k): a[i + 1] = a[i]. Going forwards would copy a[k] over a[k + 1] before a[k + 1] has moved, and the rest of the array would fill with copies of a[k].

The cost is the number of shifts, **n − k**: inserting at the end shifts nothing (O(1)), inserting at the front shifts everything (O(n)). A full fixed-size array cannot insert at all; a dynamic array first grows (see *Arrays: Memory, Indexing and Dynamic Arrays*).`,
    motivation: 'Insertion shows the main weakness of arrays compared with linked lists, and the shifting direction is a classic source of bugs. The same idea appears in insertion sort and in keeping a list sorted.',
    realWorld: ['Inserting a row into a spreadsheet', 'Adding an item to a sorted list or leaderboard', 'Text editors inserting characters into a line buffer', 'Insertion sort’s inner loop'],
    concepts: ['Contiguity forces shifting', 'Shift from the end (right to left)', 'Cost n − k shifts', 'Capacity and "array full"', 'Best case O(1) at the end, worst O(n) at the front'],
    howItWorks: ['Check that size < capacity (there is a free slot).', 'For i = n − 1 down to k: a[i + 1] = a[i].', 'a[k] = value; size = size + 1.'],
    complexity: {
      rows: [
        { label: 'Insert at index k', value: 'O(n − k)', note: 'Exactly n − k shifts.' },
        { label: 'At the end', value: 'O(1)', note: 'No shifts (if there is room).' },
        { label: 'At the front', value: 'O(n)', note: 'Every element moves.' },
        { label: 'Extra space', value: 'O(1)', note: 'In place.' },
      ],
      properties: ['In place', 'Order-preserving'],
    },
    advantages: ['Keeps elements in order without extra memory', 'Cheap near the end', 'Simple loop'],
    limitations: ['O(n) near the front', 'Needs a free slot (or a resize)', 'Many insertions in the middle: use a linked list or a balanced tree instead'],
    mistakes: [
      { mistake: 'Shifting from k forwards.', fix: 'a[k+1] = a[k] destroys the old a[k+1] before it moves; shift from the end.' },
      { mistake: 'Forgetting to increase the size.', fix: 'The last element is then "lost" beyond the size.' },
      { mistake: 'Inserting at index n + 1 or beyond.', fix: 'Valid positions are 0 … n (n means "append").' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array', { minLength: 0, maxLength: 8, min: 0, max: 99 }), intField('index', 'Insert at index', { min: 0, max: 9 }), intField('value', 'Value', { min: 0, max: 99 }), intField('capacity', 'Capacity', { min: 1, max: 10 })],
    defaults: { array: [10, 20, 30, 40, 50], index: 1, value: 15, capacity: 8 },
    presets: [
      { label: 'Insert 15 at index 1', input: { array: [10, 20, 30, 40, 50], index: 1, value: 15, capacity: 8 } },
      { label: 'Insert at the front (worst case)', input: { array: [3, 5, 7, 9], index: 0, value: 1, capacity: 6 } },
      { label: 'Insert at the end (no shifts)', input: { array: [3, 5, 7], index: 3, value: 9, capacity: 5 } },
      { label: 'Full array', input: { array: [1, 2, 3], index: 1, value: 9, capacity: 3 } },
    ],
    random: () => { const a = randomInts(5, 1, 50); return { array: a, index: Math.floor(Math.random() * 6), value: 99, capacity: 8 }; },
    validate: ({ array, index, capacity }) => (index > array.length ? `Insert positions are 0 to ${array.length} (the size).` : capacity < array.length ? 'Capacity must be at least the number of elements.' : null),
    trace: ({ array, index, value, capacity }) => traceInsert(array, index, value, capacity),
    View: ArrayView,
    legend: [{ mark: 'compare', label: 'Moving from here' }, { mark: 'active', label: 'Moved to here' }, { mark: 'found', label: 'New value' }, { mark: 'key', label: 'Target index' }],
  },
  code: {
    pseudo: `function insert(a, n, capacity, k, value)       //@init
  if n = capacity then error "array is full"        //@full
  for i ← n − 1 down to k do
    a[i + 1] ← a[i]                                //@shift
  a[k] ← value                                     //@write
  return n + 1                                     //@done`,
    python: `def insert(a, size, k, value):
    # a has len(a) slots; the first size are in use       #@init
    if size == len(a):
        raise OverflowError("array is full")              #@full
    for i in range(size - 1, k - 1, -1):
        a[i + 1] = a[i]                                   #@shift
    a[k] = value                                          #@write
    return size + 1                                       #@done


slots = [10, 20, 30, 40, 50, None, None, None]
n = insert(slots, 5, 1, 15)
print(slots[:n])`,
    cpp: `#include <iostream>
#include <stdexcept>
using namespace std;

int insertAt(int a[], int size, int capacity, int k, int value) {   //@init
    if (size == capacity) throw overflow_error("array is full");     //@full
    for (int i = size - 1; i >= k; i--) a[i + 1] = a[i];              //@shift
    a[k] = value;                                                    //@write
    return size + 1;                                                 //@done
}

int main() {
    int a[8] = {10, 20, 30, 40, 50};
    int n = insertAt(a, 5, 8, 1, 15);
    for (int i = 0; i < n; i++) cout << a[i] << " ";
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class Insertion {
    static int insert(int[] a, int size, int k, int value) {        //@init
        if (size == a.length) throw new IllegalStateException("array is full");   //@full
        for (int i = size - 1; i >= k; i--) a[i + 1] = a[i];          //@shift
        a[k] = value;                                                //@write
        return size + 1;                                             //@done
    }

    public static void main(String[] args) {
        int[] a = new int[8];
        int[] start = {10, 20, 30, 40, 50};
        System.arraycopy(start, 0, a, 0, 5);
        int n = insert(a, 5, 1, 15);
        System.out.println(Arrays.toString(Arrays.copyOf(a, n)));
    }
}`,
  },
  lineNotes: {
    init: 'The array has spare capacity after its size elements.',
    full: 'No free slot: a fixed array cannot grow.',
    shift: 'Move one element right, starting from the last one so nothing is overwritten.',
    write: 'The gap is at index k now: put the new value there.',
    done: 'One more element; n − k elements moved.',
  },
  predict: { misconceptions: insMisconceptions },
  practice: (rng) => [
    { id: 'ain-mcq-1', type: 'mcq', prompt: 'Why shift from the end (right to left) when inserting?', options: ['It is faster', 'Moving forwards would overwrite elements before they are moved', 'Arrays can only be read backwards', 'For better caching'], answer: 1, explanation: 'a[k+1] = a[k] destroys the old a[k+1] if it has not been moved yet.', hint: 'Try it on paper with [1, 2, 3].' },
    { id: 'ain-mcq-2', type: 'mcq', prompt: 'Inserting at index 0 of an n-element array shifts how many elements?', options: ['0', '1', 'n − 1', 'n'], answer: 3, explanation: 'Every element moves one place right: n − 0 = n.', hint: 'n − k shifts.' },
    { id: 'ain-mcq-3', type: 'mcq', prompt: 'Insert 15 at index 1 of [10, 20, 30, 40, 50]. How many shifts?', options: ['1', '3', '4', '5'], answer: 2, explanation: '20, 30, 40 and 50 move: 5 − 1 = 4.', hint: 'Count the elements from index 1 onwards.', check: () => traceInsert([10, 20, 30, 40, 50], 1, 15, 8).at(-1).vars.shifts === 4 },
    traceState({
      id: 'ain-trace-1', trace: (i) => traceInsert(i.array, i.index, i.value, 8), input: { array: [3, 5, 7, 9], index: 2, value: 6 }, rng,
      randomInput: (r) => { const a = randomInts(5, 1, 50, r); return { array: a, index: randInt(r, 0, 5), value: randInt(r, 51, 99) }; },
      pick: (s) => s.at(-1), select: (s) => s.vars.array,
      prompt: (i) => `Insert ${i.value} at index ${i.index} into ${list(i.array)}. Type the resulting array.`,
      explanation: (i) => `${list(traceInsert(i.array, i.index, i.value, 8).at(-1).vars.array)}.`,
      hint: 'Everything from the index onwards moves one place right.',
    }),
    predictNext({
      id: 'ain-next-1', trace: (i) => traceInsert(i.array, i.index, i.value, 8), input: { array: [10, 20, 30, 40, 50], index: 1, value: 15 }, rng,
      randomInput: (r) => ({ array: randomInts(5, 1, 50, r), index: randInt(r, 0, 3), value: randInt(r, 51, 99) }),
      inputLabel: (i) => `insert ${i.value} at index ${i.index} into ${list(i.array)}`,
      stateLabel: (cur) => `slots: ${cur.state.array.map((v) => v ?? '_').join(', ')}.`,
      pickIndex: nextAt(['shift', 'write'], 2),
      misconceptions: insMisconceptions,
    }),
    { id: 'ain-err-1', type: 'find-error', prompt: 'After this insert, everything after index k is a copy of the old a[k]. Which line is wrong?', code: `def insert(a, size, k, value):
    for i in range(k, size):
        a[i + 1] = a[i]
    a[k] = value
    return size + 1`, options: ['def insert(a, size, k, value):', 'for i in range(k, size):', 'a[i + 1] = a[i]', 'a[k] = value'], answer: 1, explanation: 'Shifting forwards overwrites a[k+1] with a[k] before a[k+1] moves. Loop from size − 1 down to k.', hint: 'Which direction must the shifting go?' },
  ],
};

// ── Deletion ────────────────────────────────────────────────────────────────
function delMisconceptions({ cur, next }) {
  if (next.line === 'shift') {
    const { i } = next.vars;
    const after = next.state.array;
    const gap = cur.state.array[i];   // the value still sitting in the gap
    return [
      gap !== after[i] ? `Shift a[${i + 1}] = ${gap} one place left into a[${i}] (going from the FRONT of the gap).` : null, // copies the wrong way
      i >= 1 ? `Shift a[${i + 1}] = ${after[i]} one place left into a[${i - 1}] (going from the FRONT of the gap).` : null,   // off by one target
    ].filter(Boolean);
  }
  if (next.line === 'clear') {
    const { size } = next.vars;
    return [`The last slot is now a duplicate: clear it and reduce the size to ${size + 1}.`, `The last slot is now a duplicate: clear it and reduce the size to ${size - 1}.`].filter((m) => !m.endsWith('to -1.'));
  }
  return [];
}

export const arrayDeletion = {
  topicId: 'arrays',
  subtopicId: 'deletion',
  title: 'Array Deletion',
  summary: 'Remove an element by index or by value and close the gap by shifting the later elements one place left.',
  content: {
    introduction: `Deleting from an array leaves a **gap** that must be closed, because the elements have to stay contiguous. To delete index **k**, every element after it moves **one place left**: for i = k to n − 2, a[i] = a[i + 1]. Then the size decreases by one.

This time the shifting goes **from the front of the gap forwards** — the opposite direction to insertion — so each value is read before its slot is overwritten.

Deleting **by value** first has to **find** the value (a linear search, up to n comparisons), then shift. Deleting the **last** element needs no shifting at all, which is why pop() is O(1).

Shortcut when order does not matter: copy the last element into the gap and shrink the size — O(1).`,
    motivation: 'Deletion completes the picture of array costs: cheap at the end, expensive at the front, and order preservation is what makes it O(n).',
    realWorld: ['Removing an item from a shopping cart or playlist', 'Deleting a row from a table', 'Removing a character in a text editor', 'Filtering out invalid records'],
    concepts: ['Gaps are not allowed', 'Shift left from the gap forwards', 'n − 1 − k shifts', 'Delete by value = search + shift', 'O(1) deletion at the end', 'Swap-with-last when order does not matter'],
    howItWorks: ['By value: scan from index 0 until a[i] = value (stop if not found).', 'For i = k to n − 2: a[i] = a[i + 1].', 'Clear the last slot and decrease the size.'],
    complexity: {
      rows: [
        { label: 'Delete at index k', value: 'O(n − k)', note: 'Exactly n − 1 − k shifts.' },
        { label: 'Delete by value', value: 'O(n)', note: 'Search (k + 1 comparisons) plus shifts: n in total.' },
        { label: 'Delete the last element', value: 'O(1)', note: 'No shifts.' },
        { label: 'Extra space', value: 'O(1)', note: 'In place.' },
      ],
      properties: ['In place', 'Order-preserving'],
    },
    advantages: ['Preserves order', 'No extra memory', 'O(1) at the end'],
    limitations: ['O(n) at the front', 'Deleting many elements one by one is O(n²): filter into a new array or use two pointers instead'],
    mistakes: [
      { mistake: 'Shifting from the end backwards.', fix: 'That copies the last element over everything; go from the gap forwards.' },
      { mistake: 'Looping i up to n − 1 and reading a[i + 1].', fix: 'a[n] is out of range; stop at n − 2.' },
      { mistake: 'Deleting while iterating forwards over the same array.', fix: 'The next element shifts into the current index and is skipped.' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array', { minLength: 1, maxLength: 9, min: 0, max: 99 }), selectField('mode', 'Delete by', [{ value: 'index', label: 'Index' }, { value: 'value', label: 'Value (first occurrence)' }]), intField('target', 'Index or value', { min: 0, max: 99 })],
    defaults: { array: [10, 20, 30, 40, 50], mode: 'index', target: 1 },
    presets: [
      { label: 'Delete index 1', input: { array: [10, 20, 30, 40, 50], mode: 'index', target: 1 } },
      { label: 'Delete the value 40', input: { array: [15, 40, 8, 40, 23], mode: 'value', target: 40 } },
      { label: 'Delete the last element (no shifts)', input: { array: [3, 6, 9], mode: 'index', target: 2 } },
      { label: 'Value not present', input: { array: [3, 6, 9], mode: 'value', target: 7 } },
    ],
    random: () => { const a = randomInts(6, 1, 30); return { array: a, mode: 'value', target: a[Math.floor(Math.random() * a.length)] }; },
    trace: ({ array, mode, target }) => traceDelete(array, mode, target),
    View: ArrayView,
    legend: [{ mark: 'compare', label: 'Checked / moving from here' }, { mark: 'found', label: 'Found' }, { mark: 'active', label: 'Moved to here' }, { mark: 'eliminated', label: 'Cleared slot' }],
  },
  code: {
    pseudo: `function deleteValue(a, n, value)              //@init
  k ← −1
  for i ← 0 to n − 1 do
    if a[i] = value then k ← i; stop                //@search
  if k = −1 then return n  (not found)              //@missing
  for i ← k to n − 2 do
    a[i] ← a[i + 1]                                 //@shift
  clear a[n − 1]                                    //@clear
  return n − 1                                      //@done`,
    python: `def delete_value(a, size, value):
    k = -1                                            #@init
    for i in range(size):
        if a[i] == value:
            k = i                                     #@search
            break
    if k == -1:
        return size                                   #@missing
    for i in range(k, size - 1):
        a[i] = a[i + 1]                               #@shift
    a[size - 1] = None                                #@clear
    return size - 1                                   #@done


slots = [15, 40, 8, 40, 23]
n = delete_value(slots, 5, 40)
print(slots[:n])`,
    cpp: `#include <iostream>
using namespace std;

int deleteValue(int a[], int size, int value) {
    int k = -1;                                                      //@init
    for (int i = 0; i < size; i++)
        if (a[i] == value) { k = i; break; }                         //@search
    if (k == -1) return size;                                        //@missing
    for (int i = k; i < size - 1; i++) a[i] = a[i + 1];               //@shift
    a[size - 1] = 0;                                                 //@clear
    return size - 1;                                                 //@done
}

int main() {
    int a[] = {15, 40, 8, 40, 23};
    int n = deleteValue(a, 5, 40);
    for (int i = 0; i < n; i++) cout << a[i] << " ";
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class Deletion {
    static int deleteValue(int[] a, int size, int value) {
        int k = -1;                                                      //@init
        for (int i = 0; i < size; i++)
            if (a[i] == value) { k = i; break; }                         //@search
        if (k == -1) return size;                                        //@missing
        for (int i = k; i < size - 1; i++) a[i] = a[i + 1];               //@shift
        a[size - 1] = 0;                                                 //@clear
        return size - 1;                                                 //@done
    }

    public static void main(String[] args) {
        int[] a = {15, 40, 8, 40, 23};
        int n = deleteValue(a, 5, 40);
        System.out.println(Arrays.toString(Arrays.copyOf(a, n)));
    }
}`,
  },
  lineNotes: {
    init: 'Nothing found yet.',
    search: 'Linear search for the first occurrence.',
    missing: 'Not in the array (or the index is out of range): nothing changes.',
    shift: 'Pull the next element one place left into the gap.',
    clear: 'The last slot now holds a stale copy; the size shrinks by one.',
    done: 'The element is gone and the order of the others is kept.',
  },
  predict: { misconceptions: delMisconceptions },
  practice: (rng) => [
    { id: 'ad-mcq-1', type: 'mcq', prompt: 'Deleting index i of an n-element array shifts how many elements?', options: ['i', 'n − i', 'n − 1 − i', 'n'], answer: 2, explanation: 'Every element after i moves left: indices i + 1 … n − 1, that is n − 1 − i.', hint: 'Count the elements after the gap.' },
    { id: 'ad-mcq-2', type: 'mcq', prompt: 'Why is deleting the last element O(1)?', options: ['Arrays are stored backwards', 'There is nothing after it to shift', 'The array is resized', 'It is not O(1)'], answer: 1, explanation: 'No later elements, so only the size changes.', hint: 'What moves?' },
    { id: 'ad-mcq-3', type: 'mcq', prompt: 'Delete the value 40 from [15, 40, 8, 40, 23]. What is the result?', options: ['[15, 8, 23]', '[15, 8, 40, 23]', '[15, 40, 8, 23]', '[15, 8, 40]'], answer: 1, explanation: 'Only the first 40 (index 1) is removed; the rest shift left.', hint: 'First occurrence only.', check: () => traceDelete([15, 40, 8, 40, 23], 'value', 40).at(-1).vars.array.join() === '15,8,40,23' },
    traceState({
      id: 'ad-trace-1', trace: (i) => traceDelete(i.array, 'index', i.index), input: { array: [10, 20, 30, 40, 50], index: 1 }, rng,
      randomInput: (r) => ({ array: randomInts(6, 1, 50, r), index: randInt(r, 0, 5) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.array,
      prompt: (i) => `Delete index ${i.index} from ${list(i.array)}. Type the resulting array.`,
      explanation: (i) => `${list(traceDelete(i.array, 'index', i.index).at(-1).vars.array)}.`,
      hint: 'Every element after the index moves one place left.',
    }),
    predictNext({
      id: 'ad-next-1', trace: (i) => traceDelete(i.array, 'index', i.index), input: { array: [10, 20, 30, 40, 50], index: 1 }, rng,
      randomInput: (r) => ({ array: randomInts(6, 1, 50, r), index: randInt(r, 0, 3) }),
      inputLabel: (i) => `delete index ${i.index} from ${list(i.array)}`,
      stateLabel: (cur) => `array: ${cur.state.array.map((v) => v ?? '_').join(', ')}.`,
      pickIndex: nextAt(['shift', 'clear'], 2),
      misconceptions: delMisconceptions,
    }),
    { id: 'ad-err-1', type: 'find-error', prompt: 'This deletion crashes with an index error. Which line is wrong?', code: `def delete_at(a, size, k):
    for i in range(k, size):
        a[i] = a[i + 1]
    return size - 1`, options: ['def delete_at(a, size, k):', 'for i in range(k, size):', 'a[i] = a[i + 1]', 'return size - 1'], answer: 1, explanation: 'At i = size − 1 it reads a[size], which can be past the end. Loop to size − 1 exclusive: range(k, size - 1).', hint: 'What is the largest i + 1?' },
  ],
};

export default [arrayIntroduction, arrayTraversal, arrayInsertion, arrayDeletion];
