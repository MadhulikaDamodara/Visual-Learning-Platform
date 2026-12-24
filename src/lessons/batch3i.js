import { traceFibTree, traceJobSequencing, traceLongestConsecutive, traceTwoSum } from '../algorithms/batch3i';
import ArrayView from '../engine/views/ArrayView';
import { BstView } from '../engine/views/StructureViews';
import { intField, itemsField, listField, selectField } from '../engine/fields';
import { randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const list = (a) => `[${a.join(', ')}]`;

// ── Hash map: two-sum ───────────────────────────────────────────────────────
function twoSumMisconceptions({ next, input }) {
  const { i, need } = next.vars;
  if (i === undefined) return [];
  const a = input.array;
  const out = [];
  if (next.line === 'store') out.push(`a[${i}] = ${a[i]} needs ${need}, which is not in the map yet. Store ${need} → ${i}.`);   // stores the complement instead of the value
  if (next.line === 'store' && 2 * a[i] === input.target) out.push(`a[${i}] = ${a[i]} needs ${input.target} − ${a[i]} = ${need}. The map has ${need} at index ${i}: answer (${i}, ${i}).`);   // stores before checking
  if (next.line === 'found') out.push(`a[${i}] = ${a[i]} needs ${need}, which is not in the map yet. Store ${a[i]} → ${i}.`);
  return out;
}

export const twoSum = {
  topicId: 'hashing',
  subtopicId: 'hash-maps',
  title: 'Hash Maps: Key → Value Lookups (Two Sum)',
  summary: 'A hash map stores key → value pairs with O(1) average lookup — turning the O(n²) "find a pair that adds up to target" into one O(n) pass.',
  content: {
    introduction: `A **hash map** (dictionary, associative array: Python dict, C++ unordered_map, Java HashMap) stores **key → value** pairs. A hash function turns each key into a bucket index (see *Hash Tables*), so **insert, lookup and delete take O(1) on average**.

The classic example is **two sum**: given an array and a target, find two positions i < j with a[i] + a[j] = target. Checking every pair costs O(n²). With a map from **value → index** of everything seen so far, each element only asks one question: *have I already seen target − a[i]?*

- if yes, the pair is found;
- if not, store a[i] → i and continue.

One pass, **O(n)** time and O(n) extra memory. The pattern "remember what you have seen in a map, look up what you need" solves a huge number of problems: counting, grouping, de-duplicating, caching.`,
    motivation: 'Hash maps are the most used data structure in everyday programming after arrays. Recognising when a map can replace a nested loop is one of the most valuable optimisation skills.',
    realWorld: ['Caches (URL → page, query → result)', 'Counting words or events', 'Indexes in databases and search engines', 'Symbol tables in compilers', 'Matching orders, payments or pairs (two-sum style)'],
    concepts: ['Key → value pairs', 'Hash function and buckets', 'O(1) average insert/lookup', 'Trading memory for time', 'Check before store (never pair an element with itself)', 'Complement: target − a[i]'],
    howItWorks: ['Create an empty map seen: value → index.', 'For each i: need = target − a[i].', 'If need is in seen, answer (seen[need], i).', 'Otherwise store seen[a[i]] = i.'],
    complexity: {
      rows: [
        { label: 'Two sum with a map', value: 'O(n) time, O(n) space', note: 'One lookup and one insert per element (average).' },
        { label: 'Brute force', value: 'O(n²) time, O(1) space', note: 'Every pair.' },
        { label: 'Sort + two pointers', value: 'O(n log n)', note: 'Loses the original indices unless stored.' },
        { label: 'Map worst case', value: 'O(n) per operation', note: 'If many keys collide.' },
      ],
      properties: ['Average-case O(1) operations', 'Unordered keys'],
    },
    advantages: ['Constant-time lookups on average', 'Flexible keys (strings, tuples, numbers)', 'Turns many quadratic searches into linear ones'],
    limitations: ['Extra memory', 'No order (use a tree map for sorted keys)', 'Worst case degrades with bad hash functions or adversarial keys'],
    mistakes: [
      { mistake: 'Storing a[i] before checking for its complement.', fix: 'Then a[i] can pair with itself when 2·a[i] = target. Check first, store after.' },
      { mistake: 'Storing the complement instead of the value.', fix: 'Store what you HAVE (a[i]); look up what you NEED (target − a[i]).' },
      { mistake: 'Assuming a map keeps insertion order in every language.', fix: 'Only some do (Python 3.7+, Java LinkedHashMap).' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array', { minLength: 1, maxLength: 10, min: -99, max: 99 }), intField('target', 'Target', { min: -198, max: 198 })],
    defaults: { array: [2, 11, 7, 15, 3], target: 10 },
    presets: [
      { label: '[2, 11, 7, 15, 3], target 10', input: { array: [2, 11, 7, 15, 3], target: 10 } },
      { label: 'Duplicates: [3, 3], target 6', input: { array: [3, 3], target: 6 } },
      { label: 'Do not pair an element with itself: [3, 2, 4], target 6', input: { array: [3, 2, 4], target: 6 } },
      { label: 'No answer', input: { array: [1, 2, 3], target: 100 } },
    ],
    random: () => ({ array: randomInts(7, 1, 20), target: 15 + Math.floor(Math.random() * 10) }),
    trace: ({ array, target }) => traceTwoSum(array, target),
    View: ArrayView,
    legend: [{ mark: 'active', label: 'Stored in the map' }, { mark: 'found', label: 'The pair' }],
  },
  code: {
    pseudo: `seen ← empty map (value → index)                     //@init
for i ← 0 to n − 1 do
  need ← target − a[i]
  if need in seen then return (seen[need], i)          //@found
  seen[a[i]] ← i                                       //@store
return none                                           //@none`,
    python: `def two_sum(a, target):
    seen = {}                                          #@init
    for i, x in enumerate(a):
        need = target - x
        if need in seen:
            return seen[need], i                       #@found
        seen[x] = i                                    #@store
    return None                                        #@none


print(two_sum([2, 11, 7, 15, 3], 10), two_sum([3, 2, 4], 6))`,
    cpp: `#include <iostream>
#include <unordered_map>
#include <utility>
#include <vector>
using namespace std;

pair<int, int> twoSum(const vector<int>& a, int target) {
    unordered_map<int, int> seen;                                     //@init
    for (int i = 0; i < (int)a.size(); i++) {
        auto it = seen.find(target - a[i]);
        if (it != seen.end()) return {it->second, i};                  //@found
        seen[a[i]] = i;                                                //@store
    }
    return {-1, -1};                                                   //@none
}

int main() {
    auto [i, j] = twoSum({2, 11, 7, 15, 3}, 10);
    auto [k, l] = twoSum({3, 2, 4}, 6);
    cout << i << " " << j << " | " << k << " " << l << endl;
}`,
    java: `import java.util.*;

public class TwoSum {
    static int[] twoSum(int[] a, int target) {
        Map<Integer, Integer> seen = new HashMap<>();                        //@init
        for (int i = 0; i < a.length; i++) {
            Integer j = seen.get(target - a[i]);
            if (j != null) return new int[] {j, i};                           //@found
            seen.put(a[i], i);                                                //@store
        }
        return null;                                                          //@none
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(twoSum(new int[] {2, 11, 7, 15, 3}, 10)) + " " + Arrays.toString(twoSum(new int[] {3, 2, 4}, 6)));
    }
}`,
  },
  lineNotes: {
    init: 'Nothing seen yet.',
    found: 'The complement was seen earlier: those two positions add up to the target.',
    store: 'Remember this value and where it is, for later elements.',
    none: 'Every element was checked against everything before it.',
  },
  predict: { misconceptions: twoSumMisconceptions },
  practice: (rng) => [
    { id: 'tsm-mcq-1', type: 'mcq', prompt: 'What is the average time of a lookup in a hash map?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], answer: 0, explanation: 'The hash function points straight at a bucket; buckets are short on average.', hint: 'No scanning or searching.' },
    { id: 'tsm-mcq-2', type: 'mcq', prompt: 'For [3, 2, 4] and target 6, what does the one-pass hash-map method return?', options: ['(0, 0)', '(1, 2)', '(0, 2)', 'None'], answer: 1, explanation: '3 needs 3 (not stored yet — it must not pair with itself), 2 needs 4, 4 needs 2 → (1, 2).', hint: 'Check before storing.', check: () => traceTwoSum([3, 2, 4], 6).at(-1).vars.pair.join() === '1,2' },
    { id: 'tsm-mcq-3', type: 'mcq', prompt: 'What does the map store in two sum?', options: ['index → value', 'value → index of values seen so far', 'complement → index', 'value → count'], answer: 1, explanation: 'We later need to find a value and report WHERE it was.', hint: 'What do you look up, and what do you need back?' },
    traceState({
      id: 'tsm-trace-1', trace: (i) => traceTwoSum(i.array, i.target), input: { array: [4, 9, 1, 6, 8, 5], target: 14 }, rng,
      randomInput: (r) => { const a = randomInts(7, 1, 20, r); const i = randInt(r, 2, 6); const j = randInt(r, 0, i - 1); return { array: a, target: a[i] + a[j] }; },
      pick: (s) => s.at(-1), select: (s) => s.vars.pair,
      prompt: (i) => `${list(i.array)}, target ${i.target}. Scanning left to right with a value → index map, which index pair (j, i) is reported first?`,
      explanation: (i) => `(${traceTwoSum(i.array, i.target).at(-1).vars.pair.join(', ')}).`,
      hint: 'The first i whose complement appeared earlier; j is the latest earlier position of that complement.',
    }),
    predictNext({
      id: 'tsm-next-1', trace: (i) => traceTwoSum(i.array, i.target), input: { array: [5, 3, 8, 1, 6, 2], target: 9 }, rng,
      randomInput: (r) => { const a = randomInts(7, 1, 20, r); return { array: a, target: a[5] + a[2] }; },
      inputLabel: (i) => `${list(i.array)}, target ${i.target}`,
      stateLabel: (cur) => `Map: {${cur.state.rows[0].values.join(', ')}}.`,
      pickIndex: after(['store', 'found']),
      misconceptions: twoSumMisconceptions,
    }),
    { id: 'tsm-err-1', type: 'find-error', prompt: 'two_sum([3, 2, 4], 6) returns (0, 0). Which line is wrong?', code: `seen = {}
for i, x in enumerate(a):
    seen[x] = i
    if target - x in seen:
        return seen[target - x], i`, options: ['seen = {}', 'for i, x in enumerate(a):', 'seen[x] = i  (before the check)', 'return seen[target - x], i'], answer: 2, explanation: 'Storing first lets 3 find itself. Check for the complement first, then store.', hint: 'Can an element pair with itself?' },
  ],
};

// ── Hash set: longest consecutive sequence ──────────────────────────────────
function lcsMisconceptions({ next, input }) {
  const set = new Set(input.array);
  const { x } = next.vars;
  if (x === undefined) return [];
  const run = [x]; while (set.has(run.at(-1) + 1)) run.push(run.at(-1) + 1);
  if (next.line === 'skip') return [`${x} starts a run (${x - 1} absent): ${run.join(', ')} — length ${run.length}.`];   // extends from every element
  if (next.line === 'run') return [`${x}: ${x - 1} is in the set, so ${x} is not the start of a run — skip it.`];
  return [];
}

export const hashSet = {
  topicId: 'hashing',
  subtopicId: 'hash-sets',
  title: 'Hash Sets: Membership in O(1) (Longest Consecutive Sequence)',
  summary: 'A hash set answers "is x present?" in O(1) on average — enough to find the longest run of consecutive numbers in O(n) without sorting.',
  content: {
    introduction: `A **hash set** (Python set, C++ unordered_set, Java HashSet) is a hash map without values: it stores **distinct keys** and answers **membership** — *is x in the set?* — in **O(1) on average**. Duplicates are ignored automatically.

Example: the **longest consecutive sequence** in an unsorted array: in [100, 4, 200, 1, 3, 2] the run 1, 2, 3, 4 has length 4. Sorting first gives O(n log n). With a set:

- put every value in the set;
- a value x can only **start** a run if **x − 1 is not in the set** — otherwise x belongs to a longer run starting earlier;
- from each start, walk x + 1, x + 2, … while they are in the set.

Every value is part of exactly one walk, so the total work is **O(n)**. The key trick — only starting at run beginnings — is what keeps it linear.`,
    motivation: 'Membership tests are everywhere: "have I visited this?", "is this word allowed?", "did I already see this ID?". Hash sets make each question O(1) and remove duplicates for free.',
    realWorld: ['Visited sets in graph search', 'De-duplicating IDs, e-mails or log lines', 'Allow-lists and block-lists', 'Detecting repeated states in simulations', 'Spell checking against a dictionary'],
    concepts: ['Distinct keys only', 'O(1) average membership', 'Duplicates removed automatically', 'Run starts: x − 1 absent', 'Each element walked once → O(n)', 'Sets vs maps'],
    howItWorks: ['Insert all values into a set.', 'For each value x in the set: if x − 1 is in the set, skip it.', 'Otherwise count x, x + 1, … while they are in the set; keep the longest count.'],
    complexity: {
      rows: [
        { label: 'Hash-set method', value: 'O(n) time, O(n) space', note: 'At most about 3n membership tests.' },
        { label: 'Sort and scan', value: 'O(n log n)', note: 'Simple, no extra hashing.' },
        { label: 'Without the start check', value: 'O(n²)', note: 'Walking from every element repeats work.' },
      ],
      properties: ['Average-case O(1) membership', 'Unordered', 'No duplicates'],
    },
    advantages: ['Constant-time membership', 'Automatic de-duplication', 'Simple API'],
    limitations: ['No order and no "next larger" queries (use a tree set)', 'Extra memory', 'Worst case depends on the hash function'],
    mistakes: [
      { mistake: 'Starting a walk from every element.', fix: 'Then 1, 2, 3, 4 walks four times: O(n²). Only start where x − 1 is absent.' },
      { mistake: 'Searching a list instead of a set ("x in list").', fix: 'Membership in a list is O(n); convert to a set first.' },
      { mistake: 'Counting duplicates as part of the run.', fix: 'A set keeps each value once: [1, 2, 2, 3] has a run of length 3.' },
    ],
  },
  visual: {
    fields: [listField('array', 'Array', { minLength: 1, maxLength: 10, min: -99, max: 999 })],
    defaults: { array: [100, 4, 200, 1, 3, 2] },
    presets: [
      { label: '[100, 4, 200, 1, 3, 2]', input: { array: [100, 4, 200, 1, 3, 2] } },
      { label: 'Duplicates and negatives', input: { array: [0, -1, 1, 2, 2, -3, 5, 4, 3] } },
      { label: 'No neighbours at all', input: { array: [10, 30, 20] } },
      { label: 'Two runs of equal length', input: { array: [7, 8, 1, 2, 9, 3] } },
    ],
    random: () => ({ array: randomInts(8, 1, 15) }),
    trace: ({ array }) => traceLongestConsecutive(array),
    View: ArrayView,
    legend: [{ mark: 'compare', label: 'Not a run start' }, { mark: 'found', label: 'In the run just walked' }],
  },
  code: {
    pseudo: `s ← set(a); best ← 0                                 //@init
for each x in s do
  if x − 1 in s then continue                        //@skip
  length ← 1; while x + length in s: length ← length + 1
  best ← max(best, length)                           //@run
return best                                          //@done`,
    python: `def longest_consecutive(a):
    s = set(a)                                         #@init
    best = 0
    for x in s:
        if x - 1 in s:
            continue                                   #@skip
        length = 1
        while x + length in s:
            length += 1
        best = max(best, length)                       #@run
    return best                                        #@done


print(longest_consecutive([100, 4, 200, 1, 3, 2]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <unordered_set>
#include <vector>
using namespace std;

int longestConsecutive(const vector<int>& a) {
    unordered_set<int> s(a.begin(), a.end());                          //@init
    int best = 0;
    for (int x : s) {
        if (s.count(x - 1)) continue;                                  //@skip
        int length = 1;
        while (s.count(x + length)) length++;
        best = max(best, length);                                      //@run
    }
    return best;                                                       //@done
}

int main() {
    cout << longestConsecutive({100, 4, 200, 1, 3, 2}) << endl;
}`,
    java: `import java.util.*;

public class LongestConsecutive {
    static int longestConsecutive(int[] a) {
        Set<Integer> s = new HashSet<>();
        for (int x : a) s.add(x);                                            //@init
        int best = 0;
        for (int x : s) {
            if (s.contains(x - 1)) continue;                                 //@skip
            int length = 1;
            while (s.contains(x + length)) length++;
            best = Math.max(best, length);                                   //@run
        }
        return best;                                                         //@done
    }

    public static void main(String[] args) {
        System.out.println(longestConsecutive(new int[] {100, 4, 200, 1, 3, 2}));
    }
}`,
  },
  lineNotes: {
    init: 'A set removes duplicates and makes membership O(1).',
    skip: 'x − 1 exists, so x is inside a run that starts earlier.',
    run: 'x begins a run: walk upward through the set.',
    done: 'Every value was walked at most once.',
  },
  predict: { misconceptions: lcsMisconceptions },
  practice: (rng) => [
    { id: 'hset-mcq-1', type: 'mcq', prompt: 'Longest consecutive run in [100, 4, 200, 1, 3, 2]?', options: ['2', '3', '4', '6'], answer: 2, explanation: '1, 2, 3, 4.', hint: 'Ignore the order of the array.', check: () => traceLongestConsecutive([100, 4, 200, 1, 3, 2]).at(-1).vars.best === 4 },
    { id: 'hset-mcq-2', type: 'mcq', prompt: 'Why only start walking at values x where x − 1 is absent?', options: ['To find the smallest value', 'So each run is walked once, keeping the total O(n)', 'Because sets are sorted', 'To skip duplicates'], answer: 1, explanation: 'Starting inside a run would walk the same values again.', hint: 'How often would 3 be visited otherwise?' },
    { id: 'hset-mcq-3', type: 'mcq', prompt: 'What does x in s cost for a Python set s, and for a list?', options: ['Both O(1)', 'Set O(1) average, list O(n)', 'Set O(log n), list O(n)', 'Both O(n)'], answer: 1, explanation: 'A set hashes; a list scans.', hint: 'Hashing vs scanning.' },
    traceState({
      id: 'hset-trace-1', trace: (i) => traceLongestConsecutive(i.array), input: { array: [9, 1, 4, 7, 3, 2, 8, 6] }, rng,
      randomInput: (r) => ({ array: randomInts(8, 1, 15, r) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.best],
      prompt: (i) => `What is the length of the longest run of consecutive integers in ${list(i.array)}?`,
      explanation: (i) => `${traceLongestConsecutive(i.array).at(-1).vars.best}.`,
      hint: 'Find each run start (x − 1 missing) and count upward.',
    }),
    predictNext({
      id: 'hset-next-1', trace: (i) => traceLongestConsecutive(i.array), input: { array: [100, 4, 200, 1, 3, 2] }, rng,
      randomInput: (r) => ({ array: randomInts(8, 1, 15, r) }),
      inputLabel: (i) => `array ${list(i.array)} (visited in set order: ${list([...new Set(i.array)])})`,
      pickIndex: after(['skip', 'run'], 2),
      misconceptions: lcsMisconceptions,
    }),
    { id: 'hset-err-1', type: 'find-error', prompt: 'This version is correct but takes O(n²) on [1, 2, …, n]. Which line causes it?', code: `s = set(a)
best = 0
for x in s:
    length = 1
    while x + length in s:
        length += 1
    best = max(best, length)`, options: ['s = set(a)', 'for x in s:  (no "if x - 1 in s: continue")', 'while x + length in s:', 'best = max(best, length)'], answer: 1, explanation: 'Without the start check every element walks to the end of its run.', hint: 'Which elements should start a walk?' },
  ],
};

// ── Recursion tree ──────────────────────────────────────────────────────────
function fibMisconceptions({ next }) {
  if (next.line !== 'return') return [];
  const { k, value } = next.vars;
  const fk1 = fibOf(k - 1);
  return [`fib(${k}) = ${fk1} + ${fk1} = ${2 * fk1}.`, `fib(${k}) = ${fk1} + ${fibOf(k - 2)} = ${value + 1}.`].filter((m) => !m.endsWith(`= ${value}.`));   // reuses fib(k−1) twice / off by one
}
function fibOf(k) { let a = 0; let b = 1; for (let i = 0; i < k; i++) [a, b] = [b, a + b]; return a; }
/** The naive trace, with the number of fib(k) calls recorded on the last step (for the tracing question). */
function fibCountTrace(n, k) {
  const steps = traceFibTree(n, false);
  const times = steps.filter((x) => (x.line === 'call' || x.line === 'base') && x.vars.k === k).length;
  steps[steps.length - 1] = { ...steps.at(-1), vars: { ...steps.at(-1).vars, times } };
  return steps;
}

export const recursionTree = {
  topicId: 'recursion',
  subtopicId: 'recursion-tree',
  title: 'Recursion Trees (Naive vs Memoised Fibonacci)',
  summary: 'Draw every call as a node: the tree shows why naive recursive Fibonacci is exponential — and how memoization prunes it to a path.',
  content: {
    introduction: `A **recursion tree** draws a recursive computation: every **call is a node**, and its **children are the calls it makes**. The tree’s size is the number of calls; adding up the work in each node gives the running time — this is how divide-and-conquer recurrences such as merge sort’s T(n) = 2T(n/2) + n are analysed.

The naive Fibonacci function

fib(n) = fib(n − 1) + fib(n − 2), with fib(0) = 0 and fib(1) = 1,

makes **two** calls per node. Its tree has **2·fib(n + 1) − 1** nodes — growing like 1.618ⁿ — because the same subproblems appear again and again: fib(3) is recomputed inside fib(5) twice, fib(2) three times.

With **memoization** (cache each result the first time) every subproblem is solved once; later calls return immediately. The tree collapses to about **2n − 1** calls: O(n). This is exactly the step from plain recursion to dynamic programming (see *Fibonacci (DP)*).`,
    motivation: 'Recursion trees make the cost of recursion visible: why some recursive code is instant and some never finishes, and why overlapping subproblems call for memoization.',
    realWorld: ['Analysing divide-and-conquer algorithms (merge sort, quicksort)', 'Spotting overlapping subproblems → dynamic programming', 'Understanding stack depth and memory', 'Debugging slow recursive code', 'Game-tree search (minimax)'],
    concepts: ['Call = node, sub-calls = children', 'Tree size = number of calls', 'Depth = maximum stack depth', 'Overlapping subproblems', 'Memoization (top-down DP)', 'Exponential vs linear growth'],
    howItWorks: ['Start with the root call fib(n).', 'Each non-base call creates two children: fib(n − 1) and fib(n − 2).', 'Leaves are base cases (n ≤ 1).', 'With memoization, a call whose answer is cached becomes a leaf immediately.'],
    complexity: {
      rows: [
        { label: 'Naive calls', value: '2·fib(n + 1) − 1 = O(φⁿ)', note: 'φ ≈ 1.618: fib(30) makes 2.7 million calls.' },
        { label: 'Memoised calls', value: '2n − 1 = O(n)', note: 'Each subproblem once, plus one cache hit per level.' },
        { label: 'Depth (stack)', value: 'O(n) in both', note: 'The longest root-to-leaf path.' },
      ],
      properties: ['Overlapping subproblems', 'Optimal substructure'],
    },
    advantages: ['Makes recursion costs visible', 'Shows exactly what memoization saves', 'Standard tool for solving recurrences'],
    limitations: ['Trees grow too large to draw for big n (this view allows n ≤ 6)', 'Memoization costs O(n) extra memory'],
    mistakes: [
      { mistake: 'Assuming recursion is slow in general.', fix: 'Only repeated subproblems make it slow — memoize them.' },
      { mistake: 'Counting only the leaves as work.', fix: 'Every node (call) costs time.' },
      { mistake: 'Caching after the recursive calls returned but checking the cache too late.', fix: 'Check the memo at the START of the call.' },
    ],
  },
  visual: {
    fields: [intField('n', 'n', { min: 0, max: 6 }), selectField('mode', 'Version', [{ value: 'naive', label: 'naive recursion' }, { value: 'memo', label: 'with memoization' }])],
    defaults: { n: 5, mode: 'naive' },
    presets: [
      { label: 'fib(5), naive: 15 calls', input: { n: 5, mode: 'naive' } },
      { label: 'fib(5), memoised: 9 calls', input: { n: 5, mode: 'memo' } },
      { label: 'fib(6), naive: 25 calls', input: { n: 6, mode: 'naive' } },
      { label: 'Base case fib(1)', input: { n: 1, mode: 'naive' } },
    ],
    random: () => ({ n: 3 + Math.floor(Math.random() * 4), mode: Math.random() < 0.5 ? 'naive' : 'memo' }),
    trace: ({ n, mode }) => traceFibTree(n, mode === 'memo'),
    View: BstView,
    legend: [{ mark: 'current', label: 'Call being expanded' }, { mark: 'compare', label: 'Repeated subproblem' }, { mark: 'found', label: 'Returned / memo hit' }],
  },
  code: {
    pseudo: `call fib(n)                                           //@init
function fib(k)
  if memo has k then return memo[k]                   //@cache-hit
  if k ≤ 1 then return k                              //@base
  call fib(k − 1) and fib(k − 2)                      //@call
  memo[k] ← their sum; return it                      //@return
                                                      //@done`,
    python: `from functools import lru_cache

calls = 0


def fib(k):
    global calls
    calls += 1
    if k <= 1:
        return k                                       #@base
    return fib(k - 1) + fib(k - 2)                     #@call


@lru_cache(maxsize=None)
def fib_memo(k):
    if k <= 1:
        return k                                       #@cache-hit
    return fib_memo(k - 1) + fib_memo(k - 2)           #@return


print(fib(5), calls, fib_memo(30))                     #@init
#@done`,
    cpp: `#include <iostream>
#include <unordered_map>
using namespace std;

long long calls = 0;
long long fib(int k) {
    calls++;
    if (k <= 1) return k;                                              //@base
    return fib(k - 1) + fib(k - 2);                                    //@call
}

unordered_map<int, long long> memo;
long long fibMemo(int k) {
    if (memo.count(k)) return memo[k];                                 //@cache-hit
    if (k <= 1) return k;
    return memo[k] = fibMemo(k - 1) + fibMemo(k - 2);                  //@return
}

int main() {
    long long a = fib(5);                                              //@init
    cout << a << " " << calls << " " << fibMemo(30) << endl;           //@done
}`,
    java: `import java.util.*;

public class FibTree {
    static long calls = 0;
    static long fib(int k) {
        calls++;
        if (k <= 1) return k;                                                //@base
        return fib(k - 1) + fib(k - 2);                                      //@call
    }

    static Map<Integer, Long> memo = new HashMap<>();
    static long fibMemo(int k) {
        if (memo.containsKey(k)) return memo.get(k);                         //@cache-hit
        if (k <= 1) return k;
        long v = fibMemo(k - 1) + fibMemo(k - 2);
        memo.put(k, v);
        return v;                                                            //@return
    }

    public static void main(String[] args) {
        long a = fib(5);                                                     //@init
        System.out.println(a + " " + calls + " " + fibMemo(30));             //@done
    }
}`,
  },
  lineNotes: {
    init: 'The root of the tree is the original call.',
    'cache-hit': 'Already solved: answer without any further calls.',
    base: 'A leaf: no further calls.',
    call: 'This node gets two children.',
    return: 'Both children have answered; combine them.',
    done: 'The number of nodes is the number of calls made.',
  },
  predict: { misconceptions: fibMisconceptions },
  practice: (rng) => [
    { id: 'rtree-mcq-1', type: 'mcq', prompt: 'How many calls does naive fib(5) make (including the first)?', options: ['5', '9', '15', '32'], answer: 2, explanation: '2·fib(6) − 1 = 2·8 − 1 = 15.', hint: 'Count the nodes of the recursion tree.', check: () => traceFibTree(5, false).at(-1).vars.calls === 15 },
    { id: 'rtree-mcq-2', type: 'mcq', prompt: 'Why is naive recursive Fibonacci exponential?', options: ['Recursion is always exponential', 'The same subproblems are recomputed many times', 'Additions are slow', 'The stack grows exponentially'], answer: 1, explanation: 'fib(n − 2) is computed inside fib(n) AND inside fib(n − 1), and so on all the way down.', hint: 'Look for repeated nodes in the tree.' },
    { id: 'rtree-mcq-3', type: 'mcq', prompt: 'How deep does the call stack get for fib(n), naive or memoised?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(2ⁿ)'], answer: 2, explanation: 'The longest path fib(n) → fib(n − 1) → … → fib(1) has n levels in both versions.', hint: 'Follow the leftmost path.' },
    traceState({
      id: 'rtree-trace-1', trace: (i) => fibCountTrace(i.n, i.k), input: { n: 6, k: 2 }, rng,
      randomInput: (r) => { const n = randInt(r, 3, 8); return { n, k: randInt(r, 0, n - 1) }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.times],
      prompt: (i) => `In the recursion tree of naive fib(${i.n}), how many times is fib(${i.k}) called?`,
      explanation: (i) => `${fibCountTrace(i.n, i.k).at(-1).vars.times} times — the repeated subproblems are why naive Fibonacci is exponential.`,
      hint: 'fib(k) is called once for each path from the root that reaches it; count the f(k) nodes in the tree.',
    }),
    predictNext({
      id: 'rtree-next-1', trace: (i) => traceFibTree(i.n, i.mode === 'memo'), input: { n: 5, mode: 'naive' }, rng,
      randomInput: (r) => ({ n: randInt(r, 4, 6), mode: ['naive', 'memo'][randInt(r, 0, 1)] }),
      inputLabel: (i) => `${i.mode === 'memo' ? 'memoised' : 'naive'} fib(${i.n})`,
      pickIndex: after(['return'], 3),
      misconceptions: fibMisconceptions,
    }),
    { id: 'rtree-err-1', type: 'find-error', prompt: 'This "memoised" Fibonacci is still exponential. Which line is wrong?', code: `memo = {}
def fib(k):
    if k <= 1:
        return k
    result = fib(k - 1) + fib(k - 2)
    memo[k] = result
    return result`, options: ['memo = {}', 'if k <= 1:', 'result = fib(k - 1) + fib(k - 2)  (the memo is never checked)', 'memo[k] = result'], answer: 2, explanation: 'Results are stored but never read. Add "if k in memo: return memo[k]" at the start.', hint: 'When is the memo consulted?' },
  ],
};

// ── Job sequencing with deadlines ───────────────────────────────────────────
function jobMisconceptions({ cur, next, input }) {
  const { i, slot } = next.vars;
  if (i === undefined) return [];
  const [p, d] = input.jobs[i];
  const taken = cur.state.rows[0].values.map((v) => v !== '');
  const before = cur.vars.profit ?? 0;
  const out = [];
  if (next.line === 'place') {
    const earliest = taken.findIndex((x) => !x) + 1;
    if (earliest >= 1 && earliest <= d && earliest !== slot) out.push(`J${i} (profit ${p}, deadline ${d}): the latest free slot ≤ ${d} is ${earliest}. Schedule it there. Profit ${next.vars.profit}.`);   // earliest free slot
    out.push(`J${i} (profit ${p}, deadline ${d}): slots 1 … ${d} are all taken — skip it.`);   // misses a free slot
  }
  if (next.line === 'skip') {
    const late = taken.findIndex((x, k) => !x && k + 1 > d) + 1;
    if (late > 0) out.push(`J${i} (profit ${p}, deadline ${d}): the latest free slot ≤ ${d} is ${late}. Schedule it there. Profit ${before + p}.`);   // ignores the deadline
  }
  return out;
}

export const jobSequencing = {
  topicId: 'greedy',
  subtopicId: 'job-scheduling',
  title: 'Job Sequencing with Deadlines',
  summary: 'Unit-time jobs each have a deadline and a profit: take the most profitable first, each in the latest free slot before its deadline.',
  content: {
    introduction: `Each job takes **one unit of time**, has a **deadline** (it must finish by then) and a **profit** (earned only if it is done in time). Only one job can run at a time. Which jobs should be scheduled to **maximise the total profit**?

The greedy algorithm:

1. sort the jobs by **profit, highest first**;
2. place each job in the **latest free time slot ≤ its deadline**;
3. if no such slot is free, skip the job.

Putting a job as **late as possible** keeps earlier slots free for jobs with tighter deadlines — taking the earliest free slot can block them.

Why is it optimal? A set of jobs is feasible exactly when, for every t, at most t of them have deadlines ≤ t; this structure (a *matroid*) is what makes "best profit first" provably optimal. The tests check the result against trying every subset of jobs.`,
    motivation: 'Scheduling tasks before deadlines — orders, exams, server jobs, advertising slots — is a daily problem. This version shows another greedy algorithm that is provably optimal, and how a small detail (latest slot, not earliest) makes it work.',
    realWorld: ['Scheduling paid tasks or orders before their deadlines', 'Exam or assignment planning', 'Advertising slot allocation', 'CPU and batch job scheduling', 'Production planning with due dates'],
    concepts: ['Unit-time jobs, deadlines, profits', 'Greedy by profit', 'Latest free slot ≤ deadline', 'Feasibility of a job set', 'Exchange argument / matroids', 'O(n²) simple, O(n log n) with union-find'],
    howItWorks: ['Sort jobs by profit (descending).', 'For each job, scan slots from its deadline down to 1 for a free one.', 'Place the job there, or skip it if every slot ≤ its deadline is taken.', 'The total profit of the placed jobs is the answer.'],
    complexity: {
      rows: [
        { label: 'Simple version', value: 'O(n log n + n · D)', note: 'Sort, then scan back from each deadline (D = largest deadline).' },
        { label: 'With union-find', value: 'O(n log n)', note: '"Next free slot to the left" in near-constant time.' },
        { label: 'Space', value: 'O(D)', note: 'The slot array.' },
      ],
      properties: ['Greedy', 'Optimal for unit-time jobs', 'Different from weighted interval scheduling (needs DP)'],
    },
    advantages: ['Simple and optimal for unit-time jobs', 'Easy to explain and implement', 'Speeds up nicely with union-find'],
    limitations: ['Assumes every job takes exactly one unit of time', 'Jobs of different lengths need DP or other methods', 'Ties need a rule (here: input order)'],
    mistakes: [
      { mistake: 'Placing each job in the earliest free slot.', fix: 'That can take a slot a later, tight-deadline job needed. Use the latest free slot ≤ the deadline.' },
      { mistake: 'Sorting by deadline instead of profit.', fix: 'Greedy must consider the most valuable jobs first.' },
      { mistake: 'Allowing a job in a slot after its deadline.', fix: 'Only slots 1 … deadline qualify.' },
    ],
  },
  visual: {
    fields: [itemsField('jobs', 'Jobs (profit:deadline)', { maxItems: 7, maxValue: 999, maxWeight: 8 }, 'Jobs as profit:deadline, e.g. 100:2, 19:1, 27:2')],
    defaults: { jobs: [[100, 2], [19, 1], [27, 2], [25, 1], [15, 3]] },
    presets: [
      { label: 'Classic: 100:2, 19:1, 27:2, 25:1, 15:3', input: { jobs: [[100, 2], [19, 1], [27, 2], [25, 1], [15, 3]] } },
      { label: 'Why the LATEST slot: 50:2, 40:1', input: { jobs: [[50, 2], [40, 1]] } },
      { label: 'Same deadline for all', input: { jobs: [[20, 2], [15, 2], [10, 2], [5, 2]] } },
      { label: 'Everything fits', input: { jobs: [[5, 1], [6, 2], [7, 3]] } },
    ],
    random: () => ({ jobs: Array.from({ length: 5 }, () => [5 + Math.floor(Math.random() * 95), 1 + Math.floor(Math.random() * 4)]) }),
    trace: ({ jobs }) => traceJobSequencing(jobs),
    View: ArrayView,
    legend: [{ mark: 'found', label: 'Slot just filled' }, { mark: 'compare', label: 'All slots ≤ deadline taken' }],
  },
  code: {
    pseudo: `sort jobs by profit, highest first                   //@sort
for each job (p, d) do
  s ← the latest free slot ≤ d
  if s exists then place the job in s; profit += p   //@place
  else skip the job                                  //@skip
return profit                                        //@done`,
    python: `def job_sequencing(jobs):
    order = sorted(range(len(jobs)), key=lambda i: -jobs[i][0])   #@sort
    slots = [None] * (max(d for _, d in jobs) + 1)
    profit = 0
    for i in order:
        p, d = jobs[i]
        for s in range(d, 0, -1):
            if slots[s] is None:
                slots[s] = i
                profit += p                            #@place
                break
        else:
            pass  # no free slot                       #@skip
    return profit, [s for s in slots[1:] if s is not None]   #@done


print(job_sequencing([(100, 2), (19, 1), (27, 2), (25, 1), (15, 3)]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <numeric>
#include <vector>
using namespace std;

int main() {
    vector<pair<int, int>> jobs = {{100, 2}, {19, 1}, {27, 2}, {25, 1}, {15, 3}};   // {profit, deadline}
    vector<int> order(jobs.size());
    iota(order.begin(), order.end(), 0);
    stable_sort(order.begin(), order.end(), [&](int a, int b) { return jobs[a].first > jobs[b].first; });   //@sort
    int maxD = 0;
    for (auto& j : jobs) maxD = max(maxD, j.second);
    vector<int> slots(maxD + 1, -1);
    int profit = 0;
    for (int i : order) {
        bool placed = false;
        for (int s = jobs[i].second; s >= 1 && !placed; s--)
            if (slots[s] == -1) { slots[s] = i; profit += jobs[i].first; placed = true; }   //@place
        if (!placed) { /* skip */ }                                      //@skip
    }
    cout << profit << " |";
    for (int s = 1; s <= maxD; s++) if (slots[s] != -1) cout << " " << slots[s];
    cout << endl;                                                         //@done
}`,
    java: `import java.util.*;

public class JobSequencing {
    public static void main(String[] args) {
        int[][] jobs = {{100, 2}, {19, 1}, {27, 2}, {25, 1}, {15, 3}};   // {profit, deadline}
        Integer[] order = new Integer[jobs.length];
        for (int i = 0; i < jobs.length; i++) order[i] = i;
        Arrays.sort(order, (a, b) -> jobs[b][0] - jobs[a][0]);              //@sort
        int maxD = 0;
        for (int[] j : jobs) maxD = Math.max(maxD, j[1]);
        int[] slots = new int[maxD + 1];
        Arrays.fill(slots, -1);
        int profit = 0;
        for (int i : order) {
            boolean placed = false;
            for (int s = jobs[i][1]; s >= 1 && !placed; s--)
                if (slots[s] == -1) { slots[s] = i; profit += jobs[i][0]; placed = true; }   //@place
            if (!placed) { /* skip */ }                                      //@skip
        }
        List<Integer> chosen = new ArrayList<>();
        for (int s = 1; s <= maxD; s++) if (slots[s] != -1) chosen.add(slots[s]);
        System.out.println(profit + " " + chosen);                          //@done
    }
}`,
  },
  lineNotes: {
    sort: 'Most profitable jobs get the first chance.',
    place: 'As late as possible, so earlier slots stay free for tighter deadlines.',
    skip: 'Every slot before its deadline already holds a more profitable job.',
    done: 'The scheduled jobs give the maximum total profit.',
  },
  predict: { misconceptions: jobMisconceptions },
  practice: (rng) => [
    { id: 'job-mcq-1', type: 'mcq', prompt: 'In which order does the greedy algorithm consider jobs?', options: ['Earliest deadline first', 'Highest profit first', 'Shortest job first', 'Input order'], answer: 1, explanation: 'The most valuable jobs claim slots first.', hint: 'What are we maximising?' },
    { id: 'job-mcq-2', type: 'mcq', prompt: 'Jobs 100:2, 19:1, 27:2, 25:1, 15:3 (profit:deadline). Maximum total profit?', options: ['127', '142', '152', '167'], answer: 1, explanation: '100 (slot 2), 27 (slot 1), 15 (slot 3) = 142. 25 and 19 find no free slot.', hint: 'Run the classic preset.', check: () => traceJobSequencing([[100, 2], [19, 1], [27, 2], [25, 1], [15, 3]]).at(-1).vars.profit === 142 },
    { id: 'job-mcq-3', type: 'mcq', prompt: 'Jobs 50:2 and 40:1. What goes wrong if 50:2 takes the EARLIEST free slot?', options: ['Nothing', '50 takes slot 1, so 40 (deadline 1) cannot be scheduled: 50 instead of 90', 'Both are skipped', 'The order of the jobs changes'], answer: 1, explanation: 'In the latest free slot (2), 50 leaves slot 1 for 40: total 90.', hint: 'Run the second preset.', check: () => traceJobSequencing([[50, 2], [40, 1]]).at(-1).vars.profit === 90 },
    traceState({
      id: 'job-trace-1', trace: (i) => traceJobSequencing(i.jobs), input: { jobs: [[20, 2], [15, 2], [10, 1], [5, 3], [1, 3]] }, rng,
      randomInput: (r) => ({ jobs: Array.from({ length: 5 }, () => [randInt(r, 5, 99), randInt(r, 1, 4)]) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.profit],
      prompt: (i) => `Jobs (profit:deadline) ${i.jobs.map(([p, d]) => `${p}:${d}`).join(', ')}; each takes one unit of time. What is the maximum total profit?`,
      explanation: (i) => `${traceJobSequencing(i.jobs).at(-1).vars.profit}.`,
      hint: 'Highest profit first, each into the latest free slot before its deadline.',
    }),
    predictNext({
      id: 'job-next-1', trace: (i) => traceJobSequencing(i.jobs), input: { jobs: [[100, 2], [19, 1], [27, 2], [25, 1], [15, 3]] }, rng,
      randomInput: (r) => ({ jobs: Array.from({ length: 5 }, () => [randInt(r, 5, 99), randInt(r, 1, 4)]) }),
      inputLabel: (i) => `jobs (profit:deadline) ${i.jobs.map(([p, d]) => `${p}:${d}`).join(', ')}`,
      stateLabel: (cur) => `Slots: ${cur.state.rows[0].values.map((v, k) => `${k + 1}=${v || 'free'}`).join(', ')}.`,
      pickIndex: after(['place', 'skip'], 2),
      misconceptions: jobMisconceptions,
    }),
    { id: 'job-err-1', type: 'find-error', prompt: 'For jobs 50:2, 40:1 this returns 50 instead of 90. Which line is wrong?', code: `for i in order:
    p, d = jobs[i]
    for s in range(1, d + 1):
        if slots[s] is None:
            slots[s] = i
            profit += p
            break`, options: ['for i in order:', 'for s in range(1, d + 1):  (earliest slot first)', 'slots[s] = i', 'profit += p'], answer: 1, explanation: 'Scan from the deadline down: range(d, 0, -1), so each job takes the latest free slot.', hint: 'Which slot should a job take?' },
  ],
};

export default [twoSum, hashSet, recursionTree, jobSequencing];
