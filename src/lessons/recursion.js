import { DEMO_DEPTH_LIMIT, traceFactorial, traceSubsetSum } from '../algorithms/recursion';
import { BacktrackView, CallStackView } from '../engine/views/StructureViews';
import { intField, listField, selectField } from '../engine/fields';
import { randomDistinct } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const nextIs = (lines) => (steps, rng) => {
  const unique = (k) => steps.filter((s) => s.message === steps[k].message).length === 1; // an ambiguous current step is never asked about
  const idx = steps.map((s, k) => (k > 0 && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0 && k < steps.length - 2 && unique(k));
  return idx.length ? pickOne(rng, idx) : -1;
};
const returnedValues = (steps) => steps.filter((s) => s.line === 'base' || (s.line === 'return' && s.vars.sub !== undefined)).map((s) => (s.line === 'base' ? 1 : s.vars.result));

// ── Practice helpers: call stack ────────────────────────────────────────────
function callStackMisconceptions({ cur, next, input }) {
  const depth = cur.state.frames.length;
  const out = [];
  if (next.line === 'call') {
    const k = next.vars.k;
    out.push(`Call factorial(${k}): push a new frame with k = ${k}. Stack depth = ${depth}.`); // thinks the frame is reused
    out.push(`Back in factorial(${k + 1}): it returns ${k + 1} × ${k} = ${(k + 1) * k}.`); // multiplies before the call returns
    out.push(`factorial(${k + 1}): k ≤ 1, so this is the base case — return 1 without another call.`);
  } else if (next.line === 'base') {
    const k = next.vars.k;
    out.push(`factorial(${k}) is not a base case: it needs factorial(${k - 1}) first, so this frame waits.`); // misses the base case
    if (depth > 1) out.push(`Pop the last frame: factorial(${k}) = 1 is the final answer.`); // thinks the base case ends everything
    out.push(`Back in factorial(${k}): it returns ${k} × 0 = 0.`);
  } else if (next.line === 'return') {
    const { k } = next.vars;
    if (next.vars.sub !== undefined) {
      const { sub } = next.vars;
      out.push(`Back in factorial(${k}): it returns ${k} × ${sub} = ${k + sub}.`); // adds instead of multiplying
      if (k + 1 <= input.n) out.push(`Back in factorial(${k + 1}): it returns ${k + 1} × ${sub} = ${(k + 1) * sub}.`); // returns to the wrong frame
      out.push(`Call factorial(${k - 2}): push a new frame with k = ${k - 2}. Stack depth = ${depth + 1}.`);
    } else {
      const r = next.vars.result;
      out.push(depth > 1 ? `Pop the last frame: factorial(${k}) = ${r} is the final answer.` : `Pop the frame of factorial(${k}); control returns to factorial(${k + 1}) with the value ${r}.`);
      if (k + 2 <= input.n) out.push(`Pop the frame of factorial(${k}); control returns to factorial(${input.n}) with the value ${r}.`); // jumps to the first call
      out.push(`Pop the frame of factorial(${k}); control returns to factorial(${k - 1}) with the value ${r}.`); // returns downwards
    }
  }
  return out;
}

// ── Practice helpers: backtracking ──────────────────────────────────────────
function backtrackMisconceptions({ cur, next, input }) {
  const { array, target } = input;
  const path = (decisions) => array.filter((_, i) => decisions[i] === 'in');
  const d = cur.state.decisions;
  const sum = cur.state.sum;
  const i = next.vars.i;
  const out = [];
  const include = (j, s, p) => `Include a[${j}] = ${array[j]}: path [${p.join(', ')}], sum = ${s + array[j]}.`;
  if (next.line === 'choose') {
    out.push(`Undo the choice: exclude a[${i}] = ${array[i]} instead. Path [${path(d).join(', ')}], sum = ${sum}.`); // tries "exclude" first
    if (i + 1 < array.length) out.push(include(i + 1, sum, [...path(d), array[i + 1]])); // skips an element
    out.push(`sum = ${target}: record [${path(d).join(', ')}] as a solution, then backtrack (adding more positive numbers would overshoot).`);
  } else if (next.line === 'skip') {
    const dd = [...d]; dd[i] = 'in';
    out.push(`Undo the choice: exclude a[${i}] = ${array[i]} instead. Path [${path(dd).join(', ')}], sum = ${sum + array[i]}.`); // forgets to remove it from the path
    if (i + 1 < array.length) out.push(include(i + 1, sum, [...path(d), array[i + 1]]));
    out.push(`No elements left and sum = ${sum} ≠ ${target}: dead end — backtrack.`);
  } else {
    const s = next.vars.sum;
    if (next.line !== 'found') out.push(`sum = ${target}: record [${path(next.state.decisions).join(', ')}] as a solution, then backtrack (adding more positive numbers would overshoot).`);
    if (next.line !== 'dead-end') out.push(`No elements left and sum = ${s} ≠ ${target}: dead end — backtrack.`);
    if (i < array.length) out.push(include(i, s, path(next.state.decisions))); // keeps going after a solution / overshoot
  }
  return out;
}

// ═════════════════════════════════════════════════════════════════════════════
export const callStack = {
  topicId: 'recursion',
  subtopicId: 'call-stack',
  title: 'Recursion and the Call Stack',
  summary: 'A function that calls itself: every call gets its own stack frame, and the base case makes it stop.',
  content: {
    introduction: `A **recursive** function solves a problem by calling itself on a **smaller** version of the same problem. Two parts are essential:

- the **base case** — a small input answered directly, with no further call;
- the **recursive case** — reduce the problem, call yourself, then combine the result.

Each call gets its own **stack frame** with its own local variables. A frame waits while the calls below it run, and is removed (**popped**) when it returns. factorial(n) = n × factorial(n − 1), with factorial(1) = factorial(0) = 1, is the classic example.`,
    motivation: 'Recursion is how divide-and-conquer sorts, tree and graph traversals, backtracking and many DP solutions are written. Watching the call stack explains what "returns to the caller" really means and why missing base cases end in a stack overflow.',
    realWorld: ['Traversing file systems, JSON/XML and other trees', 'Merge sort, quick sort and binary search', 'Parsers and compilers (expressions nest)', 'Backtracking search (puzzles, constraint solving)', 'Fractals and recursive graphics'],
    concepts: ['Base case and recursive case', 'Stack frame: one per active call', 'Unwinding: results flow back up', 'Stack depth = maximum number of frames', 'Stack overflow when the base case is missing or unreachable', 'Every recursion can be rewritten with a loop and an explicit stack'],
    howItWorks: [
      'Call factorial(n): a frame with k = n is pushed.',
      'If k ≤ 1 (base case), return 1 immediately.',
      'Otherwise the frame waits while factorial(k − 1) runs on a new frame above it.',
      'When that call returns a value, compute k × value, pop the frame and return to the caller.',
      'The frames unwind in reverse order, carrying the result up to the first call.',
    ],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'n calls, each doing O(1) work besides its recursive call.' },
        { label: 'Stack space', value: 'O(n)', note: 'Up to n frames are on the stack at once.' },
        { label: 'Iterative version', value: 'O(1) space', note: 'A loop multiplying 2 × 3 × … × n needs no frames.' },
      ],
      properties: ['Base case required', 'Depth = number of nested calls', 'Results combine while unwinding'],
    },
    advantages: ['Natural for problems defined in terms of smaller versions of themselves', 'Short, readable code for trees and divide-and-conquer', 'The call stack remembers "where to come back to" for you'],
    limitations: ['Uses O(depth) stack memory; deep recursion overflows (Python stops at about 1000 frames)', 'Function-call overhead makes it slower than a simple loop', 'Easy to write an infinite recursion by missing or never reaching the base case'],
    mistakes: [
      { mistake: 'Forgetting the base case, or writing one the input never reaches (e.g. checking n == 1 when n can be 0).', fix: 'Make sure every chain of calls ends in a base case: use n ≤ 1 rather than n == 1.' },
      { mistake: 'Thinking all calls share one variable k.', fix: 'Each frame has its own k. The waiting frames keep their values until they resume.' },
      { mistake: 'Expecting the result before the recursive call has returned.', fix: 'The multiplication happens while unwinding, after the call below has finished.' },
    ],
  },
  visual: {
    fields: [
      intField('n', 'n', { min: 0, max: 8 }, '0–8'),
      selectField('version', 'Version', [{ value: 'correct', label: 'With a base case' }, { value: 'no-base-case', label: 'Base case missing (stack overflow)' }]),
    ],
    defaults: { n: 4, version: 'correct' },
    presets: [
      { label: 'factorial(4)', input: { n: 4, version: 'correct' } },
      { label: 'factorial(1) — base case at once', input: { n: 1, version: 'correct' } },
      { label: 'factorial(0)', input: { n: 0, version: 'correct' } },
      { label: 'Missing base case → stack overflow', input: { n: 3, version: 'no-base-case' } },
    ],
    random: () => ({ n: 2 + Math.floor(Math.random() * 6), version: 'correct' }),
    trace: ({ n, version }) => traceFactorial(n, version),
    View: CallStackView,
    legend: [],
  },
  code: {
    pseudo: `function factorial(k)                 //@call
  if k ≤ 1 then return 1              //@base
  sub ← factorial(k − 1)              //@recurse
  return k × sub                      //@return`,
    python: `def factorial(k):                    #@call
    if k <= 1:                       #@base
        return 1
    sub = factorial(k - 1)           #@recurse
    return k * sub                   #@return


for n in [0, 1, 4, 6]:
    print(n, factorial(n))`,
    cpp: `#include <iostream>
using namespace std;

long long factorial(int k) {         //@call
    if (k <= 1) return 1;            //@base
    long long sub = factorial(k - 1);   //@recurse
    return k * sub;                  //@return
}

int main() {
    for (int n : {0, 1, 4, 6}) cout << n << " " << factorial(n) << "\\n";
    return 0;
}`,
    java: `public class Factorial {
    static long factorial(int k) {       //@call
        if (k <= 1) return 1;            //@base
        long sub = factorial(k - 1);     //@recurse
        return k * sub;                  //@return
    }

    public static void main(String[] args) {
        for (int n : new int[] {0, 1, 4, 6}) System.out.println(n + " " + factorial(n));
    }
}`,
  },
  lineNotes: {
    call: 'A call starts: a new frame with its own k is pushed on top of the call stack.',
    base: 'The base case: small enough to answer directly, so no further call is made. Without it the calls never stop.',
    recurse: 'The recursive case: this frame pauses here until factorial(k − 1) has completely finished.',
    return: 'Combine and return: multiply by k, pop this frame, and hand the value back to the caller below it.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: callStackMisconceptions },
  practice: (rng) => [
    { id: 'rec-mcq-1', type: 'mcq', prompt: 'What happens when a recursive function has no reachable base case?', options: ['The calls never stop and the program fails with a stack overflow', 'It returns 0', 'It loops forever without using memory', 'The compiler adds a base case automatically'], answer: 0, explanation: 'Each call pushes another frame; the stack eventually runs out (Python raises RecursionError after about 1000 frames).', hint: 'Watch the "Base case missing" preset.' },
    { id: 'rec-mcq-2', type: 'mcq', prompt: 'While factorial(1) runs inside factorial(4), how many frames are on the call stack?', options: ['1', '3', '4', '24'], answer: 2, explanation: 'factorial(4), factorial(3), factorial(2) are waiting and factorial(1) is running: 4 frames.', hint: 'Count the calls that have started but not yet returned.', check: (q) => traceFactorial(4).find((s) => s.line === 'base').state.frames.length === Number(q.options[q.answer]) },
    { id: 'rec-out-1', type: 'predict-output', prompt: 'How many calls does factorial(6) make in total (including the first one)?', options: ['5', '6', '7', '720'], answer: 1, explanation: 'factorial(6), (5), (4), (3), (2), (1): six calls. factorial(1) is the base case and makes no further call.', hint: 'Which argument is the base case?', check: (q) => traceFactorial(6).at(-1).counters.calls === Number(q.options[q.answer]) },
    traceState({
      id: 'rec-trace-1', trace: (n) => traceFactorial(n), input: 4, rng, randomInput: (r) => randInt(r, 3, 7),
      pick: (s) => s, select: returnedValues,
      prompt: (n) => `factorial(${n}): type the values the calls RETURN, in the order they return.`,
      explanation: (n) => `The deepest call returns first: ${returnedValues(traceFactorial(n)).map((v, i) => `factorial(${i + 1}) → ${v}`).join(', ')}.`,
      hint: 'The base case returns first; each frame then multiplies by its own k.',
    }),
    predictNext({
      id: 'rec-next-1', trace: (i) => traceFactorial(i.n), input: { n: 4 }, rng,
      randomInput: (r) => ({ n: randInt(r, 3, 6) }),
      inputLabel: (i) => `factorial(${i.n})`,
      stateLabel: (cur) => `Call stack after this step (top first): [${[...cur.state.frames].reverse().map((f) => f.label).join(', ')}].`,
      pickIndex: nextIs(['call', 'base', 'return']),
      misconceptions: callStackMisconceptions,
    }),
    { id: 'rec-err-1', type: 'find-error', prompt: 'factorial(0) crashes with RecursionError. Which line is wrong?', code: `def factorial(n):
    if n == 1:
        return 1
    return n * factorial(n - 1)`, options: ['def factorial(n):', 'if n == 1:', 'return 1', 'return n * factorial(n - 1)'], answer: 1, explanation: 'From 0 the calls go to −1, −2, … and never reach n == 1. The base case must be n <= 1 (0! = 1).', hint: 'Which arguments does factorial(0) call?' },
  ],
};

// ═════════════════════════════════════════════════════════════════════════════
export const backtracking = {
  topicId: 'recursion',
  subtopicId: 'backtracking',
  title: 'Backtracking Basics (Subset Sum)',
  summary: 'Make a choice, explore it recursively, undo it and try the alternative — pruning branches that cannot succeed.',
  content: {
    introduction: `**Backtracking** builds a solution step by step. At each step it **chooses** one option, **explores** the rest recursively, and then **undoes** the choice (backtracks) to try the next option.

Here the problem is **subset sum**: which subsets of positive numbers add up to a target? For every element there are two choices — include it or exclude it — so the choices form a binary tree with 2ⁿ leaves.

**Pruning** makes backtracking fast in practice: as soon as the running sum exceeds the target, no choice further down can fix it (all numbers are positive), so the whole branch is skipped.`,
    motivation: 'Backtracking solves puzzles and combinatorial problems where you must search many combinations: Sudoku, N-Queens, generating permutations and subsets, scheduling with constraints. The choose–explore–unchoose pattern is the template for all of them.',
    realWorld: ['Sudoku and crossword solvers', 'N-Queens and other constraint puzzles', 'Generating permutations, combinations and subsets', 'Regular-expression matching with backtracking', 'Scheduling and timetable search'],
    concepts: ['Decision tree: one level per element', 'Choose → explore → unchoose', 'Pruning dead branches early', 'The current path is shared state that must be restored', 'Worst case is exponential: 2ⁿ subsets'],
    howItWorks: [
      'solve(i, sum): if sum = target, record the current path as a solution.',
      'If sum > target, prune: return immediately.',
      'If no elements are left (i = n), this branch is a dead end: return.',
      'Choose: add a[i] to the path and solve(i + 1, sum + a[i]).',
      'Unchoose: remove a[i] from the path and solve(i + 1, sum) — the "exclude" branch.',
    ],
    complexity: {
      rows: [
        { label: 'Worst case time', value: 'O(2ⁿ)', note: 'Every subset may have to be examined.' },
        { label: 'With pruning', value: 'often much less', note: 'Whole branches are skipped once the sum is too large.' },
        { label: 'Space', value: 'O(n)', note: 'Recursion depth and the current path (plus the solutions found).' },
      ],
      properties: ['Exhaustive but pruned', 'Depth-first search over choices', 'Finds all solutions'],
    },
    advantages: ['Finds every solution, not just one', 'Simple template that fits many problems', 'Pruning can cut the search dramatically'],
    limitations: ['Exponential in the worst case', 'Pruning only helps if a good bound exists (e.g. positive numbers)', 'For subset sum with small integer targets, dynamic programming is faster (O(n·target))'],
    mistakes: [
      { mistake: 'Forgetting to undo the choice before trying the alternative.', fix: 'Remove a[i] from the path (path.pop()) before the "exclude" call; otherwise later solutions contain stale elements.' },
      { mistake: 'Recording a reference to the shared path list.', fix: 'Store a copy (list(path)) — the path keeps changing as the search continues.' },
      { mistake: 'Pruning with sum > target when negative numbers are allowed.', fix: 'That rule is only valid for non-negative numbers; otherwise a later negative number could bring the sum back.' },
    ],
  },
  visual: {
    fields: [
      listField('array', 'Numbers (positive)', { minLength: 1, maxLength: 6, min: 1, max: 20 }, '1–6 positive whole numbers up to 20'),
      intField('target', 'Target sum', { min: 1, max: 60 }),
    ],
    defaults: { array: [3, 1, 4, 2], target: 6 },
    presets: [
      { label: '[3, 1, 4, 2], target 6', input: { array: [3, 1, 4, 2], target: 6 } },
      { label: 'Lots of pruning: [5, 6, 7, 8], target 5', input: { array: [5, 6, 7, 8], target: 5 } },
      { label: 'No solution: [2, 4, 6], target 5', input: { array: [2, 4, 6], target: 5 } },
      { label: 'Several solutions: [1, 2, 3, 4, 5], target 7', input: { array: [1, 2, 3, 4, 5], target: 7 } },
    ],
    random: () => { const a = randomDistinct(4 + Math.floor(Math.random() * 2), 1, 9); return { array: a, target: a.filter(() => Math.random() < 0.5).reduce((s, v) => s + v, 0) || a[0] }; },
    trace: ({ array, target }) => traceSubsetSum(array, target),
    View: BacktrackView,
    legend: [{ mark: 'found', label: 'Included' }, { mark: 'eliminated', label: 'Excluded' }, { mark: 'active', label: 'Next to decide' }],
  },
  code: {
    pseudo: `procedure solve(i, sum)
  if sum = target then record path; return   //@found
  if sum > target then return                //@prune
  if i = n then return                       //@dead-end
  add a[i] to path; solve(i + 1, sum + a[i]) //@choose
  remove a[i] from path; solve(i + 1, sum)   //@skip`,
    python: `def subset_sum(a, target):
    solutions, path = [], []

    def solve(i, total):
        if total == target:                  #@found
            solutions.append(list(path))
            return
        if total > target:                   #@prune
            return
        if i == len(a):                      #@dead-end
            return
        path.append(a[i])                    #@choose
        solve(i + 1, total + a[i])
        path.pop()                           #@skip
        solve(i + 1, total)

    solve(0, 0)
    return solutions


print(subset_sum([3, 1, 4, 2], 6))
print(subset_sum([1, 2, 3, 4, 5], 7))`,
    cpp: `#include <iostream>
#include <vector>
using namespace std;

vector<int> a, path;
vector<vector<int>> solutions;
int target;

void solve(size_t i, int total) {
    if (total == target) { solutions.push_back(path); return; }   //@found
    if (total > target) return;                                    //@prune
    if (i == a.size()) return;                                     //@dead-end
    path.push_back(a[i]);                                          //@choose
    solve(i + 1, total + a[i]);
    path.pop_back();                                               //@skip
    solve(i + 1, total);
}

int main() {
    a = {3, 1, 4, 2};
    target = 6;
    solve(0, 0);
    for (auto& s : solutions) {
        for (int x : s) cout << x << " ";
        cout << "\\n";
    }
    return 0;
}`,
    java: `import java.util.ArrayList;
import java.util.List;

public class SubsetSum {
    static int[] a;
    static int target;
    static List<Integer> path = new ArrayList<>();
    static List<List<Integer>> solutions = new ArrayList<>();

    static void solve(int i, int total) {
        if (total == target) { solutions.add(new ArrayList<>(path)); return; }   //@found
        if (total > target) return;                                              //@prune
        if (i == a.length) return;                                               //@dead-end
        path.add(a[i]);                                                          //@choose
        solve(i + 1, total + a[i]);
        path.remove(path.size() - 1);                                            //@skip
        solve(i + 1, total);
    }

    public static void main(String[] args) {
        a = new int[] {3, 1, 4, 2};
        target = 6;
        solve(0, 0);
        System.out.println(solutions);
    }
}`,
  },
  lineNotes: {
    found: 'The running sum hit the target: save a COPY of the current path. Adding more positive numbers would only overshoot, so return.',
    prune: 'The sum is already too large and can only grow: prune this whole branch.',
    'dead-end': 'Every element has been decided but the sum is not the target: this leaf is not a solution.',
    choose: 'Choose: include a[i] and explore everything that follows from that choice.',
    skip: 'Unchoose: take a[i] back out of the path (backtrack) and explore the branch where it is excluded.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: backtrackMisconceptions },
  practice: (rng) => [
    { id: 'bt-mcq-1', type: 'mcq', prompt: 'What makes an algorithm "backtracking"?', options: ['It undoes its last choice and tries the next alternative when a branch is finished or cannot succeed', 'It always iterates from the end of the array to the start', 'It stores every subproblem in a table', 'It never uses recursion'], answer: 0, explanation: 'Choose, explore, unchoose: the undo step is what lets one shared path be reused for every branch.', hint: 'What happens right after a recursive call returns?' },
    { id: 'bt-mcq-2', type: 'mcq', prompt: 'Why is it safe to stop exploring as soon as sum > target here?', options: ['All numbers are positive, so the sum can only grow further down the branch', 'Because the target is always reached first', 'To avoid duplicate solutions', 'It is not safe — it can miss solutions'], answer: 0, explanation: 'With non-negative numbers, adding more elements never decreases the sum, so no completion of this branch can reach the target.', hint: 'Could a later choice ever make the sum smaller?' },
    { id: 'bt-out-1', type: 'predict-output', prompt: 'How many subsets of [2, 3, 5, 7] add up to 10?', options: ['1', '2', '3', '4'], answer: 1, explanation: '[3, 7] and [2, 3, 5]. [5, 5] is not allowed — each element can be used once.', hint: 'Try including the largest element first.', check: (q) => traceSubsetSum([2, 3, 5, 7], 10).at(-1).state.solutions.length === Number(q.options[q.answer]) },
    traceState({
      id: 'bt-trace-1', trace: (i) => traceSubsetSum(i.array, i.target), input: { array: [3, 1, 4, 2], target: 6 }, rng,
      randomInput: (r) => { const a = randomDistinct(5, 1, 9, r); const pick = a.filter(() => r() < 0.5); return { array: a, target: pick.length ? pick.reduce((s, v) => s + v, 0) : a[0] + a[1] }; },
      pick: (s) => (s.at(-1).state.solutions.length ? s.at(-1) : null), select: (s) => s.state.solutions[0],
      prompt: (i) => `Subset sum on [${i.array.join(', ')}] with target ${i.target}, trying "include" before "exclude". Type the FIRST solution the algorithm records (elements in array order).`,
      explanation: (i) => `The search always tries to include the next element first, so the first solution recorded is [${traceSubsetSum(i.array, i.target).at(-1).state.solutions[0].join(', ')}].`,
      hint: 'Follow the leftmost branches: include elements from the start while the sum stays ≤ target.',
    }),
    predictNext({
      id: 'bt-next-1', trace: (i) => traceSubsetSum(i.array, i.target), input: { array: [3, 1, 4, 2], target: 6 }, rng,
      randomInput: (r) => { const a = randomDistinct(4, 1, 9, r); return { array: a, target: a[randInt(r, 0, 1)] + a[randInt(r, 2, 3)] }; },
      inputLabel: (i) => `[${i.array.join(', ')}], target ${i.target}`,
      stateLabel: (cur) => `Choices so far: [${cur.state.decisions.map((x, j) => (x === 'in' ? `+${cur.state.array[j]}` : x === 'out' ? `−${cur.state.array[j]}` : '?')).join(', ')}], sum = ${cur.state.sum}.`,
      pickIndex: nextIs(['choose', 'skip', 'found', 'prune', 'dead-end']),
      misconceptions: backtrackMisconceptions,
    }),
    { id: 'bt-err-1', type: 'find-error', prompt: 'For [1, 2, 3] and target 3 this prints [[1, 2], [1, 2, 3]] instead of [[1, 2], [3]]. Which line is wrong or missing?', code: `def solve(i, total):
    if total == target:
        solutions.append(list(path))
        return
    if total > target or i == len(a):
        return
    path.append(a[i])
    solve(i + 1, total + a[i])
    solve(i + 1, total)`, options: ['if total == target:', 'solutions.append(list(path))', 'path.append(a[i])', 'solve(i + 1, total) — a[i] is still in path (path.pop() is missing before it)'], answer: 3, explanation: 'Without path.pop() the "exclude" branch still carries a[i], so later solutions contain elements that were never chosen for them.', hint: 'What is in path when the "exclude" call starts?' },
  ],
};

export default [callStack, backtracking];
