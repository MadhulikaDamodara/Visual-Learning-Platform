import { traceBuildPrefix, traceSlidingWindow } from '../algorithms/searching';
import ArrayView from '../engine/views/ArrayView';
import { intField, listField } from '../engine/fields';
import { randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';
import { range } from '../practice/checks';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
const prefixOf = (a) => a.reduce((p, v) => [...p, p.at(-1) + v], [0]);
function prefixMisconceptions({ cur, input }) {
  const a = input.array;
  const p = prefixOf(a);
  const { i } = cur.vars;
  const { l, r } = input;
  const out = [];
  if (i + 2 < a.length + 1 && i + 2 < a.length) out.push(`P[${i + 2}] = P[${i + 1}] + a[${i + 2}] = ${p[i + 1]} + ${a[i + 2]} = ${p[i + 1] + a[i + 2]}.`); // adds the wrong element
  if (i + 1 < a.length) out.push(`P[${i + 2}] = P[${i}] + a[${i + 1}] = ${p[i]} + ${a[i + 1]} = ${p[i] + a[i + 1]}.`); // adds to the wrong prefix
  out.push(`Query sum(a[${l}..${r}]) = P[${r}] − P[${l}] = ${p[r]} − ${p[l]} = ${p[r] - p[l]}. One subtraction, O(1), no matter how long the range is.`); // off by one
  out.push(`Query sum(a[${l}..${r}]) = P[${r + 1}] − P[${l}] = ${p[r + 1]} − ${p[l]} = ${p[r + 1] - p[l]}. One subtraction, O(1), no matter how long the range is.`); // queries before P is complete
  return out;
}

function windowMisconceptions({ cur, steps }) {
  const { window: w, best } = cur.vars; // best = the best BEFORE this window is considered
  const first = steps[0].vars.window;
  const out = [];
  if (w > best) out.push(`${w} is not larger than best = ${best}; keep the old best.`);
  else out.push(`${w} is larger than the previous best — best = ${w}.`);
  if (first !== best) out.push(w > first ? `${w} is larger than the previous best — best = ${w}.` : `${w} is not larger than best = ${first}; keep the old best.`); // compares with the first window only
  out.push(`${w} is not larger than best = ${Math.max(w, best) + 1}; keep the old best.`);
  return out;
}

export const prefixSum = {
  topicId: 'arrays',
  subtopicId: 'prefix-sum',
  title: 'Prefix Sum',
  summary: 'Precompute running totals once so any range sum takes O(1).',
  content: {
    introduction: `A **prefix sum** array P stores running totals: **P[0] = 0** and **P[i+1] = P[i] + a[i]**, so P[i] is the sum of the first i elements.

Once P is built in O(n), the sum of any range a[l..r] is just **P[r+1] − P[l]** — a single subtraction.`,
    motivation: 'Without preprocessing, every range-sum query costs O(length of the range). With many queries that becomes O(n·q). Prefix sums trade O(n) extra memory for O(1) queries — a classic time–space trade-off used throughout competitive programming and analytics.',
    realWorld: ['Running totals in spreadsheets and dashboards (cumulative sales)', 'Summed-area tables (2-D prefix sums) for fast image blurring', 'Counting events in any time window from a log', 'Subarray-sum problems (e.g. count subarrays summing to k)'],
    concepts: ['Preprocessing vs query time', 'P has n + 1 entries; P[0] = 0 avoids special cases', 'Range sum = difference of two prefixes', 'Inclusive vs exclusive indices', 'Time–space trade-off'],
    howItWorks: ['Create P of length n + 1 and set P[0] = 0.', 'For i = 0 … n−1: P[i+1] = P[i] + a[i].', 'To answer sum(a[l..r]) return P[r+1] − P[l].'],
    complexity: {
      rows: [
        { label: 'Build', value: 'O(n)', note: 'One pass over the array.' },
        { label: 'Each query', value: 'O(1)', note: 'One subtraction.' },
        { label: 'q queries total', value: 'O(n + q)', note: 'vs O(n·q) by re-adding every time.' },
        { label: 'Extra space', value: 'O(n)', note: 'The prefix array.' },
      ],
      properties: ['Static data (rebuild after updates)', 'Generalises to 2-D'],
    },
    advantages: ['O(1) range-sum queries after O(n) preprocessing', 'Very simple to implement', 'Extends to 2-D grids and to counting problems'],
    limitations: ['Updating one element changes O(n) prefixes — use a Fenwick or segment tree for frequent updates', 'Only works for invertible operations like + (not min/max)', 'O(n) extra memory'],
    mistakes: [
      { mistake: 'Using P[r] − P[l] for the inclusive range a[l..r].', fix: 'P[r] covers a[0..r−1]; the inclusive range needs P[r+1] − P[l].' },
      { mistake: 'Making P the same length as a and special-casing l = 0.', fix: 'Use length n + 1 with P[0] = 0 so the formula works for every l.' },
      { mistake: 'Using prefix sums for range minimum.', fix: 'Minimum cannot be "subtracted out". Use a sparse table or segment tree.' },
    ],
  },
  visual: {
    fields: [
      listField('array', 'Array', { minLength: 1, maxLength: 10 }),
      intField('l', 'Query start l', { min: 0, max: 9 }),
      intField('r', 'Query end r (inclusive)', { min: 0, max: 9 }),
    ],
    defaults: { array: [3, 1, 4, 1, 5, 9, 2, 6], l: 2, r: 5 },
    presets: [
      { label: 'Classic [3,1,4,1,5,9,2,6], sum(2..5)', input: { array: [3, 1, 4, 1, 5, 9, 2, 6], l: 2, r: 5 } },
      { label: 'Whole array', input: { array: [2, 7, 1, 8], l: 0, r: 3 } },
      { label: 'Single element', input: { array: [5, -2, 7, 4], l: 2, r: 2 } },
      { label: 'Negative numbers', input: { array: [-3, 6, -1, 2, -4], l: 1, r: 3 } },
    ],
    random: () => { const a = randomInts(8, -9, 20); const l = Math.floor(Math.random() * 6); return { array: a, l, r: l + Math.floor(Math.random() * (8 - l)) }; },
    validate: ({ array, l, r }) => (l > r ? 'l must be ≤ r.' : r >= array.length ? `r must be at most ${array.length - 1} (the last index).` : null),
    trace: ({ array, l, r }) => traceBuildPrefix(array, l, r),
    View: ArrayView,
    legend: [{ mark: 'active', label: 'Element being added' }, { mark: 'found', label: 'New prefix value' }, { mark: 'window', label: 'Query range' }],
  },
  code: {
    pseudo: `function buildPrefix(A)
  P ← array of length(A) + 1; P[0] ← 0     //@init
  for i ← 0 to length(A) − 1 do
    P[i + 1] ← P[i] + A[i]                 //@add
  return P

function rangeSum(P, l, r)                 // sum of A[l..r]
  return P[r + 1] − P[l]                   //@query`,
    python: `def build_prefix(a):
    p = [0] * (len(a) + 1)              #@init
    for i in range(len(a)):
        p[i + 1] = p[i] + a[i]          #@add
    return p


def range_sum(p, l, r):
    return p[r + 1] - p[l]              #@query


p = build_prefix([3, 1, 4, 1, 5, 9, 2, 6])
print(p, range_sum(p, 2, 5))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

vector<long long> buildPrefix(const vector<int>& a) {
    vector<long long> p(a.size() + 1, 0);       //@init
    for (size_t i = 0; i < a.size(); i++)
        p[i + 1] = p[i] + a[i];                 //@add
    return p;
}

long long rangeSum(const vector<long long>& p, int l, int r) {
    return p[r + 1] - p[l];                     //@query
}

int main() {
    vector<int> a = {3, 1, 4, 1, 5, 9, 2, 6};
    vector<long long> p = buildPrefix(a);
    cout << rangeSum(p, 2, 5) << endl;
}`,
    java: `public class PrefixSum {
    static long[] buildPrefix(int[] a) {
        long[] p = new long[a.length + 1];      //@init
        for (int i = 0; i < a.length; i++)
            p[i + 1] = p[i] + a[i];             //@add
        return p;
    }

    static long rangeSum(long[] p, int l, int r) {
        return p[r + 1] - p[l];                 //@query
    }

    public static void main(String[] args) {
        int[] a = {3, 1, 4, 1, 5, 9, 2, 6};
        long[] p = buildPrefix(a);
        System.out.println(rangeSum(p, 2, 5));
    }
}`,
  },
  lineNotes: {
    init: 'Allocate n + 1 slots. P[0] = 0 is the sum of zero elements and removes a special case.',
    add: 'Each prefix extends the previous one by exactly one element.',
    query: 'Sum of a[l..r] = (sum of the first r+1 elements) − (sum of the first l elements).',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: prefixMisconceptions },
  practice: (rng) => [
    { id: 'pre-mcq-1', type: 'mcq', prompt: 'With P[0] = 0 and P[i+1] = P[i] + a[i], which expression gives the sum of a[l..r] (inclusive)?', options: ['P[r] − P[l]', 'P[r+1] − P[l]', 'P[r+1] − P[l+1]', 'P[r] − P[l−1]'], answer: 1, explanation: 'P[r+1] includes a[0..r] and P[l] includes a[0..l−1]; their difference is exactly a[l..r].', hint: 'What range does P[k] cover?' , check: () => { const a = [3, -1, 4, 1, 5, -9, 2]; const P = traceBuildPrefix(a, 0, 0).at(-1).state.rows[0].values; const sum = (l, r) => a.slice(l, r + 1).reduce((x, y) => x + y, 0); const ok = []; for (let l = 1; l < a.length; l++) for (let r = l; r < a.length; r++) ok.push([P[r + 1] - P[l] === sum(l, r), P[r] - P[l] === sum(l, r), P[r + 1] - P[l + 1] === sum(l, r), P[r] - P[l - 1] === sum(l, r)]); return ok.every((x) => x[0]) && [1, 2, 3].every((k) => ok.some((x) => !x[k])); } },
    { id: 'pre-mcq-2', type: 'mcq', prompt: 'You need 100,000 range-sum queries on an array of 100,000 numbers that never changes. Total time with prefix sums?', options: ['O(n)', 'O(n + q)', 'O(n · q)', 'O(q log n)'], answer: 1, explanation: 'O(n) to build plus O(1) per query.', hint: 'Build once, then each query is constant.' },
    { id: 'pre-mcq-3', type: 'mcq', prompt: 'Why can a prefix-sum array NOT answer range-minimum queries?', options: ['It uses too much memory', 'Minimum has no inverse operation to "subtract" a prefix', 'It only works for positive numbers', 'It needs sorted data'], answer: 1, explanation: 'Sums can be undone by subtraction; min cannot.', hint: 'Think about what P[r+1] − P[l] relies on.' },
    traceState({ id: 'pre-trace-1', trace: (a) => traceBuildPrefix(a, 0, 0), input: [2, 5, -1, 3, 4], randomInput: (r) => randomInts(5, -5, 9, r), rng, pick: (s) => s.at(-1), select: (s) => s.state.rows[0].values, prompt: (a) => `Type the full prefix array P (length n + 1) for a = [${a.join(', ')}].`, hint: 'Start with 0 and keep adding the next element of a.' }),
    predictNext({
      id: 'pre-next-1', trace: (i) => traceBuildPrefix(i.array, i.l, i.r), input: { array: [4, 2, 7, 5], l: 1, r: 2 }, rng,
      randomInput: (r) => { const a = randomInts(5, 1, 9, r); const l = randInt(r, 0, 3); return { array: a, l, r: randInt(r, l, 4) }; },
      inputLabel: (i) => `a = [${i.array.join(', ')}], query sum(${i.l}..${i.r})`,
      pickIndex: (s, r) => { const idx = s.map((x, k) => (x.line === 'add' && x.vars.i >= 1 ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: prefixMisconceptions,
    }),
    { id: 'pre-err-1', type: 'find-error', prompt: 'range_sum returns the wrong answer. Which line is buggy?', code: `def build_prefix(a):
    p = [0] * (len(a) + 1)
    for i in range(len(a)):
        p[i + 1] = p[i] + a[i]
    return p

def range_sum(p, l, r):
    return p[r] - p[l]`, options: ['p = [0] * (len(a) + 1)', 'p[i + 1] = p[i] + a[i]', 'return p', 'return p[r] - p[l]'], answer: 3, explanation: 'For an inclusive range the upper prefix must be p[r + 1]; p[r] leaves out a[r].', hint: 'Test with l = r = 0.' },
  ],
};

export const slidingWindow = {
  topicId: 'arrays',
  subtopicId: 'sliding-window',
  title: 'Sliding Window (Basic)',
  summary: 'Reuse the previous window: add the element that enters, subtract the one that leaves.',
  content: {
    introduction: `The **sliding window** technique processes every contiguous block ("window") of k elements without recomputing each block from scratch.

When the window moves one step right, exactly **one element enters** and **one element leaves**. So the new sum is **old sum + entering − leaving**: O(1) work per move.

This lesson finds the **maximum sum of any k consecutive elements**.`,
    motivation: 'The naive approach re-adds k numbers for each of the n − k + 1 windows: O(n·k). The sliding window does the whole job in O(n). The same pattern (with a variable-size window) solves "longest substring without repeating characters", "minimum window substring" and many streaming problems.',
    realWorld: ['Moving averages of stock prices or sensor readings', 'Rate limiting: number of requests in the last 60 seconds', 'Network protocols (TCP sliding window)', 'Finding the busiest k-hour period in traffic data'],
    concepts: ['Contiguous subarray (window) of fixed size k', 'Incremental update: + entering − leaving', 'Two boundaries L and R that only move forward', 'O(n) instead of O(n·k)'],
    howItWorks: ['Compute the sum of the first window a[0..k−1]; set best to it.', 'For i = k … n−1: window += a[i] − a[i−k].', 'If window > best, update best.', 'Return best.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'k additions for the first window, then 2 per slide.' },
        { label: 'Naive approach', value: 'O(n·k)', note: 'Re-adding k elements for every window.' },
        { label: 'Extra space', value: 'O(1)', note: 'Only the window sum and the best value.' },
        { label: 'Windows examined', value: 'O(n)', note: 'Exactly n − k + 1.' },
      ],
      properties: ['Contiguous windows only', 'One pass'],
    },
    advantages: ['Linear time with constant memory', 'Works on streams (each element is touched twice)', 'Generalises to variable-size windows'],
    limitations: ['Only for contiguous ranges', 'Fixed-size sums are easy; window max/min needs a deque', 'Variable-size windows need a clear rule for when to shrink'],
    mistakes: [
      { mistake: 'Recomputing the whole window sum inside the loop.', fix: 'That is the O(n·k) approach. Update incrementally: add a[i], subtract a[i−k].' },
      { mistake: 'Subtracting a[i−k+1] instead of a[i−k].', fix: 'The element leaving the window when R moves to i is the one k positions back: a[i−k].' },
      { mistake: 'Initialising best = 0.', fix: 'With negative numbers every window could be below 0. Initialise best with the first window\'s sum.' },
    ],
  },
  visual: {
    fields: [
      listField('array', 'Array', { minLength: 1, maxLength: 12 }),
      intField('k', 'Window size k', { min: 1, max: 12 }),
    ],
    defaults: { array: [2, 1, 5, 1, 3, 2, 7, 1], k: 3 },
    presets: [
      { label: 'Classic [2,1,5,1,3,2,7,1], k = 3', input: { array: [2, 1, 5, 1, 3, 2, 7, 1], k: 3 } },
      { label: 'k = 1 (largest element)', input: { array: [4, -2, 9, 3], k: 1 } },
      { label: 'All negative', input: { array: [-5, -2, -8, -1, -4], k: 2 } },
      { label: 'k = n (whole array)', input: { array: [3, 1, 2], k: 3 } },
    ],
    random: () => ({ array: randomInts(10, -5, 15), k: 2 + Math.floor(Math.random() * 3) }),
    validate: ({ array, k }) => (k > array.length ? `k must be at most the array length (${array.length}).` : null),
    trace: ({ array, k }) => traceSlidingWindow(array, k),
    View: ArrayView,
    legend: [{ mark: 'window', label: 'Current window' }, { mark: 'active', label: 'Entering' }, { mark: 'eliminated', label: 'Leaving' }, { mark: 'found', label: 'Best window' }],
  },
  code: {
    pseudo: `function maxWindowSum(A, k)
  window ← A[0] + … + A[k − 1]           //@init
  best ← window
  for i ← k to length(A) − 1 do
    window ← window + A[i] − A[i − k]     //@slide
    best ← max(best, window)              //@best
  return best                             //@done`,
    python: `def max_window_sum(a, k):
    window = sum(a[:k])                   #@init
    best = window
    for i in range(k, len(a)):
        window += a[i] - a[i - k]         #@slide
        best = max(best, window)          #@best
    return best                           #@done


print(max_window_sum([2, 1, 5, 1, 3, 2, 7, 1], 3))`,
    cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int maxWindowSum(const vector<int>& a, int k) {
    int window = 0;
    for (int i = 0; i < k; i++) window += a[i];   //@init
    int best = window;
    for (int i = k; i < (int)a.size(); i++) {
        window += a[i] - a[i - k];                //@slide
        best = max(best, window);                 //@best
    }
    return best;                                  //@done
}

int main() {
    vector<int> a = {2, 1, 5, 1, 3, 2, 7, 1};
    cout << maxWindowSum(a, 3) << endl;
}`,
    java: `public class SlidingWindow {
    static int maxWindowSum(int[] a, int k) {
        int window = 0;
        for (int i = 0; i < k; i++) window += a[i];   //@init
        int best = window;
        for (int i = k; i < a.length; i++) {
            window += a[i] - a[i - k];                //@slide
            best = Math.max(best, window);            //@best
        }
        return best;                                  //@done
    }

    public static void main(String[] args) {
        int[] a = {2, 1, 5, 1, 3, 2, 7, 1};
        System.out.println(maxWindowSum(a, 3));
    }
}`,
  },
  lineNotes: {
    init: 'Sum the first window directly — this is the only time we add k numbers.',
    slide: 'Move the window one step: add the new right element and subtract the element that fell off the left.',
    best: 'Keep the largest window sum seen so far.',
    done: 'Every window has been considered exactly once.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: windowMisconceptions },
  practice: (rng) => [
    { id: 'win-mcq-1', type: 'mcq', prompt: 'How many windows of size k = 3 does an array of n = 10 elements have?', options: ['3', '7', '8', '10'], answer: 2, explanation: 'n − k + 1 = 10 − 3 + 1 = 8.', hint: 'The window can start at index 0 … n − k.' , check: (q) => traceSlidingWindow(range(1, 10), 3).filter((s) => s.line === 'init' || s.line === 'slide').length === Number(q.options[q.answer]) },
    { id: 'win-mcq-2', type: 'mcq', prompt: 'When the window moves so that it ends at index i, which element leaves it?', options: ['a[i − 1]', 'a[i − k]', 'a[i − k + 1]', 'a[k]'], answer: 1, explanation: 'The new window is a[i−k+1..i], so a[i−k] just dropped out.', hint: 'Write out the old and new window ranges.' },
    { id: 'win-out-1', type: 'predict-output', prompt: 'max_window_sum([2, 1, 5, 1, 3, 2, 7, 1], 3) returns?', options: ['9', '10', '12', '11'], answer: 2, explanation: 'Window sums: 8, 7, 9, 6, 12, 10. The maximum is 12 (3 + 2 + 7).', hint: 'Compute the six window sums.', check: () => traceSlidingWindow([2, 1, 5, 1, 3, 2, 7, 1], 3).at(-1).vars.best === 12 },
    traceState({
      id: 'win-trace-1', trace: (i) => traceSlidingWindow(i.array, i.k), input: { array: [4, -1, 2, 6, -3], k: 2 }, rng,
      randomInput: (r) => ({ array: randomInts(5, -3, 9, r), k: 2 }),
      pick: (steps) => steps, select: (steps) => steps.filter((s) => s.line === 'init' || s.line === 'slide').map((s) => s.vars.window),
      prompt: (i) => `List every window sum, in order, for a = [${i.array.join(', ')}], k = ${i.k}.`,
      explanation: (i) => i.array.slice(0, i.array.length - i.k + 1).map((v, x) => `${i.array.slice(x, x + i.k).join(' + ')} = ${i.array.slice(x, x + i.k).reduce((p, q) => p + q, 0)}`).join('; ').replace(/\+ -/g, '− ') + '.',
      hint: (i) => `There are n − k + 1 = ${i.array.length - i.k + 1} windows.`,
    }),
    predictNext({
      id: 'win-next-1', trace: (i) => traceSlidingWindow(i.array, i.k), input: { array: [1, 3, 2, 6, 4], k: 2 }, rng,
      randomInput: (r) => ({ array: randomInts(6, 1, 9, r), k: randInt(r, 2, 3) }),
      inputLabel: (i) => `a = [${i.array.join(', ')}], k = ${i.k}`,
      pickIndex: (s, r) => { const idx = s.map((x, k) => (x.line === 'slide' ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: windowMisconceptions,
    }),
    { id: 'win-err-1', type: 'find-error', prompt: 'This returns 0 for an all-negative array. Which line is wrong?', code: `def max_window_sum(a, k):
    window = sum(a[:k])
    best = 0
    for i in range(k, len(a)):
        window += a[i] - a[i - k]
        best = max(best, window)
    return best`, options: ['window = sum(a[:k])', 'best = 0', 'window += a[i] - a[i - k]', 'best = max(best, window)'], answer: 1, explanation: 'If every window is negative, best stays 0, which is not a real window sum. Start with best = window.', hint: 'Try a = [-3, -1, -2], k = 2.' },
  ],
};

export default [prefixSum, slidingWindow];
