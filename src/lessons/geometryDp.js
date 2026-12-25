import { classifySegments, cross, traceCht, traceClosestPair, traceConvexHull, traceDigitDp, traceSegIntersect, traceShoelace, traceSweep, VERDICT } from '../algorithms/geometryDp';
import PlaneView from '../engine/views/PlaneView';
import { DPView } from '../engine/views/StructureViews';
import { intField, listField, pairsField } from '../engine/fields';
import { messageShape, pickOne, predictNext, randInt, traceState } from '../practice/generators';

const after = (lines, minK = 2) => (steps, r) => {
  const idx = steps.map((s, k) => (k >= minK && lines.includes(steps[k + 1]?.line) ? k : -1)).filter((k) => k >= 0);
  return idx.length ? pickOne(r, idx) : -1;
};
const realWording = (steps, out, next) => { const shapes = new Set(steps.map((x) => messageShape(x.message))); return out.filter((m) => m && m !== next.message && shapes.has(messageShape(m))); };
const fmt = (pts) => pts.map(([x, y]) => `(${x}, ${y})`).join(', ');
const distinctPts = (r, n, lo, hi) => { const m = new Map(); for (let k = 0; k < 200 && m.size < n; k++) { const p = [randInt(r, lo, hi), randInt(r, lo, hi)]; m.set(p.join(), p); } return [...m.values()]; };
const chunk = (ends) => { const out = []; for (let k = 0; k + 1 < ends.length; k += 2) out.push([ends[k], ends[k + 1]]); return out; };
const segText = (segs) => segs.map(([a, b], i) => `${i}: (${a[0]}, ${a[1]})–(${b[0]}, ${b[1]})`).join('; ');

// ── Closest pair ────────────────────────────────────────────────────────────
const CP_SAMPLE = [[2, 3], [12, 30], [40, 50], [5, 1], [12, 10], [3, 4], [30, 20], [25, 28]];
function cpMisconceptions({ next, steps }) {
  if (next.line !== 'strip') return [];
  const { strip, improved, before, sorted, lo, hi, midX } = next.vars;
  const head = next.message.slice(0, next.message.indexOf('compared by y. ') + 'compared by y. '.length);
  const out = [];
  const sq = (a, b) => (sorted[a][0] - sorted[b][0]) ** 2 + (sorted[a][1] - sorted[b][1]) ** 2;
  if (improved) out.push(`${head}No improvement.`);   // forgets to compare across the split
  else if (strip.length >= 2) {   // reports the closest strip pair even though it is not closer than the best
    let best = null; for (let a = 0; a < strip.length; a++) for (let b = a + 1; b < strip.length; b++) if (!best || sq(strip[a], strip[b]) < sq(best[0], best[1])) best = [strip[a], strip[b]];
    const [a, b] = [Math.min(...best), Math.max(...best)];
    out.push(`${head}New best: ${a}–${b} at squared distance ${sq(a, b)}.`);
  }
  if (before > 1) {   // uses the squared distance as the strip width
    const wide = []; for (let i = lo; i <= hi; i++) if (Math.abs(sorted[i][0] - midX) < before) wide.push(i);
    wide.sort((a, b) => sorted[a][1] - sorted[b][1]);
    out.push(next.message.replace(/within [\d.]+ of x = -?\d+ can beat the best: strip \[[^\]]*\]/, `within ${before.toFixed(2)} of x = ${midX} can beat the best: strip [${wide.join(', ')}]`));
  }
  return realWording(steps, out, next);
}

export const closestPair = {
  topicId: 'divide-conquer',
  subtopicId: 'closest-pair',
  title: 'Closest Pair of Points (Divide and Conquer)',
  summary: 'Split the points by x, solve both halves, then check only a narrow strip around the split — O(n log n) instead of comparing all n² pairs.',
  content: {
    introduction: `Given n points in the plane, find the two that are **closest together**. Comparing every pair costs n(n − 1)/2 distance computations — O(n²).

**Divide and conquer** does better:

1. sort the points by x and split them at the median x into a left and a right half;
2. solve both halves recursively; let **d** be the smaller of the two answers;
3. a closer pair, if any, must have one point on each side — so both points lie in the **strip** of width d on each side of the split line. Sort the strip by y and compare each point only with the next few points above it: within a d × 2d box there can be **at most 8 points** whose pairwise distances are all ≥ d, so each point needs **at most 7** comparisons.

The combine step is linear, giving **T(n) = 2T(n/2) + O(n log n)** with a fresh sort of the strip (O(n log² n)), or **O(n log n)** when the halves are merged by y as in merge sort. Comparing **squared distances** avoids square roots entirely.`,
    motivation: 'Closest pair is the classic example of a divide-and-conquer algorithm where the clever part is the combine step. The same packing argument appears throughout computational geometry.',
    realWorld: ['Collision detection in games and simulations', 'Air-traffic control: aircraft that come too close', 'Clustering (the first merge in single-linkage clustering)', 'Duplicate or near-duplicate detection in sensor data', 'Geographic information systems'],
    concepts: ['Divide and conquer', 'Sorting by x and by y', 'Strip of width 2d', 'Packing argument: ≤ 7 comparisons per strip point', 'Squared distances (no square roots)', 'T(n) = 2T(n/2) + O(n)'],
    howItWorks: ['Sort by x. If at most 3 points remain, compare all pairs.', 'Split at the middle point; recurse on both halves; d = the best distance so far.', 'Collect the points with |x − split| < d, sort them by y, and compare each with the following points while their y-difference is below d.', 'Return the best pair found.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n log n)', note: 'O(n log² n) if the strip is re-sorted each time, as here.' },
        { label: 'Brute force', value: 'O(n²)', note: 'n(n − 1)/2 comparisons — the independent reference in the tests.' },
        { label: 'Space', value: 'O(n)', note: 'Sorted copies and the strip.' },
      ],
      properties: ['Exact (integer squared distances)', 'Distance computations ≤ n(7⌈log₂ n⌉ + 1) (checked by the complexity strip)'],
    },
    advantages: ['Asymptotically optimal O(n log n)', 'Classic, provably correct combine step', 'No floating point needed'],
    limitations: ['More code than brute force; slower for tiny n', 'Randomised grid hashing is simpler and expected O(n)', 'Higher dimensions need more care'],
    mistakes: [
      { mistake: 'Comparing every pair in the strip.', fix: 'Sort the strip by y and stop once the y-difference reaches d (at most 7 neighbours).' },
      { mistake: 'Using the squared distance as the strip width.', fix: 'The strip half-width is the distance d, i.e. the square root of the best squared distance.' },
      { mistake: 'Forgetting the pairs that straddle the split.', fix: 'The strip step is exactly where those pairs are found.' },
    ],
  },
  visual: {
    fields: [pairsField('pts', 'Points (x:y)', { minLength: 2, maxLength: 10, min: 0, max: 50, label: 'Points', distinct: true }, 'Between 2 and 10 distinct points x:y with 0 ≤ x, y ≤ 50')],
    defaults: { pts: CP_SAMPLE },
    presets: [
      { label: 'Eight scattered points', input: { pts: CP_SAMPLE } },
      { label: 'The closest pair straddles the split', input: { pts: [[0, 0], [10, 0], [19, 5], [21, 6], [30, 0], [40, 0]] } },
      { label: 'Points on a line', input: { pts: [[0, 5], [3, 5], [7, 5], [12, 5], [13, 5], [20, 5]] } },
    ],
    random: () => ({ pts: distinctPts(Math.random, 8, 0, 30) }),
    trace: ({ pts }) => traceClosestPair(pts),
    View: PlaneView,
    legend: [{ mark: 'active', label: 'Current sub-problem' }, { mark: 'compare', label: 'Strip point' }, { mark: 'found', label: 'Best pair so far' }],
  },
  code: {
    pseudo: `sort points by x                                      //@sort
solve(lo, hi):
  if hi − lo + 1 ≤ 3: compare all pairs                //@base
  mid ← (lo + hi) / 2; solve both halves               //@split
  strip ← points with |x − x[mid]| < d, sorted by y
  compare each with followers while Δy < d             //@strip
return the best pair                                  //@done`,
    python: `def closest_pair(points):
    pts = sorted(points)                               #@sort
    best = [float("inf")]

    def d2(p, q):
        return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2

    def solve(lo, hi):
        if hi - lo + 1 <= 3:
            for i in range(lo, hi + 1):
                for j in range(i + 1, hi + 1):
                    best[0] = min(best[0], d2(pts[i], pts[j]))   #@base
            return
        mid = (lo + hi) // 2                           #@split
        mx = pts[mid][0]
        solve(lo, mid)
        solve(mid + 1, hi)
        d = best[0] ** 0.5
        strip = sorted((p for p in pts[lo:hi + 1] if abs(p[0] - mx) < d), key=lambda p: p[1])
        for a in range(len(strip)):
            b = a + 1
            while b < len(strip) and strip[b][1] - strip[a][1] < d:
                best[0] = min(best[0], d2(strip[a], strip[b]))   #@strip
                b += 1
    solve(0, len(pts) - 1)
    return best[0]                                     #@done


print(closest_pair([(2, 3), (12, 30), (40, 50), (5, 1), (12, 10), (3, 4), (30, 20), (25, 28)]))`,
    cpp: `#include <algorithm>
#include <climits>
#include <cmath>
#include <iostream>
#include <vector>
using namespace std;
typedef pair<long long, long long> P;

vector<P> pts;
long long best = LLONG_MAX;
long long d2(P a, P b) { return (a.first - b.first) * (a.first - b.first) + (a.second - b.second) * (a.second - b.second); }

void solve(int lo, int hi) {
    if (hi - lo + 1 <= 3) {
        for (int i = lo; i <= hi; i++) for (int j = i + 1; j <= hi; j++) best = min(best, d2(pts[i], pts[j]));   //@base
        return;
    }
    int mid = (lo + hi) / 2;                                           //@split
    long long mx = pts[mid].first;
    solve(lo, mid); solve(mid + 1, hi);
    double d = sqrt((double)best);
    vector<P> strip;
    for (int i = lo; i <= hi; i++) if (fabs((double)(pts[i].first - mx)) < d) strip.push_back(pts[i]);
    sort(strip.begin(), strip.end(), [](P a, P b) { return a.second < b.second; });
    for (int a = 0; a < (int)strip.size(); a++)
        for (int b = a + 1; b < (int)strip.size() && strip[b].second - strip[a].second < d; b++) best = min(best, d2(strip[a], strip[b]));   //@strip
}

int main() {
    pts = {{2, 3}, {12, 30}, {40, 50}, {5, 1}, {12, 10}, {3, 4}, {30, 20}, {25, 28}};
    sort(pts.begin(), pts.end());                                      //@sort
    solve(0, pts.size() - 1);
    cout << best << endl;                                              //@done
}`,
    java: `import java.util.*;

public class ClosestPair {
    static long[][] pts;
    static long best = Long.MAX_VALUE;
    static long d2(long[] a, long[] b) { return (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]); }

    static void solve(int lo, int hi) {
        if (hi - lo + 1 <= 3) {
            for (int i = lo; i <= hi; i++) for (int j = i + 1; j <= hi; j++) best = Math.min(best, d2(pts[i], pts[j]));   //@base
            return;
        }
        int mid = (lo + hi) / 2;                                             //@split
        long mx = pts[mid][0];
        solve(lo, mid); solve(mid + 1, hi);
        double d = Math.sqrt(best);
        List<long[]> strip = new ArrayList<>();
        for (int i = lo; i <= hi; i++) if (Math.abs(pts[i][0] - mx) < d) strip.add(pts[i]);
        strip.sort(Comparator.comparingLong(p -> p[1]));
        for (int a = 0; a < strip.size(); a++)
            for (int b = a + 1; b < strip.size() && strip.get(b)[1] - strip.get(a)[1] < d; b++) best = Math.min(best, d2(strip.get(a), strip.get(b)));   //@strip
    }

    public static void main(String[] args) {
        pts = new long[][] {{2, 3}, {12, 30}, {40, 50}, {5, 1}, {12, 10}, {3, 4}, {30, 20}, {25, 28}};
        Arrays.sort(pts, Comparator.<long[]>comparingLong(p -> p[0]).thenComparingLong(p -> p[1]));   //@sort
        solve(0, pts.length - 1);
        System.out.println(best);                                            //@done
    }
}`,
  },
  lineNotes: {
    sort: 'Sorting by x lets us split the plane with a vertical line.',
    base: 'Tiny sub-problems are solved by brute force.',
    split: 'Two independent halves of (nearly) equal size.',
    strip: 'Only points near the split line can form a closer cross pair; each needs at most 7 neighbours by y.',
    done: 'The minimum over both halves and every strip.',
  },
  predict: { misconceptions: cpMisconceptions },
  practice: (rng) => [
    { id: 'cpair-mcq-1', type: 'mcq', prompt: 'After solving both halves with best distance d, which points can still form a closer pair?', options: ['Any two points in the left half', 'Pairs with one point on each side, both within d of the split line', 'Only the two points next to the split', 'Points whose y-coordinates are equal'], answer: 1, explanation: 'Same-side pairs were already handled by the recursion; a cross pair closer than d must lie in the strip.', hint: 'What did the recursion NOT check?' },
    { id: 'cpair-mcq-2', type: 'mcq', prompt: 'Why does each strip point need at most 7 comparisons?', options: ['The strip has at most 7 points', 'In a d × 2d box at most 8 points can be pairwise ≥ d apart', 'Because of the sorting by x', 'It is a heuristic, not a guarantee'], answer: 1, explanation: 'A packing argument: each d/2 × d/2 square of the box holds at most one point.', hint: 'Think about how many points fit with pairwise distance ≥ d.' },
    { id: 'cpair-mcq-3', type: 'mcq', prompt: 'Squared distance of the closest pair in the default eight points?', options: ['2', '5', '10', '13'], answer: 0, explanation: '(2, 3) and (3, 4): 1² + 1² = 2.', hint: 'Run the default example.', check: () => traceClosestPair(CP_SAMPLE).at(-1).vars.d2 === 2 },
    traceState({
      id: 'cpair-trace-1', trace: (i) => traceClosestPair(i.pts), input: { pts: [[1, 1], [7, 3], [4, 9], [10, 10], [6, 6]] }, rng,
      randomInput: (r) => ({ pts: distinctPts(r, randInt(r, 5, 7), 0, 12) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.d2],
      prompt: (i) => `Points ${fmt(i.pts)}. What is the SQUARED distance of the closest pair?`,
      explanation: (i) => { const v = traceClosestPair(i.pts).at(-1).vars; return `${v.d2}, between ${fmt(v.pair)}.`; },
      hint: 'Δx² + Δy² for the nearest two points.',
    }),
    predictNext({
      id: 'cpair-next-1', trace: (i) => traceClosestPair(i.pts), input: { pts: CP_SAMPLE }, rng,
      randomInput: (r) => ({ pts: distinctPts(r, 8, 0, 20) }),
      inputLabel: (i) => `points ${fmt(i.pts)}`,
      pickIndex: after(['strip'], 2),
      misconceptions: cpMisconceptions,
    }),
    { id: 'cpair-err-1', type: 'find-error', prompt: 'This closest-pair code is O(n²) again. Which line is the problem?', code: `strip = [p for p in pts[lo:hi + 1] if abs(p[0] - mx) < d]
strip.sort(key=lambda p: p[1])
for a in range(len(strip)):
    for b in range(a + 1, len(strip)):
        best = min(best, d2(strip[a], strip[b]))`, options: ['the strip filter', 'strip.sort(key=lambda p: p[1])', 'for b in range(a + 1, len(strip)):  (no Δy < d stop)', 'best = min(...)'], answer: 2, explanation: 'Without stopping when strip[b].y − strip[a].y ≥ d, a tall strip compares all pairs.', hint: 'When can the inner loop stop?' },
  ],
};

// ── Digit DP ────────────────────────────────────────────────────────────────
function digitMisconceptions({ next, steps }) {
  if (next.line !== 'tight') return [];
  const { prefix, rem, digit, S, count } = next.vars;
  const f = next.state.table;
  const real = []; for (let d = 0; d < digit; d++) if (prefix + d <= S) real.push(f[rem][S - prefix - d]);
  const base = count - real.reduce((a, b) => a + b, 0);
  const make = (vals) => next.message.replace(/= \[[^\]]*\] → count \d+\.$/, `= [${vals.join(', ')}] → count ${base + vals.reduce((a, b) => a + b, 0)}.`);
  const le = []; for (let d = 0; d <= digit; d++) if (prefix + d <= S) le.push(f[rem][S - prefix - d]);   // d ≤ digit: counts numbers above N
  const noPrefix = []; for (let d = 0; d < digit; d++) if (d <= S) noPrefix.push(f[rem][S - d]);   // forgets the digits already fixed
  return realWording(steps, [make(le), make(noPrefix)], next);
}

export const digitDp = {
  topicId: 'advanced-dp',
  subtopicId: 'digit-dp',
  title: 'Digit DP (Counting Numbers by Their Digits)',
  summary: 'Count the numbers from 0 to N with a digit property — here, digit sum S — by fixing a prefix of N and filling the rest freely from a small table.',
  content: {
    introduction: `How many numbers from 0 to N have digits that add up to S? Checking each one is O(N) — hopeless for N = 10¹⁸. **Digit DP** works on the **digits** of N instead, in O(digits × S × 10).

1. **Free table.** f[i][s] = how many strings of i digits (leading zeros allowed) have digit sum s. f[0][0] = 1 and f[i][s] = Σ_{d=0..9} f[i − 1][s − d].
2. **Walk the digits of N.** Every number x < N agrees with N on some prefix and then has a **smaller digit** at the first position where they differ; after that position every digit is **free**. So at position p (with N’s digit D and prefix sum P so far) add f[remaining][S − P − d] for every d < D.
3. Keep N’s own digit and continue (the "tight" path). If the prefix sum already exceeds S, stop. At the end, N itself counts if its digit sum is S.

Leading zeros are harmless here: 0042 and 42 have the same digit sum, and each number is counted exactly once.`,
    motivation: 'Digit DP solves a whole family of "count numbers in [A, B] whose digits satisfy …" problems — digit sums, forbidden digits, divisibility, non-decreasing digits — that brute force cannot touch.',
    realWorld: ['Competitive programming (very common)', 'Counting license plates or IDs with constraints', 'Combinatorics on numbers', 'Probability of digit patterns', 'Range queries over huge numeric domains'],
    concepts: ['Tight vs free positions', 'Prefix of N + smaller digit + free suffix', 'f[i][s] table of free strings', 'Leading zeros', 'Counting [A, B] as count(B) − count(A − 1)', 'Memoised recursion (pos, sum, tight) as the alternative'],
    howItWorks: ['Build f[i][s] for i up to the number of digits of N.', 'For each position p of N: add f[L − p − 1][S − P − d] for d = 0 … D − 1.', 'Add N’s digit to P; stop if P > S.', 'If the whole of N was followed and P = S, add 1 for N itself.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(L · S · 10)', note: 'L = number of digits of N.' },
        { label: 'Space', value: 'O(L · S)', note: 'The f table.' },
        { label: 'Brute force', value: 'O(N · L)', note: 'Checking every number — the independent reference.' },
      ],
      properties: ['Exact count', 'Table cells = L · (S + 1) (checked by the complexity strip)'],
    },
    advantages: ['Independent of the size of N (only its digit count)', 'Generalises to many digit properties', 'Easy to extend to ranges [A, B]'],
    limitations: ['State must capture everything the property needs (sum, remainder, last digit, …)', 'Off-by-one risks around N itself', 'State space can grow for complex properties'],
    mistakes: [
      { mistake: 'Allowing d ≤ D on the tight position.', fix: 'd = D is the tight continuation; adding it in the free sum counts numbers larger than N.' },
      { mistake: 'Forgetting the prefix sum already fixed.', fix: 'The free suffix must reach S − P − d, not S − d.' },
      { mistake: 'Forgetting to count N itself.', fix: 'The free sums count only numbers strictly below N.' },
    ],
  },
  visual: {
    fields: [intField('N', 'N (count 0 … N)', { min: 0, max: 99999 }), intField('S', 'Digit sum S', { min: 0, max: 45 })],
    defaults: { N: 345, S: 10 },
    presets: [
      { label: 'N = 345, digit sum 10', input: { N: 345, S: 10 } },
      { label: 'N = 1000, digit sum 1 (1, 10, 100, 1000)', input: { N: 1000, S: 1 } },
      { label: 'The tight path stops early (N = 9900, S = 5)', input: { N: 9900, S: 5 } },
    ],
    random: () => ({ N: Math.floor(Math.random() * 99999), S: Math.floor(Math.random() * 25) }),
    trace: ({ N, S }) => traceDigitDp(N, S),
    View: DPView,
    legend: [{ mark: 'active', label: 'Row just filled' }, { mark: 'found', label: 'Cells added to the count' }],
  },
  code: {
    pseudo: `f[0][0] ← 1                                           //@init
f[i][s] ← Σ_{d=0..9} f[i−1][s−d]                       //@table
count ← 0; P ← 0
for each position p of N (digit D):
  count += Σ_{d<D} f[L−p−1][S−P−d]                      //@tight
  P += D; if P > S: stop                               //@over
return count + (P = S ? 1 : 0)                        //@done`,
    python: `def count_digit_sum(n, s):
    digits = list(map(int, str(n)))
    L = len(digits)
    f = [[0] * (s + 1) for _ in range(L + 1)]
    f[0][0] = 1                                        #@init
    for i in range(1, L + 1):
        for t in range(s + 1):
            f[i][t] = sum(f[i - 1][t - d] for d in range(10) if d <= t)   #@table
    count, prefix = 0, 0
    for p, D in enumerate(digits):
        rem = L - p - 1
        for d in range(D):
            if prefix + d <= s:
                count += f[rem][s - prefix - d]        #@tight
        prefix += D
        if prefix > s:
            return count                               #@over
    return count + (1 if prefix == s else 0)           #@done


print(count_digit_sum(345, 10), count_digit_sum(1000, 1))`,
    cpp: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

long long countDigitSum(long long n, int s) {
    string digits = to_string(n);
    int L = digits.size();
    vector<vector<long long>> f(L + 1, vector<long long>(s + 1, 0));
    f[0][0] = 1;                                                       //@init
    for (int i = 1; i <= L; i++)
        for (int t = 0; t <= s; t++)
            for (int d = 0; d <= 9 && d <= t; d++) f[i][t] += f[i - 1][t - d];   //@table
    long long count = 0; int prefix = 0;
    for (int p = 0; p < L; p++) {
        int D = digits[p] - '0', rem = L - p - 1;
        for (int d = 0; d < D; d++) if (prefix + d <= s) count += f[rem][s - prefix - d];   //@tight
        prefix += D;
        if (prefix > s) return count;                                  //@over
    }
    return count + (prefix == s ? 1 : 0);                              //@done
}

int main() { cout << countDigitSum(345, 10) << " " << countDigitSum(1000, 1) << endl; }`,
    java: `public class DigitDp {
    static long countDigitSum(long n, int s) {
        String digits = Long.toString(n);
        int L = digits.length();
        long[][] f = new long[L + 1][s + 1];
        f[0][0] = 1;                                                         //@init
        for (int i = 1; i <= L; i++)
            for (int t = 0; t <= s; t++)
                for (int d = 0; d <= 9 && d <= t; d++) f[i][t] += f[i - 1][t - d];   //@table
        long count = 0; int prefix = 0;
        for (int p = 0; p < L; p++) {
            int D = digits.charAt(p) - '0', rem = L - p - 1;
            for (int d = 0; d < D; d++) if (prefix + d <= s) count += f[rem][s - prefix - d];   //@tight
            prefix += D;
            if (prefix > s) return count;                                    //@over
        }
        return count + (prefix == s ? 1 : 0);                                //@done
    }

    public static void main(String[] args) { System.out.println(countDigitSum(345, 10) + " " + countDigitSum(1000, 1)); }
}`,
  },
  lineNotes: {
    init: 'One way to write nothing with sum 0.',
    table: 'Choose the first free digit, recurse on the rest.',
    tight: 'Numbers that first drop below N at this position: the rest is free.',
    over: 'Following N any further already overshoots S.',
    done: 'Add N itself if it qualifies.',
  },
  predict: { misconceptions: digitMisconceptions },
  practice: (rng) => [
    { id: 'ddp-mcq-1', type: 'mcq', prompt: 'At a position where N has digit D, which digits d count as "free from here on"?', options: ['d ≤ D', 'd < D', 'd > D', 'Every digit 0–9'], answer: 1, explanation: 'Only a smaller digit makes the number certainly below N; d = D continues on the tight path.', hint: 'Which choice keeps the number ≤ N whatever follows?' },
    { id: 'ddp-mcq-2', type: 'mcq', prompt: 'How many numbers from 0 to 1000 have digit sum 1?', options: ['3', '4', '10', '1000'], answer: 1, explanation: '1, 10, 100 and 1000.', hint: 'Exactly one digit is 1.', check: () => traceDigitDp(1000, 1).at(-1).vars.count === 4 },
    { id: 'ddp-mcq-3', type: 'mcq', prompt: 'How do you count numbers in a range [A, B] with digit DP?', options: ['count(B) − count(A)', 'count(B) − count(A − 1)', 'count(B − A)', 'Run the DP on every number'], answer: 1, explanation: 'count(x) counts 0 … x, so subtract the numbers below A.', hint: 'Prefix counts.' },
    traceState({
      id: 'ddp-trace-1', trace: (i) => traceDigitDp(i.N, i.S), input: { N: 99, S: 9 }, rng,
      randomInput: (r) => ({ N: randInt(r, 50, 999), S: randInt(r, 2, 15) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.count],
      prompt: (i) => `How many integers x with 0 ≤ x ≤ ${i.N} have digits summing to ${i.S}?`,
      explanation: (i) => `${traceDigitDp(i.N, i.S).at(-1).vars.count}.`,
      hint: 'Count below each digit of N with the free table, then check N itself.',
    }),
    predictNext({
      id: 'ddp-next-1', trace: (i) => traceDigitDp(i.N, i.S), input: { N: 345, S: 10 }, rng,
      randomInput: (r) => ({ N: randInt(r, 2000, 9999), S: randInt(r, 8, 20) }),
      inputLabel: (i) => `N = ${i.N}, S = ${i.S}`,
      pickIndex: after(['tight'], 3),
      misconceptions: digitMisconceptions,
    }),
    { id: 'ddp-err-1', type: 'find-error', prompt: 'This digit DP counts 0 … N but returns one too few when N itself qualifies. Which line is wrong?', code: `for p, D in enumerate(digits):
    for d in range(D):
        count += f[L - p - 1][s - prefix - d]
    prefix += D
return count`, options: ['for p, D in enumerate(digits):', 'for d in range(D):', 'prefix += D', 'return count  (N itself is never added)'], answer: 3, explanation: 'The free sums count only x < N; add 1 when the digit sum of N is S.', hint: 'What about x = N?' },
  ],
};

// ── Convex hull trick ───────────────────────────────────────────────────────
const CHT_LINES = [[3, -6], [1, 0], [-1, 4], [0, 1], [-2, 10]];
const CHT_Q = [-2, 0, 1, 3, 5];
function chtMisconceptions({ next, steps }) {
  if (next.line !== 'query') return [];
  const { x, stay, all } = next.vars;
  const v = (l) => l.m * x + l.c;
  const swap = (l) => next.message.replace(/the minimum is line \d+ → -?\d+\.$/, `the minimum is line ${l.id} → ${v(l)}.`);
  const maxLine = all.reduce((a, b) => (v(b) > v(a) ? b : a));
  const lowB = all.reduce((a, b) => (b.c < a.c ? b : a));
  return realWording(steps, [swap(stay).replace(/moves \d+ forward/, 'moves 0 forward'), swap(maxLine), swap(lowB)], next);   // pointer not advanced · upper envelope · smallest intercept
}

export const convexHullTrick = {
  topicId: 'advanced-dp',
  subtopicId: 'dp-opt',
  title: 'DP Optimisation: the Convex Hull Trick',
  summary: 'Many DP transitions are "minimum of a_j·x + b_j over earlier j". Keep only the lines on the lower envelope; with sorted slopes and queries every line is added and removed once.',
  content: {
    introduction: `A large family of dynamic programmes has transitions of the form

**dp[i] = min over j < i of ( m_j · x_i + c_j )** — for example, splitting an array into groups with a quadratic cost.

Evaluated directly that is O(n²). Each j is a **line** y = m_j·x + c_j and each i asks for the **minimum of all lines at one x** — the **lower envelope** of the lines.

**Convex hull trick:** insert lines in decreasing slope order into a deque. A line in the middle becomes useless when the new line overtakes it before it ever becomes the minimum — exactly when the intersection of the first and third lines lies left of the intersection of the first and second (checked with integer cross-multiplication). Remove such lines from the back. If the query x-values are increasing too, a pointer moves only forward along the deque. Every line is pushed and popped at most once: **O(n + q)** after sorting, so the DP drops from O(n²) to **O(n)**.

(Unsorted queries use binary search on the deque in O(log n); arbitrary insertions use a Li Chao tree.)`,
    motivation: 'The convex hull trick turns quadratic DP into linear or near-linear time and appears in scheduling, partitioning and economics problems. It is a beautiful meeting point of DP and geometry.',
    realWorld: ['DP optimisation in competitive programming (e.g. "frog" or batch-scheduling problems)', 'Piecewise-linear cost minimisation', 'Economic models: choosing the cheapest tariff for each usage level', 'Computational geometry: lower envelopes', 'Kinetic data structures'],
    concepts: ['Lines y = m·x + c', 'Lower envelope', 'Monotone deque', 'Intersection test by cross-multiplication', 'Monotone query pointer', 'Amortised O(1) per line and query'],
    howItWorks: ['Sort the lines by decreasing slope (keep the lowest intercept for equal slopes).', 'Before pushing a new line, pop the back line while it is never below both its neighbours.', 'Sort the queries; advance the pointer while the next line gives a smaller value.', 'The line under the pointer is the minimum at x.'],
    complexity: {
      rows: [
        { label: 'Sorted slopes and queries', value: 'O(n + q)', note: 'After sorting; pointer only moves forward.' },
        { label: 'Arbitrary queries', value: 'O(log n) each', note: 'Binary search on the deque.' },
        { label: 'Direct evaluation', value: 'O(n · q)', note: 'The independent reference in the tests.' },
        { label: 'Space', value: 'O(n)', note: 'The deque.' },
      ],
      properties: ['Exact with integer arithmetic', 'Line operations ≤ 3n (checked by the complexity strip)'],
    },
    advantages: ['Quadratic DP becomes linear', 'Exact integer arithmetic', 'Short code'],
    limitations: ['Needs the transition in linear-in-x form', 'Needs monotone slopes (else Li Chao tree or dynamic hull)', 'Overflow care with large coefficients'],
    mistakes: [
      { mistake: 'Not advancing the query pointer.', fix: 'Move forward while the next line is at least as small at x.' },
      { mistake: 'Building the upper envelope when the DP needs a minimum.', fix: 'Minimum ↔ decreasing slopes; maximum ↔ increasing slopes.' },
      { mistake: 'Comparing intersections with floating point.', fix: 'Cross-multiply to keep everything in integers.' },
    ],
  },
  visual: {
    fields: [pairsField('lines', 'Lines (slope:intercept)', { minLength: 1, maxLength: 7, min: -9, max: 20, label: 'Lines' }, 'Up to 7 lines m:c meaning y = m·x + c'), listField('queries', 'Query x-values', { minLength: 1, maxLength: 7, min: -8, max: 8 })],
    defaults: { lines: CHT_LINES, queries: CHT_Q },
    presets: [
      { label: 'Five lines, five queries', input: { lines: CHT_LINES, queries: CHT_Q } },
      { label: 'A line that is never the minimum', input: { lines: [[2, 0], [0, 5], [-2, 0]], queries: [-3, 0, 3] } },
      { label: 'Parallel lines', input: { lines: [[1, 4], [1, 1], [-1, 3]], queries: [-2, 2] } },
    ],
    random: () => ({ lines: Array.from({ length: 5 }, () => [Math.floor(Math.random() * 9) - 4, Math.floor(Math.random() * 15) - 4]), queries: Array.from({ length: 4 }, () => Math.floor(Math.random() * 13) - 6) }),
    trace: ({ lines, queries }) => traceCht(lines, queries),
    View: PlaneView,
    legend: [{ mark: 'active', label: 'Line in the deque' }, { mark: 'found', label: 'Current line / answer' }, { mark: 'compare', label: 'Query x' }],
  },
  code: {
    pseudo: `sort lines by decreasing slope                        //@sort
for each line l:
  while the back line is useless given l: pop it
  push l                                              //@add
for each x in increasing order:
  advance the pointer while the next line is lower
  answer ← pointer line at x                          //@query
return the answers                                    //@done`,
    python: `def lower_envelope_minima(lines, queries):
    lines = sorted(lines, key=lambda l: (-l[0], l[1]))   #@sort
    hull = []

    def bad(l1, l2, l3):
        return (l3[1] - l1[1]) * (l1[0] - l2[0]) <= (l2[1] - l1[1]) * (l1[0] - l3[0])
    for l in lines:
        if hull and hull[-1][0] == l[0]:
            continue
        while len(hull) >= 2 and bad(hull[-2], hull[-1], l):
            hull.pop()
        hull.append(l)                                 #@add
    out, ptr = [], 0
    for x in sorted(queries):
        while ptr + 1 < len(hull) and hull[ptr + 1][0] * x + hull[ptr + 1][1] <= hull[ptr][0] * x + hull[ptr][1]:
            ptr += 1
        out.append(hull[ptr][0] * x + hull[ptr][1])    #@query
    return out                                         #@done


print(lower_envelope_minima([(3, -6), (1, 0), (-1, 4), (0, 1), (-2, 10)], [-2, 0, 1, 3, 5]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;
typedef pair<long long, long long> L;

bool bad(L a, L b, L c) { return (c.second - a.second) * (a.first - b.first) <= (b.second - a.second) * (a.first - c.first); }

int main() {
    vector<L> lines = {{3, -6}, {1, 0}, {-1, 4}, {0, 1}, {-2, 10}};
    vector<long long> qs = {-2, 0, 1, 3, 5};
    sort(lines.begin(), lines.end(), [](L a, L b) { return a.first != b.first ? a.first > b.first : a.second < b.second; });   //@sort
    vector<L> hull;
    for (L l : lines) {
        if (!hull.empty() && hull.back().first == l.first) continue;
        while (hull.size() >= 2 && bad(hull[hull.size() - 2], hull.back(), l)) hull.pop_back();
        hull.push_back(l);                                             //@add
    }
    sort(qs.begin(), qs.end());
    size_t ptr = 0;
    for (long long x : qs) {
        while (ptr + 1 < hull.size() && hull[ptr + 1].first * x + hull[ptr + 1].second <= hull[ptr].first * x + hull[ptr].second) ptr++;
        cout << hull[ptr].first * x + hull[ptr].second << " ";         //@query
    }
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class ConvexHullTrick {
    static boolean bad(long[] a, long[] b, long[] c) { return (c[1] - a[1]) * (a[0] - b[0]) <= (b[1] - a[1]) * (a[0] - c[0]); }

    public static void main(String[] args) {
        long[][] lines = {{3, -6}, {1, 0}, {-1, 4}, {0, 1}, {-2, 10}};
        long[] qs = {-2, 0, 1, 3, 5};
        Arrays.sort(lines, (a, b) -> a[0] != b[0] ? Long.compare(b[0], a[0]) : Long.compare(a[1], b[1]));   //@sort
        List<long[]> hull = new ArrayList<>();
        for (long[] l : lines) {
            if (!hull.isEmpty() && hull.get(hull.size() - 1)[0] == l[0]) continue;
            while (hull.size() >= 2 && bad(hull.get(hull.size() - 2), hull.get(hull.size() - 1), l)) hull.remove(hull.size() - 1);
            hull.add(l);                                                     //@add
        }
        Arrays.sort(qs);
        int ptr = 0; List<Long> out = new ArrayList<>();
        for (long x : qs) {
            while (ptr + 1 < hull.size() && hull.get(ptr + 1)[0] * x + hull.get(ptr + 1)[1] <= hull.get(ptr)[0] * x + hull.get(ptr)[1]) ptr++;
            out.add(hull.get(ptr)[0] * x + hull.get(ptr)[1]);                //@query
        }
        System.out.println(out);                                             //@done
    }
}`,
  },
  lineNotes: {
    sort: 'Decreasing slopes: further right, steeper-downward lines take over.',
    add: 'A middle line overtaken before it ever wins is gone for good.',
    query: 'Sorted queries: the best line only moves to the right along the deque.',
    done: 'Each line entered and left the deque at most once.',
  },
  predict: { misconceptions: chtMisconceptions },
  practice: (rng) => [
    { id: 'cht-mcq-1', type: 'mcq', prompt: 'A DP has dp[i] = min_j (m_j · x_i + c_j). What does each j correspond to?', options: ['A point', 'A line y = m_j·x + c_j', 'A segment tree node', 'A query'], answer: 1, explanation: 'The minimum over lines at x is the lower envelope evaluated at x.', hint: 'Linear in x.' },
    { id: 'cht-mcq-2', type: 'mcq', prompt: 'Why is the deque processing O(n + q) overall with sorted slopes and queries?', options: ['Each line is pushed and popped at most once and the pointer never moves back', 'Because the deque has at most 2 lines', 'Because of binary search', 'It is only O(n + q) on average'], answer: 0, explanation: 'Amortised analysis: every operation consumes a line or moves the pointer forward.', hint: 'Count pushes, pops and pointer moves.' },
    { id: 'cht-mcq-3', type: 'mcq', prompt: 'For the default lines (y = 3x − 6, y = x, y = −x + 4, y = 1, y = −2x + 10), what is the minimum at x = 3?', options: ['-4', '1', '3', '4'], answer: 1, explanation: 'At x = 3 the lines give 3, 3, 1, 1 and 4; the minimum is 1 (y = −x + 4 and y = 1 tie).', hint: 'Evaluate every line at x = 3.', check: () => traceCht(CHT_LINES, [3]).at(-1).vars.minima[0] === 1 && Math.min(...CHT_LINES.map(([m, c]) => m * 3 + c)) === 1 },
    traceState({
      id: 'cht-trace-1', trace: (i) => traceCht(i.lines, i.queries), input: { lines: [[2, -3], [0, 1], [-1, 5]], queries: [-1, 2, 4] }, rng,
      randomInput: (r) => ({ lines: Array.from({ length: 4 }, () => [randInt(r, -3, 3), randInt(r, -5, 8)]), queries: Array.from({ length: 3 }, () => randInt(r, -4, 4)) }),
      pick: (s) => s.at(-1), select: (s) => s.vars.minima,
      prompt: (i) => `Lines ${i.lines.map(([m, c]) => `y = ${m}x + ${c}`).join(', ')}. Type the minimum value at each x in ${[...i.queries].sort((a, b) => a - b).join(', ')} (in that order).`,
      explanation: (i) => `${traceCht(i.lines, i.queries).at(-1).vars.minima.join(', ')}.`,
      hint: 'Evaluate each line at x and take the smallest.',
    }),
    predictNext({
      id: 'cht-next-1', trace: (i) => traceCht(i.lines, i.queries), input: { lines: CHT_LINES, queries: CHT_Q }, rng,
      randomInput: (r) => ({ lines: Array.from({ length: 5 }, () => [randInt(r, -4, 4), randInt(r, -4, 10)]), queries: Array.from({ length: 4 }, () => randInt(r, -5, 5)) }),
      inputLabel: (i) => `lines ${i.lines.map(([m, c], k) => `${k}: y = ${m}x + ${c}`).join('; ')}`,
      pickIndex: after(['query'], 2),
      misconceptions: chtMisconceptions,
    }),
    { id: 'cht-err-1', type: 'find-error', prompt: 'This convex hull trick returns too-large values for later queries. Which line is wrong?', code: `for x in sorted(queries):
    if ptr + 1 < len(hull) and value(hull[ptr + 1], x) <= value(hull[ptr], x):
        ptr += 1
    out.append(value(hull[ptr], x))`, options: ['for x in sorted(queries):', 'if ptr + 1 < len(hull) ...  (if, not while)', 'ptr += 1', 'out.append(value(hull[ptr], x))'], answer: 1, explanation: 'Between two queries the best line may move several places; use while.', hint: 'How far can the pointer need to move?' },
  ],
};

// ── Line (segment) intersection ─────────────────────────────────────────────
const SEG_SAMPLE = [[0, 0], [6, 6], [0, 6], [6, 0], [7, 1], [9, 3], [3, 3], [5, -1], [8, 2], [10, 4]];
function segMisconceptions({ next, steps }) {
  if (next.line !== 'general' && next.line !== 'special') return [];
  const { o, result } = next.vars;
  const s = (v) => Math.sign(v);
  const oneTest = s(o[0]) * s(o[1]) < 0 ? 'cross' : 'none';   // tests only one segment against the other
  const zeroIsCross = o.some((v) => v === 0) && result === 'none' ? 'touch' : null;   // treats any zero cross product as contact
  const flip = result === 'cross' ? 'none' : result === 'none' ? 'cross' : null;
  const swap = (r) => (r && r !== result ? next.message.replace(/→ [^→]+\.$/, `→ ${VERDICT[r]}.`) : null);
  return realWording(steps, [swap(oneTest), swap(zeroIsCross), swap(flip)], next);
}
const validateSegs = ({ ends }) => (ends.length % 2 ? 'Give an even number of endpoints (two per segment).' : chunk(ends).some(([a, b]) => a[0] === b[0] && a[1] === b[1]) ? 'A segment needs two different endpoints.' : null);

export const lineIntersection = {
  topicId: 'geometry',
  subtopicId: 'line-intersection',
  title: 'Segment Intersection with Orientation Tests',
  summary: 'The sign of a cross product says whether three points turn left, turn right or are collinear; four such tests decide whether two segments intersect — exactly, with integers.',
  content: {
    introduction: `The **cross product** of vectors (b − a) and (c − a)

**cross(a, b, c) = (b.x − a.x)(c.y − a.y) − (b.y − a.y)(c.x − a.x)**

is positive if a → b → c turns **left** (counter-clockwise), negative if it turns **right**, and zero if the three points are **collinear**. It is the basic tool of computational geometry — exact with integer coordinates, no angles, no division.

Segments AB and CD **cross** exactly when C and D lie on **opposite sides** of line AB **and** A and B lie on opposite sides of line CD (all four cross products non-zero with opposite signs in each pair). The special cases come from zeros: an endpoint lying on the other segment means they **touch**, and four zeros with overlapping projections means they **overlap** collinearly. Only when needed do we compute the actual crossing point, with one division.

This lesson tests every pair of segments: n(n − 1)/2 pairs, four orientation tests each. The *Sweep Line* lesson shows how to avoid testing every pair.`,
    motivation: 'Orientation tests underlie convex hulls, polygon algorithms, robot motion planning and GIS. Getting the special cases right is what separates working geometry code from buggy code.',
    realWorld: ['Map overlays and road networks (GIS)', 'Collision detection for moving objects', 'Printed-circuit-board design rule checks', 'Computer graphics: clipping and ray casting', 'Robotics: does a path cross an obstacle?'],
    concepts: ['Cross product and its sign', 'Left turn, right turn, collinear', 'Opposite-sides test (both directions)', 'Special cases: touching and collinear overlap', 'Exact integer arithmetic', 'n(n − 1)/2 pair tests'],
    howItWorks: ['Compute o1 = cross(A, B, C), o2 = cross(A, B, D), o3 = cross(C, D, A), o4 = cross(C, D, B).', 'If o1, o2 have opposite signs and o3, o4 have opposite signs: they cross.', 'Else, if some o is 0 and that endpoint lies within the other segment’s bounding box: they touch (or overlap if all are 0).', 'Otherwise they do not intersect.'],
    complexity: {
      rows: [
        { label: 'One pair', value: 'O(1)', note: 'Four cross products.' },
        { label: 'All pairs', value: 'O(n²)', note: '4 · n(n − 1)/2 orientation tests (checked by the complexity strip).' },
        { label: 'Space', value: 'O(1) per pair', note: '' },
      ],
      properties: ['Exact with integers (tested against a parametric reference on 500 random cases)', 'Handles touching and collinear cases'],
    },
    advantages: ['Exact, robust and fast', 'No trigonometry or slopes (no division by zero)', 'Building block for most geometry algorithms'],
    limitations: ['Special cases must be handled explicitly', 'Coordinates must be small enough to avoid overflow', 'All-pairs testing is quadratic'],
    mistakes: [
      { mistake: 'Testing only whether C and D are on opposite sides of AB.', fix: 'Also test A and B against CD — otherwise CD may miss the segment AB and hit only its extension.' },
      { mistake: 'Using slopes y = mx + b.', fix: 'Vertical segments break slopes; cross products have no special cases there.' },
      { mistake: 'Treating any zero cross product as an intersection.', fix: 'A zero means collinear with the LINE; check the endpoint lies on the SEGMENT.' },
    ],
  },
  visual: {
    fields: [pairsField('ends', 'Segment endpoints (x:y, two per segment)', { minLength: 4, maxLength: 12, min: -10, max: 12, label: 'Endpoints' }, 'Pairs of endpoints: segment 0 = first two points, segment 1 = next two, …')],
    defaults: { ends: SEG_SAMPLE },
    presets: [
      { label: 'Crossing, touching, collinear and separate segments', input: { ends: SEG_SAMPLE } },
      { label: 'A segment that only touches the other’s line extension', input: { ends: [[0, 0], [4, 0], [6, -2], [6, 2], [2, -2], [2, 2]] } },
      { label: 'A vertical and a horizontal segment', input: { ends: [[3, -2], [3, 5], [0, 1], [6, 1], [0, 4], [2, 4]] } },
    ],
    random: () => { const e = []; for (let k = 0; k < 8; k++) e.push([Math.floor(Math.random() * 11), Math.floor(Math.random() * 11)]); return { ends: e.map((p, k) => (k % 2 && p[0] === e[k - 1][0] && p[1] === e[k - 1][1] ? [p[0] + 1, p[1]] : p)) }; },
    validate: validateSegs,
    trace: ({ ends }) => traceSegIntersect(chunk(ends)),
    View: PlaneView,
    legend: [{ mark: 'active', label: 'First segment of the pair' }, { mark: 'compare', label: 'Second segment' }, { mark: 'found', label: 'Intersects something / crossing point' }],
  },
  code: {
    pseudo: `cross(a, b, c) = (b−a) × (c−a)                         //@init
for each pair AB, CD:
  if signs of cross(A,B,C), cross(A,B,D) differ and signs of cross(C,D,A), cross(C,D,B) differ: they cross   //@general
  else check zero cross products and bounding boxes (touch / overlap / none)                               //@special
return the intersecting pairs                         //@done`,
    python: `def cross(o, a, b):
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])   #@init


def on_seg(p, q, r):
    return min(p[0], r[0]) <= q[0] <= max(p[0], r[0]) and min(p[1], r[1]) <= q[1] <= max(p[1], r[1])


def intersects(p1, p2, p3, p4):
    o = [cross(p1, p2, p3), cross(p1, p2, p4), cross(p3, p4, p1), cross(p3, p4, p2)]
    if o[0] * o[1] < 0 and o[2] * o[3] < 0:
        return True                                    #@general
    return (o[0] == 0 and on_seg(p1, p3, p2)) or (o[1] == 0 and on_seg(p1, p4, p2)) or \\
        (o[2] == 0 and on_seg(p3, p1, p4)) or (o[3] == 0 and on_seg(p3, p2, p4))   #@special


segs = [((0, 0), (6, 6)), ((0, 6), (6, 0)), ((7, 1), (9, 3)), ((3, 3), (5, -1)), ((8, 2), (10, 4))]
print([(i, j) for i in range(len(segs)) for j in range(i + 1, len(segs)) if intersects(*segs[i], *segs[j])])   #@done`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;
typedef pair<long long, long long> P;

long long cross(P o, P a, P b) { return (a.first - o.first) * (b.second - o.second) - (a.second - o.second) * (b.first - o.first); }   //@init
bool onSeg(P p, P q, P r) { return min(p.first, r.first) <= q.first && q.first <= max(p.first, r.first) && min(p.second, r.second) <= q.second && q.second <= max(p.second, r.second); }
bool intersects(P p1, P p2, P p3, P p4) {
    long long o1 = cross(p1, p2, p3), o2 = cross(p1, p2, p4), o3 = cross(p3, p4, p1), o4 = cross(p3, p4, p2);
    if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;   //@general
    return (o1 == 0 && onSeg(p1, p3, p2)) || (o2 == 0 && onSeg(p1, p4, p2)) || (o3 == 0 && onSeg(p3, p1, p4)) || (o4 == 0 && onSeg(p3, p2, p4));   //@special
}

int main() {
    vector<pair<P, P>> s = {{{0, 0}, {6, 6}}, {{0, 6}, {6, 0}}, {{7, 1}, {9, 3}}, {{3, 3}, {5, -1}}, {{8, 2}, {10, 4}}};
    for (size_t i = 0; i < s.size(); i++)
        for (size_t j = i + 1; j < s.size(); j++)
            if (intersects(s[i].first, s[i].second, s[j].first, s[j].second)) cout << "(" << i << ", " << j << ") ";
    cout << endl;                                                      //@done
}`,
    java: `public class SegmentIntersection {
    static long cross(long[] o, long[] a, long[] b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }   //@init
    static boolean onSeg(long[] p, long[] q, long[] r) { return Math.min(p[0], r[0]) <= q[0] && q[0] <= Math.max(p[0], r[0]) && Math.min(p[1], r[1]) <= q[1] && q[1] <= Math.max(p[1], r[1]); }
    static boolean intersects(long[] p1, long[] p2, long[] p3, long[] p4) {
        long o1 = cross(p1, p2, p3), o2 = cross(p1, p2, p4), o3 = cross(p3, p4, p1), o4 = cross(p3, p4, p2);
        if (Long.signum(o1) * Long.signum(o2) < 0 && Long.signum(o3) * Long.signum(o4) < 0) return true;   //@general
        return (o1 == 0 && onSeg(p1, p3, p2)) || (o2 == 0 && onSeg(p1, p4, p2)) || (o3 == 0 && onSeg(p3, p1, p4)) || (o4 == 0 && onSeg(p3, p2, p4));   //@special
    }

    public static void main(String[] args) {
        long[][][] s = {{{0, 0}, {6, 6}}, {{0, 6}, {6, 0}}, {{7, 1}, {9, 3}}, {{3, 3}, {5, -1}}, {{8, 2}, {10, 4}}};
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < s.length; i++)
            for (int j = i + 1; j < s.length; j++)
                if (intersects(s[i][0], s[i][1], s[j][0], s[j][1])) out.append("(").append(i).append(", ").append(j).append(") ");
        System.out.println(out.toString().trim());                         //@done
    }
}`,
  },
  lineNotes: {
    init: 'Positive: left turn. Negative: right turn. Zero: collinear.',
    general: 'Both segments straddle each other’s line: a proper crossing.',
    special: 'No straddling both ways: check whether an endpoint lies ON the other segment.',
    done: 'Every pair tested with four orientation tests.',
  },
  predict: { misconceptions: segMisconceptions },
  practice: (rng) => [
    { id: 'segx-mcq-1', type: 'mcq', prompt: 'cross(a, b, c) is negative. What does that mean?', options: ['a → b → c turns left', 'a → b → c turns right (clockwise)', 'The points are collinear', 'c lies on segment ab'], answer: 1, explanation: 'Positive = counter-clockwise, negative = clockwise, zero = collinear.', hint: 'The sign convention of the cross product.' },
    { id: 'segx-mcq-2', type: 'mcq', prompt: 'C and D are on opposite sides of line AB. Do segments AB and CD intersect?', options: ['Yes, always', 'Not necessarily: A and B must also be on opposite sides of line CD', 'Only if they are perpendicular', 'Never'], answer: 1, explanation: 'CD might cross the extension of AB beyond its endpoints.', hint: 'Test both segments.' },
    { id: 'segx-mcq-3', type: 'mcq', prompt: 'In the default example, how many pairs of segments intersect?', options: ['2', '3', '4', '5'], answer: 2, explanation: '0–1 cross at (3, 3); segment 3 starts at (3, 3), so it touches 0 and 1; segments 2 and 4 overlap on the line y = x − 6. Four pairs.', hint: 'Run the default example; touching and overlapping count.', check: () => traceSegIntersect(chunk(SEG_SAMPLE)).at(-1).vars.pairs.map((p) => p.join('-')).join() === '0-1,0-3,1-3,2-4' },
    traceState({
      id: 'segx-trace-1', trace: (i) => traceSegIntersect(chunk(i.ends)), input: { ends: [[0, 0], [4, 4], [0, 4], [4, 0], [5, 5], [8, 5]] }, rng,
      randomInput: (r) => ({ ends: Array.from({ length: 8 }, (_, k) => [randInt(r, 0, 8), randInt(r, 0, 8) + (k % 2)]) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.count],
      prompt: (i) => `Segments ${segText(chunk(i.ends))}. How many PAIRS of segments intersect (crossing, touching or overlapping)?`,
      explanation: (i) => { const v = traceSegIntersect(chunk(i.ends)).at(-1).vars; return `${v.count}: ${v.pairs.map(([a, b]) => `${a}–${b}`).join(', ') || 'none'}.`; },
      hint: 'Use the four orientation tests on each pair; remember touching counts.',
    }),
    predictNext({
      id: 'segx-next-1', trace: (i) => traceSegIntersect(chunk(i.ends)), input: { ends: SEG_SAMPLE }, rng,
      randomInput: (r) => ({ ends: Array.from({ length: 10 }, (_, k) => [randInt(r, 0, 8), randInt(r, 0, 8) + (k % 2)]) }),
      inputLabel: (i) => `segments ${segText(chunk(i.ends))}`,
      pickIndex: after(['general', 'special'], 1),
      misconceptions: segMisconceptions,
    }),
    { id: 'segx-err-1', type: 'find-error', prompt: 'This test says (0,0)–(4,0) and (6,−2)–(6,2) intersect. Which line is wrong?', code: `o1 = cross(A, B, C); o2 = cross(A, B, D)
o3 = cross(C, D, A); o4 = cross(C, D, B)
if o1 * o2 < 0:
    return True`, options: ['o1 = cross(A, B, C); o2 = cross(A, B, D)', 'o3 = cross(C, D, A); o4 = cross(C, D, B)', 'if o1 * o2 < 0:  (o3, o4 never checked)', 'return True'], answer: 2, explanation: 'CD crosses the LINE through AB at x = 6, beyond B. Require o3 · o4 < 0 as well.', hint: 'Both segments must straddle each other.' },
  ],
};
// ── Polygon area (shoelace) ─────────────────────────────────────────────────
const POLY_SAMPLE = [[1, 1], [7, 2], [8, 6], [4, 9], [0, 5]];
function shoeMisconceptions({ next, steps, input }) {
  if (next.line !== 'edge') return [];
  const { k, c, sum } = next.vars; const n = input.pts.length;
  const a = input.pts[k]; const b = input.pts[(k + 1) % n]; const prev = sum - c;
  const msg = (v) => `Edge ${k}→${(k + 1) % n}: ${a[0]}·${b[1]} − ${b[0]}·${a[1]} = ${v}. Running sum ${prev + v}.`;
  return realWording(steps, [msg(-c), msg(a[0] * b[1] + b[0] * a[1]), msg(a[0] * a[1] - b[0] * b[1])], next);   // reversed product order · plus instead of minus · same-vertex products
}
function simplePolygon(pts) {
  const n = pts.length; const edges = pts.map((p, i) => [p, pts[(i + 1) % n]]);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const adjacent = j === i + 1 || (i === 0 && j === n - 1);
    const r = classifySegments(...edges[i], ...edges[j]).result;
    if (!adjacent && r !== 'none') return false;
    if (adjacent && r === 'overlap') return false;
  }
  return true;
}
const randomPolygon = (r, n) => { for (;;) { const raw = distinctPts(r, n, 0, 9); const cx = raw.reduce((s2, p) => s2 + p[0], 0) / n; const cy = raw.reduce((s2, p) => s2 + p[1], 0) / n; const poly = raw.sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx)); if (poly.length === n && simplePolygon(poly) && Math.abs(poly.reduce((s2, p, i) => s2 + cross([0, 0], p, poly[(i + 1) % n]), 0)) > 0) return poly; } };

export const polygonArea = {
  topicId: 'geometry',
  subtopicId: 'polygon-area',
  title: 'Polygon Area (Shoelace Formula)',
  summary: 'Sum the cross products of consecutive vertices and halve: the exact area of any simple polygon in O(n), with the sign telling you the orientation.',
  content: {
    introduction: `For a simple polygon with vertices (x₀, y₀), …, (x_{n−1}, y_{n−1}) listed in order,

**Area = ½ · | Σ (x_i · y_{i+1} − x_{i+1} · y_i) |**, with the index wrapping around (vertex n is vertex 0).

Why it works: each term x_i·y_{i+1} − x_{i+1}·y_i is the cross product of the two vertex vectors — **twice the signed area of the triangle (origin, v_i, v_{i+1})**. Walking around the polygon, the triangles outside the polygon are counted once positively and once negatively and cancel; the polygon itself remains.

The sum before taking the absolute value is **twice the signed area**: positive when the vertices are listed **counter-clockwise**, negative when clockwise. With integer coordinates the sum is an integer, so the area is always a multiple of ½ — and Pick’s theorem (A = I + B/2 − 1) connects it to lattice points, which is how the tests check it independently.`,
    motivation: 'Polygon area is used everywhere in graphics, GIS and CAD, and the signed version tells you a polygon’s orientation — needed before many other geometry algorithms.',
    realWorld: ['Land and floor-plan area (GIS, architecture)', 'Computer graphics: back-face culling by orientation', 'CAD and computational fabrication', 'Centroids and moments of shapes', 'Checking whether a polygon is clockwise'],
    concepts: ['Cross product of vertex vectors', 'Signed triangle areas cancel', 'Wrap-around edge', 'Orientation from the sign', 'Pick’s theorem', 'O(n)'],
    howItWorks: ['sum ← 0.', 'For each edge (v_i, v_{i+1}), including the last back to v₀: sum += x_i·y_{i+1} − x_{i+1}·y_i.', 'Area = |sum| / 2; sum > 0 means counter-clockwise order.'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n)', note: 'One cross product per edge (checked by the complexity strip).' },
        { label: 'Space', value: 'O(1)', note: 'A running sum.' },
        { label: 'Precision', value: 'Exact', note: 'Integer coordinates give an integer sum.' },
      ],
      properties: ['Works for any simple polygon, convex or not', 'Self-intersecting polygons give a signed sum of the parts, not the area'],
    },
    advantages: ['Tiny, exact and linear', 'Gives orientation for free', 'No triangulation needed'],
    limitations: ['Vertices must be in order around the boundary', 'Self-intersecting polygons give misleading results', 'Large coordinates can overflow 32-bit integers'],
    mistakes: [
      { mistake: 'Forgetting the edge from the last vertex back to the first.', fix: 'Use index (i + 1) mod n.' },
      { mistake: 'Writing x_i·y_i − x_{i+1}·y_{i+1}.', fix: 'The products cross over: x_i with y_{i+1}, x_{i+1} with y_i.' },
      { mistake: 'Dropping the absolute value (or halving too early).', fix: 'Clockwise input gives a negative sum; take |sum| / 2 at the end.' },
    ],
  },
  visual: {
    fields: [pairsField('pts', 'Vertices in order (x:y)', { minLength: 3, maxLength: 10, min: -20, max: 20, label: 'Vertices', distinct: true }, '3 to 10 vertices around a simple polygon')],
    defaults: { pts: POLY_SAMPLE },
    presets: [
      { label: 'Pentagon (counter-clockwise)', input: { pts: POLY_SAMPLE } },
      { label: 'The same pentagon clockwise', input: { pts: [...POLY_SAMPLE].reverse() } },
      { label: 'Non-convex L shape', input: { pts: [[0, 0], [6, 0], [6, 2], [2, 2], [2, 6], [0, 6]] } },
      { label: 'Triangle', input: { pts: [[0, 0], [4, 0], [0, 3]] } },
    ],
    random: () => ({ pts: randomPolygon(Math.random, 6) }),
    validate: ({ pts }) => (!simplePolygon(pts) ? 'The edges cross each other: list the vertices in order around a simple polygon.' : null),
    trace: ({ pts }) => traceShoelace(pts),
    View: PlaneView,
    legend: [{ mark: 'found', label: 'Current edge endpoints' }],
  },
  code: {
    pseudo: `sum ← 0                                               //@init
for i ← 0 to n − 1:
  sum += x[i]·y[(i+1) mod n] − x[(i+1) mod n]·y[i]     //@edge
return |sum| / 2                                      //@done`,
    python: `def polygon_area(pts):
    total = 0                                          #@init
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        total += x1 * y2 - x2 * y1                     #@edge
    return total, f"{abs(total) / 2:.1f}"              #@done


print(polygon_area([(1, 1), (7, 2), (8, 6), (4, 9), (0, 5)]))`,
    cpp: `#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;

int main() {
    vector<pair<long long, long long>> pts = {{1, 1}, {7, 2}, {8, 6}, {4, 9}, {0, 5}};
    long long total = 0;                                               //@init
    int n = pts.size();
    for (int i = 0; i < n; i++) {
        auto [ax, ay] = pts[i];
        auto [bx, by] = pts[(i + 1) % n];
        total += ax * by - bx * ay;                                    //@edge
    }
    printf("%lld %.1f\\n", total, llabs(total) / 2.0);                  //@done
}`,
    java: `public class Shoelace {
    public static void main(String[] args) {
        long[][] pts = {{1, 1}, {7, 2}, {8, 6}, {4, 9}, {0, 5}};
        long total = 0;                                                      //@init
        int n = pts.length;
        for (int i = 0; i < n; i++) {
            long[] a = pts[i], b = pts[(i + 1) % n];
            total += a[0] * b[1] - b[0] * a[1];                              //@edge
        }
        System.out.println(total + " " + String.format("%.1f", Math.abs(total) / 2.0));   //@done
    }
}`,
  },
  lineNotes: {
    init: 'Twice the signed area starts at 0.',
    edge: 'Twice the signed area of the triangle (origin, v_i, v_{i+1}).',
    done: 'Halve the absolute value; the sign gives the orientation.',
  },
  predict: { misconceptions: shoeMisconceptions },
  practice: (rng) => [
    { id: 'shoe-mcq-1', type: 'mcq', prompt: 'The shoelace sum (before the absolute value) is negative. What does that tell you?', options: ['The polygon is not simple', 'The vertices are listed clockwise', 'The area is negative', 'A vertex is repeated'], answer: 1, explanation: 'Counter-clockwise order gives a positive sum, clockwise a negative one.', hint: 'The sign is the orientation.' },
    { id: 'shoe-mcq-2', type: 'mcq', prompt: 'Area of the default pentagon (1,1), (7,2), (8,6), (4,9), (0,5)?', options: ['35.5', '37.5', '39', '42'], answer: 3, explanation: 'The terms are −5, 26, 48, 20 and −5; the sum is 84, so the area is 84 / 2 = 42.', hint: 'Run the default example.', check: () => traceShoelace(POLY_SAMPLE).at(-1).vars.area === 42 },
    { id: 'shoe-mcq-3', type: 'mcq', prompt: 'Why can the area of a lattice polygon never be 7.25?', options: ['Areas are always integers', 'Twice the area is an integer sum of integer products', 'Because of Pick’s theorem only for convex polygons', 'It can be'], answer: 1, explanation: 'The shoelace sum is an integer, so the area is a multiple of ½.', hint: 'Look at what is summed.' },
    traceState({
      id: 'shoe-trace-1', trace: (i) => traceShoelace(i.pts), input: { pts: [[0, 0], [5, 0], [5, 3], [2, 5]] }, rng,
      randomInput: (r) => ({ pts: randomPolygon(r, randInt(r, 4, 5)) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.twice],
      prompt: (i) => `Polygon with vertices in order ${fmt(i.pts)}. Type the shoelace sum Σ (x_i·y_{i+1} − x_{i+1}·y_i), i.e. twice the SIGNED area.`,
      explanation: (i) => { const v = traceShoelace(i.pts).at(-1).vars; return `${v.twice}, so the area is ${v.area}.`; },
      hint: 'Include the edge from the last vertex back to the first; keep the sign.',
    }),
    predictNext({
      id: 'shoe-next-1', trace: (i) => traceShoelace(i.pts), input: { pts: POLY_SAMPLE }, rng,
      randomInput: (r) => ({ pts: randomPolygon(r, 6) }),
      inputLabel: (i) => `vertices ${fmt(i.pts)}`,
      pickIndex: after(['edge'], 1),
      misconceptions: shoeMisconceptions,
    }),
    { id: 'shoe-err-1', type: 'find-error', prompt: 'This area is wrong for every polygon. Which line is the bug?', code: `total = 0
for i in range(n - 1):
    total += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1]
area = abs(total) / 2`, options: ['total = 0', 'for i in range(n - 1):  (misses the closing edge)', 'the cross-product line', 'area = abs(total) / 2'], answer: 1, explanation: 'The edge from the last vertex back to the first is missing; loop over all n edges with (i + 1) % n.', hint: 'How many edges does an n-gon have?' },
  ],
};

// ── Convex hull ─────────────────────────────────────────────────────────────
const HULL_SAMPLE = [[0, 3], [2, 2], [1, 1], [2, 1], [3, 0], [0, 0], [3, 3], [1, 2]];
function hullMisconceptions({ next, steps }) {
  const { part } = next.vars;
  const pt = (i) => next.state.points[i];
  if (next.line === 'pop') {   // pushes without checking the turn
    const { i } = next.vars;
    return realWording(steps, [`${part}: push ${i} (${pt(i).x}, ${pt(i).y}).`], next);
  }
  if (next.line === 'push' && next.vars.turn) {   // computes the cross product with swapped arguments
    const [a, b, c] = next.vars.turn;
    return realWording(steps, [`${part}: ${a} → ${b} → ${next.vars.i} turns clockwise (cross ${-c} ≤ 0): ${b} cannot be on the hull. Pop it.`], next);
  }
  return [];
}

export const convexHull = {
  topicId: 'geometry',
  subtopicId: 'convex-hull',
  title: 'Convex Hull (Andrew’s Monotone Chain)',
  summary: 'Sort the points, then build the lower and upper hulls with a stack, popping every point that makes a non-left turn — O(n log n), exact with cross products.',
  content: {
    introduction: `The **convex hull** of a set of points is the smallest convex polygon containing them all — imagine a rubber band snapped around nails.

**Andrew’s monotone chain** algorithm:

1. sort the points by x (then y);
2. **lower hull:** go left to right, keeping a stack. Before pushing a point p, look at the last two stack points a, b: if a → b → p does **not** turn left (cross product ≤ 0), b is inside or on the hull — **pop** it, and repeat;
3. **upper hull:** the same from right to left;
4. join the two chains (dropping the duplicated end points).

Every point is pushed and popped at most once per chain, so after the O(n log n) sort the scan is **O(n)**. Using "≤ 0" removes collinear points on the boundary; "< 0" would keep them.`,
    motivation: 'Convex hulls are a gateway to computational geometry: they give the diameter of a point set, collision shapes, bounding regions, and are a building block in the convex hull trick and many other algorithms.',
    realWorld: ['Collision detection and bounding shapes in games and physics engines', 'Image processing: shape analysis', 'GIS: the region covered by observations', 'Farthest pair (rotating calipers)', 'Pattern recognition and robotics'],
    concepts: ['Convexity', 'Orientation (cross product) tests', 'Monotone chains', 'Stack-based scan', 'Collinear points (≤ vs <)', 'O(n log n)'],
    howItWorks: ['Sort the points; remove duplicates.', 'Lower hull: for each point, pop while the last two stack points and it make a non-left turn; push it.', 'Upper hull: the same in reverse order.', 'Concatenate lower and upper, dropping their last points (shared with the other chain).'],
    complexity: {
      rows: [
        { label: 'Time', value: 'O(n log n)', note: 'The sort; the scan is O(n).' },
        { label: 'Cross products', value: '≤ 4n', note: 'Each point is pushed and popped at most once per chain (checked by the complexity strip).' },
        { label: 'Space', value: 'O(n)', note: 'The stack.' },
      ],
      properties: ['Exact with integers', 'Output in counter-clockwise order', 'Equivalent to the brute-force set of extreme points (tested)'],
    },
    advantages: ['Simple and robust (no angle sorting)', 'Optimal O(n log n)', 'Handles collinear points cleanly'],
    limitations: ['Needs the whole point set in advance', 'Output-sensitive algorithms can win when the hull is tiny', 'Higher dimensions need different algorithms'],
    mistakes: [
      { mistake: 'Swapping the arguments of the cross product.', fix: 'cross(a, b, p) > 0 means a left turn; swapped arguments flip the sign and keep the wrong points.' },
      { mistake: 'Building only the lower hull.', fix: 'The upper hull needs a second pass from right to left.' },
      { mistake: 'Popping only once.', fix: 'Keep popping while the turn is not a left turn.' },
    ],
  },
  visual: {
    fields: [pairsField('pts', 'Points (x:y)', { minLength: 3, maxLength: 12, min: -20, max: 20, label: 'Points', distinct: true }, '3 to 12 distinct points')],
    defaults: { pts: HULL_SAMPLE },
    presets: [
      { label: 'Square with inner points', input: { pts: HULL_SAMPLE } },
      { label: 'Collinear points on the boundary', input: { pts: [[0, 0], [2, 0], [4, 0], [4, 4], [0, 4], [2, 2]] } },
      { label: 'All points on the hull (circle-like)', input: { pts: [[3, 0], [5, 1], [6, 3], [5, 5], [3, 6], [1, 5], [0, 3], [1, 1]] } },
    ],
    random: () => ({ pts: distinctPts(Math.random, 9, 0, 9) }),
    validate: ({ pts }) => (pts.every((p) => cross(pts[0], pts[1], p) === 0) ? 'All points are collinear: give at least three that form a triangle.' : null),
    trace: ({ pts }) => traceConvexHull(pts),
    View: PlaneView,
    legend: [{ mark: 'active', label: 'Point being added' }, { mark: 'compare', label: 'Popped' }, { mark: 'found', label: 'On the current chain' }],
  },
  code: {
    pseudo: `sort points by (x, y)                                  //@sort
for each point p (left→right, then right→left):
  while |chain| ≥ 2 and cross(chain[−2], chain[−1], p) ≤ 0: pop   //@pop
  push p                                              //@push
return lower + upper without the repeated ends        //@done`,
    python: `def cross(o, a, b):
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])


def convex_hull(points):
    pts = sorted(set(points))                          #@sort

    def chain(seq):
        st = []
        for p in seq:
            while len(st) >= 2 and cross(st[-2], st[-1], p) <= 0:
                st.pop()                               #@pop
            st.append(p)                               #@push
        return st
    lower, upper = chain(pts), chain(reversed(pts))
    return lower[:-1] + upper[:-1]                     #@done


print(convex_hull([(0, 3), (2, 2), (1, 1), (2, 1), (3, 0), (0, 0), (3, 3), (1, 2)]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;
typedef pair<long long, long long> P;

long long cross(P o, P a, P b) { return (a.first - o.first) * (b.second - o.second) - (a.second - o.second) * (b.first - o.first); }

int main() {
    vector<P> pts = {{0, 3}, {2, 2}, {1, 1}, {2, 1}, {3, 0}, {0, 0}, {3, 3}, {1, 2}};
    sort(pts.begin(), pts.end());
    pts.erase(unique(pts.begin(), pts.end()), pts.end());              //@sort
    vector<P> hull;
    for (int pass = 0; pass < 2; pass++) {
        size_t start = hull.size();
        for (P p : pts) {
            while (hull.size() >= start + 2 && cross(hull[hull.size() - 2], hull.back(), p) <= 0) hull.pop_back();   //@pop
            hull.push_back(p);                                         //@push
        }
        hull.pop_back();
        reverse(pts.begin(), pts.end());
    }
    for (P p : hull) cout << "(" << p.first << ", " << p.second << ") ";
    cout << endl;                                                      //@done
}`,
    java: `import java.util.*;

public class ConvexHull {
    static long cross(long[] o, long[] a, long[] b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }

    public static void main(String[] args) {
        long[][] pts = {{0, 3}, {2, 2}, {1, 1}, {2, 1}, {3, 0}, {0, 0}, {3, 3}, {1, 2}};
        Arrays.sort(pts, Comparator.<long[]>comparingLong(p -> p[0]).thenComparingLong(p -> p[1]));   //@sort
        List<long[]> hull = new ArrayList<>();
        for (int pass = 0; pass < 2; pass++) {
            int start = hull.size();
            for (int k = 0; k < pts.length; k++) {
                long[] p = pts[pass == 0 ? k : pts.length - 1 - k];
                while (hull.size() >= start + 2 && cross(hull.get(hull.size() - 2), hull.get(hull.size() - 1), p) <= 0) hull.remove(hull.size() - 1);   //@pop
                hull.add(p);                                                 //@push
            }
            hull.remove(hull.size() - 1);
        }
        StringBuilder out = new StringBuilder();
        for (long[] p : hull) out.append("(").append(p[0]).append(", ").append(p[1]).append(") ");
        System.out.println(out.toString().trim());                         //@done
    }
}`,
  },
  lineNotes: {
    sort: 'Left-to-right order makes the hull two monotone chains.',
    pop: 'A non-left turn means the middle point is inside (or on) the hull.',
    push: 'The chain turns left at every point it keeps.',
    done: 'Lower and upper chains together, counter-clockwise.',
  },
  predict: { misconceptions: hullMisconceptions },
  practice: (rng) => [
    { id: 'hull-mcq-1', type: 'mcq', prompt: 'Building the lower hull left to right, when is the last stack point popped?', options: ['When the new point is higher', 'When the last two stack points and the new point do not make a left turn', 'When the stack has more than 3 points', 'Never'], answer: 1, explanation: 'cross ≤ 0: the middle point is not a corner of the hull.', hint: 'Orientation test.' },
    { id: 'hull-mcq-2', type: 'mcq', prompt: 'How many vertices does the hull of the default points have?', options: ['3', '4', '5', '8'], answer: 1, explanation: 'The corners (0,0), (3,0), (3,3), (0,3); the other points are inside.', hint: 'Run the default example.', check: () => traceConvexHull(HULL_SAMPLE).at(-1).vars.hull.length === 4 },
    { id: 'hull-mcq-3', type: 'mcq', prompt: 'Why is the scan after sorting only O(n)?', options: ['Every point is pushed and popped at most once per chain', 'The hull has O(1) vertices', 'Because of binary search', 'It is O(n log n)'], answer: 0, explanation: 'Amortised: each pop removes a point that never returns.', hint: 'Count pushes and pops.' },
    traceState({
      id: 'hull-trace-1', trace: (i) => traceConvexHull(i.pts), input: { pts: [[0, 0], [4, 0], [2, 1], [4, 4], [1, 3], [0, 4]] }, rng,
      randomInput: (r) => ({ pts: distinctPts(r, randInt(r, 6, 8), 0, 6) }),
      pick: (s) => s.at(-1), select: (s) => [s.vars.hull.length],
      prompt: (i) => `Points ${fmt(i.pts)}. How many vertices does the convex hull have (collinear boundary points do not count as vertices)?`,
      explanation: (i) => { const h = traceConvexHull(i.pts).at(-1).vars.hull; return `${h.length}: ${fmt(h)}.`; },
      hint: 'Imagine a rubber band; count only the corners.',
    }),
    predictNext({
      id: 'hull-next-1', trace: (i) => traceConvexHull(i.pts), input: { pts: HULL_SAMPLE }, rng,
      randomInput: (r) => ({ pts: distinctPts(r, 8, 0, 8) }),
      inputLabel: (i) => `points ${fmt(i.pts)} (labels follow the sorted order)`,
      pickIndex: after(['pop', 'push'], 3),
      misconceptions: hullMisconceptions,
    }),
    { id: 'hull-err-1', type: 'find-error', prompt: 'This hull keeps interior points. Which line is wrong?', code: `for p in pts:
    if len(st) >= 2 and cross(st[-2], st[-1], p) <= 0:
        st.pop()
    st.append(p)`, options: ['for p in pts:', 'if len(st) >= 2 ...  (if instead of while)', 'st.pop()', 'st.append(p)'], answer: 1, explanation: 'Several points may need to be popped for one new point; use while.', hint: 'Can one new point invalidate more than one stack point?' },
  ],
};

// ── Sweep line ──────────────────────────────────────────────────────────────
const SWEEP_SAMPLE = [[1, 2], [8, 2], [3, 0], [3, 5], [2, 4], [6, 4], [5, 1], [5, 6], [7, 3], [7, 7], [4, 6], [9, 6]];
function sweepMisconceptions({ next, steps }) {
  if (next.line !== 'vertical') return [];
  const { y1, y2, active, before } = next.vars;
  const msg = (ys) => next.message.replace(/\[[^\]]*\] → total \d+\.$/, `[${[...ys].sort((a, b) => a - b).join(', ')}] → total ${before + ys.length}.`);
  return realWording(steps, [msg(active), msg(active.filter((y) => y > y1 && y < y2))], next);   // ignores the y-range · excludes the endpoints
}
const validateAxis = ({ ends }) => validateSegs({ ends }) ?? (chunk(ends).some(([a, b]) => a[0] !== b[0] && a[1] !== b[1]) ? 'Every segment must be horizontal or vertical.' : null);

export const sweepLine = {
  topicId: 'geometry',
  subtopicId: 'sweep-line',
  title: 'Sweep Line (Horizontal–Vertical Segment Intersections)',
  summary: 'Move a vertical line left to right through sorted events, keeping the horizontal segments it currently cuts; each vertical segment only checks those — O((n + k) log n) instead of all pairs.',
  content: {
    introduction: `Many geometry problems become one-dimensional if you **sweep** a line across the plane and only react at **events** — places where something changes.

Problem: given horizontal and vertical segments, count their intersections. Testing every pair (see *Segment Intersection*) is O(n²).

**Sweep line:**

- events are the left ends of horizontals (**start**), the x of each vertical (**query**) and the right ends of horizontals (**end**), sorted by x — at equal x, starts before queries before ends, so touching endpoints count;
- the **active set** holds the y-values of horizontals currently crossing the sweep line;
- at a vertical segment from y₁ to y₂, every active horizontal with y₁ ≤ y ≤ y₂ intersects it.

With a balanced search tree (or a Fenwick tree over compressed y) for the active set, each event costs O(log n) plus the number of intersections reported: **O((n + k) log n)** — or O(n log n) to just count them.`,
    motivation: 'The sweep-line paradigm turns 2-D problems into a sequence of 1-D updates. It powers segment-intersection reporting (Bentley–Ottmann), rectangle union area, closest pair and Voronoi diagrams.',
    realWorld: ['VLSI chip design: wire crossings in Manhattan layouts', 'GIS map overlay', 'Rectangle union area and overlap detection', 'Scheduling: intervals active at a time (1-D sweep)', 'Computer graphics: scan-line rendering'],
    concepts: ['Events sorted by x', 'Active set (status structure)', 'Tie-breaking order of events', 'Range query on the active set', 'Output-sensitive complexity O((n + k) log n)', 'Reducing 2-D to 1-D'],
    howItWorks: ['Create start/end events for horizontals and one event per vertical.', 'Sort by x; at equal x: starts, then verticals, then ends.', 'Start: insert y. End: remove y. Vertical: count active y-values within [y₁, y₂].', 'The sum of the counts is the number of intersections.'],
    complexity: {
      rows: [
        { label: 'With a balanced tree', value: 'O((n + k) log n)', note: 'k = intersections reported.' },
        { label: 'Counting only (Fenwick)', value: 'O(n log n)', note: '' },
        { label: 'This visualisation', value: 'O(n · active)', note: 'A plain list as the active set, for readability.' },
        { label: 'All pairs', value: 'O(n²)', note: 'The independent reference in the tests.' },
      ],
      properties: ['Events processed = 2·(horizontals) + (verticals) (checked by the complexity strip)', 'Endpoints count as intersections'],
    },
    advantages: ['Much faster than all pairs when intersections are few', 'General paradigm for many geometry problems', 'Simple for axis-parallel segments'],
    limitations: ['Event order and ties need care', 'General (slanted) segments need Bentley–Ottmann with a more complex status structure', 'Worst case k = Θ(n²) intersections'],
    mistakes: [
      { mistake: 'Counting every active horizontal at a vertical.', fix: 'Only those with y between the vertical’s two ends.' },
      { mistake: 'Processing ends before verticals at the same x.', fix: 'Then a vertical through a horizontal’s endpoint is missed; order start → vertical → end.' },
      { mistake: 'Using strict inequalities for the y-range.', fix: 'Touching at an endpoint is an intersection: use y₁ ≤ y ≤ y₂.' },
    ],
  },
  visual: {
    fields: [pairsField('ends', 'Segment endpoints (x:y, two per segment)', { minLength: 4, maxLength: 14, min: 0, max: 15, label: 'Endpoints' }, 'Horizontal or vertical segments, two endpoints each')],
    defaults: { ends: SWEEP_SAMPLE },
    presets: [
      { label: 'Three horizontals, three verticals', input: { ends: SWEEP_SAMPLE } },
      { label: 'Touching at endpoints', input: { ends: [[0, 0], [4, 0], [4, 0], [4, 3], [0, 3], [4, 3]] } },
      { label: 'No intersections', input: { ends: [[0, 0], [3, 0], [5, 1], [5, 4], [0, 5], [3, 5]] } },
    ],
    random: () => { const e = []; for (let k = 0; k < 6; k++) { const a = Math.floor(Math.random() * 9); const b = a + 1 + Math.floor(Math.random() * 5); const c = Math.floor(Math.random() * 10); if (k % 2) e.push([c, a], [c, b]); else e.push([a, c], [b, c]); } return { ends: e }; },
    validate: validateAxis,
    trace: ({ ends }) => traceSweep(chunk(ends)),
    View: PlaneView,
    legend: [{ mark: 'active', label: 'Active horizontal' }, { mark: 'found', label: 'Segment of the current event' }, { mark: 'compare', label: 'Sweep line' }],
  },
  code: {
    pseudo: `events ← starts, verticals, ends sorted by (x, type)   //@init
for each event in order:
  start: insert y into active                         //@start
  end: remove y from active                           //@end
  vertical (y1, y2): count += |{y ∈ active : y1 ≤ y ≤ y2}|   //@vertical
return count                                          //@done`,
    python: `from bisect import bisect_left, bisect_right, insort


def count_intersections(segments):
    events = []
    for (x1, y1), (x2, y2) in segments:
        if y1 == y2:
            events += [(min(x1, x2), 0, y1, 0), (max(x1, x2), 2, y1, 0)]
        else:
            events.append((x1, 1, min(y1, y2), max(y1, y2)))
    events.sort()                                      #@init
    active, count = [], 0
    for x, kind, a, b in events:
        if kind == 0:
            insort(active, a)                          #@start
        elif kind == 2:
            active.pop(bisect_left(active, a))         #@end
        else:
            count += bisect_right(active, b) - bisect_left(active, a)   #@vertical
    return count                                       #@done


print(count_intersections([((1, 2), (8, 2)), ((3, 0), (3, 5)), ((2, 4), (6, 4)), ((5, 1), (5, 6)), ((7, 3), (7, 7)), ((4, 6), (9, 6))]))`,
    cpp: `#include <algorithm>
#include <iostream>
#include <set>
#include <tuple>
#include <vector>
using namespace std;

int main() {
    vector<pair<pair<int, int>, pair<int, int>>> segs = {{{1, 2}, {8, 2}}, {{3, 0}, {3, 5}}, {{2, 4}, {6, 4}}, {{5, 1}, {5, 6}}, {{7, 3}, {7, 7}}, {{4, 6}, {9, 6}}};
    vector<tuple<int, int, int, int>> events;
    for (auto& [p, q] : segs) {
        if (p.second == q.second) { events.push_back({min(p.first, q.first), 0, p.second, 0}); events.push_back({max(p.first, q.first), 2, p.second, 0}); }
        else events.push_back({p.first, 1, min(p.second, q.second), max(p.second, q.second)});
    }
    sort(events.begin(), events.end());                                //@init
    multiset<int> active; long long count = 0;
    for (auto [x, kind, a, b] : events) {
        if (kind == 0) active.insert(a);                               //@start
        else if (kind == 2) active.erase(active.find(a));              //@end
        else count += distance(active.lower_bound(a), active.upper_bound(b));   //@vertical
    }
    cout << count << endl;                                             //@done
}`,
    java: `import java.util.*;

public class SweepLine {
    public static void main(String[] args) {
        int[][][] segs = {{{1, 2}, {8, 2}}, {{3, 0}, {3, 5}}, {{2, 4}, {6, 4}}, {{5, 1}, {5, 6}}, {{7, 3}, {7, 7}}, {{4, 6}, {9, 6}}};
        List<int[]> events = new ArrayList<>();
        for (int[][] s : segs) {
            if (s[0][1] == s[1][1]) { events.add(new int[] {Math.min(s[0][0], s[1][0]), 0, s[0][1], 0}); events.add(new int[] {Math.max(s[0][0], s[1][0]), 2, s[0][1], 0}); }
            else events.add(new int[] {s[0][0], 1, Math.min(s[0][1], s[1][1]), Math.max(s[0][1], s[1][1])});
        }
        events.sort((a, b) -> a[0] != b[0] ? a[0] - b[0] : a[1] - b[1]);     //@init
        TreeMap<Integer, Integer> active = new TreeMap<>(); long count = 0;
        for (int[] e : events) {
            if (e[1] == 0) active.merge(e[2], 1, Integer::sum);              //@start
            else if (e[1] == 2) { if (active.merge(e[2], -1, Integer::sum) == 0) active.remove(e[2]); }   //@end
            else for (int c : active.subMap(e[2], true, e[3], true).values()) count += c;   //@vertical
        }
        System.out.println(count);                                           //@done
    }
}`,
  },
  lineNotes: {
    init: 'Sorting the events is the O(n log n) part.',
    start: 'The horizontal now crosses the sweep line.',
    end: 'The horizontal no longer crosses the sweep line.',
    vertical: 'A range query on the active y-values.',
    done: 'Every intersection was found at its vertical segment.',
  },
  predict: { misconceptions: sweepMisconceptions },
  practice: (rng) => [
    { id: 'sweep-mcq-1', type: 'mcq', prompt: 'What does the active set contain when the sweep line is at x?', options: ['All segments seen so far', 'The y-values of horizontal segments that cross the vertical line at x', 'The vertical segments to the right', 'The intersections found so far'], answer: 1, explanation: 'Starts insert, ends remove: exactly the horizontals spanning x.', hint: 'What does the sweep line cut?' },
    { id: 'sweep-mcq-2', type: 'mcq', prompt: 'At the same x, why process horizontal starts before verticals before horizontal ends?', options: ['For speed only', 'So segments touching at endpoints are counted', 'Ends must come first to free memory', 'The order does not matter'], answer: 1, explanation: 'A vertical through a horizontal’s endpoint must still see it in the active set.', hint: 'Think about a vertical at a horizontal’s right end.' },
    { id: 'sweep-mcq-3', type: 'mcq', prompt: 'How many intersections in the default example?', options: ['4', '5', '6', '7'], answer: 2, explanation: 'x = 3 meets y = 2 and y = 4; x = 5 meets 2, 4 and 6; x = 7 meets only y = 6 (y = 2 is below its range and y = 4 ends at x = 6). Total 6.', hint: 'Run the default example.', check: () => traceSweep(chunk(SWEEP_SAMPLE)).at(-1).vars.count === 6 },
    traceState({
      id: 'sweep-trace-1', trace: (i) => traceSweep(chunk(i.ends)), input: { ends: [[0, 1], [6, 1], [2, 0], [2, 4], [1, 3], [5, 3], [4, 2], [4, 6]] }, rng,
      randomInput: (r) => { const e = []; for (let k = 0; k < 6; k++) { const a = randInt(r, 0, 6); const b = a + randInt(r, 1, 4); const c = randInt(r, 0, 8); if (k % 2) e.push([c, a], [c, b]); else e.push([a, c], [b, c]); } return { ends: e }; },
      pick: (s) => s.at(-1), select: (s) => [s.vars.count],
      prompt: (i) => `Axis-parallel segments ${segText(chunk(i.ends))}. How many horizontal–vertical intersections are there (touching counts)?`,
      explanation: (i) => `${traceSweep(chunk(i.ends)).at(-1).vars.count}.`,
      hint: 'For each vertical, count the horizontals whose x-range contains it and whose y is within its range.',
    }),
    predictNext({
      id: 'sweep-next-1', trace: (i) => traceSweep(chunk(i.ends)), input: { ends: SWEEP_SAMPLE }, rng,
      randomInput: (r) => { const e = []; for (let k = 0; k < 7; k++) { const a = randInt(r, 0, 5); const b = a + randInt(r, 2, 6); const c = randInt(r, 1, 8); if (k % 2) e.push([c, a], [c, b]); else e.push([a, c], [b, c]); } return { ends: e }; },
      inputLabel: (i) => `segments ${segText(chunk(i.ends))}`,
      pickIndex: after(['vertical'], 2),
      misconceptions: sweepMisconceptions,
    }),
    { id: 'sweep-err-1', type: 'find-error', prompt: 'This sweep misses intersections at the right ends of horizontals. Which line is wrong?', code: `# kinds: 0 = start, 1 = vertical, 2 = end
events.sort(key=lambda e: (e.x, -e.kind))
for e in events:
    handle(e)`, options: ['the kinds comment', 'events.sort(key=lambda e: (e.x, -e.kind))  (ends first)', 'for e in events:', 'handle(e)'], answer: 1, explanation: 'Sorting by −kind processes ends before verticals at the same x; sort by (x, kind).', hint: 'Order at equal x.' },
  ],
};

export default [closestPair, digitDp, convexHullTrick, lineIntersection, polygonArea, convexHull, sweepLine];
