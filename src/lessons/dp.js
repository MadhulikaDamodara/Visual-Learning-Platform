import { naiveCalls, traceFibonacci, traceKnapsack, traceLcs, traceLis } from '../algorithms/dp';
import { DPView } from '../engine/views/StructureViews';
import { intField, listField, selectField, textField } from '../engine/fields';
import { randomInts } from '../engine/inputs';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

// ── Practice helpers (Stage 1 audit ED-01 / ED-02) ──────────────────────────
const F = (k) => { let a = 0; let b = 1; for (let i = 0; i < k; i++) [a, b] = [b, a + b]; return a; };
const nextOf = (lines) => (steps, rng) => {
  const idx = steps.map((s, k) => (k > 0 && k < steps.length - 2 && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0);
  return idx.length ? pickOne(rng, idx) : -1;
};
function fibMisconceptions({ next, input }) {
  const k = next.vars.k;
  const hit = (x) => `fib(${x}): already in memo (${F(x)}) — return it immediately, no recursion.`;
  const miss = (x) => (x >= 2 ? `fib(${x}) is not in memo yet — compute fib(${x - 1}) + fib(${x - 2}).` : `fib(${x}) is a base case: ${x}. Store it in memo.`);
  const out = [hit(k), miss(k)]; // assumes it is (not) cached
  for (const x of [k - 1, k + 1]) if (x >= 0 && x <= input.n) out.push(hit(x), miss(x)); // calls the wrong subproblem
  return out;
}
function knapsackMisconceptions({ cur, next }) {
  const dp = cur.state.table;
  const { i, w, weight: wi, value: vi, skip } = next.vars;
  const out = [];
  if (next.line === 'take') {
    const reuse = (dp[i][w - wi] ?? 0) + vi; // reads the current row: the item could be taken twice
    out.push(`Item ${i} fits. Skip it → ${skip}; take it → dp[${i}][${w - wi}] + ${vi} = ${reuse}. Best: ${Math.max(skip, reuse)}${reuse > skip ? ' (take)' : ' (skip)'}.`);
    const take = next.vars.take;
    out.push(`Item ${i} fits. Skip it → ${skip}; take it → dp[${i - 1}][${w - wi}] + ${vi} = ${take}. Best: ${Math.min(skip, take)}${take > skip ? ' (skip)' : ' (take)'}.`); // picks the worse option
    out.push(`Item ${i} (weight ${wi}) does not fit in capacity ${w}: copy the value from above, dp[${i}][${w}] = ${skip}.`);
  } else {
    if (w > 0) out.push(`Item ${i} (weight ${wi}) does not fit in capacity ${w}: copy the value from above, dp[${i}][${w}] = ${dp[i][w - 1]}.`); // copies from the left
    out.push(`Item ${i} (weight ${wi}) does not fit in capacity ${w}: copy the value from above, dp[${i}][${w}] = ${skip + vi}.`); // adds the value anyway
    out.push(`Item ${i} (weight ${wi}) does not fit in capacity ${w}: copy the value from above, dp[${i}][${w}] = 0.`);
  }
  return out;
}
const row = (r) => `[${r.map((x) => (x === null ? '·' : x)).join(', ')}]`;

export const fibonacci = {
  topicId: 'dp',
  subtopicId: 'fibonacci',
  title: 'Fibonacci (Memoisation vs Tabulation)',
  summary: 'Turn an exponential recursion into linear time by never solving the same subproblem twice.',
  content: {
    introduction: `The Fibonacci numbers are defined by **F(0) = 0, F(1) = 1, F(n) = F(n−1) + F(n−2)**.

Translating that directly into recursion is correct but **exponentially slow**: fib(n−2) is computed again inside fib(n−1), and the duplication snowballs. Dynamic programming removes the repetition in two ways:

- **Memoisation (top-down)**: keep the recursion, but cache each result the first time it is computed.
- **Tabulation (bottom-up)**: fill a table from the base cases upward, so every value is ready when needed.`,
    motivation: 'Fibonacci is the smallest example that shows the two defining features of dynamic programming — overlapping subproblems and optimal substructure — and the dramatic speed-up DP brings (fib(40) needs over 300 million naive calls but only 40 additions).',
    realWorld: ['The same caching idea speeds up any recursive computation with repeated subcalls', 'Memoisation decorators such as functools.lru_cache in Python', 'Counting paths/ways (stairs, tilings), which follow Fibonacci-like recurrences', 'Modelling growth processes and Fibonacci heaps / search'],
    concepts: ['Recurrence relation and base cases', 'Overlapping subproblems', 'Memoisation (top-down, cache + recursion)', 'Tabulation (bottom-up, iterative table)', 'Exponential O(φⁿ) vs linear O(n)', 'Space optimisation to O(1) with two variables'],
    howItWorks: [
      'Tabulation: dp[0] = 0, dp[1] = 1; for i = 2 … n: dp[i] = dp[i−1] + dp[i−2]; answer dp[n].',
      'Memoisation: fib(k): if k is in memo return it; if k < 2 return k; otherwise compute fib(k−1) + fib(k−2), store it in memo and return it.',
      'Both compute each F(i) exactly once.',
    ],
    complexity: {
      rows: [
        { label: 'Naive recursion', value: 'O(2ⁿ)', note: 'More precisely O(φⁿ), φ ≈ 1.618: the call tree grows exponentially.' },
        { label: 'Memoisation', value: 'O(n)', note: '2n − 1 calls; each value computed once.' },
        { label: 'Tabulation', value: 'O(n)', note: 'n − 1 additions.' },
        { label: 'Space', value: 'O(n)', note: 'Table or memo (O(1) if you keep only the last two values).' },
      ],
      properties: ['Overlapping subproblems', 'Optimal substructure'],
    },
    advantages: ['Exponential → linear time', 'Memoisation keeps the natural recursive formulation', 'Tabulation avoids recursion depth limits and can be space-optimised'],
    limitations: ['Memoised recursion still uses O(n) call-stack depth', 'Values grow fast — fixed-size integers overflow (F(93) exceeds 64-bit)', 'DP only helps when subproblems really overlap'],
    mistakes: [
      { mistake: 'Writing the memo check AFTER the recursive calls.', fix: 'Check the cache first; otherwise the work is still repeated.' },
      { mistake: 'Using a mutable default argument (memo={}) in Python without understanding it persists.', fix: 'It works but is shared between calls; prefer functools.lru_cache or pass the memo explicitly.' },
      { mistake: 'Forgetting a base case so fib(0) or fib(1) recurses into negative numbers.', fix: 'Handle k < 2 directly.' },
    ],
  },
  visual: {
    fields: [
      intField('n', 'n', { min: 0, max: 15 }),
      selectField('method', 'Method', [{ value: 'memo', label: 'Memoisation (top-down)' }, { value: 'tab', label: 'Tabulation (bottom-up)' }]),
    ],
    defaults: { n: 6, method: 'memo' },
    presets: [
      { label: 'n = 6, memoisation', input: { n: 6, method: 'memo' } },
      { label: 'n = 6, tabulation', input: { n: 6, method: 'tab' } },
      { label: 'n = 12, tabulation', input: { n: 12, method: 'tab' } },
      { label: 'Base case n = 1', input: { n: 1, method: 'memo' } },
    ],
    trace: ({ n, method }) => traceFibonacci(n, method),
    View: DPView,
    legend: [{ mark: 'active', label: 'Being computed' }, { mark: 'compare', label: 'Values used' }, { mark: 'found', label: 'Stored' }, { mark: 'current', label: 'Cache hit' }],
  },
  code: {
    pseudo: `function fibTab(n)                           // bottom-up
  if n < 2 then return n                      //@base
  dp[0] ← 0; dp[1] ← 1                        //@init
  for i ← 2 to n do dp[i] ← dp[i−1] + dp[i−2] //@fill
  return dp[n]                                //@done

function fibMemo(k)                           // top-down
  if k ∈ memo then return memo[k]             //@m-hit
  if k < 2 then memo[k] ← k; return k         //@m-base
  memo[k] ← fibMemo(k−1) + fibMemo(k−2)       //@m-store
  return memo[k]`,
    python: `def fib_tab(n):
    if n < 2:
        return n                          #@base
    dp = [0] * (n + 1)                    #@init
    dp[1] = 1
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]     #@fill
    return dp[n]                          #@done


def fib_memo(k, memo):
    if k in memo:                         #@m-hit
        return memo[k]
    if k < 2:                             #@m-base
        memo[k] = k
        return k
    memo[k] = fib_memo(k - 1, memo) + fib_memo(k - 2, memo)   #@m-store
    return memo[k]


print(fib_tab(6), fib_memo(6, {}), fib_tab(40))`,
    cpp: `#include <iostream>
#include <unordered_map>
#include <vector>
using namespace std;

long long fibTab(int n) {
    if (n < 2) return n;                        //@base
    vector<long long> dp(n + 1, 0);             //@init
    dp[1] = 1;
    for (int i = 2; i <= n; i++)
        dp[i] = dp[i - 1] + dp[i - 2];          //@fill
    return dp[n];                               //@done
}

long long fibMemo(int k, unordered_map<int, long long>& memo) {
    auto it = memo.find(k);
    if (it != memo.end()) return it->second;    //@m-hit
    if (k < 2) return memo[k] = k;              //@m-base
    long long v = fibMemo(k - 1, memo) + fibMemo(k - 2, memo);
    return memo[k] = v;                         //@m-store
}

int main() {
    unordered_map<int, long long> memo;
    cout << fibTab(6) << " " << fibMemo(6, memo) << " " << fibTab(40) << endl;
}`,
    java: `import java.util.HashMap;
import java.util.Map;

public class Fibonacci {
    static long fibTab(int n) {
        if (n < 2) return n;                    //@base
        long[] dp = new long[n + 1];            //@init
        dp[1] = 1;
        for (int i = 2; i <= n; i++)
            dp[i] = dp[i - 1] + dp[i - 2];      //@fill
        return dp[n];                           //@done
    }

    static long fibMemo(int k, Map<Integer, Long> memo) {
        if (memo.containsKey(k)) return memo.get(k);   //@m-hit
        if (k < 2) { memo.put(k, (long) k); return k; } //@m-base
        long v = fibMemo(k - 1, memo) + fibMemo(k - 2, memo);
        memo.put(k, v);                         //@m-store
        return v;
    }

    public static void main(String[] args) {
        System.out.println(fibTab(6) + " " + fibMemo(6, new HashMap<>()) + " " + fibTab(40));
    }
}`,
  },
  lineNotes: {
    base: 'F(0) = 0 and F(1) = 1 need no computation.',
    init: 'Allocate the table and fill in the base cases.',
    fill: 'Each entry uses two entries that are already filled — bottom-up order guarantees that.',
    done: 'The last entry is the answer.',
    'm-hit': 'Check the memo first: if this subproblem was solved before, reuse the answer.',
    'm-base': 'Base cases are answered directly (and cached).',
    'm-store': 'Combine the two subproblem answers and cache the result before returning.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: fibMisconceptions },
  practice: (rng) => [
    { id: 'fib-mcq-1', type: 'mcq', prompt: 'Why is naive recursive Fibonacci slow?', options: ['Recursion is always slow', 'The same subproblems are recomputed many times', 'Addition is expensive', 'It uses too much memory'], answer: 1, explanation: 'fib(n) calls fib(n−1) and fib(n−2), and fib(n−1) calls fib(n−2) again — the duplication grows exponentially.', hint: 'Draw the call tree for fib(5).' },
    { id: 'fib-mcq-2', type: 'mcq', prompt: `Naive recursion makes ${naiveCalls(10)} calls for fib(10). How many calls does the memoised version make?`, options: ['10', '19', '55', '89'], answer: 1, explanation: 'Each of fib(2..10) makes two calls and fib(1)/fib(0) are reached once each: 2n − 1 = 19 calls in total.', hint: 'Count the calls in the visualizer with n = 10, memoisation.', check: () => traceFibonacci(10, 'memo').at(-1).counters.calls === 19 },
    { id: 'fib-mcq-3', type: 'mcq', prompt: 'What is the difference between memoisation and tabulation?', options: ['Memoisation is iterative, tabulation is recursive', 'Memoisation is top-down with a cache; tabulation is bottom-up filling a table', 'Tabulation is always slower', 'They solve different problems'], answer: 1, explanation: 'Both compute each subproblem once; they differ in the order: on demand from the top vs systematically from the base cases.', hint: 'Which one starts from the base cases?' },
    traceState({
      id: 'fib-trace-1', trace: (n) => traceFibonacci(n, 'tab'), input: 8, rng, randomInput: (r) => randInt(r, 6, 12),
      pick: (s) => s.at(-1), select: (s) => s.state.table[0],
      prompt: (n) => `Fill the tabulation table for n = ${n}. Type dp[0] … dp[${n}].`,
      explanation: (n) => `${Array.from({ length: n + 1 }, (_, k) => F(k)).join(', ')} — each value is the sum of the two before it.`,
      hint: 'dp[0] = 0, dp[1] = 1, and each later value is the sum of the previous two.',
    }),
    predictNext({
      id: 'fib-next-1', trace: (i) => traceFibonacci(i.n, i.method), input: { n: 4, method: 'memo' }, rng,
      randomInput: (r) => ({ n: randInt(r, 4, 6), method: 'memo' }),
      inputLabel: (i) => `fib(${i.n}), memoisation`,
      stateLabel: (cur) => `Memo after this step: ${row(cur.state.table[0])}; call stack: [${cur.state.lists[0].items.join(', ')}].`,
      pickIndex: nextOf(['m-hit', 'm-base']),
      misconceptions: fibMisconceptions,
    }),
    { id: 'fib-err-1', type: 'find-error', prompt: 'This "memoised" function is still exponentially slow. Which line is the problem?', code: `def fib(k, memo):
    if k < 2:
        return k
    result = fib(k - 1, memo) + fib(k - 2, memo)
    memo[k] = result
    return result`, options: ['if k < 2:', 'result = fib(k - 1, memo) + fib(k - 2, memo)', 'memo[k] = result', 'Nothing reads the memo — there is no "if k in memo: return memo[k]" check'], answer: 3, explanation: 'Results are stored but never reused. Check the memo at the start of the function.', hint: 'Where is memo ever read?' },
  ],
};

export const knapsack = {
  topicId: 'dp',
  subtopicId: 'knapsack',
  title: '0/1 Knapsack',
  summary: 'Choose items to maximise value under a weight limit by filling a (items × capacity) table.',
  content: {
    introduction: `In the **0/1 knapsack** problem you have n items, each with a **weight** wᵢ and a **value** vᵢ, and a bag with capacity **W**. Choose a subset of items (each at most once — "0/1") with total weight ≤ W and **maximum total value**.

Define **dp[i][w]** = the best value using only the first i items with capacity w. For item i there are two choices:

- **skip it**: dp[i−1][w]
- **take it** (if wᵢ ≤ w): dp[i−1][w − wᵢ] + vᵢ

so **dp[i][w] = max(skip, take)**. The answer is dp[n][W]; following the table backwards (**traceback**) recovers which items were chosen.`,
    motivation: 'Trying every subset costs O(2ⁿ). The DP table solves it in O(n·W). Knapsack is the template for a whole family of "choose under a budget" problems and a standard interview and exam topic.',
    realWorld: ['Budget allocation: choosing projects with costs and benefits', 'Cargo loading and resource allocation', 'Selecting investments under a capital limit', 'Cutting stock / subset-sum style problems', 'Picking test cases or features within a time budget'],
    concepts: ['State definition dp[i][w]', 'Choice: take or skip', 'Recurrence with max', 'Filling order (row by row)', 'Traceback to reconstruct the solution', 'Pseudo-polynomial time O(n·W)'],
    howItWorks: ['Create dp with n + 1 rows and W + 1 columns; row 0 is all 0.', 'For each item i and capacity w: dp[i][w] = dp[i−1][w].', 'If wᵢ ≤ w: dp[i][w] = max(dp[i][w], dp[i−1][w − wᵢ] + vᵢ).', 'Answer: dp[n][W].', 'Traceback: from (n, W), if dp[i][w] ≠ dp[i−1][w], item i was taken; subtract its weight.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n·W)', note: 'One cell per (item, capacity) pair.' },
        { label: 'Space', value: 'O(n·W)', note: 'The full table (O(W) with a 1-D rolling array, but then traceback is harder).' },
        { label: 'Brute force', value: 'O(2ⁿ)', note: 'All subsets.' },
        { label: 'Traceback', value: 'O(n)', note: 'One step per item.' },
      ],
      properties: ['Pseudo-polynomial', 'Optimal substructure', 'Overlapping subproblems'],
    },
    advantages: ['Exact optimal answer', 'Far faster than brute force when W is moderate', 'The table also answers every smaller capacity'],
    limitations: ['O(n·W) is pseudo-polynomial: huge W (e.g. 10⁹) makes it infeasible', 'Needs integer weights', 'Greedy by value/weight ratio does NOT give the optimum for 0/1 knapsack'],
    mistakes: [
      { mistake: 'Using the greedy value-per-weight rule.', fix: 'Greedy is optimal only for FRACTIONAL knapsack. For 0/1, use DP.' },
      { mistake: 'Writing take = dp[i][w − wᵢ] + vᵢ (same row).', fix: 'That allows taking item i more than once (unbounded knapsack). Use the previous row, dp[i−1].' },
      { mistake: 'Off-by-one between item i and arrays weights[i−1].', fix: 'Row i of the table corresponds to items[i−1] when the table has an extra row 0.' },
    ],
  },
  visual: {
    fields: [
      listField('weights', 'Weights', { minLength: 1, maxLength: 5, min: 1, max: 10 }),
      listField('values', 'Values', { minLength: 1, maxLength: 5, min: 1, max: 99 }),
      intField('W', 'Capacity W', { min: 1, max: 10 }),
    ],
    defaults: { weights: [1, 3, 4, 5], values: [1, 4, 5, 7], W: 7 },
    presets: [
      { label: 'Classic: w[1,3,4,5] v[1,4,5,7] W=7', input: { weights: [1, 3, 4, 5], values: [1, 4, 5, 7], W: 7 } },
      { label: 'Greedy fails: w[1,2,3] v[6,10,12] W=5', input: { weights: [1, 2, 3], values: [6, 10, 12], W: 5 } },
      { label: 'Nothing fits', input: { weights: [6, 7], values: [10, 20], W: 5 } },
      { label: 'Take everything', input: { weights: [1, 2, 2], values: [3, 4, 5], W: 6 } },
    ],
    random: () => ({ weights: randomInts(4, 1, 6), values: randomInts(4, 1, 20), W: 4 + Math.floor(Math.random() * 6) }),
    validate: ({ weights, values }) => (weights.length !== values.length ? `Weights and values need the same number of items (${weights.length} vs ${values.length}).` : null),
    trace: ({ weights, values, W }) => traceKnapsack(weights, values, W),
    View: DPView,
    legend: [{ mark: 'active', label: 'Cell being filled' }, { mark: 'compare', label: 'Cells it depends on' }, { mark: 'path', label: 'Traceback path' }, { mark: 'found', label: 'Answer' }],
  },
  code: {
    pseudo: `function knapsack(w[1..n], v[1..n], W)
  dp[0][0..W] ← 0                                    //@init
  for i ← 1 to n do
    for c ← 0 to W do
      dp[i][c] ← dp[i−1][c]                          //@skip
      if w[i] ≤ c then
        dp[i][c] ← max(dp[i][c], dp[i−1][c − w[i]] + v[i])   //@take
  c ← W
  for i ← n down to 1 do                             // traceback
    if dp[i][c] ≠ dp[i−1][c] then take item i; c ← c − w[i]  //@traceback
  return dp[n][W]                                    //@done`,
    python: `def knapsack(weights, values, W):
    n = len(weights)
    dp = [[0] * (W + 1) for _ in range(n + 1)]           #@init
    for i in range(1, n + 1):
        for c in range(W + 1):
            dp[i][c] = dp[i - 1][c]                      #@skip
            if weights[i - 1] <= c:
                take = dp[i - 1][c - weights[i - 1]] + values[i - 1]
                dp[i][c] = max(dp[i][c], take)           #@take
    chosen, c = [], W
    for i in range(n, 0, -1):
        if dp[i][c] != dp[i - 1][c]:                     #@traceback
            chosen.append(i)
            c -= weights[i - 1]
    return dp[n][W], sorted(chosen)                      #@done


print(knapsack([1, 3, 4, 5], [1, 4, 5, 7], 7))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int knapsack(const vector<int>& w, const vector<int>& v, int W, vector<int>& chosen) {
    int n = w.size();
    vector<vector<int>> dp(n + 1, vector<int>(W + 1, 0));      //@init
    for (int i = 1; i <= n; i++) {
        for (int c = 0; c <= W; c++) {
            dp[i][c] = dp[i - 1][c];                            //@skip
            if (w[i - 1] <= c)
                dp[i][c] = max(dp[i][c], dp[i - 1][c - w[i - 1]] + v[i - 1]);   //@take
        }
    }
    for (int i = n, c = W; i >= 1; i--) {
        if (dp[i][c] != dp[i - 1][c]) {                        //@traceback
            chosen.push_back(i);
            c -= w[i - 1];
        }
    }
    return dp[n][W];                                            //@done
}

int main() {
    vector<int> chosen;
    cout << knapsack({1, 3, 4, 5}, {1, 4, 5, 7}, 7, chosen) << " items:";
    for (int i : chosen) cout << " " << i;
    cout << endl;
}`,
    java: `import java.util.ArrayList;
import java.util.List;

public class Knapsack {
    static int knapsack(int[] w, int[] v, int W, List<Integer> chosen) {
        int n = w.length;
        int[][] dp = new int[n + 1][W + 1];                     //@init
        for (int i = 1; i <= n; i++) {
            for (int c = 0; c <= W; c++) {
                dp[i][c] = dp[i - 1][c];                        //@skip
                if (w[i - 1] <= c)
                    dp[i][c] = Math.max(dp[i][c], dp[i - 1][c - w[i - 1]] + v[i - 1]);   //@take
            }
        }
        for (int i = n, c = W; i >= 1; i--) {
            if (dp[i][c] != dp[i - 1][c]) {                     //@traceback
                chosen.add(0, i);
                c -= w[i - 1];
            }
        }
        return dp[n][W];                                        //@done
    }

    public static void main(String[] args) {
        List<Integer> chosen = new ArrayList<>();
        int best = knapsack(new int[]{1, 3, 4, 5}, new int[]{1, 4, 5, 7}, 7, chosen);
        System.out.println(best + " items " + chosen);
    }
}`,
  },
  lineNotes: {
    init: 'With zero items, every capacity has value 0.',
    skip: 'Option 1: do not take item i — the best is whatever the first i−1 items achieve.',
    take: 'Option 2: take item i (if it fits) — its value plus the best for the remaining capacity using the first i−1 items. Keep the larger option.',
    traceback: 'If the value changed from the row above, item i must have been taken.',
    done: 'The bottom-right cell is the best achievable value.',
  },
  // Predict-before-you-step mode in the visualizer (ED-06) reuses the practice misconceptions.
  predict: { misconceptions: knapsackMisconceptions },
  practice: (rng) => [
    { id: 'ks-mcq-1', type: 'mcq', prompt: 'What does dp[i][w] mean?', options: ['The weight of item i', 'The best value using the first i items with capacity w', 'Whether item i is taken', 'The number of items that fit in w'], answer: 1, explanation: 'This state definition is what makes the recurrence work.', hint: 'Read the table caption in the visualizer.' },
    { id: 'ks-mcq-2', type: 'mcq', prompt: 'Weights [1, 2, 3], values [6, 10, 12], W = 5. Greedy by value/weight picks items 1 and 2 (value 16). What is the true optimum?', options: ['16', '18', '22', '28'], answer: 2, explanation: 'Taking items 2 and 3 (weights 2 + 3 = 5) gives 10 + 12 = 22. Greedy is not optimal for 0/1 knapsack.', hint: 'Try all subsets that fit.', check: () => traceKnapsack([1, 2, 3], [6, 10, 12], 5).at(-1).vars.best === 22 },
    { id: 'ks-mcq-3', type: 'mcq', prompt: 'Why is O(n·W) called "pseudo-polynomial"?', options: ['It is exponential in n', 'It is polynomial in the numeric value W, not in the number of bits needed to write W', 'It only works for small n', 'It uses recursion'], answer: 1, explanation: 'W can be exponentially large compared to its input size (log W bits).', hint: 'How many bits does it take to write W = 1,000,000,000?' },
    traceState({
      id: 'ks-trace-1', trace: (i) => traceKnapsack(i.weights, i.values, i.W), input: { weights: [1, 3, 4, 5], values: [1, 4, 5, 7], W: 7 }, rng,
      randomInput: (r) => ({ weights: randomInts(3, 1, 4, r), values: randomInts(3, 1, 9, r), W: randInt(r, 5, 6) }),
      pick: (s) => s.at(-1), select: (s) => s.state.table.at(-1),
      prompt: (i) => `Weights [${i.weights.join(', ')}], values [${i.values.join(', ')}], W = ${i.W}. Type the LAST row of the table, dp[${i.weights.length}][0..${i.W}].`,
      explanation: (i) => `Best values for capacities 0–${i.W} using all ${i.weights.length} items: ${traceKnapsack(i.weights, i.values, i.W).at(-1).state.table.at(-1).join(', ')}.`,
      hint: 'Fill the table row by row: dp[i][w] = max(dp[i−1][w], dp[i−1][w − weight] + value) when the item fits.',
    }),
    predictNext({
      id: 'ks-next-1', trace: (i) => traceKnapsack(i.weights, i.values, i.W), input: { weights: [2, 3], values: [3, 4], W: 4 }, rng,
      randomInput: (r) => ({ weights: randomInts(3, 1, 3, r), values: randomInts(3, 1, 9, r), W: randInt(r, 3, 5) }),
      inputLabel: (i) => `weights [${i.weights.join(', ')}], values [${i.values.join(', ')}], W = ${i.W}`,
      stateLabel: (cur) => { const t = cur.state.table; const i = cur.vars.i; return `Row ${i - 1}: ${row(t[i - 1])}; row ${i} so far: ${row(t[i])}.`; },
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 0 && s.vars.i >= 2 && ['take', 'skip'].includes(steps[k + 1]?.line) && steps[k + 1].vars.i === s.vars.i ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: knapsackMisconceptions,
    }),
    { id: 'ks-err-1', type: 'find-error', prompt: 'This 0/1 knapsack sometimes takes the same item twice. Which line is wrong?', code: `for i in range(1, n + 1):
    for c in range(W + 1):
        dp[i][c] = dp[i - 1][c]
        if weights[i - 1] <= c:
            take = dp[i][c - weights[i - 1]] + values[i - 1]
            dp[i][c] = max(dp[i][c], take)`, options: ['dp[i][c] = dp[i - 1][c]', 'if weights[i - 1] <= c:', 'take = dp[i][c - weights[i - 1]] + values[i - 1]', 'dp[i][c] = max(dp[i][c], take)'], answer: 2, explanation: 'Reading from row i (instead of i − 1) lets the solution for capacity c − wᵢ already include item i — that is the unbounded knapsack.', hint: 'Which row may still contain item i?' },
  ],
};

// ── LCS (DSA batch 1) ───────────────────────────────────────────────────────
const WORD = { maxLength: 8, minLength: 0, allowed: /^[A-Z]*$/, allowedLabel: 'capital letters A–Z' };
const randomWord = (r, len) => Array.from({ length: len }, () => 'ABCD'[Math.floor(r() * 4)]).join('');
function lcsMisconceptions({ next }) {
  const { i, j, x, y } = next.vars;
  const out = [];
  if (next.line === 'match') {
    const d = next.vars.diag;
    out.push(`'${x}' = '${y}': extend the LCS of the shorter prefixes, dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${d + 2}.`); // adds 2
    out.push(`'${x}' ≠ '${y}': drop one of them. Up (drop '${x}') = ${d + 1}, left (drop '${y}') = ${d}. dp[${i}][${j}] = max = ${d + 1}.`); // misses the match
  } else {
    const { up, left } = next.vars;
    out.push(`'${x}' ≠ '${y}': drop one of them. Up (drop '${x}') = ${up}, left (drop '${y}') = ${left}. dp[${i}][${j}] = max = ${Math.min(up, left)}.`); // min instead of max
    out.push(`'${x}' = '${y}': extend the LCS of the shorter prefixes, dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${Math.max(up, left) + 1}.`); // thinks it matches
    out.push(`'${x}' ≠ '${y}': drop one of them. Up (drop '${x}') = ${up}, left (drop '${y}') = ${left}. dp[${i}][${j}] = max = ${up + left}.`); // adds them
  }
  return out;
}

export const lcs = {
  topicId: 'dp',
  subtopicId: 'lcs',
  title: 'Longest Common Subsequence',
  summary: 'Find the longest sequence of letters that appears, in order, in both strings by filling a prefix × prefix table.',
  content: {
    introduction: `A **subsequence** keeps some letters of a string in their original order (not necessarily next to each other): "ACE" is a subsequence of "ABCDE". The **longest common subsequence (LCS)** of two strings is the longest string that is a subsequence of both.

Define **dp[i][j]** = LCS length of the first i letters of A and the first j letters of B. Compare the last letters A[i] and B[j]:

- **equal** → they can end the LCS: dp[i][j] = dp[i−1][j−1] + 1
- **different** → one of them is not used: dp[i][j] = max(dp[i−1][j], dp[i][j−1])

Row 0 and column 0 are 0 (an empty prefix). The answer is dp[m][n], and walking back from that cell (**traceback**) recovers the letters.`,
    motivation: 'There are 2ᵐ subsequences of A — checking them all is hopeless. The table answers the question in O(m·n), and the same pattern ("compare the last items, reuse smaller prefixes") solves edit distance, diff tools and DNA alignment.',
    realWorld: ['diff / version control: lines kept between two file versions', 'DNA and protein sequence comparison', 'Plagiarism and similarity detection', 'Spell checking and edit distance (a close relative)', 'Merging changes in collaborative editors'],
    concepts: ['Subsequence vs substring', 'State dp[i][j] on two prefixes', 'Match → diagonal + 1', 'Mismatch → max of up and left', 'Traceback to recover the string', 'O(m·n) time and space'],
    howItWorks: ['Make a table with m + 1 rows and n + 1 columns; row 0 and column 0 are 0.', 'Fill it row by row. If A[i] = B[j], dp[i][j] = dp[i−1][j−1] + 1.', 'Otherwise dp[i][j] = max(dp[i−1][j], dp[i][j−1]).', 'The answer is dp[m][n].', 'Traceback from (m, n): on a match take the letter and go diagonally; otherwise move to the larger neighbour (up or left).'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(m·n)', note: 'One cell per pair of prefix lengths.' },
        { label: 'Space', value: 'O(m·n)', note: 'O(min(m, n)) with two rows if only the length is needed.' },
        { label: 'Traceback', value: 'O(m + n)', note: 'Each step moves up, left or diagonally.' },
        { label: 'Brute force', value: 'O(2ᵐ · n)', note: 'Every subsequence of A, each checked against B.' },
      ],
      properties: ['Optimal substructure', 'Overlapping subproblems', 'Not unique: several LCSs can exist'],
    },
    advantages: ['Exact answer in polynomial time', 'The table also gives the LCS of every pair of prefixes', 'Easy to extend to edit distance and alignment scores'],
    limitations: ['O(m·n) memory for very long strings (use the two-row version or Hirschberg)', 'Only one of possibly many LCSs is reconstructed', 'Subsequence, not substring — contiguous matches need a different recurrence'],
    mistakes: [
      { mistake: 'Confusing subsequence with substring.', fix: 'A subsequence may skip letters; a substring must be contiguous (its DP resets to 0 on a mismatch).' },
      { mistake: 'On a mismatch, using dp[i−1][j−1] instead of max(up, left).', fix: 'Dropping only one letter can keep a longer LCS; the diagonal drops both.' },
      { mistake: 'Off-by-one between row i and A[i−1].', fix: 'With the extra row/column 0, row i corresponds to the letter A[i−1].' },
    ],
  },
  visual: {
    fields: [textField('a', 'String A', WORD, 'Up to 8 capital letters'), textField('b', 'String B', WORD, 'Up to 8 capital letters')],
    defaults: { a: 'ABCBDAB', b: 'BDCABA' },
    presets: [
      { label: 'Textbook: ABCBDAB / BDCABA', input: { a: 'ABCBDAB', b: 'BDCABA' } },
      { label: 'Identical strings', input: { a: 'GRAPH', b: 'GRAPH' } },
      { label: 'Nothing in common', input: { a: 'ABC', b: 'XYZ' } },
      { label: 'Reversed: ABCD / DCBA', input: { a: 'ABCD', b: 'DCBA' } },
    ],
    random: () => ({ a: randomWord(Math.random, 6), b: randomWord(Math.random, 5) }),
    trace: ({ a, b }) => traceLcs(a, b),
    View: DPView,
    legend: [{ mark: 'active', label: 'Cell being filled' }, { mark: 'compare', label: 'Cells it depends on' }, { mark: 'path', label: 'Traceback path' }, { mark: 'found', label: 'Base cases / answer' }],
  },
  code: {
    pseudo: `function lcs(A[1..m], B[1..n])
  dp[i][0] ← 0, dp[0][j] ← 0                          //@init
  for i ← 1 to m do
    for j ← 1 to n do
      if A[i] = B[j] then dp[i][j] ← dp[i−1][j−1] + 1  //@match
      else dp[i][j] ← max(dp[i−1][j], dp[i][j−1])     //@nomatch
  i ← m; j ← n; S ← ""
  while i > 0 and j > 0 do                           // traceback
    if A[i] = B[j] then S ← A[i] + S; i--; j--       //@traceback
    else if dp[i−1][j] ≥ dp[i][j−1] then i-- else j--
  return dp[m][n], S                                 //@done`,
    python: `def lcs(a, b):
    m, n = len(a), len(b)
    dp = [[0] * (n + 1) for _ in range(m + 1)]          #@init
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1           #@match
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])  #@nomatch
    i, j, letters = m, n, []
    while i > 0 and j > 0:
        if a[i - 1] == b[j - 1]:                        #@traceback
            letters.append(a[i - 1])
            i, j = i - 1, j - 1
        elif dp[i - 1][j] >= dp[i][j - 1]:
            i -= 1
        else:
            j -= 1
    return dp[m][n], "".join(reversed(letters))        #@done


print(lcs("ABCBDAB", "BDCABA"))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

pair<int, string> lcs(const string& a, const string& b) {
    int m = a.size(), n = b.size();
    vector<vector<int>> dp(m + 1, vector<int>(n + 1, 0));       //@init
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++)
            if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;        //@match
            else dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);                  //@nomatch
    string s;
    for (int i = m, j = n; i > 0 && j > 0;) {
        if (a[i - 1] == b[j - 1]) { s += a[i - 1]; i--; j--; }               //@traceback
        else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
        else j--;
    }
    reverse(s.begin(), s.end());
    return {dp[m][n], s};                                         //@done
}

int main() {
    auto [len, s] = lcs("ABCBDAB", "BDCABA");
    cout << len << " " << s << endl;
}`,
    java: `public class Lcs {
    static String lcs(String a, String b) {
        int m = a.length(), n = b.length();
        int[][] dp = new int[m + 1][n + 1];                       //@init
        for (int i = 1; i <= m; i++)
            for (int j = 1; j <= n; j++)
                if (a.charAt(i - 1) == b.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1] + 1;   //@match
                else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);                 //@nomatch
        StringBuilder s = new StringBuilder();
        for (int i = m, j = n; i > 0 && j > 0;) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) { s.append(a.charAt(i - 1)); i--; j--; }   //@traceback
            else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
            else j--;
        }
        return dp[m][n] + " " + s.reverse();                      //@done
    }

    public static void main(String[] args) {
        System.out.println(lcs("ABCBDAB", "BDCABA"));
    }
}`,
  },
  lineNotes: {
    init: 'An empty prefix shares nothing with anything, so row 0 and column 0 are 0.',
    match: 'The last letters are equal, so they can end the common subsequence: take the diagonal value and add 1.',
    nomatch: 'The last letters differ, so at least one of them is not in the LCS: take the better of dropping A[i] (up) or B[j] (left).',
    traceback: 'Walk back from the bottom-right: a match contributes its letter and moves diagonally; otherwise move toward the larger neighbour.',
    done: 'dp[m][n] is the LCS length; the traceback spelled out one LCS.',
  },
  predict: { misconceptions: lcsMisconceptions },
  practice: (rng) => [
    { id: 'lcs-mcq-1', type: 'mcq', prompt: 'Which of these is a subsequence of "ALGORITHM"?', options: ['"GRT"', '"ALGO" written backwards', '"MHT"', '"TIRO"'], answer: 0, explanation: 'G, R and T appear in this order in ALGORITHM (skipping letters is allowed). The others are out of order.', hint: 'Letters must keep their original order but may skip.' },
    { id: 'lcs-mcq-2', type: 'mcq', prompt: 'What is the LCS length of "ABCBDAB" and "BDCABA"?', options: ['3', '4', '5', '6'], answer: 1, explanation: 'For example "BCBA" or "BDAB" — length 4.', hint: 'Run the default example in the visualizer.', check: () => traceLcs('ABCBDAB', 'BDCABA').at(-1).vars.length === 4 },
    { id: 'lcs-mcq-3', type: 'mcq', prompt: 'If A[i] ≠ B[j], what is dp[i][j]?', options: ['dp[i−1][j−1]', 'dp[i−1][j−1] + 1', 'max(dp[i−1][j], dp[i][j−1])', '0'], answer: 2, explanation: 'At least one of the two letters is not used, so take the better of dropping either one. (Resetting to 0 is the longest common SUBSTRING recurrence.)', hint: 'Which smaller problems remain if one letter is unused?' },
    traceState({
      id: 'lcs-trace-1', trace: (i) => traceLcs(i.a, i.b), input: { a: 'ACB', b: 'ABC' }, rng,
      randomInput: (r) => ({ a: randomWord(r, 4), b: randomWord(r, 4) }),
      pick: (s) => s.at(-1), select: (s) => s.state.table.at(-1),
      prompt: (i) => `A = "${i.a}", B = "${i.b}". Type the LAST row of the table, dp[${i.a.length}][0..${i.b.length}].`,
      explanation: (i) => `LCS lengths of all of "${i.a}" with each prefix of "${i.b}": ${traceLcs(i.a, i.b).at(-1).state.table.at(-1).join(', ')}.`,
      hint: 'Fill row by row: equal letters → diagonal + 1, otherwise max(up, left). The row starts with 0.',
    }),
    predictNext({
      id: 'lcs-next-1', trace: (i) => traceLcs(i.a, i.b), input: { a: 'ABAC', b: 'BACA' }, rng,
      randomInput: (r) => ({ a: randomWord(r, 4), b: randomWord(r, 4) }),
      inputLabel: (i) => `A = "${i.a}", B = "${i.b}"`,
      stateLabel: (cur) => { const t = cur.state.table; const i = cur.vars.i ?? 1; return `Row ${i - 1}: ${row(t[i - 1] ?? [])}; row ${i} so far: ${row(t[i] ?? [])}.`; },
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 0 && s.vars.i >= 2 && ['match', 'nomatch'].includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: lcsMisconceptions,
    }),
    { id: 'lcs-err-1', type: 'find-error', prompt: 'This function returns the length of the longest common SUBSTRING instead of subsequence. Which line causes that?', code: `for i in range(1, m + 1):
    for j in range(1, n + 1):
        if a[i - 1] == b[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
        else:
            dp[i][j] = 0
return max(max(r) for r in dp)`, options: ['if a[i - 1] == b[j - 1]:', 'dp[i][j] = dp[i - 1][j - 1] + 1', 'dp[i][j] = 0', 'return max(max(r) for r in dp)'], answer: 2, explanation: 'Resetting to 0 on a mismatch only counts contiguous runs. For a subsequence use max(dp[i−1][j], dp[i][j−1]) (and return dp[m][n]).', hint: 'What should happen when the letters differ?' },
  ],
};

// ── LIS (DSA batch 2) ───────────────────────────────────────────────────────
function lisMisconceptions({ next }) {
  const { i, j, aj, ai, len } = next.vars;
  const out = [];
  if (next.line === 'extend') out.push(`a[${j}] = ${aj} < ${ai}, but dp[${j}] + 1 = ${len} is not longer than ${len} — keep dp[${i}] = ${len}.`);
  if (next.line === 'no-extend' && aj >= ai) out.push(`a[${j}] = ${aj} < ${ai} and dp[${j}] + 1 = ${len + 1} is longer: extend the subsequence ending at ${j}. dp[${i}] = ${len + 1}, prev[${i}] = ${j}.`); // ignores the order condition
  if (next.line === 'no-extend' && aj < ai) out.push(`a[${j}] = ${aj} < ${ai} and dp[${j}] + 1 = ${len + 1} is longer: extend the subsequence ending at ${j}. dp[${i}] = ${len + 1}, prev[${i}] = ${j}.`); // takes any smaller value
  return out;
}

export const lis = {
  topicId: 'dp',
  subtopicId: 'lis',
  title: 'Longest Increasing Subsequence',
  summary: 'For every position, the longest increasing run ending there is one more than the best earlier smaller value.',
  content: {
    introduction: `Given a sequence of numbers, the **longest increasing subsequence (LIS)** is the longest list you can pick, keeping the original order, in which every number is **strictly bigger** than the one before. In 10, 9, 2, 5, 3, 7, 101, 18 one LIS is 2, 3, 7, 18 (length 4).

The DP state is **dp[i] = length of the longest increasing subsequence that ENDS at a[i]**. To end at a[i], the previous element a[j] must come earlier and be smaller, so

**dp[i] = 1 + max(dp[j] for j < i with a[j] < a[i])** (or 1 if there is none).

The answer is the largest dp[i]; storing **prev[i]** (the j that gave the maximum) lets you rebuild the subsequence by walking back.`,
    motivation: 'LIS is the cleanest example of a DP whose state is "the best answer ending here". The same idea solves box stacking, envelope nesting and many scheduling problems, and the O(n log n) version is a favourite interview follow-up.',
    realWorld: ['Version and patch ordering', 'Box stacking / Russian-doll envelopes', 'Detecting trends in time series', 'Longest chain of compatible tasks', 'Diff algorithms (patience diff uses an LIS)'],
    concepts: ['Subsequence (order kept, gaps allowed)', 'State "best ending at i"', 'Transition over all earlier j', 'Strictly increasing condition', 'prev[] for reconstruction', 'O(n²) and the O(n log n) idea'],
    howItWorks: ['Set dp[i] = 1 for every i (the element alone).', 'For each i, look at every j < i: if a[j] < a[i] and dp[j] + 1 > dp[i], set dp[i] = dp[j] + 1 and prev[i] = j.', 'The LIS length is the maximum dp[i].', 'Start at that i and follow prev to rebuild the subsequence (in reverse).'],
    complexity: {
      rows: [
        { label: 'Time (this DP)', value: 'O(n²)', note: 'Exactly n(n−1)/2 comparisons.' },
        { label: 'Time (patience sorting)', value: 'O(n log n)', note: 'Keep the smallest tail of each length and binary-search it.' },
        { label: 'Space', value: 'O(n)', note: 'dp and prev arrays.' },
      ],
      properties: ['Optimal substructure', 'Overlapping subproblems', 'Not unique: several LIS can exist'],
    },
    advantages: ['Simple, exact O(n²) solution', 'prev[] reconstructs one optimal subsequence', 'Generalises to many "chain" problems'],
    limitations: ['O(n²) is slow for n ≈ 10⁵ (use the O(n log n) method)', 'Gives one LIS, not all of them', 'Strict vs non-decreasing must match the problem'],
    mistakes: [
      { mistake: 'Answering dp[n−1] instead of max(dp).', fix: 'The longest subsequence may end anywhere, not necessarily at the last element.' },
      { mistake: 'Using a[j] ≤ a[i] when the problem says strictly increasing.', fix: 'Equal values cannot both be in a strictly increasing subsequence.' },
      { mistake: 'Confusing subsequence with subarray.', fix: 'Elements may be skipped; a contiguous run is a different (easier) problem.' },
    ],
  },
  visual: {
    fields: [listField('array', 'Sequence', { minLength: 1, maxLength: 10, min: 0, max: 999 })],
    defaults: { array: [10, 9, 2, 5, 3, 7, 101, 18] },
    presets: [
      { label: 'Classic: 10 9 2 5 3 7 101 18', input: { array: [10, 9, 2, 5, 3, 7, 101, 18] } },
      { label: 'Already increasing', input: { array: [1, 2, 3, 4, 5] } },
      { label: 'Decreasing: LIS = 1', input: { array: [9, 7, 5, 3] } },
      { label: 'Equal values (strict!)', input: { array: [3, 3, 3, 4] } },
    ],
    random: () => ({ array: randomInts(8, 0, 30) }),
    trace: ({ array }) => traceLis(array),
    View: DPView,
    legend: [{ mark: 'active', label: 'dp[i] being computed' }, { mark: 'compare', label: 'Earlier element j' }, { mark: 'path', label: 'The LIS' }],
  },
  code: {
    pseudo: `function lis(a[0..n−1])
  dp[i] ← 1, prev[i] ← none                           //@init
  for i ← 0 to n−1 do
    dp[i] ← 1                                         //@start
    for j ← 0 to i−1 do
      if a[j] < a[i] and dp[j] + 1 > dp[i] then
        dp[i] ← dp[j] + 1; prev[i] ← j                //@extend
      else keep dp[i]                                 //@no-extend
  end ← index of the largest dp
  follow prev from end to rebuild the subsequence     //@traceback
  return dp[end]                                      //@done`,
    python: `def lis(a):
    n = len(a)
    dp, prev = [1] * n, [None] * n                     #@init
    for i in range(n):
        dp[i] = 1                                      #@start
        for j in range(i):
            if a[j] < a[i] and dp[j] + 1 > dp[i]:
                dp[i], prev[i] = dp[j] + 1, j          #@extend
            else:
                pass  # keep dp[i]                     #@no-extend
    end = max(range(n), key=lambda k: dp[k])
    seq, k = [], end
    while k is not None:
        seq.append(a[k])
        k = prev[k]                                    #@traceback
    return dp[end], seq[::-1]                          #@done


print(lis([10, 9, 2, 5, 3, 7, 101, 18]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

vector<int> lis(const vector<int>& a) {
    int n = a.size();
    vector<int> dp(n, 1), prev(n, -1);                              //@init
    for (int i = 0; i < n; i++) {
        dp[i] = 1;                                                  //@start
        for (int j = 0; j < i; j++) {
            if (a[j] < a[i] && dp[j] + 1 > dp[i]) { dp[i] = dp[j] + 1; prev[i] = j; }   //@extend
            else { /* keep dp[i] */ }                               //@no-extend
        }
    }
    int end = max_element(dp.begin(), dp.end()) - dp.begin();
    vector<int> seq;
    for (int k = end; k != -1; k = prev[k]) seq.push_back(a[k]);   //@traceback
    reverse(seq.begin(), seq.end());
    return seq;                                                     //@done
}

int main() {
    vector<int> s = lis({10, 9, 2, 5, 3, 7, 101, 18});
    cout << s.size() << ":";
    for (int v : s) cout << " " << v;
    cout << endl;
}`,
    java: `import java.util.*;

public class Lis {
    static List<Integer> lis(int[] a) {
        int n = a.length;
        int[] dp = new int[n], prev = new int[n];
        Arrays.fill(dp, 1); Arrays.fill(prev, -1);                   //@init
        for (int i = 0; i < n; i++) {
            dp[i] = 1;                                              //@start
            for (int j = 0; j < i; j++) {
                if (a[j] < a[i] && dp[j] + 1 > dp[i]) { dp[i] = dp[j] + 1; prev[i] = j; }   //@extend
                else { /* keep dp[i] */ }                           //@no-extend
            }
        }
        int end = 0;
        for (int i = 1; i < n; i++) if (dp[i] > dp[end]) end = i;
        LinkedList<Integer> seq = new LinkedList<>();
        for (int k = end; k != -1; k = prev[k]) seq.addFirst(a[k]); //@traceback
        return seq;                                                 //@done
    }

    public static void main(String[] args) {
        List<Integer> s = lis(new int[]{10, 9, 2, 5, 3, 7, 101, 18});
        System.out.println(s.size() + ": " + s);
    }
}`,
  },
  lineNotes: {
    init: 'Every element on its own is an increasing subsequence of length 1.',
    start: 'Begin with just a[i]; then try to extend an earlier subsequence.',
    extend: 'a[j] is smaller and comes earlier, and appending a[i] to its best subsequence is longer than what we have.',
    'no-extend': 'Either a[j] is not smaller (a[i] cannot follow it) or it does not give a longer subsequence.',
    traceback: 'Walk the prev links back from the end of the best subsequence.',
    done: 'The largest dp value is the LIS length; the walk gave one LIS.',
  },
  predict: { misconceptions: lisMisconceptions },
  practice: (rng) => [
    { id: 'lis-mcq-1', type: 'mcq', prompt: 'What is the LIS length of 10, 9, 2, 5, 3, 7, 101, 18?', options: ['3', '4', '5', '6'], answer: 1, explanation: 'For example 2, 3, 7, 18 (or 2, 5, 7, 101) — length 4.', hint: 'Run the default example.', check: () => traceLis([10, 9, 2, 5, 3, 7, 101, 18]).at(-1).vars.length === 4 },
    { id: 'lis-mcq-2', type: 'mcq', prompt: 'Why is the answer max(dp) and not dp[n−1]?', options: ['dp[n−1] is always 1', 'The longest subsequence may end before the last element', 'max(dp) is faster to compute', 'They are always equal'], answer: 1, explanation: 'dp[i] only counts subsequences ending at i. In 1, 2, 3, 0 the best ends at index 2, while dp[3] = 1.', hint: 'Try a sequence whose last element is the smallest.' },
    { id: 'lis-mcq-3', type: 'mcq', prompt: 'For 3, 3, 3, 4 the strictly increasing LIS has length…', options: ['1', '2', '4', '3'], answer: 1, explanation: 'Equal values cannot both appear in a strictly increasing subsequence: 3, 4.', hint: 'Look at the condition a[j] < a[i].', check: () => traceLis([3, 3, 3, 4]).at(-1).vars.length === 2 },
    traceState({
      id: 'lis-trace-1', trace: (i) => traceLis(i.array), input: { array: [3, 1, 4, 1, 5, 9, 2, 6] }, rng,
      randomInput: (r) => ({ array: randomInts(7, 0, 20, r) }),
      pick: (s) => s.at(-1), select: (s) => s.state.table[1],
      prompt: (i) => `Sequence ${i.array.join(', ')}. Type the dp array (dp[i] = longest increasing subsequence ending at index i).`,
      explanation: (i) => `dp = ${traceLis(i.array).at(-1).state.table[1].join(', ')}.`,
      hint: 'dp[i] = 1 + the largest dp[j] over earlier j with a smaller value (or 1 if there is none).',
    }),
    predictNext({
      id: 'lis-next-1', trace: (i) => traceLis(i.array), input: { array: [2, 5, 3, 7] }, rng,
      randomInput: (r) => ({ array: randomInts(5, 0, 12, r) }),
      inputLabel: (i) => `sequence ${i.array.join(', ')}`,
      stateLabel: (cur) => `dp so far: ${cur.state.table[1].map((x) => (x === null ? '·' : x)).join(', ')}.`,
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 1 && ['extend', 'no-extend'].includes(steps[k + 1]?.line) && steps[k + 1].vars.j > 0 ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: lisMisconceptions,
    }),
    { id: 'lis-err-1', type: 'find-error', prompt: 'This LIS returns 1 for [1, 2, 3, 0] instead of 3. Which line is wrong?', code: `dp = [1] * n
for i in range(n):
    for j in range(i):
        if a[j] < a[i]:
            dp[i] = max(dp[i], dp[j] + 1)
return dp[n - 1]`, options: ['dp = [1] * n', 'if a[j] < a[i]:', 'dp[i] = max(dp[i], dp[j] + 1)', 'return dp[n - 1]'], answer: 3, explanation: 'The longest subsequence does not have to end at the last element: return max(dp).', hint: 'Where does the best subsequence of [1, 2, 3, 0] end?' },
  ],
};

export default [fibonacci, knapsack, lcs, lis];
