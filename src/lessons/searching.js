import { traceBinarySearch, traceLinearSearch } from '../algorithms/searching';
import ArrayView from '../engine/views/ArrayView';
import { intField, listField } from '../engine/fields';
import { randomDistinct, randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';
import { range } from '../practice/checks';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
const linearCompare = (i, v, target, hit = v === target) => `Is a[${i}] = ${v} equal to ${target}? ${hit ? 'Yes!' : 'No — move to the next element.'}`;
function linearMisconceptions({ cur }) {
  const a = cur.state.array;
  const { i, target } = cur.vars;
  const out = [`Found ${target} at index ${i} after ${i + 1} comparison${i ? 's' : ''}.`]; // reports a match that is not there
  if (i + 1 < a.length) out.push(linearCompare(i + 1, a[i + 1], target, a[i + 1] !== target)); // misjudges the next comparison
  if (i + 2 < a.length) out.push(linearCompare(i + 2, a[i + 2], target)); // skips an element
  out.push(`Checked all ${i + 1} elements — ${target} is not in the array. Return -1.`); // gives up too early
  return out;
}

function binaryMisconceptions({ cur }) {
  const a = cur.state.array;
  const { lo, hi, mid, target } = cur.vars;
  const v = a[mid];
  const out = [];
  if (v < target) {
    out.push(`a[${mid}] = ${v} < ${target}: the target can only be to the right. Discard a[${lo}..${mid - 1}] and set lo = ${mid}.`); // keeps mid in the range (can loop forever)
    out.push(`a[${mid}] = ${v} > ${target}: the target can only be to the left. Discard a[${mid}..${hi}] and set hi = ${mid - 1}.`); // misreads the comparison
  } else if (v > target) {
    out.push(`a[${mid}] = ${v} > ${target}: the target can only be to the left. Discard a[${mid + 1}..${hi}] and set hi = ${mid}.`);
    out.push(`a[${mid}] = ${v} < ${target}: the target can only be to the right. Discard a[${lo}..${mid}] and set lo = ${mid + 1}.`);
  }
  if (v !== target) out.push(`a[${mid}] = ${v} equals ${target}.`);
  if (mid < hi) out.push(`Range a[${mid}..${hi}] has ${hi - mid + 1} element${hi === mid ? '' : 's'}. mid = ⌊(${mid} + ${hi}) / 2⌋ = ${Math.floor((mid + hi) / 2)}.`); // skips the comparison
  return out;
}
// Worst-case comparisons of binary search over 1..1000, for every present and absent target (computed once).
let worstBinaryCache;
const worstBinary1000 = () => (worstBinaryCache ??= Math.max(...range(0, 1001).map((t) => traceBinarySearch(range(1, 1000), t).at(-1).counters.comparisons)));
const sortedDistinct = (rng, n, lo, hi) => randomDistinct(n, lo, hi, rng).sort((x, y) => x - y);

const legend = [
  { mark: 'compare', label: 'Being compared' },
  { mark: 'active', label: 'Middle element' },
  { mark: 'eliminated', label: 'Ruled out' },
  { mark: 'found', label: 'Found' },
];

export const linearSearch = {
  topicId: 'searching-algos',
  subtopicId: 'linear-search',
  title: 'Linear Search',
  summary: 'Check each element in turn until the target is found or the list ends.',
  content: {
    introduction: `**Linear search** (sequential search) looks for a target value by checking the elements one after another, from the first to the last. It returns the index of the first match, or **−1** if the target is not present.

It works on **any** list — sorted or not — and needs no preparation.`,
    motivation: 'Linear search is the baseline every other search is compared against. It is the right tool when data is small, unsorted, or searched only once, and it is the inner loop of many larger algorithms.',
    realWorld: ['Finding a contact in a short, unsorted list', 'Searching a linked list or a file stream (no random access)', 'Ctrl+F in a document (naive form)', 'Checking whether an item is in a small array before adding it'],
    concepts: ['Sequential access', 'Early termination on the first match', 'Sentinel value −1 for "not found"', 'Best, average and worst case analysis', 'Works on unsorted data'],
    howItWorks: ['Set i = 0.', 'If a[i] equals the target, return i.', 'Otherwise increase i and repeat.', 'If i reaches n without a match, return −1.'],
    complexity: {
      rows: [
        { label: 'Best case', value: 'O(1)', note: 'The target is the first element.' },
        { label: 'Average case', value: 'O(n)', note: 'About n/2 comparisons when the target is present at a random position.' },
        { label: 'Worst case', value: 'O(n)', note: 'Target is last or absent: n comparisons.' },
        { label: 'Extra space', value: 'O(1)', note: 'Only the loop index.' },
      ],
      properties: ['Works on unsorted data', 'Works on linked lists', 'No preprocessing'],
    },
    advantages: ['Simple and always correct', 'No need to sort first', 'Works on any sequential structure, including linked lists and streams'],
    limitations: ['O(n) — slow for large collections searched many times', 'Cannot exploit sorted order'],
    mistakes: [
      { mistake: 'Returning −1 inside the loop as soon as one element does not match.', fix: 'Only return −1 after the loop has checked every element.' },
      { mistake: 'Sorting the data just to do a single search.', fix: 'Sorting costs O(n log n), more than one O(n) linear search. Sort only if you will search many times.' },
      { mistake: 'Off-by-one loop bound i ≤ n.', fix: 'Valid indices are 0 … n − 1, so loop while i < n.' },
    ],
  },
  visual: {
    fields: [
      listField('array', 'Array', { minLength: 1, maxLength: 12 }),
      intField('target', 'Target', { min: -99, max: 99 }),
    ],
    defaults: { array: [12, 45, 7, 23, 56, 9, 31], target: 56 },
    presets: [
      { label: 'Target present', input: { array: [12, 45, 7, 23, 56, 9, 31], target: 56 } },
      { label: 'Target first (best case)', input: { array: [8, 3, 5, 1], target: 8 } },
      { label: 'Target absent (worst case)', input: { array: [4, 9, 2, 7, 5], target: 6 } },
      { label: 'Duplicates — first match wins', input: { array: [3, 7, 1, 7, 2], target: 7 } },
    ],
    random: () => { const a = randomInts(8, 1, 60); return { array: a, target: Math.random() < 0.7 ? a[Math.floor(Math.random() * a.length)] : 61 }; },
    trace: ({ array, target }) => traceLinearSearch(array, target),
    View: ArrayView,
    legend,
  },
  code: {
    pseudo: `function linearSearch(A, target)
  for i ← 0 to length(A) − 1 do
    if A[i] = target then          //@compare
      return i                     //@found
  return −1                        //@not-found`,
    python: `def linear_search(a, target):
    for i in range(len(a)):
        if a[i] == target:       #@compare
            return i             #@found
    return -1                    #@not-found


print(linear_search([12, 45, 7, 23, 56, 9, 31], 56))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

int linearSearch(const vector<int>& a, int target) {
    for (int i = 0; i < (int)a.size(); i++) {
        if (a[i] == target) {    //@compare
            return i;            //@found
        }
    }
    return -1;                   //@not-found
}

int main() {
    vector<int> a = {12, 45, 7, 23, 56, 9, 31};
    cout << linearSearch(a, 56) << endl;
}`,
    java: `public class LinearSearch {
    static int linearSearch(int[] a, int target) {
        for (int i = 0; i < a.length; i++) {
            if (a[i] == target) {    //@compare
                return i;            //@found
            }
        }
        return -1;                   //@not-found
    }

    public static void main(String[] args) {
        int[] a = {12, 45, 7, 23, 56, 9, 31};
        System.out.println(linearSearch(a, 56));
    }
}`,
  },
  lineNotes: {
    compare: 'Compare the current element with the target.',
    found: 'Match: stop immediately and return the index.',
    'not-found': 'The loop finished without a match, so the target is not in the array.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: linearMisconceptions },
  practice: (rng) => [
    { id: 'lin-mcq-1', type: 'mcq', prompt: 'How many comparisons does linear search make on an array of 50 elements when the target is NOT present?', options: ['1', '25', '49', '50'], answer: 3, explanation: 'Every element must be checked before concluding the target is absent.', hint: 'When can it stop early?' , check: (q) => traceLinearSearch(range(1, 50), 99).at(-1).counters.comparisons === Number(q.options[q.answer]) },
    { id: 'lin-mcq-2', type: 'mcq', prompt: 'Which situation favours linear search over binary search?', options: ['A large sorted array searched millions of times', 'A small unsorted list searched once', 'A sorted array with no duplicates', 'Searching for the minimum of a sorted array'], answer: 1, explanation: 'Binary search needs sorted data; sorting first costs O(n log n), which is more than a single O(n) scan.', hint: 'What does binary search require, and what does that cost?' },
    { id: 'lin-out-1', type: 'predict-output', prompt: 'What does linear_search([3, 7, 1, 7, 2], 7) return?', options: ['1', '3', '2', '-1'], answer: 0, explanation: 'It returns the FIRST match, at index 1.', hint: 'It stops at the first match.', check: () => traceLinearSearch([3, 7, 1, 7, 2], 7).at(-1).vars.result === 1 },
    predictNext({
      id: 'lin-next-1', trace: (i) => traceLinearSearch(i.array, i.target), input: { array: [5, 8, 2, 9, 4], target: 9 }, rng,
      randomInput: (r) => { const a = randomDistinct(6, 1, 20, r); return { array: a, target: r() < 0.75 ? a[randInt(r, 2, 5)] : 21 + randInt(r, 0, 9) }; },
      inputLabel: (i) => `[${i.array.join(', ')}], target ${i.target}`,
      pickIndex: (s, r) => { const idx = s.map((x, k) => (x.line === 'compare' && x.vars.i >= 1 && !x.message.endsWith('Yes!') ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: linearMisconceptions,
    }),
    { id: 'lin-err-1', type: 'find-error', prompt: 'This function wrongly reports "not found" for most targets. Which line is the bug?', code: `def linear_search(a, target):
    for i in range(len(a)):
        if a[i] == target:
            return i
        else:
            return -1`, options: ['for i in range(len(a)):', 'if a[i] == target:', 'return i', 'else: return -1 (inside the loop)'], answer: 3, explanation: 'Returning −1 in the else branch exits after looking at only the first element. Move `return -1` after the loop.', hint: 'How many elements does this loop actually check?' },
  ],
};

export const binarySearch = {
  topicId: 'searching-algos',
  subtopicId: 'binary-search',
  title: 'Binary Search',
  summary: 'Halve a sorted search range at every step by comparing with the middle element.',
  content: {
    introduction: `**Binary search** finds a target in a **sorted** array by repeatedly comparing it with the **middle** element of the current range:

- equal → found;
- target larger → it can only be in the right half;
- target smaller → it can only be in the left half.

Each comparison discards half of the remaining elements, so at most about **log₂ n + 1** comparisons are needed.`,
    motivation: 'Going from O(n) to O(log n) is dramatic: a million sorted items need at most 20 comparisons. The "discard half of the search space" idea also powers binary search on answers, bisection methods, B-trees and database indexes.',
    realWorld: ['Looking up a key in a sorted index or database B-tree', 'git bisect — finding the commit that introduced a bug', 'Library functions: bisect (Python), std::lower_bound (C++), Arrays.binarySearch (Java)', 'Finding the smallest value that satisfies a condition (binary search on the answer)'],
    concepts: ['Precondition: the array is sorted', 'Search range [lo, hi] and the loop invariant "if present, target is inside [lo, hi]"', 'mid = ⌊(lo + hi) / 2⌋', 'Halving: O(log n) iterations', 'Termination when lo > hi'],
    howItWorks: ['Set lo = 0 and hi = n − 1.', 'While lo ≤ hi: compute mid = ⌊(lo + hi) / 2⌋.', 'If a[mid] = target, return mid.', 'If a[mid] < target, set lo = mid + 1 (discard the left half including mid).', 'Otherwise set hi = mid − 1 (discard the right half including mid).', 'If the loop ends, return −1.'],
    complexity: {
      rows: [
        { label: 'Best case', value: 'O(1)', note: 'The target is at the first middle position.' },
        { label: 'Average case', value: 'O(log n)', note: 'Each step halves the range.' },
        { label: 'Worst case', value: 'O(log n)', note: 'At most ⌊log₂ n⌋ + 1 comparisons.' },
        { label: 'Extra space', value: 'O(1)', note: 'Iterative version; the recursive version uses O(log n) stack.' },
      ],
      properties: ['Requires sorted input', 'Requires random access (arrays, not linked lists)'],
    },
    advantages: ['Extremely fast on large sorted data', 'Constant extra memory', 'The same idea solves many "find the boundary" problems'],
    limitations: ['Data must be sorted (and kept sorted on insertion)', 'Needs O(1) random access — useless on linked lists', 'Easy to get the boundaries wrong (off-by-one errors)'],
    mistakes: [
      { mistake: 'Running binary search on unsorted data.', fix: 'The halving argument relies on order. On unsorted data it can miss values that are present.' },
      { mistake: 'Writing lo = mid or hi = mid instead of mid ± 1.', fix: 'mid has already been checked; not excluding it can cause an infinite loop when lo and hi are adjacent.' },
      { mistake: 'Looping while lo < hi with this closed-interval version.', fix: 'With inclusive [lo, hi] the range still has one element when lo = hi, so use lo ≤ hi.' },
      { mistake: 'Computing mid = (lo + hi) / 2 with 32-bit ints on huge arrays.', fix: 'lo + hi can overflow; use lo + (hi − lo) / 2 in C++/Java.' },
    ],
  },
  visual: {
    fields: [
      listField('array', 'Sorted array', { minLength: 1, maxLength: 12 }, 'Must be in ascending order'),
      intField('target', 'Target', { min: -99, max: 99 }),
    ],
    defaults: { array: [3, 9, 14, 21, 27, 35, 42, 50, 58, 66], target: 42 },
    presets: [
      { label: 'Target present', input: { array: [3, 9, 14, 21, 27, 35, 42, 50, 58, 66], target: 42 } },
      { label: 'Target at the first middle (best case)', input: { array: [1, 3, 5, 7, 9], target: 5 } },
      { label: 'Target absent', input: { array: [2, 4, 6, 8, 10, 12, 14], target: 9 } },
      { label: 'Target is the first element', input: { array: [10, 20, 30, 40, 50, 60, 70, 80], target: 10 } },
    ],
    random: () => { const a = randomDistinct(10, 1, 80).sort((x, y) => x - y); return { array: a, target: Math.random() < 0.7 ? a[Math.floor(Math.random() * a.length)] : 81 }; },
    validate: ({ array }) => (array.every((v, i) => i === 0 || array[i - 1] <= v) ? null : 'Binary search needs the array sorted in ascending order. Sort it first (or use the Random button).'),
    trace: ({ array, target }) => traceBinarySearch(array, target),
    View: ArrayView,
    legend,
  },
  code: {
    pseudo: `function binarySearch(A, target)
  lo ← 0; hi ← length(A) − 1          //@init
  while lo ≤ hi do
    mid ← ⌊(lo + hi) / 2⌋              //@mid
    if A[mid] = target then           //@compare
      return mid                      //@found
    else if A[mid] < target then      //@go-right
      lo ← mid + 1
    else
      hi ← mid − 1                    //@go-left
  return −1                           //@not-found`,
    python: `def binary_search(a, target):
    lo, hi = 0, len(a) - 1            #@init
    while lo <= hi:
        mid = (lo + hi) // 2          #@mid
        if a[mid] == target:          #@compare
            return mid                #@found
        elif a[mid] < target:         #@go-right
            lo = mid + 1
        else:
            hi = mid - 1              #@go-left
    return -1                         #@not-found


print(binary_search([3, 9, 14, 21, 27, 35, 42, 50, 58, 66], 42))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

int binarySearch(const vector<int>& a, int target) {
    int lo = 0, hi = (int)a.size() - 1;     //@init
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;       //@mid
        if (a[mid] == target) {             //@compare
            return mid;                     //@found
        } else if (a[mid] < target) {       //@go-right
            lo = mid + 1;
        } else {
            hi = mid - 1;                   //@go-left
        }
    }
    return -1;                              //@not-found
}

int main() {
    vector<int> a = {3, 9, 14, 21, 27, 35, 42, 50, 58, 66};
    cout << binarySearch(a, 42) << endl;
}`,
    java: `public class BinarySearch {
    static int binarySearch(int[] a, int target) {
        int lo = 0, hi = a.length - 1;      //@init
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;   //@mid
            if (a[mid] == target) {         //@compare
                return mid;                 //@found
            } else if (a[mid] < target) {   //@go-right
                lo = mid + 1;
            } else {
                hi = mid - 1;               //@go-left
            }
        }
        return -1;                          //@not-found
    }

    public static void main(String[] args) {
        int[] a = {3, 9, 14, 21, 27, 35, 42, 50, 58, 66};
        System.out.println(binarySearch(a, 42));
    }
}`,
  },
  lineNotes: {
    init: 'The whole array is the initial search range.',
    mid: 'Pick the middle of the current range.',
    compare: 'Compare the middle element with the target.',
    found: 'The middle element is the target — return its index.',
    'go-right': 'Middle is too small: everything at or left of mid is too small too, so search only the right part.',
    'go-left': 'Middle is too large: search only the left part.',
    'not-found': 'The range became empty (lo > hi): the target is not in the array.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: binaryMisconceptions },
  practice: (rng) => [
    { id: 'bin-mcq-1', type: 'mcq', prompt: 'What is the maximum number of comparisons binary search needs for 1,000 sorted elements?', options: ['10', '20', '500', '1000'], answer: 0, explanation: '⌊log₂ 1000⌋ + 1 = 9 + 1 = 10.', hint: '2¹⁰ = 1024.' , check: (q) => worstBinary1000() === Number(q.options[q.answer]) },
    { id: 'bin-mcq-2', type: 'mcq', prompt: 'Why is binary search not suitable for a singly linked list?', options: ['Linked lists cannot be sorted', 'Reaching the middle element takes O(n) time', 'Linked lists contain duplicates', 'It would use too much memory'], answer: 1, explanation: 'Binary search needs O(1) access to the middle; a linked list must walk node by node.', hint: 'How do you reach element number k in a linked list?' },
    { id: 'bin-out-1', type: 'predict-output', prompt: 'Searching for 9 in [2, 4, 6, 8, 10, 12, 14]: which values of mid are examined (in order)?', options: ['3, 5, 4', '3, 1, 2', '3, 5, 6', '3, 4'], answer: 0, explanation: 'mid=3 (8 < 9 → lo=4), mid=5 (12 > 9 → hi=4), mid=4 (10 > 9 → hi=3). Now lo > hi: not found.', hint: 'Start with lo=0, hi=6.', check: () => traceBinarySearch([2, 4, 6, 8, 10, 12, 14], 9).filter((s) => s.line === 'mid').map((s) => s.vars.mid).join() === '3,5,4' },
    predictNext({
      id: 'bin-next-1', trace: (i) => traceBinarySearch(i.array, i.target), input: { array: [1, 4, 7, 10, 13, 16, 19], target: 16 }, rng,
      randomInput: (r) => { const a = sortedDistinct(r, 7, 1, 40); return { array: a, target: pickOne(r, [a[0], a[1], a[2], a[4], a[5], a[6]]) }; },
      inputLabel: (i) => `[${i.array.join(', ')}], target ${i.target}`,
      pickIndex: (s, r) => { const idx = s.map((x, k) => (x.line === 'mid' ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: binaryMisconceptions,
    }),
    traceState({
      id: 'bin-trace-1', trace: (i) => traceBinarySearch(i.array, i.target), input: { array: [5, 11, 17, 23, 27, 31, 37, 43], target: 27 }, rng,
      randomInput: (r) => { const a = sortedDistinct(r, 8, 5, 60); return { array: a, target: a[randInt(r, 0, 7)] }; },
      pick: (steps) => steps, select: (steps) => steps.filter((s) => s.line === 'mid').map((s) => s.vars.mid),
      prompt: (i) => `Binary search for ${i.target} in [${i.array.join(', ')}]. Type the sequence of mid INDICES examined.`,
      explanation: (i) => traceBinarySearch(i.array, i.target).filter((s) => ['mid', 'go-left', 'go-right', 'compare'].includes(s.line)).map((s) => s.message).join(' '),
      hint: 'Start with lo = 0 and hi = 7. mid = ⌊(lo + hi) / 2⌋; then move lo or hi past mid.',
    }),
    { id: 'bin-err-1', type: 'find-error', prompt: 'This binary search hangs forever for some inputs. Which line is the bug?', code: `lo, hi = 0, len(a) - 1
while lo <= hi:
    mid = (lo + hi) // 2
    if a[mid] == target:
        return mid
    elif a[mid] < target:
        lo = mid
    else:
        hi = mid - 1`, options: ['while lo <= hi:', 'mid = (lo + hi) // 2', 'lo = mid', 'hi = mid - 1'], answer: 2, explanation: 'With lo = mid, when hi = lo + 1 and the target is larger, mid stays equal to lo forever. It must be lo = mid + 1.', hint: 'Try a = [1, 2], target = 5.' },
  ],
};

export default [linearSearch, binarySearch];
