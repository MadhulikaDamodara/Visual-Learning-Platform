import {
  traceBubbleSort, traceHeapSort, traceInsertionSort, traceMergeSort, traceQuickSort, traceSelectionSort,
} from '../algorithms/sorting';
import ArrayView from '../engine/views/ArrayView';
import HeapView from '../engine/views/HeapView';
import { listField } from '../engine/fields';
import { randomDistinct, randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';
import { mergeComparisons, permutations, range } from '../practice/checks';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
// Random inputs are small distinct values so a student can work them by hand.
// Misconception options reuse the tracers' exact wording (a test checks this), so the
// right answer cannot be spotted from the phrasing — only by following the algorithm.
const smallArray = (n, hi = 9) => (rng) => randomDistinct(n, 1, hi, rng);
const listLabel = (a) => `[${a.join(', ')}]`;
const pickAny = (line) => (steps, rng) => {
  const idx = steps.map((s, i) => (s.line === line ? i : -1)).filter((i) => i > 0 && i < steps.length - 1);
  return idx.length ? pickOne(rng, idx) : -1;
};

const bubbleCompare = (j, p, q) => `Compare a[${j}]=${p} and a[${j + 1}]=${q}: ${p > q ? `${p} > ${q}, so they are out of order` : `${p} ≤ ${q}, already in order — no swap`}.`;
function bubbleMisconceptions({ cur }) {
  const a = cur.state.array;
  const { n, i, j } = cur.vars;
  const [x, y] = [a[j], a[j + 1]];
  const out = [];
  if (x > y) {
    out.push(`Swap them: ${y} moves right, ${x} moves left.`); // swaps the wrong way round
    if (j + 2 < n) out.push(bubbleCompare(j + 1, y, a[j + 2])); // moves on without swapping
  } else {
    out.push(`Swap them: ${x} moves right, ${y} moves left.`); // swaps pairs that are already in order
    if (j + 2 < n) out.push(bubbleCompare(j + 1, y, a[j + 2])); // ignores that the pass has ended
  }
  out.push(`No swaps in pass ${i + 1}, so every neighbour pair is in order — the array is sorted. Stop early.`);
  out.push(`End of pass ${i + 1}: ${a[n - 1 - i]} is now fixed at index ${n - 1 - i}. There were swaps, so continue.`);
  return out;
}

const selectionCompare = (j, v, min) => `Is a[${j}]=${v} smaller than the current minimum ${min}? ${v < min ? 'Yes.' : 'No.'}`;
function selectionMisconceptions({ cur }) {
  const a = cur.state.array;
  const { i, j, minIdx } = cur.vars;
  const min = a[minIdx];
  const out = [];
  if (a[j] < min) {
    out.push(`Swap the minimum ${a[j]} into position ${i} (it trades places with ${a[i]}).`); // swaps at once instead of finishing the scan
    if (j + 1 < a.length) out.push(selectionCompare(j + 1, a[j + 1], min)); // forgets to update the minimum
  } else {
    out.push(`New minimum found: ${a[j]} at index ${j}.`); // compares the wrong way round
    if (j + 1 < a.length) out.push(selectionCompare(j + 1, a[j + 1], a[j]));
  }
  out.push(minIdx === i ? `The minimum is already at index ${i}; no swap needed.` : `Swap the minimum ${min} into position ${i} (it trades places with ${a[i]}).`); // stops scanning early
  return out;
}

const insertionCompare = (j, v, key, greater = v > key) => `Is a[${j}]=${v} > key ${key}? ${greater ? `Yes — shift ${v} one place right.` : 'No — the key goes just after it.'}`;
function insertionMisconceptions({ cur }) {
  const a = cur.state.array;
  const { i, key } = cur.vars;
  return [
    insertionCompare(i - 1, a[i - 1], key, !(a[i - 1] > key)), // misjudges the comparison
    i - 1 > 0 ? insertionCompare(0, a[0], key) : null, // scans the prefix from the left
    `Place key ${key} at index ${i}. Now a[0..${i}] is sorted.`, // assumes the key is already in place
    `Place key ${key} at index 0. Now a[0..${i}] is sorted.`,
  ];
}

function mergeMisconceptions({ cur }) {
  const a = cur.state.array;
  const { lo, mid, hi } = cur.vars;
  const out = [];
  // Sorts the right half first.
  out.push(mid + 1 < hi ? `Split a[${mid + 1}..${hi}] into a[${mid + 1}..${Math.floor((mid + 1 + hi) / 2)}] and a[${Math.floor((mid + 1 + hi) / 2) + 1}..${hi}] (mid = ${Math.floor((mid + 1 + hi) / 2)}).` : `a[${hi}..${hi}] has 1 element — already sorted (base case).`);
  // Merges before the halves are sorted.
  out.push(`Merge: copy the sorted halves left=[${a.slice(lo, mid + 1).join(', ')}] and right=[${a.slice(mid + 1, hi + 1).join(', ')}].`);
  // Uses the wrong midpoint.
  const m2 = Math.floor((lo + mid) / 2) + 1;
  if (m2 < mid) out.push(`Split a[${lo}..${mid}] into a[${lo}..${m2}] and a[${m2 + 1}..${mid}] (mid = ${m2}).`);
  return out;
}

const quickCompare = (j, v, pivot, le = v <= pivot) => `a[${j}]=${v} ${le ? '≤' : '>'} pivot ${pivot}${le ? ' → grow the left zone and swap it in.' : ' → leave it on the right side.'}`;
function quickMisconceptions({ cur }) {
  const a = cur.state.array;
  const { lo, hi, pivot } = cur.vars;
  return [
    quickCompare(lo, a[lo], pivot, !(a[lo] <= pivot)), // misjudges the comparison
    hi - 1 > lo ? quickCompare(hi - 1, a[hi - 1], pivot) : null, // scans from the right end
    quickCompare(lo, a[lo], a[lo]), // uses the first element as the pivot
    `i = ${lo}; swap a[${lo}] and a[${hi}] → ${pivot} joins the left zone.`, // moves the pivot before partitioning
    `Put the pivot ${pivot} at index ${lo}: everything left is ≤ ${pivot}, everything right is > ${pivot}. Its position is final.`,
  ];
}

function heapMisconceptions({ cur }) {
  const a = cur.state.array;
  const { end } = cur.vars;
  const out = [
    `Move the maximum ${a[0]} from the root to index ${end - 1} (its final place). The heap shrinks to size ${end - 1}.`, // forgets to sift down
    `Extract: a[0]=${a[0]} is at least as large as its children — heap property holds here.`, // assumes the heap is still valid
  ];
  if (end > 1) out.push(`Extract: left child a[1]=${a[1]} ${a[1] > a[0] ? '≤' : '>'} a[0]=${a[0]}.`); // misjudges the comparison
  if (end > 2) out.push(`Extract: right child a[2]=${a[2]} ${a[2] > a[0] ? '>' : '≤'} current largest a[0]=${a[0]}.`); // checks the right child first
  return out;
}

// Shared visual configuration for every sorting lesson.
const sortingVisual = (trace, View = ArrayView, legend = []) => ({
  fields: [listField('array', 'Array to sort', { minLength: 1, maxLength: 12, min: -99, max: 99 }, '1–12 whole numbers from -99 to 99, separated by commas or spaces')],
  defaults: { array: [5, 1, 4, 2, 8] },
  presets: [
    { label: 'Classic example [5, 1, 4, 2, 8]', input: { array: [5, 1, 4, 2, 8] } },
    { label: 'Already sorted (best case)', input: { array: [1, 2, 3, 4, 5, 6] } },
    { label: 'Reversed (worst case for many sorts)', input: { array: [6, 5, 4, 3, 2, 1] } },
    { label: 'With duplicates', input: { array: [3, 1, 3, 2, 1, 3] } },
    { label: 'Nearly sorted', input: { array: [1, 2, 4, 3, 5, 6, 8, 7] } },
    { label: 'Negative numbers', input: { array: [0, -7, 12, -3, 5] } },
  ],
  random: () => ({ array: randomInts(8, 1, 60) }),
  trace: ({ array }) => trace(array),
  View,
  legend: [
    { mark: 'compare', label: 'Comparing' },
    { mark: 'swap', label: 'Swapped / written' },
    { mark: 'sorted', label: 'In final position' },
    ...legend,
  ],
});


// ═════════════════════════════════════════════════════════════════════════════
export const bubbleSort = {
  topicId: 'sorting',
  subtopicId: 'bubble-sort',
  title: 'Bubble Sort',
  summary: 'Repeatedly swap adjacent out-of-order pairs until a full pass makes no swaps.',
  content: {
    introduction: `**Bubble sort** sorts a list by walking through it again and again, comparing each pair of **neighbouring** elements and swapping them if they are in the wrong order.

After the first pass the largest value has "bubbled up" to the last position; after the second pass the second-largest is in place, and so on. With the *early-exit* optimisation, the algorithm stops as soon as a full pass makes no swaps.`,
    motivation: `Bubble sort is rarely used for real data, but it is the clearest first example of how a sorting algorithm makes progress: one local comparison at a time, with a provable guarantee (the largest unsorted value reaches its place each pass). Understanding *why* it is slow is the motivation for every faster algorithm that follows.`,
    realWorld: [
      'Teaching sorting, loop invariants and complexity analysis',
      'Checking whether a short list is already sorted (one pass, no swaps → O(n))',
      'Tiny, nearly-sorted inputs on very constrained hardware where code size matters more than speed',
    ],
    concepts: [
      'Adjacent comparison and swap',
      'Pass: one sweep from the start to the end of the unsorted part',
      'Invariant: after pass k, the last k positions hold the k largest values in order',
      'Early exit: a pass with zero swaps proves the array is sorted',
      'Stable: equal values are never swapped (we only swap when a[j] > a[j+1])',
      'In-place: only a constant amount of extra memory',
    ],
    howItWorks: [
      'Set n to the length of the array.',
      'For pass i = 0, 1, …, n−2: set swapped = false.',
      'For j from 0 to n−2−i, compare a[j] with a[j+1].',
      'If a[j] > a[j+1], swap them and set swapped = true.',
      'After the inner loop, a[n−1−i] is in its final position.',
      'If swapped is still false, no pair was out of order — stop early.',
    ],
    complexity: {
      rows: [
        { label: 'Best case', value: 'O(n)', note: 'Already sorted: one pass of n−1 comparisons, no swaps, then early exit.' },
        { label: 'Average case', value: 'O(n²)', note: 'About n²/4 swaps on random data.' },
        { label: 'Worst case', value: 'O(n²)', note: 'Reversed input: n(n−1)/2 comparisons and n(n−1)/2 swaps.' },
        { label: 'Extra space', value: 'O(1)', note: 'Only loop counters and a temporary for swapping.' },
      ],
      properties: ['Stable', 'In-place', 'Adaptive (with early exit)'],
    },
    advantages: ['Very simple to write and to prove correct', 'Stable and in-place', 'Detects an already-sorted array in a single O(n) pass'],
    limitations: ['O(n²) comparisons and swaps — far too slow for large inputs', 'Makes many more swaps than selection sort', 'Small values near the end move left only one position per pass ("turtles")'],
    mistakes: [
      { mistake: 'Running the inner loop to n−1 every pass.', fix: 'The last i positions are already final, so the inner loop only needs to go to n−2−i. Going further is correct but wastes comparisons.' },
      { mistake: 'Inner loop bound j < n instead of j < n−1−i, then reading a[j+1].', fix: 'That reads past the end of the array. The last pair compared is (n−2−i, n−1−i).' },
      { mistake: 'Thinking bubble sort is O(n) in general because of the early exit.', fix: 'Early exit only helps when the data is already (nearly) sorted; the average and worst cases are still O(n²).' },
      { mistake: 'Swapping when a[j] >= a[j+1].', fix: 'Swapping equal elements breaks stability. Use strictly greater-than.' },
    ],
  },
  visual: sortingVisual(traceBubbleSort),
  code: {
    pseudo: `procedure bubbleSort(A)
  n ← length(A)
  for i ← 0 to n − 2 do                 //@outer
    swapped ← false
    for j ← 0 to n − 2 − i do
      if A[j] > A[j + 1] then           //@compare
        swap A[j] and A[j + 1]          //@swap
        swapped ← true
    if swapped = false then stop        //@check
  return A                              //@done`,
    python: `def bubble_sort(a):
    n = len(a)
    for i in range(n - 1):                      #@outer
        swapped = False
        for j in range(n - 1 - i):
            if a[j] > a[j + 1]:                 #@compare
                a[j], a[j + 1] = a[j + 1], a[j] #@swap
                swapped = True
        if not swapped:                         #@check
            break
    return a                                    #@done


print(bubble_sort([5, 1, 4, 2, 8]))`,
    cpp: `#include <iostream>
#include <vector>
#include <utility>
using namespace std;

void bubbleSort(vector<int>& a) {
    int n = a.size();
    for (int i = 0; i < n - 1; i++) {           //@outer
        bool swapped = false;
        for (int j = 0; j < n - 1 - i; j++) {
            if (a[j] > a[j + 1]) {              //@compare
                swap(a[j], a[j + 1]);           //@swap
                swapped = true;
            }
        }
        if (!swapped) break;                    //@check
    }
}                                               //@done

int main() {
    vector<int> a = {5, 1, 4, 2, 8};
    bubbleSort(a);
    for (int x : a) cout << x << " ";
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class BubbleSort {
    static void bubbleSort(int[] a) {
        int n = a.length;
        for (int i = 0; i < n - 1; i++) {       //@outer
            boolean swapped = false;
            for (int j = 0; j < n - 1 - i; j++) {
                if (a[j] > a[j + 1]) {          //@compare
                    int t = a[j];               //@swap
                    a[j] = a[j + 1];
                    a[j + 1] = t;
                    swapped = true;
                }
            }
            if (!swapped) break;                //@check
        }
    }                                           //@done

    public static void main(String[] args) {
        int[] a = {5, 1, 4, 2, 8};
        bubbleSort(a);
        System.out.println(Arrays.toString(a));
    }
}`,
  },
  lineNotes: {
    outer: 'Start pass i. The last i elements are already in their final positions, so this pass only needs to look at the front part.',
    compare: 'Compare a pair of neighbours. Only a strictly greater left value counts as "out of order", which keeps the sort stable.',
    swap: 'Swap the neighbours so the larger one moves one step to the right.',
    check: 'If this whole pass made no swaps, every neighbour pair is in order, so the array is sorted and we can stop early.',
    done: 'The array is sorted.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: bubbleMisconceptions },
  practice: (rng) => [
    { id: 'bubble-mcq-1', type: 'mcq', prompt: 'After the FIRST pass of bubble sort (ascending), which statement is always true?', options: ['The smallest element is at index 0', 'The largest element is at the last index', 'The array is half sorted', 'Exactly one swap was made'], answer: 1, explanation: 'Each comparison carries the larger value forward, so the maximum is carried all the way to the end during pass 1.', hint: 'Follow the largest value: what happens to it every time it is compared?' , check: () => permutations(range(1, 5)).every((p) => traceBubbleSort(p).find((s) => s.line === 'check').state.array.at(-1) === 5) },
    { id: 'bubble-mcq-2', type: 'mcq', prompt: 'Why does bubble sort compare with ">" rather than ">="?', options: ['It is faster', 'To keep equal elements in their original order (stability)', 'To avoid an infinite loop', 'It makes no difference'], answer: 1, explanation: 'With ">=", equal neighbours would be swapped, changing their relative order — the sort would no longer be stable.', hint: 'Think about two equal values with different labels, e.g. 3a and 3b.' },
    { id: 'bubble-out-1', type: 'predict-output', prompt: 'How many swaps does bubble sort make on [5, 1, 4, 2, 8]?', options: ['2', '3', '4', '6'], answer: 2, explanation: 'Pass 1 swaps (5,1), (5,4), (5,2) — 3 swaps. Pass 2 swaps (4,2) — 1 swap. Pass 3 makes none, so it stops. Total = 4.', hint: 'Count the inversions: pairs (i<j) with a[i] > a[j].', check: () => traceBubbleSort([5, 1, 4, 2, 8]).at(-1).counters.swaps === 4 },
    traceState({ id: 'bubble-trace-1', trace: traceBubbleSort, input: [6, 2, 9, 1, 5], randomInput: smallArray(5), rng, pick: (s) => s.find((x) => x.line === 'check'), prompt: (a) => `Trace bubble sort on ${listLabel(a)}. Type the array after the FIRST pass (comma-separated).`, hint: (a) => `Compare (a[0], a[1]), then (a[1], a[2]), … up to (a[${a.length - 2}], a[${a.length - 1}]), swapping whenever the left value is bigger. Swaps change what the next pair contains.` }),
    predictNext({ id: 'bubble-next-1', trace: traceBubbleSort, input: [3, 1, 2, 5, 4], randomInput: smallArray(5), rng, pickIndex: pickAny('compare'), misconceptions: bubbleMisconceptions }),
    { id: 'bubble-err-1', type: 'find-error', prompt: 'This bubble sort sometimes crashes with an index error. Which line is wrong?', code: `def bubble_sort(a):
    n = len(a)
    for i in range(n - 1):
        for j in range(n - i):
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]`, options: ['for i in range(n - 1):', 'for j in range(n - i):', 'if a[j] > a[j + 1]:', 'a[j], a[j + 1] = a[j + 1], a[j]'], answer: 1, explanation: 'When i = 0, j reaches n − 1 and a[j + 1] is a[n], past the end. The bound must be n − 1 − i.', hint: 'What is the largest value j takes when i = 0, and what index does a[j + 1] then read?' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const selectionSort = {
  topicId: 'sorting',
  subtopicId: 'selection-sort',
  title: 'Selection Sort',
  summary: 'Repeatedly find the minimum of the unsorted part and swap it to the front.',
  content: {
    introduction: `**Selection sort** divides the array into a sorted prefix (initially empty) and an unsorted suffix. In each pass it **selects** the smallest value in the unsorted part and swaps it to the end of the sorted prefix.

It always performs the same number of comparisons regardless of the input, but at most **n − 1 swaps** — fewer than any other simple sort.`,
    motivation: 'Selection sort shows the "find the best remaining candidate" pattern that also appears in heap sort, Prim\'s and Dijkstra\'s algorithms. It is also useful when writing to memory is expensive, because it swaps so rarely.',
    realWorld: ['Sorting where writes are costly (e.g. flash/EEPROM), since it makes at most n−1 swaps', 'Finding the k smallest items by running only k passes', 'Teaching the minimum-selection pattern used by heap sort'],
    concepts: ['Sorted prefix / unsorted suffix', 'Linear scan for the minimum', 'One swap per pass', 'Not adaptive: sorted input still costs n(n−1)/2 comparisons', 'Not stable in its standard array form'],
    howItWorks: [
      'For i = 0 to n−2, assume a[i] is the minimum of a[i..n−1] (minIdx = i).',
      'Scan j = i+1 … n−1; whenever a[j] < a[minIdx], set minIdx = j.',
      'Swap a[i] with a[minIdx] (skip if they are the same position).',
      'Now a[0..i] is sorted and holds the i+1 smallest values.',
    ],
    complexity: {
      rows: [
        { label: 'Best case', value: 'O(n²)', note: 'Still scans the whole unsorted part every pass.' },
        { label: 'Average case', value: 'O(n²)', note: 'Exactly n(n−1)/2 comparisons for every input.' },
        { label: 'Worst case', value: 'O(n²)', note: 'Same comparisons; at most n−1 swaps.' },
        { label: 'Extra space', value: 'O(1)', note: 'In-place.' },
      ],
      properties: ['In-place', 'Not stable', 'Not adaptive', 'At most n−1 swaps'],
    },
    advantages: ['Minimal number of swaps (≤ n−1)', 'Simple, predictable running time', 'In-place'],
    limitations: ['Always O(n²) comparisons, even on sorted input', 'Not stable: a long-distance swap can jump an element over an equal one', 'Slower than insertion sort on nearly sorted data'],
    mistakes: [
      { mistake: 'Swapping every time a smaller element is found during the scan.', fix: 'Only remember its index; do one swap after the scan finishes. Otherwise you have written a slow variant of exchange sort.' },
      { mistake: 'Assuming selection sort is stable.', fix: 'Sorting [2a, 2b, 1] swaps 2a with 1, giving [1, 2b, 2a] — the equal 2s changed order.' },
      { mistake: 'Starting the inner loop at j = i.', fix: 'Comparing a[i] with itself is harmless but wasteful; start at i + 1.' },
    ],
  },
  visual: sortingVisual(traceSelectionSort, ArrayView, [{ mark: 'min', label: 'Current minimum' }]),
  code: {
    pseudo: `procedure selectionSort(A)
  n ← length(A)
  for i ← 0 to n − 2 do
    minIdx ← i                          //@init-min
    for j ← i + 1 to n − 1 do
      if A[j] < A[minIdx] then          //@compare
        minIdx ← j                      //@new-min
    swap A[i] and A[minIdx]             //@swap
  return A                              //@done`,
    python: `def selection_sort(a):
    n = len(a)
    for i in range(n - 1):
        min_idx = i                           #@init-min
        for j in range(i + 1, n):
            if a[j] < a[min_idx]:             #@compare
                min_idx = j                   #@new-min
        a[i], a[min_idx] = a[min_idx], a[i]   #@swap
    return a                                  #@done


print(selection_sort([5, 1, 4, 2, 8]))`,
    cpp: `#include <iostream>
#include <vector>
#include <utility>
using namespace std;

void selectionSort(vector<int>& a) {
    int n = a.size();
    for (int i = 0; i < n - 1; i++) {
        int minIdx = i;                         //@init-min
        for (int j = i + 1; j < n; j++) {
            if (a[j] < a[minIdx]) {             //@compare
                minIdx = j;                     //@new-min
            }
        }
        swap(a[i], a[minIdx]);                  //@swap
    }
}                                               //@done

int main() {
    vector<int> a = {5, 1, 4, 2, 8};
    selectionSort(a);
    for (int x : a) cout << x << " ";
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class SelectionSort {
    static void selectionSort(int[] a) {
        int n = a.length;
        for (int i = 0; i < n - 1; i++) {
            int minIdx = i;                     //@init-min
            for (int j = i + 1; j < n; j++) {
                if (a[j] < a[minIdx]) {         //@compare
                    minIdx = j;                 //@new-min
                }
            }
            int t = a[i];                       //@swap
            a[i] = a[minIdx];
            a[minIdx] = t;
        }
    }                                           //@done

    public static void main(String[] args) {
        int[] a = {5, 1, 4, 2, 8};
        selectionSort(a);
        System.out.println(Arrays.toString(a));
    }
}`,
  },
  lineNotes: {
    'init-min': 'Begin a pass: provisionally treat the first unsorted element as the minimum.',
    compare: 'Check whether this element beats the best (smallest) value seen so far in this pass.',
    'new-min': 'Remember the position of the new smallest value — no swap yet.',
    swap: 'One swap per pass puts the minimum at the boundary of the sorted prefix.',
    done: 'All passes complete; the array is sorted.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: selectionMisconceptions },
  practice: (rng) => [
    { id: 'sel-mcq-1', type: 'mcq', prompt: 'How many comparisons does selection sort make on an already sorted array of 6 elements?', options: ['5', '6', '15', '36'], answer: 2, explanation: 'Selection sort is not adaptive: it always makes n(n−1)/2 = 6·5/2 = 15 comparisons.', hint: 'Pass i scans n−1−i elements. Add them up.', check: () => traceSelectionSort([1, 2, 3, 4, 5, 6]).at(-1).counters.comparisons === 15 },
    { id: 'sel-mcq-2', type: 'mcq', prompt: 'What is the maximum number of swaps selection sort performs on n elements?', options: ['n − 1', 'n', 'n log n', 'n(n−1)/2'], answer: 0, explanation: 'Exactly one (possibly trivial) swap per pass and there are n − 1 passes.', hint: 'How many swaps happen in one pass?' , check: () => Math.max(...permutations(range(1, 5)).map((p) => traceSelectionSort(p).at(-1).counters.swaps)) === 5 - 1 },
    { id: 'sel-mcq-3', type: 'mcq', prompt: 'Sorting [2a, 2b, 1] with selection sort gives [1, 2b, 2a]. What property does this show it lacks?', options: ['In-place', 'Stability', 'Adaptivity', 'Correctness'], answer: 1, explanation: 'The two equal keys 2a and 2b swapped relative order, so the algorithm is not stable.', hint: 'Look at the two 2s.' },
    traceState({ id: 'sel-trace-1', trace: traceSelectionSort, input: [29, 10, 14, 37, 13], randomInput: (rng) => randomDistinct(5, 10, 40, rng), rng, pick: (s) => s.filter((x) => x.line === 'swap')[1], prompt: (a) => `Trace selection sort on ${listLabel(a)}. Type the array after the SECOND pass.`, hint: (a) => `Pass 1 brings the minimum (${Math.min(...a)}) to index 0. Pass 2 finds the minimum of the rest and swaps it to index 1.` }),
    predictNext({ id: 'sel-next-1', trace: traceSelectionSort, input: [4, 2, 3, 1, 5], randomInput: smallArray(5), rng, pickIndex: pickAny('compare'), misconceptions: selectionMisconceptions }),
    { id: 'sel-err-1', type: 'find-error', prompt: 'This selection sort returns a wrong order. Which line has the bug?', code: `for i in range(n - 1):
    min_idx = i
    for j in range(i + 1, n):
        if a[j] < a[i]:
            min_idx = j
    a[i], a[min_idx] = a[min_idx], a[i]`, options: ['min_idx = i', 'for j in range(i + 1, n):', 'if a[j] < a[i]:', 'a[i], a[min_idx] = a[min_idx], a[i]'], answer: 2, explanation: 'It must compare against the best so far, a[min_idx]. Comparing with a[i] just finds the LAST element smaller than a[i], not the minimum.', hint: 'Which value should each a[j] be compared against?' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const insertionSort = {
  topicId: 'sorting',
  subtopicId: 'insertion-sort',
  title: 'Insertion Sort',
  summary: 'Grow a sorted prefix by inserting each new element into its correct place.',
  content: {
    introduction: `**Insertion sort** works the way many people sort playing cards in their hand. The first element on its own is a sorted prefix. Each following element (the **key**) is taken out, larger elements of the prefix are **shifted** one place right, and the key is dropped into the gap.`,
    motivation: 'Insertion sort is the fastest simple sort on small or nearly sorted inputs. That is why real library sorts (e.g. Timsort in Python and Java, introsort in C++) switch to insertion sort for short sub-arrays.',
    realWorld: ['Small-subarray step inside Timsort (Python, Java) and introsort (C++ std::sort)', 'Keeping a small list sorted as new items arrive (online sorting)', 'Nearly sorted data such as a leaderboard after a few score changes'],
    concepts: ['Sorted prefix a[0..i−1]', 'Key element and shifting (not swapping)', 'Adaptive: work is proportional to the number of inversions', 'Stable: shift only while a[j] > key', 'Online: can sort data as it arrives'],
    howItWorks: [
      'For i = 1 to n−1, store key = a[i].',
      'Set j = i−1. While j ≥ 0 and a[j] > key: copy a[j] to a[j+1] and decrease j.',
      'Write the key into a[j+1].',
      'Now a[0..i] is sorted.',
    ],
    complexity: {
      rows: [
        { label: 'Best case', value: 'O(n)', note: 'Already sorted: each key needs one comparison and no shifts.' },
        { label: 'Average case', value: 'O(n²)', note: 'About n²/4 shifts on random data.' },
        { label: 'Worst case', value: 'O(n²)', note: 'Reversed input: every key shifts past the whole prefix.' },
        { label: 'Extra space', value: 'O(1)', note: 'Only the key variable.' },
      ],
      properties: ['Stable', 'In-place', 'Adaptive', 'Online'],
    },
    advantages: ['Excellent on small and nearly sorted inputs', 'Stable, in-place and online', 'Shifts (one write) are cheaper than swaps (three writes)'],
    limitations: ['O(n²) on random or reversed data', 'Many element moves when the array is far from sorted'],
    mistakes: [
      { mistake: 'Using a[j] >= key in the while condition.', fix: 'That moves equal elements past each other and breaks stability. Use a[j] > key.' },
      { mistake: 'Forgetting j >= 0 in the loop condition.', fix: 'When the key is the smallest so far, j becomes −1 and a[j] would read out of bounds.' },
      { mistake: 'Writing the key to a[j] instead of a[j+1] after the loop.', fix: 'The loop stops one position BEFORE the gap, so the key goes to j+1.' },
    ],
  },
  visual: sortingVisual(traceInsertionSort, ArrayView, [{ mark: 'key', label: 'Key / gap' }, { mark: 'found', label: 'Key inserted' }]),
  code: {
    pseudo: `procedure insertionSort(A)
  for i ← 1 to length(A) − 1 do
    key ← A[i]                          //@key
    j ← i − 1
    while j ≥ 0 and A[j] > key do       //@compare
      A[j + 1] ← A[j]                   //@shift
      j ← j − 1
    A[j + 1] ← key                      //@insert
  return A                              //@done`,
    python: `def insertion_sort(a):
    for i in range(1, len(a)):
        key = a[i]                        #@key
        j = i - 1
        while j >= 0 and a[j] > key:      #@compare
            a[j + 1] = a[j]               #@shift
            j -= 1
        a[j + 1] = key                    #@insert
    return a                              #@done


print(insertion_sort([5, 1, 4, 2, 8]))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

void insertionSort(vector<int>& a) {
    for (int i = 1; i < (int)a.size(); i++) {
        int key = a[i];                         //@key
        int j = i - 1;
        while (j >= 0 && a[j] > key) {          //@compare
            a[j + 1] = a[j];                    //@shift
            j--;
        }
        a[j + 1] = key;                         //@insert
    }
}                                               //@done

int main() {
    vector<int> a = {5, 1, 4, 2, 8};
    insertionSort(a);
    for (int x : a) cout << x << " ";
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class InsertionSort {
    static void insertionSort(int[] a) {
        for (int i = 1; i < a.length; i++) {
            int key = a[i];                     //@key
            int j = i - 1;
            while (j >= 0 && a[j] > key) {      //@compare
                a[j + 1] = a[j];                //@shift
                j--;
            }
            a[j + 1] = key;                     //@insert
        }
    }                                           //@done

    public static void main(String[] args) {
        int[] a = {5, 1, 4, 2, 8};
        insertionSort(a);
        System.out.println(Arrays.toString(a));
    }
}`,
  },
  lineNotes: {
    key: 'Lift out the next element; everything to its left is already sorted.',
    compare: 'Keep moving left while the prefix element is larger than the key (and we have not run off the start).',
    shift: 'Copy the larger element one place right, opening a gap for the key.',
    insert: 'Drop the key into the gap. The prefix is now one element longer and still sorted.',
    done: 'Every element has been inserted; the array is sorted.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: insertionMisconceptions },
  practice: (rng) => [
    { id: 'ins-mcq-1', type: 'mcq', prompt: 'On which input is insertion sort fastest?', options: ['Reversed', 'Random', 'Already sorted', 'All the same speed'], answer: 2, explanation: 'Each key is compared once with its left neighbour and never shifted: O(n).', hint: 'How many shifts does a key need if it is already larger than everything to its left?' , check: () => { const cmp = (a) => traceInsertionSort(a).at(-1).counters.comparisons; const sorted = cmp(range(1, 6)); return sorted === 5 && permutations(range(1, 6)).every((p) => cmp(p) >= sorted) && cmp([6, 5, 4, 3, 2, 1]) > sorted; } },
    { id: 'ins-mcq-2', type: 'mcq', prompt: 'Why do library sorts such as Timsort use insertion sort for small runs?', options: ['It is O(n log n)', 'Low overhead and very fast on short or nearly sorted data', 'It uses less memory than O(1)', 'It is the only stable sort'], answer: 1, explanation: 'For small n the constant factors dominate, and insertion sort has tiny overhead and adapts to existing order.', hint: 'Think constant factors, not Big-O.' },
    { id: 'ins-out-1', type: 'predict-output', prompt: 'How many shifts does insertion sort perform on [4, 3, 2, 1]?', options: ['3', '4', '6', '10'], answer: 2, explanation: 'Keys 3, 2, 1 shift past 1, 2 and 3 elements respectively: 1 + 2 + 3 = 6 (equal to the number of inversions).', hint: 'Count inversions: pairs that are out of order.', check: () => traceInsertionSort([4, 3, 2, 1]).at(-1).counters.shifts === 6 },
    traceState({ id: 'ins-trace-1', trace: traceInsertionSort, input: [7, 4, 9, 2, 6], randomInput: smallArray(5), rng, pick: (s) => s.filter((x) => x.line === 'insert')[2], prompt: (a) => `Trace insertion sort on ${listLabel(a)}. Type the array after the THIRD key (${a[3]}) has been inserted.`, hint: (a) => `Insert ${a[1]}, then ${a[2]}, then ${a[3]} into the sorted prefix on their left. Each key shifts the larger values one place right.` }),
    predictNext({ id: 'ins-next-1', trace: traceInsertionSort, input: [3, 5, 1, 4], randomInput: smallArray(5), rng, pickIndex: (s, rng) => { const k = pickAny('key')(s, rng); return s[k]?.vars.i >= 2 ? k : s.findLastIndex((x) => x.line === 'key'); }, misconceptions: insertionMisconceptions }),
    { id: 'ins-err-1', type: 'find-error', prompt: 'This insertion sort loses values. Which line is wrong?', code: `for i in range(1, len(a)):
    key = a[i]
    j = i - 1
    while j >= 0 and a[j] > key:
        a[j + 1] = a[j]
        j -= 1
    a[j] = key`, options: ['key = a[i]', 'while j >= 0 and a[j] > key:', 'a[j + 1] = a[j]', 'a[j] = key'], answer: 3, explanation: 'The loop exits with j one position left of the gap, so the key belongs at a[j + 1]. Writing a[j] overwrites a valid element (or a[-1] in Python!).', hint: 'Where is the gap when the while loop stops?' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const mergeSort = {
  topicId: 'sorting',
  subtopicId: 'merge-sort',
  title: 'Merge Sort',
  summary: 'Divide in halves, sort each half recursively, then merge the two sorted halves.',
  content: {
    introduction: `**Merge sort** is a *divide and conquer* algorithm:

1. **Divide** the array into two halves.
2. **Conquer**: sort each half recursively (a one-element array is already sorted).
3. **Combine**: **merge** the two sorted halves into one sorted array by repeatedly taking the smaller front element.

Its running time is **O(n log n)** for every input, and it is **stable**.`,
    motivation: 'Merge sort was one of the first algorithms to beat the O(n²) barrier. The merge step is also the basis of external sorting (sorting data that does not fit in memory) and of counting inversions.',
    realWorld: ['External sorting of huge files on disk (merge sorted runs)', 'Timsort (Python, Java objects) is a merge sort hybrid', 'Sorting linked lists (no random access needed)', 'Counting inversions / measuring how different two rankings are'],
    concepts: ['Divide and conquer', 'Recursion and the base case (size ≤ 1)', 'Merging two sorted sequences in linear time', 'Recurrence T(n) = 2T(n/2) + O(n) = O(n log n)', 'Stability via taking from the left on ties', 'O(n) auxiliary memory for the temporary halves'],
    howItWorks: [
      'If lo ≥ hi the range has at most one element: return.',
      'mid = ⌊(lo + hi) / 2⌋. Recursively sort a[lo..mid] and a[mid+1..hi].',
      'Copy both halves to temporary arrays left and right.',
      'While both have elements, write the smaller front element to a[k] (on a tie take from left).',
      'Copy whatever remains of either half.',
    ],
    complexity: {
      rows: [
        { label: 'Best case', value: 'O(n log n)', note: 'Always splits fully and merges every level.' },
        { label: 'Average case', value: 'O(n log n)', note: 'log₂ n levels, O(n) work per level.' },
        { label: 'Worst case', value: 'O(n log n)', note: 'Guaranteed — no bad inputs.' },
        { label: 'Extra space', value: 'O(n)', note: 'Temporary arrays during merging (plus O(log n) recursion stack).' },
      ],
      properties: ['Stable', 'Not in-place (array version)', 'Guaranteed O(n log n)', 'Divide and conquer'],
    },
    advantages: ['Guaranteed O(n log n) on every input', 'Stable', 'Works well on linked lists and for external (disk) sorting', 'Easy to parallelise'],
    limitations: ['Needs O(n) extra memory for arrays', 'Slower than quick sort in practice on in-memory arrays (more copying)', 'Not adaptive in its basic form — sorted input costs the same'],
    mistakes: [
      { mistake: 'Using < instead of <= when choosing from the left half.', fix: 'On ties you must take from the left to keep the sort stable.' },
      { mistake: 'Forgetting to copy the leftovers after the main merge loop.', fix: 'One half usually still has elements; they are already sorted and must be copied.' },
      { mistake: 'Computing mid as (lo + hi) / 2 in languages with overflow on huge indices.', fix: 'Use lo + (hi − lo) / 2 in C++/Java for very large arrays.' },
      { mistake: 'Splitting into [lo, mid−1] and [mid, hi] with mid = ⌊(lo+hi)/2⌋.', fix: 'When hi = lo + 1, mid = lo gives an empty left half and an infinite recursion on the right. Use [lo, mid] and [mid+1, hi].' },
    ],
  },
  visual: sortingVisual(traceMergeSort, ArrayView, [{ mark: 'active', label: 'Write position / range' }]),
  code: {
    pseudo: `procedure mergeSort(A, lo, hi)
  if lo ≥ hi then return                  //@base
  mid ← ⌊(lo + hi) / 2⌋                   //@split
  mergeSort(A, lo, mid)
  mergeSort(A, mid + 1, hi)
  merge(A, lo, mid, hi)                   //@merge-call

procedure merge(A, lo, mid, hi)
  L ← copy of A[lo..mid]; R ← copy of A[mid+1..hi]   //@copy
  i ← 0; j ← 0; k ← lo
  while i < |L| and j < |R| do
    if L[i] ≤ R[j] then                   //@compare
      A[k] ← L[i]; i ← i + 1              //@take-left
    else
      A[k] ← R[j]; j ← j + 1              //@take-right
    k ← k + 1
  copy any remaining L[i..] or R[j..] into A[k..]   //@rest
// sorted                                 //@done`,
    python: `def merge_sort(a, lo, hi):
    if lo >= hi:                      #@base
        return
    mid = (lo + hi) // 2              #@split
    merge_sort(a, lo, mid)
    merge_sort(a, mid + 1, hi)
    merge(a, lo, mid, hi)             #@merge-call


def merge(a, lo, mid, hi):
    left = a[lo:mid + 1]              #@copy
    right = a[mid + 1:hi + 1]
    i = j = 0
    k = lo
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:       #@compare
            a[k] = left[i]            #@take-left
            i += 1
        else:
            a[k] = right[j]           #@take-right
            j += 1
        k += 1
    while i < len(left):
        a[k] = left[i]                #@rest
        i += 1
        k += 1
    while j < len(right):
        a[k] = right[j]               #@rest
        j += 1
        k += 1


data = [5, 1, 4, 2, 8]
merge_sort(data, 0, len(data) - 1)
print(data)                           #@done`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

void merge(vector<int>& a, int lo, int mid, int hi) {
    vector<int> L(a.begin() + lo, a.begin() + mid + 1);    //@copy
    vector<int> R(a.begin() + mid + 1, a.begin() + hi + 1);
    size_t i = 0, j = 0;
    int k = lo;
    while (i < L.size() && j < R.size()) {
        if (L[i] <= R[j]) {                     //@compare
            a[k++] = L[i++];                    //@take-left
        } else {
            a[k++] = R[j++];                    //@take-right
        }
    }
    while (i < L.size()) a[k++] = L[i++];       //@rest
    while (j < R.size()) a[k++] = R[j++];       //@rest
}

void mergeSort(vector<int>& a, int lo, int hi) {
    if (lo >= hi) return;                       //@base
    int mid = lo + (hi - lo) / 2;               //@split
    mergeSort(a, lo, mid);
    mergeSort(a, mid + 1, hi);
    merge(a, lo, mid, hi);                      //@merge-call
}

int main() {
    vector<int> a = {5, 1, 4, 2, 8};
    mergeSort(a, 0, a.size() - 1);
    for (int x : a) cout << x << " ";           //@done
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class MergeSort {
    static void merge(int[] a, int lo, int mid, int hi) {
        int[] L = Arrays.copyOfRange(a, lo, mid + 1);     //@copy
        int[] R = Arrays.copyOfRange(a, mid + 1, hi + 1);
        int i = 0, j = 0, k = lo;
        while (i < L.length && j < R.length) {
            if (L[i] <= R[j]) {                 //@compare
                a[k++] = L[i++];                //@take-left
            } else {
                a[k++] = R[j++];                //@take-right
            }
        }
        while (i < L.length) a[k++] = L[i++];   //@rest
        while (j < R.length) a[k++] = R[j++];   //@rest
    }

    static void mergeSort(int[] a, int lo, int hi) {
        if (lo >= hi) return;                   //@base
        int mid = lo + (hi - lo) / 2;           //@split
        mergeSort(a, lo, mid);
        mergeSort(a, mid + 1, hi);
        merge(a, lo, mid, hi);                  //@merge-call
    }

    public static void main(String[] args) {
        int[] a = {5, 1, 4, 2, 8};
        mergeSort(a, 0, a.length - 1);
        System.out.println(Arrays.toString(a)); //@done
    }
}`,
  },
  lineNotes: {
    base: 'A range of zero or one element is sorted by definition — the recursion stops here.',
    split: 'Find the middle and split the problem into two halves of (almost) equal size.',
    copy: 'Copy both sorted halves to temporary arrays so we can overwrite a[lo..hi] while merging.',
    compare: 'Compare the front elements of the two halves. "≤" takes from the left on a tie, which keeps the sort stable.',
    'take-left': 'The left front element is smaller (or equal): write it and advance i.',
    'take-right': 'The right front element is smaller: write it and advance j.',
    rest: 'One half is exhausted; the other half\'s remaining elements are already sorted, so copy them over.',
    'merge-call': 'Both halves are sorted; merging combines them into a sorted range.',
    done: 'The whole array is sorted.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: mergeMisconceptions },
  practice: (rng) => [
    { id: 'merge-mcq-1', type: 'mcq', prompt: 'What is the recurrence for merge sort\'s running time?', options: ['T(n) = T(n−1) + O(n)', 'T(n) = 2T(n/2) + O(n)', 'T(n) = T(n/2) + O(1)', 'T(n) = 2T(n/2) + O(1)'], answer: 1, explanation: 'Two recursive calls on halves plus a linear-time merge. By the Master Theorem this is O(n log n).', hint: 'How many recursive calls, on what size, and how much work to merge?' },
    { id: 'merge-mcq-2', type: 'mcq', prompt: 'Which statement about merge sort on arrays is TRUE?', options: ['It is in-place', 'Its worst case is O(n²)', 'It needs O(n) extra memory', 'It is not stable'], answer: 2, explanation: 'The array version copies halves into temporary arrays: O(n) extra space. It is stable and always O(n log n).', hint: 'Look at the merge step: where are the halves stored?' },
    { id: 'merge-out-1', type: 'predict-output', prompt: 'Merging left = [2, 5, 9] and right = [3, 4, 10] — how many comparisons are made?', options: ['3', '4', '5', '6'], answer: 2, explanation: '2v3 (take 2), 5v3 (take 3), 5v4 (take 4), 5v10 (take 5), 9v10 (take 9) — then left is empty and 10 is copied without comparing: 5 comparisons.', hint: 'Each comparison writes exactly one element until a half runs out.' , check: (q) => mergeComparisons([2, 5, 9], [3, 4, 10]) === Number(q.options[q.answer]) },
    traceState({ id: 'merge-trace-1', trace: traceMergeSort, input: [8, 3, 5, 1], randomInput: smallArray(4), rng, pick: (s) => s.filter((x) => x.line === 'merge-call')[1], prompt: (a) => `Trace merge sort on ${listLabel(a)}. Type the whole array right after the SECOND merge finishes (both halves sorted, before the final merge).`, hint: (a) => `First [${a[0]}, ${a[1]}] is sorted, then [${a[2]}, ${a[3]}]. The final merge has not happened yet.` }),
    predictNext({ id: 'merge-next-1', trace: traceMergeSort, input: [4, 1, 3, 2, 5], randomInput: (rng) => randomDistinct(randInt(rng, 4, 6), 1, 9, rng), rng, pickIndex: pickAny('split'), misconceptions: mergeMisconceptions }),
    { id: 'merge-err-1', type: 'find-error', prompt: 'This merge loses elements for some inputs. Which line is missing/wrong?', code: `def merge(a, lo, mid, hi):
    left, right = a[lo:mid + 1], a[mid + 1:hi + 1]
    i = j = 0; k = lo
    while i < len(left) and j < len(right):
        if left[i] <= right[j]: a[k] = left[i]; i += 1
        else: a[k] = right[j]; j += 1
        k += 1
    while i < len(left): a[k] = left[i]; i += 1; k += 1`, options: ['left, right = a[lo:mid + 1], a[mid + 1:hi + 1]', 'while i < len(left) and j < len(right):', 'if left[i] <= right[j]: …', 'Only the left leftovers are copied — the right leftovers are never copied'], answer: 3, explanation: 'If the left half runs out first, the remaining right elements are never written back. A second leftover loop for `right` is required.', hint: 'What happens when left is exhausted first?' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const quickSort = {
  topicId: 'sorting',
  subtopicId: 'quick-sort',
  title: 'Quick Sort',
  summary: 'Partition around a pivot, then recursively sort the two sides.',
  content: {
    introduction: `**Quick sort** picks a **pivot**, then **partitions** the array so that every element ≤ pivot is on its left and every element > pivot is on its right. The pivot is then in its final position, and the two sides are sorted recursively.

This lesson uses the **Lomuto partition** with the **last element as pivot** — simple to follow, though real implementations choose pivots more carefully.`,
    motivation: 'Quick sort is usually the fastest general-purpose in-memory sort: it works in-place, has excellent cache behaviour and small constant factors. Understanding partitioning also unlocks quickselect (finding the k-th smallest element in average O(n)).',
    realWorld: ['C++ std::sort (introsort = quick sort + heap sort fallback + insertion sort)', 'Java\'s Arrays.sort for primitives (dual-pivot quick sort)', 'Quickselect for medians and percentiles', 'Database query engines sorting in memory'],
    concepts: ['Pivot selection', 'Partitioning (Lomuto: i marks the end of the ≤ pivot zone)', 'Recursion on both sides', 'Average O(n log n) vs worst O(n²) with unbalanced partitions', 'In-place, not stable'],
    howItWorks: [
      'If lo ≥ hi, the range has at most one element — return.',
      'pivot = a[hi]; i = lo − 1.',
      'For j from lo to hi−1: if a[j] ≤ pivot, increment i and swap a[i], a[j].',
      'Swap a[i+1] with a[hi] — the pivot is now at its final index p = i+1.',
      'Recursively sort a[lo..p−1] and a[p+1..hi].',
    ],
    complexity: {
      rows: [
        { label: 'Best case', value: 'O(n log n)', note: 'Every pivot splits the range in half.' },
        { label: 'Average case', value: 'O(n log n)', note: 'Random pivots give balanced splits on average.' },
        { label: 'Worst case', value: 'O(n²)', note: 'Already sorted input with last-element pivot: every split is 0 and n−1.' },
        { label: 'Extra space', value: 'O(log n) avg', note: 'Recursion stack; O(n) in the worst case.' },
      ],
      properties: ['In-place', 'Not stable', 'Divide and conquer'],
    },
    advantages: ['Very fast in practice; small constant factors', 'In-place (only the recursion stack)', 'Cache friendly — scans memory sequentially'],
    limitations: ['O(n²) worst case with poor pivot choice (e.g. sorted input + last-element pivot)', 'Not stable', 'Deep recursion on bad inputs can overflow the stack'],
    mistakes: [
      { mistake: 'Always choosing the last element as pivot in production code.', fix: 'Sorted or reversed input then degrades to O(n²). Use a random pivot or median-of-three.' },
      { mistake: 'Recursing on [lo, p] and [p, hi], including the pivot again.', fix: 'The pivot is already final: recurse on [lo, p−1] and [p+1, hi], or you may recurse forever.' },
      { mistake: 'Believing quick sort is O(n log n) in the worst case.', fix: 'Only on average. Introsort switches to heap sort to guarantee O(n log n).' },
    ],
  },
  visual: sortingVisual(traceQuickSort, ArrayView, [{ mark: 'pivot', label: 'Pivot' }]),
  code: {
    pseudo: `procedure quickSort(A, lo, hi)
  if lo < hi then                         //@check-range
    p ← partition(A, lo, hi)
    quickSort(A, lo, p − 1)
    quickSort(A, p + 1, hi)

procedure partition(A, lo, hi)
  pivot ← A[hi]; i ← lo − 1               //@pivot
  for j ← lo to hi − 1 do
    if A[j] ≤ pivot then                  //@compare
      i ← i + 1; swap A[i] and A[j]       //@swap
  swap A[i + 1] and A[hi]                 //@place-pivot
  return i + 1
// sorted                                 //@done`,
    python: `def quick_sort(a, lo, hi):
    if lo < hi:                           #@check-range
        p = partition(a, lo, hi)
        quick_sort(a, lo, p - 1)
        quick_sort(a, p + 1, hi)


def partition(a, lo, hi):
    pivot = a[hi]                         #@pivot
    i = lo - 1
    for j in range(lo, hi):
        if a[j] <= pivot:                 #@compare
            i += 1
            a[i], a[j] = a[j], a[i]       #@swap
    a[i + 1], a[hi] = a[hi], a[i + 1]     #@place-pivot
    return i + 1


data = [5, 1, 4, 2, 8]
quick_sort(data, 0, len(data) - 1)
print(data)                               #@done`,
    cpp: `#include <iostream>
#include <vector>
#include <utility>
using namespace std;

int partition(vector<int>& a, int lo, int hi) {
    int pivot = a[hi];                          //@pivot
    int i = lo - 1;
    for (int j = lo; j < hi; j++) {
        if (a[j] <= pivot) {                    //@compare
            i++;
            swap(a[i], a[j]);                   //@swap
        }
    }
    swap(a[i + 1], a[hi]);                      //@place-pivot
    return i + 1;
}

void quickSort(vector<int>& a, int lo, int hi) {
    if (lo < hi) {                              //@check-range
        int p = partition(a, lo, hi);
        quickSort(a, lo, p - 1);
        quickSort(a, p + 1, hi);
    }
}

int main() {
    vector<int> a = {5, 1, 4, 2, 8};
    quickSort(a, 0, a.size() - 1);
    for (int x : a) cout << x << " ";           //@done
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class QuickSort {
    static int partition(int[] a, int lo, int hi) {
        int pivot = a[hi];                      //@pivot
        int i = lo - 1;
        for (int j = lo; j < hi; j++) {
            if (a[j] <= pivot) {                //@compare
                i++;
                int t = a[i]; a[i] = a[j]; a[j] = t;   //@swap
            }
        }
        int t = a[i + 1]; a[i + 1] = a[hi]; a[hi] = t; //@place-pivot
        return i + 1;
    }

    static void quickSort(int[] a, int lo, int hi) {
        if (lo < hi) {                          //@check-range
            int p = partition(a, lo, hi);
            quickSort(a, lo, p - 1);
            quickSort(a, p + 1, hi);
        }
    }

    public static void main(String[] args) {
        int[] a = {5, 1, 4, 2, 8};
        quickSort(a, 0, a.length - 1);
        System.out.println(Arrays.toString(a)); //@done
    }
}`,
  },
  lineNotes: {
    'check-range': 'Ranges with fewer than two elements are already sorted, so the recursion stops.',
    pivot: 'Choose the last element as the pivot. i marks the end of the "≤ pivot" zone (empty at first).',
    compare: 'Decide which side of the pivot this element belongs on.',
    swap: 'Grow the ≤ pivot zone by one and move this element into it.',
    'place-pivot': 'Swap the pivot just after the ≤ zone. It is now in its final sorted position.',
    done: 'All partitions are done; the array is sorted.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: quickMisconceptions },
  practice: (rng) => [
    { id: 'quick-mcq-1', type: 'mcq', prompt: 'With the last element as pivot, which input causes quick sort\'s worst case?', options: ['Random data', 'An already sorted array', 'All distinct values', 'An array of length 2'], answer: 1, explanation: 'Each pivot is the maximum, so partitions are of size n−1 and 0: n + (n−1) + … = O(n²).', hint: 'How balanced are the partitions when the pivot is always the largest value?' , check: () => { const cmp = (a) => traceQuickSort(a).at(-1).counters.comparisons; const worst = Math.max(...permutations(range(1, 6)).map(cmp)); return cmp(range(1, 6)) === worst && worst === (6 * 5) / 2; } },
    { id: 'quick-mcq-2', type: 'mcq', prompt: 'After one partition step, what is guaranteed?', options: ['Both halves are sorted', 'The pivot is at its final sorted index', 'The array is half sorted', 'The smallest element is first'], answer: 1, explanation: 'Everything left of the pivot is ≤ it and everything right is >, so the pivot will never move again.', hint: 'Focus on the pivot itself.' , check: () => permutations(range(1, 5)).every((p) => { const s = traceQuickSort(p).find((x) => x.line === 'place-pivot'); return s.vars.p === s.vars.pivot - 1; }) },
    { id: 'quick-out-1', type: 'predict-output', prompt: 'Lomuto partition of [3, 8, 2, 5, 4] with pivot 4 — at what index does the pivot end up?', options: ['1', '2', '3', '4'], answer: 1, explanation: 'Elements ≤ 4 are 3 and 2, so i ends at 1 and the pivot goes to index i+1 = 2. Result: [3, 2, 4, 5, 8].', hint: 'Count how many elements are ≤ the pivot.', check: () => traceQuickSort([3, 8, 2, 5, 4]).find((s) => s.line === 'place-pivot').vars.p === 2 },
    traceState({ id: 'quick-trace-1', trace: traceQuickSort, input: [7, 2, 9, 1, 5], randomInput: smallArray(5), rng, pick: (s) => s.find((x) => x.line === 'place-pivot'), prompt: (a) => `Run the FIRST Lomuto partition on ${listLabel(a)} (pivot = ${a.at(-1)}). Type the array after the pivot is placed.`, hint: (a) => { const small = a.slice(0, -1).filter((v) => v <= a.at(-1)); return small.length ? `Elements ≤ ${a.at(-1)} (${small.join(', ')}) get swapped into the left zone in the order they are met; then the pivot goes right after them.` : `No element is ≤ ${a.at(-1)}, so the left zone stays empty and the pivot moves to index 0.`; } }),
    predictNext({ id: 'quick-next-1', trace: traceQuickSort, input: [2, 6, 1, 4, 3], randomInput: smallArray(5), rng, pickIndex: (s, rng) => { const k = pickAny('pivot')(s, rng); return k > 0 && s[k].vars.hi - s[k].vars.lo >= 2 ? k : s.findIndex((x) => x.line === 'pivot'); }, misconceptions: quickMisconceptions }),
    { id: 'quick-err-1', type: 'find-error', prompt: 'This quick sort never terminates on some inputs. Which line is the bug?', code: `def quick_sort(a, lo, hi):
    if lo < hi:
        p = partition(a, lo, hi)
        quick_sort(a, lo, p)
        quick_sort(a, p + 1, hi)`, options: ['if lo < hi:', 'p = partition(a, lo, hi)', 'quick_sort(a, lo, p)', 'quick_sort(a, p + 1, hi)'], answer: 2, explanation: 'Including the pivot index p in the left call means a range like [lo, p] where p = hi never shrinks. Use p − 1.', hint: 'Is the pivot already in its final position? Should it be sorted again?' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const heapSort = {
  topicId: 'sorting',
  subtopicId: 'heap-sort',
  title: 'Heap Sort',
  summary: 'Build a max-heap, then repeatedly move the maximum to the end and restore the heap.',
  content: {
    introduction: `**Heap sort** treats the array as a **complete binary tree**: the children of index i are 2i+1 and 2i+2. It first rearranges the array into a **max-heap** (every parent ≥ its children), so the maximum is at index 0. Then it repeatedly swaps the root to the end of the array, shrinks the heap by one, and **sifts down** the new root to restore the heap property.`,
    motivation: 'Heap sort gives a guaranteed O(n log n) with only O(1) extra memory — something neither quick sort (O(n²) worst case) nor merge sort (O(n) memory) offers. It is the safety net inside introsort.',
    realWorld: ['Introsort fallback in C++ std::sort to guarantee O(n log n)', 'Embedded / real-time systems needing predictable time and constant memory', 'Partial sorting: the k largest items with k extractions'],
    concepts: ['Array representation of a complete binary tree', 'Max-heap property', 'Sift-down (heapify) in O(log n)', 'Bottom-up heap construction in O(n)', 'Extract-max loop', 'In-place, not stable'],
    howItWorks: [
      'Build a max-heap: for i from n/2 − 1 down to 0, sift down from i.',
      'For end from n−1 down to 1: swap a[0] (the maximum) with a[end].',
      'The heap now has size end; sift down from the root to restore the max-heap.',
      'When the heap has one element left, the array is sorted.',
    ],
    complexity: {
      rows: [
        { label: 'Best case', value: 'O(n)', note: 'Only when all keys are equal: every sift-down stops at once. With distinct keys even the best input needs Θ(n log n).' },
        { label: 'Average case', value: 'O(n log n)', note: 'Each of the n extractions sifts down about log n levels.' },
        { label: 'Worst case', value: 'O(n log n)', note: 'Guaranteed.' },
        { label: 'Extra space', value: 'O(1)', note: 'In-place (iterative sift-down).' },
      ],
      properties: ['In-place', 'Not stable', 'Guaranteed O(n log n)'],
    },
    advantages: ['Guaranteed O(n log n) with O(1) extra memory', 'No bad inputs', 'Simple building block (the heap) reused for priority queues'],
    limitations: ['Not stable', 'Poor cache behaviour (jumps between i and 2i+1) — usually slower than quick sort', 'Not adaptive'],
    mistakes: [
      { mistake: 'Building the heap by sifting down from index 0 up to n/2.', fix: 'Sift-down assumes the subtrees are already heaps, so work from the last parent (n/2 − 1) DOWN to 0.' },
      { mistake: 'Using children 2i and 2i+1 with 0-based indexing.', fix: 'With 0-based arrays the children are 2i+1 and 2i+2 and the parent is (i−1)/2.' },
      { mistake: 'Sifting down over the whole array after each extraction.', fix: 'Only the first `end` elements are still in the heap; the tail is sorted output.' },
    ],
  },
  visual: sortingVisual(traceHeapSort, HeapView, [{ mark: 'active', label: 'Node being sifted' }, { mark: 'found', label: 'Heap property holds' }]),
  code: {
    pseudo: `procedure heapSort(A)
  n ← length(A)
  for i ← ⌊n/2⌋ − 1 down to 0 do          //@build
    siftDown(A, i, n)
  for end ← n − 1 down to 1 do
    swap A[0] and A[end]                  //@extract
    siftDown(A, 0, end)
  return A                                //@done

procedure siftDown(A, i, size)
  loop
    largest ← i; l ← 2i + 1; r ← 2i + 2
    if l < size and A[l] > A[largest] then largest ← l     //@compare
    if r < size and A[r] > A[largest] then largest ← r     //@compare
    if largest = i then return            //@settled
    swap A[i] and A[largest]; i ← largest //@swap`,
    python: `def sift_down(a, i, size):
    while True:
        largest = i
        l, r = 2 * i + 1, 2 * i + 2
        if l < size and a[l] > a[largest]:      #@compare
            largest = l
        if r < size and a[r] > a[largest]:      #@compare
            largest = r
        if largest == i:                        #@settled
            return
        a[i], a[largest] = a[largest], a[i]     #@swap
        i = largest


def heap_sort(a):
    n = len(a)
    for i in range(n // 2 - 1, -1, -1):         #@build
        sift_down(a, i, n)
    for end in range(n - 1, 0, -1):
        a[0], a[end] = a[end], a[0]             #@extract
        sift_down(a, 0, end)
    return a                                    #@done


print(heap_sort([5, 1, 4, 2, 8]))`,
    cpp: `#include <iostream>
#include <vector>
#include <utility>
using namespace std;

void siftDown(vector<int>& a, int i, int size) {
    while (true) {
        int largest = i, l = 2 * i + 1, r = 2 * i + 2;
        if (l < size && a[l] > a[largest]) largest = l;   //@compare
        if (r < size && a[r] > a[largest]) largest = r;   //@compare
        if (largest == i) return;               //@settled
        swap(a[i], a[largest]);                 //@swap
        i = largest;
    }
}

void heapSort(vector<int>& a) {
    int n = a.size();
    for (int i = n / 2 - 1; i >= 0; i--)        //@build
        siftDown(a, i, n);
    for (int end = n - 1; end > 0; end--) {
        swap(a[0], a[end]);                     //@extract
        siftDown(a, 0, end);
    }
}                                               //@done

int main() {
    vector<int> a = {5, 1, 4, 2, 8};
    heapSort(a);
    for (int x : a) cout << x << " ";
    cout << endl;
}`,
    java: `import java.util.Arrays;

public class HeapSort {
    static void siftDown(int[] a, int i, int size) {
        while (true) {
            int largest = i, l = 2 * i + 1, r = 2 * i + 2;
            if (l < size && a[l] > a[largest]) largest = l;   //@compare
            if (r < size && a[r] > a[largest]) largest = r;   //@compare
            if (largest == i) return;           //@settled
            int t = a[i]; a[i] = a[largest]; a[largest] = t;  //@swap
            i = largest;
        }
    }

    static void heapSort(int[] a) {
        int n = a.length;
        for (int i = n / 2 - 1; i >= 0; i--)    //@build
            siftDown(a, i, n);
        for (int end = n - 1; end > 0; end--) {
            int t = a[0]; a[0] = a[end]; a[end] = t;          //@extract
            siftDown(a, 0, end);
        }
    }                                           //@done

    public static void main(String[] args) {
        int[] a = {5, 1, 4, 2, 8};
        heapSort(a);
        System.out.println(Arrays.toString(a));
    }
}`,
  },
  lineNotes: {
    build: 'Heap construction: sift down every parent, starting from the last one, so each subtree becomes a max-heap.',
    compare: 'Compare a child with the largest value seen so far among the parent and its children.',
    settled: 'The parent is at least as large as both children: the heap property holds, stop sifting.',
    swap: 'Swap the parent with its larger child and continue sifting down from the child\'s position.',
    extract: 'The root is the maximum of the heap: swap it to the end, where it is in its final sorted place.',
    done: 'The heap is empty; the array is sorted in ascending order.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: heapMisconceptions },
  practice: (rng) => [
    { id: 'heap-mcq-1', type: 'mcq', prompt: 'In a 0-indexed array heap, what are the children of index 3?', options: ['6 and 7', '7 and 8', '4 and 5', '3 and 4'], answer: 1, explanation: 'Children are 2i+1 = 7 and 2i+2 = 8.', hint: 'Use 2i + 1 and 2i + 2.' , check: (q) => traceHeapSort(range(1, 9)).some((s) => s.line === 'compare' && s.vars.i === 3 && `${s.vars.l} and ${s.vars.r}` === q.options[q.answer]) },
    { id: 'heap-mcq-2', type: 'mcq', prompt: 'Why does heap construction loop i from ⌊n/2⌋ − 1 DOWN to 0?', options: ['To save memory', 'Leaves are already heaps; sift-down needs both subtrees to be heaps first', 'Because the root must be processed first', 'It could equally go upwards'], answer: 1, explanation: 'Indices ≥ ⌊n/2⌋ are leaves. Processing parents from the bottom up guarantees each sift-down starts with valid sub-heaps.', hint: 'What does sift-down assume about the children\'s subtrees?' },
    { id: 'heap-mcq-3', type: 'mcq', prompt: 'Which advantage does heap sort have over merge sort for arrays?', options: ['It is stable', 'O(1) extra memory', 'Better cache behaviour', 'Fewer comparisons on average'], answer: 1, explanation: 'Heap sort sorts in-place; array merge sort needs O(n) temporary memory. (Heap sort is not stable, jumps around the array, and makes MORE comparisons than merge sort on average.)', hint: 'Compare the space column.' },
    traceState({ id: 'heap-trace-1', trace: traceHeapSort, input: [4, 10, 3, 5, 1], randomInput: (rng) => randomDistinct(5, 1, 12, rng), rng, pick: (s) => s.find((x) => x.message.startsWith('Max-heap built')), prompt: (a) => `Build a max-heap (bottom-up) from ${listLabel(a)}. Type the array once the heap is built.`, hint: (a) => `Sift down index 1 first (${a[1]} vs its children ${a[3]} and ${a[4]}), then index 0 (${a[0]} vs its children). A parent swaps with its LARGER child and keeps sifting down.` }),
    predictNext({ id: 'heap-next-1', trace: traceHeapSort, input: [2, 7, 5, 9, 4], randomInput: smallArray(5), rng, pickIndex: (s, rng) => { const k = pickAny('extract')(s, rng); return k > 0 && s[k].vars.end >= 2 ? k : s.findIndex((x) => x.line === 'extract'); }, misconceptions: heapMisconceptions }),
    { id: 'heap-err-1', type: 'find-error', prompt: 'This heap sort produces an unsorted result. Which line is wrong?', code: `def heap_sort(a):
    n = len(a)
    for i in range(n // 2 - 1, -1, -1):
        sift_down(a, i, n)
    for end in range(n - 1, 0, -1):
        a[0], a[end] = a[end], a[0]
        sift_down(a, 0, n)`, options: ['for i in range(n // 2 - 1, -1, -1):', 'sift_down(a, i, n)', 'a[0], a[end] = a[end], a[0]', 'sift_down(a, 0, n)'], answer: 3, explanation: 'After extracting, only a[0..end−1] is still the heap. Sifting over size n pulls the already-placed maxima back into the heap.', hint: 'How big is the heap after each extraction?' },
  ],
};

export default [bubbleSort, selectionSort, insertionSort, mergeSort, quickSort, heapSort];
