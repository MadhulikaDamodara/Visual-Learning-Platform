import { traceMatrixChain } from '../algorithms/dp';
import { DPView } from '../engine/views/StructureViews';
import { listField } from '../engine/fields';
import { pickOne, predictNext, randInt, traceState } from '../practice/generators';

const dimsLabel = (p) => p.slice(0, -1).map((_, i) => `A${i + 1} ${p[i]}×${p[i + 1]}`).join(', ');
const randomDims = (r, n = 4) => Array.from({ length: n + 1 }, () => randInt(r, 2, 20));
function mcMisconceptions({ next }) {
  const { i, j, k, cost, before, left, right, pi, pk, pj } = next.vars;
  const head = `A${i}…A${j}, split after A${k}: m[${i}][${k}] + m[${k + 1}][${j}] + ${pi}·${pk}·${pj}`;
  const out = [];
  const wrongCost = left + right + pi * pj;   // forgets the middle dimension
  if (next.line === 'better') {
    if (before !== null) out.push(`${head} = ${cost} — not better than ${before}.`);   // compares the wrong way
    out.push(`${head} = ${wrongCost} — best so far, m[${i}][${j}] = ${wrongCost}.`);
  }
  if (next.line === 'worse') out.push(`${head} = ${cost} — best so far, m[${i}][${j}] = ${cost}.`);   // keeps the larger cost
  return out;
}

export const matrixChain = {
  topicId: 'dp',
  subtopicId: 'matrix-chain',
  title: 'Matrix-Chain Multiplication',
  summary: 'Choose where to put the parentheses in A1·A2·…·An so that the multiplication costs as few scalar operations as possible.',
  content: {
    introduction: `Multiplying a p×q matrix by a q×r matrix costs **p·q·r** scalar multiplications. Matrix multiplication is **associative**, so a chain A1·A2·…·An can be bracketed in many ways — all give the same result, but the cost can differ enormously. For A1 10×100, A2 100×5, A3 5×50: (A1A2)A3 costs 5,000 + 2,500 = 7,500, while A1(A2A3) costs 25,000 + 50,000 = 75,000.

Let **m[i][j]** be the cheapest cost of multiplying Ai…Aj. The last multiplication splits the chain after some Ak:

**m[i][j] = min over k of m[i][k] + m[k+1][j] + p[i−1]·p[k]·p[j]**

with m[i][i] = 0. Fill the table by **chain length** (2, 3, …, n) so that the shorter chains are always ready. This is **interval DP**: the state is a range of the input.`,
    motivation: 'The number of bracketings grows like the Catalan numbers (exponentially). Matrix-chain is the classic interval DP, and the same "choose the best split point" pattern solves optimal binary search trees, polygon triangulation and parsing.',
    realWorld: ['Ordering matrix products in graphics, physics and machine learning', 'Database query optimisation (join order)', 'Optimal binary search trees', 'Polygon triangulation', 'CYK parsing'],
    concepts: ['Associativity and cost p·q·r', 'Interval DP: state = a range i…j', 'Choosing the split point k', 'Filling by increasing chain length', 'Recording splits to rebuild the brackets', 'O(n³) time, O(n²) space'],
    howItWorks: ['Set m[i][i] = 0 for every single matrix.', 'For chain lengths 2 to n, for every start i (end j = i + length − 1):', 'Try every split k from i to j − 1 and keep the cheapest m[i][k] + m[k+1][j] + p[i−1]·p[k]·p[j].', 'Remember the best k in split[i][j].', 'm[1][n] is the answer; split[][] rebuilds the parentheses recursively.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n³)', note: 'O(n²) cells, each trying up to n split points; exactly (n³ − n)/6 splits.' },
        { label: 'Space', value: 'O(n²)', note: 'The m and split tables.' },
        { label: 'Brute force', value: 'Catalan(n − 1)', note: 'Every bracketing: grows like 4ⁿ.' },
      ],
      properties: ['Interval DP', 'Optimal substructure', 'Overlapping subproblems'],
    },
    advantages: ['Turns an exponential search into O(n³)', 'Reconstructs the actual bracketing', 'Template for every interval DP'],
    limitations: ['O(n³) for long chains (special algorithms reach O(n log n))', 'Only optimises the order, not the multiplication itself', 'Needs compatible dimensions'],
    mistakes: [
      { mistake: 'Filling the table row by row.', fix: 'm[i][j] needs shorter chains on both sides — fill by chain length (diagonals).' },
      { mistake: 'Using p[i]·p[k]·p[j] with the wrong offsets.', fix: 'Ai is p[i−1]×p[i], so Ai…Ak is p[i−1]×p[k] and Ak+1…Aj is p[k]×p[j].' },
      { mistake: 'Thinking the order changes the result.', fix: 'All bracketings give the same matrix; only the cost differs.' },
    ],
  },
  visual: {
    fields: [listField('dims', 'Dimensions p0, p1, …, pn', { minLength: 2, maxLength: 7, min: 1, max: 200 }, 'Matrix Ai is p(i−1) × p(i): 6 numbers = 5 matrices')],
    defaults: { dims: [30, 35, 15, 5, 10, 20, 25] },
    presets: [
      { label: 'Textbook: 30 35 15 5 10 20 25', input: { dims: [30, 35, 15, 5, 10, 20, 25] } },
      { label: '10×100, 100×5, 5×50', input: { dims: [10, 100, 5, 50] } },
      { label: 'Square matrices: order does not matter', input: { dims: [10, 10, 10, 10] } },
      { label: 'Two matrices', input: { dims: [4, 7, 3] } },
    ],
    random: () => ({ dims: randomDims(Math.random) }),
    trace: ({ dims }) => traceMatrixChain(dims),
    View: DPView,
    legend: [{ mark: 'active', label: 'Cell m[i][j] being computed' }, { mark: 'compare', label: 'Sub-chains it combines' }, { mark: 'found', label: 'Base cases / answer' }],
  },
  code: {
    pseudo: `function matrixChain(p[0..n])
  m[i][i] ← 0 for every i                             //@init
  for len ← 2 to n do
    for i ← 1 to n − len + 1 do
      j ← i + len − 1; m[i][j] ← ∞
      for k ← i to j − 1 do
        c ← m[i][k] + m[k+1][j] + p[i−1]·p[k]·p[j]
        if c < m[i][j] then m[i][j] ← c; split[i][j] ← k   //@better
        else keep m[i][j]                             //@worse
  return m[1][n]                                     //@done`,
    python: `import math


def matrix_chain(p):
    n = len(p) - 1
    m = [[0] * n for _ in range(n)]                    #@init
    split = [[0] * n for _ in range(n)]
    for length in range(2, n + 1):
        for i in range(n - length + 1):
            j = i + length - 1
            m[i][j] = math.inf
            for k in range(i, j):
                c = m[i][k] + m[k + 1][j] + p[i] * p[k + 1] * p[j + 1]
                if c < m[i][j]:
                    m[i][j], split[i][j] = c, k        #@better
                else:
                    pass  # keep m[i][j]               #@worse

    def order(i, j):
        return f"A{i + 1}" if i == j else f"({order(i, split[i][j])}{order(split[i][j] + 1, j)})"
    return m[0][n - 1], order(0, n - 1)                #@done


print(matrix_chain([30, 35, 15, 5, 10, 20, 25]))`,
    cpp: `#include <climits>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

vector<vector<int>> splitAt;
string order(int i, int j) { return i == j ? "A" + to_string(i + 1) : "(" + order(i, splitAt[i][j]) + order(splitAt[i][j] + 1, j) + ")"; }

long long matrixChain(const vector<int>& p) {
    int n = p.size() - 1;
    vector<vector<long long>> m(n, vector<long long>(n, 0));           //@init
    splitAt.assign(n, vector<int>(n, 0));
    for (int len = 2; len <= n; len++)
        for (int i = 0; i + len - 1 < n; i++) {
            int j = i + len - 1;
            m[i][j] = LLONG_MAX;
            for (int k = i; k < j; k++) {
                long long c = m[i][k] + m[k + 1][j] + (long long)p[i] * p[k + 1] * p[j + 1];
                if (c < m[i][j]) { m[i][j] = c; splitAt[i][j] = k; }   //@better
                else { /* keep m[i][j] */ }                            //@worse
            }
        }
    return m[0][n - 1];                                                //@done
}

int main() {
    vector<int> p = {30, 35, 15, 5, 10, 20, 25};
    long long best = matrixChain(p);
    cout << best << " " << order(0, p.size() - 2) << endl;
}`,
    java: `public class MatrixChain {
    static int[][] split;

    static String order(int i, int j) {
        return i == j ? "A" + (i + 1) : "(" + order(i, split[i][j]) + order(split[i][j] + 1, j) + ")";
    }

    static long matrixChain(int[] p) {
        int n = p.length - 1;
        long[][] m = new long[n][n];                                     //@init
        split = new int[n][n];
        for (int len = 2; len <= n; len++)
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;
                m[i][j] = Long.MAX_VALUE;
                for (int k = i; k < j; k++) {
                    long c = m[i][k] + m[k + 1][j] + (long) p[i] * p[k + 1] * p[j + 1];
                    if (c < m[i][j]) { m[i][j] = c; split[i][j] = k; }   //@better
                    else { /* keep m[i][j] */ }                         //@worse
                }
            }
        return m[0][n - 1];                                              //@done
    }

    public static void main(String[] args) {
        int[] p = {30, 35, 15, 5, 10, 20, 25};
        long best = matrixChain(p);
        System.out.println(best + " " + order(0, p.length - 2));
    }
}`,
  },
  lineNotes: {
    init: 'A single matrix needs no multiplications.',
    better: 'Splitting here is cheaper than anything tried so far for this chain: remember the cost and the split.',
    worse: 'This split is not cheaper; keep the best found so far.',
    done: 'm for the whole chain is the minimum cost; the recorded splits give the brackets.',
  },
  predict: { misconceptions: mcMisconceptions },
  practice: (rng) => [
    { id: 'mc-mcq-1', type: 'mcq', prompt: 'How many scalar multiplications does multiplying a 10×100 matrix by a 100×5 matrix take?', options: ['500', '1,000', '5,000', '50,000'], answer: 2, explanation: 'p·q·r = 10 · 100 · 5 = 5,000.', hint: 'Each of the 10·5 entries is a dot product of length 100.' },
    { id: 'mc-mcq-2', type: 'mcq', prompt: 'A1 10×100, A2 100×5, A3 5×50. What is the cheapest cost?', options: ['7,500', '75,000', '25,000', '50,000'], answer: 0, explanation: '(A1A2)A3 = 5,000 + 10·5·50 = 7,500; A1(A2A3) = 25,000 + 50,000 = 75,000.', hint: 'Compare the two bracketings.', check: () => traceMatrixChain([10, 100, 5, 50]).at(-1).vars.best === 7500 },
    { id: 'mc-mcq-3', type: 'mcq', prompt: 'In which order must the table be filled?', options: ['Row by row, left to right', 'By increasing chain length (j − i)', 'Column by column', 'Any order'], answer: 1, explanation: 'm[i][j] uses m[i][k] and m[k+1][j], which are shorter chains.', hint: 'Which cells does m[i][j] read?' },
    traceState({
      id: 'mc-trace-1', trace: (i) => traceMatrixChain(i.dims), input: { dims: [5, 4, 6, 2] }, rng,
      randomInput: (r) => ({ dims: randomDims(r, 3) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.best],
      prompt: (i) => `${dimsLabel(i.dims)}. What is the minimum number of scalar multiplications?`,
      explanation: (i) => `${traceMatrixChain(i.dims).at(-1).vars.best}, with the order ${traceMatrixChain(i.dims).at(-1).vars.order}.`,
      hint: 'With three matrices compare (A1A2)A3 and A1(A2A3).',
    }),
    predictNext({
      id: 'mc-next-1', trace: (i) => traceMatrixChain(i.dims), input: { dims: [10, 20, 5, 30, 4] }, rng,
      randomInput: (r) => ({ dims: randomDims(r, 4) }),
      inputLabel: (i) => dimsLabel(i.dims),
      pickIndex: (steps, r) => { const idx = steps.map((s, k) => (k > 1 && ['better', 'worse'].includes(steps[k + 1]?.line) && steps[k + 1].vars.k > steps[k + 1].vars.i ? k : -1)).filter((k) => k > 0); return idx.length ? pickOne(r, idx) : -1; },
      misconceptions: mcMisconceptions,
    }),
    { id: 'mc-err-1', type: 'find-error', prompt: 'This matrix-chain DP reads cells that have not been computed yet. Which line is the problem?', code: `for i in range(n):
    for j in range(i + 1, n):
        m[i][j] = min(m[i][k] + m[k + 1][j] + p[i] * p[k + 1] * p[j + 1]
                      for k in range(i, j))`, options: ['for i in range(n):', 'for j in range(i + 1, n):', 'm[i][j] = min(...)', 'for k in range(i, j))'], answer: 0, explanation: 'Row by row, m[k+1][j] (a later row) is not filled yet. Loop over chain length first, then i.', hint: 'Which cells does m[i][j] depend on?' },
  ],
};

export default [matrixChain];
