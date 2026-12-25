import { createTrace } from '../engine/trace';

/* DP state: { table: (number|null)[][], rowLabels, colLabels, marks: {"r,c": mark}, lists?: [{label, items}], caption? } */

const cell = (r, c) => `${r},${c}`;

export function traceFibonacci(n, method) {
  const t = createTrace(method === 'memo' ? { calls: 0, 'cache hits': 0 } : { additions: 0 });
  const table = [Array(n + 1).fill(null)];
  const colLabels = Array.from({ length: n + 1 }, (_, i) => `${i}`);
  const st = (marks = {}, lists) => ({ table: [[...table[0]]], rowLabels: [method === 'memo' ? 'memo' : 'dp'], colLabels, marks, lists });

  if (method === 'tab') {
    if (n < 2) {
      table[0][n] = n;
      t.step({ line: 'base', message: `n = ${n} < 2, so F(${n}) = ${n} directly.`, vars: { n, result: n }, state: st({ [cell(0, n)]: 'found' }) });
      return t.steps;
    }
    table[0][0] = 0;
    table[0][1] = 1;
    t.step({ line: 'init', message: 'Bottom-up: create dp[0..n] and fill the base cases dp[0] = 0, dp[1] = 1.', vars: { n }, state: st({ [cell(0, 0)]: 'found', [cell(0, 1)]: 'found' }) });
    for (let i = 2; i <= n; i++) {
      table[0][i] = table[0][i - 1] + table[0][i - 2];
      t.count('additions');
      t.step({ line: 'fill', message: `dp[${i}] = dp[${i - 1}] + dp[${i - 2}] = ${table[0][i - 1]} + ${table[0][i - 2]} = ${table[0][i]}. Each value is computed exactly once.`, vars: { i, 'dp[i-1]': table[0][i - 1], 'dp[i-2]': table[0][i - 2], 'dp[i]': table[0][i] }, state: st({ [cell(0, i - 1)]: 'compare', [cell(0, i - 2)]: 'compare', [cell(0, i)]: 'found' }) });
    }
    t.step({ line: 'done', message: `F(${n}) = ${table[0][n]} after ${n - 1} additions: O(n) time.`, vars: { n, result: table[0][n] }, state: st({ [cell(0, n)]: 'found' }) });
    return t.steps;
  }

  // Top-down with memoisation
  const stack = [];
  const lists = () => [{ label: 'Call stack (bottom → top)', items: stack.map((k) => `fib(${k})`) }];
  const fib = (k) => {
    t.count('calls');
    stack.push(k);
    if (table[0][k] !== null) {
      t.count('cache hits');
      t.step({ line: 'm-hit', message: `fib(${k}): already in memo (${table[0][k]}) — return it immediately, no recursion.`, vars: { k, 'memo[k]': table[0][k] }, state: st({ [cell(0, k)]: 'current' }, lists()) });
      stack.pop();
      return table[0][k];
    }
    if (k < 2) {
      table[0][k] = k;
      t.step({ line: 'm-base', message: `fib(${k}) is a base case: ${k}. Store it in memo.`, vars: { k }, state: st({ [cell(0, k)]: 'found' }, lists()) });
      stack.pop();
      return k;
    }
    t.step({ line: 'm-hit', message: `fib(${k}) is not in memo yet — compute fib(${k - 1}) + fib(${k - 2}).`, vars: { k }, state: st({ [cell(0, k)]: 'active' }, lists()) });
    const a = fib(k - 1);
    const b = fib(k - 2);
    table[0][k] = a + b;
    t.step({ line: 'm-store', message: `fib(${k}) = ${a} + ${b} = ${table[0][k]}. Save it in memo so it is never recomputed.`, vars: { k, 'fib(k-1)': a, 'fib(k-2)': b }, state: st({ [cell(0, k)]: 'found', [cell(0, k - 1)]: 'compare', [cell(0, k - 2)]: 'compare' }, lists()) });
    stack.pop();
    return table[0][k];
  };
  t.step({ line: null, message: `Top-down: call fib(${n}). Without memoisation this would make ${naiveCalls(n)} calls; watch how the memo table prevents repeated work.`, vars: { n }, state: st({}, lists()) });
  const result = fib(n);
  t.step({ line: 'm-store', message: `F(${n}) = ${result} using ${t.counters.calls} calls (${t.counters['cache hits']} answered from the memo).`, vars: { n, result }, state: st({ [cell(0, n)]: 'found' }, lists()) });
  return t.steps;
}

/** Number of calls the naive (non-memoised) recursion makes: C(n) = 1 + C(n-1) + C(n-2). */
export function naiveCalls(n) {
  const c = [1, 1];
  for (let i = 2; i <= n; i++) c[i] = 1 + c[i - 1] + c[i - 2];
  return c[n];
}

export function traceKnapsack(weights, values, W) {
  const n = weights.length;
  const t = createTrace({ 'cells filled': 0 });
  const dp = Array.from({ length: n + 1 }, () => Array(W + 1).fill(null));
  const rowLabels = ['—', ...weights.map((w, i) => `#${i + 1} (w${w},v${values[i]})`)];
  const colLabels = Array.from({ length: W + 1 }, (_, w) => `${w}`);
  const st = (marks = {}, lists) => ({ table: dp, rowLabels, colLabels, marks, lists, caption: 'Rows: items considered so far · Columns: capacity w · Cell: best value' });
  for (let w = 0; w <= W; w++) dp[0][w] = 0;
  t.step({ line: 'init', message: `Row 0 (no items) is all 0. dp[i][w] = best value using the first i items with capacity w.`, vars: { n, W }, state: st(Object.fromEntries(Array.from({ length: W + 1 }, (_, w) => [cell(0, w), 'found']))) });
  for (let i = 1; i <= n; i++) {
    const wi = weights[i - 1];
    const vi = values[i - 1];
    for (let w = 0; w <= W; w++) {
      const skip = dp[i - 1][w];
      t.count('cells filled');
      if (wi > w) {
        dp[i][w] = skip;
        t.step({ line: 'skip', message: `Item ${i} (weight ${wi}) does not fit in capacity ${w}: copy the value from above, dp[${i}][${w}] = ${skip}.`, vars: { i, w, weight: wi, value: vi, skip }, state: st({ [cell(i - 1, w)]: 'compare', [cell(i, w)]: 'active' }) });
      } else {
        const take = dp[i - 1][w - wi] + vi;
        dp[i][w] = Math.max(skip, take);
        t.step({ line: 'take', message: `Item ${i} fits. Skip it → ${skip}; take it → dp[${i - 1}][${w - wi}] + ${vi} = ${take}. Best: ${dp[i][w]}${take > skip ? ' (take)' : ' (skip)'}.`, vars: { i, w, weight: wi, value: vi, skip, take }, state: st({ [cell(i - 1, w)]: 'compare', [cell(i - 1, w - wi)]: 'compare', [cell(i, w)]: 'active' }) });
      }
    }
  }
  // Traceback
  const chosen = [];
  let w = W;
  const path = {};
  for (let i = n; i >= 1; i--) {
    path[cell(i, w)] = 'path';
    if (dp[i][w] !== dp[i - 1][w]) {
      chosen.unshift(i);
      t.step({ line: 'traceback', message: `dp[${i}][${w}] = ${dp[i][w]} ≠ dp[${i - 1}][${w}] = ${dp[i - 1][w]}, so item ${i} was taken. Remaining capacity ${w} − ${weights[i - 1]} = ${w - weights[i - 1]}.`, vars: { i, w }, state: st({ ...path }, [{ label: 'Chosen items', items: chosen.map((x) => `#${x}`) }]) });
      w -= weights[i - 1];
    } else {
      t.step({ line: 'traceback', message: `dp[${i}][${w}] equals the cell above, so item ${i} was not needed.`, vars: { i, w }, state: st({ ...path }, [{ label: 'Chosen items', items: chosen.map((x) => `#${x}`) }]) });
    }
  }
  t.step({ line: 'done', message: `Maximum value ${dp[n][W]} with items [${chosen.map((x) => `#${x}`).join(', ')}] (total weight ${chosen.reduce((s, x) => s + weights[x - 1], 0)} ≤ ${W}). Time O(n·W).`, vars: { best: dp[n][W] }, state: st({ ...path, [cell(n, W)]: 'found' }, [{ label: 'Chosen items', items: chosen.map((x) => `#${x}`) }]) });
  return t.steps;
}

/**
 * Longest common subsequence (DSA batch 1). dp[i][j] = LCS length of a[0..i) and b[0..j).
 * Steps: init, match / nomatch per cell, traceback, done. Counter: cells filled (= m·n).
 */
export function traceLcs(a, b) {
  const m = a.length;
  const n = b.length;
  const t = createTrace({ 'cells filled': 0 });
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(null));
  const rowLabels = ['—', ...a.split('').map((ch, i) => `${i + 1}:${ch}`)];
  const colLabels = ['—', ...b.split('').map((ch, j) => `${j + 1}:${ch}`)];
  const st = (marks = {}, lists) => ({ table: dp, rowLabels, colLabels, marks, lists, caption: `Rows: prefixes of "${a}" · Columns: prefixes of "${b}" · Cell: LCS length` });
  for (let i = 0; i <= m; i++) dp[i][0] = 0;
  for (let j = 0; j <= n; j++) dp[0][j] = 0;
  const border = {};
  for (let i = 0; i <= m; i++) border[cell(i, 0)] = 'found';
  for (let j = 0; j <= n; j++) border[cell(0, j)] = 'found';
  t.step({ line: 'init', message: `Row 0 and column 0 are 0: an empty prefix has no common subsequence with anything. dp[i][j] = LCS length of the first i letters of "${a}" and the first j letters of "${b}".`, vars: { m, n }, state: st(border) });
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      t.count('cells filled');
      const x = a[i - 1];
      const y = b[j - 1];
      if (x === y) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
        t.step({ line: 'match', message: `'${x}' = '${y}': extend the LCS of the shorter prefixes, dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${dp[i][j]}.`, vars: { i, j, x, y, diag: dp[i - 1][j - 1] }, state: st({ [cell(i - 1, j - 1)]: 'compare', [cell(i, j)]: 'active' }) });
      } else {
        const up = dp[i - 1][j];
        const left = dp[i][j - 1];
        dp[i][j] = Math.max(up, left);
        t.step({ line: 'nomatch', message: `'${x}' ≠ '${y}': drop one of them. Up (drop '${x}') = ${up}, left (drop '${y}') = ${left}. dp[${i}][${j}] = max = ${dp[i][j]}.`, vars: { i, j, x, y, up, left }, state: st({ [cell(i - 1, j)]: 'compare', [cell(i, j - 1)]: 'compare', [cell(i, j)]: 'active' }) });
      }
    }
  }
  const letters = [];
  const path = {};
  let i = m;
  let j = n;
  while (i > 0 && j > 0) {
    path[cell(i, j)] = 'path';
    if (a[i - 1] === b[j - 1]) {
      letters.unshift(a[i - 1]);
      t.step({ line: 'traceback', message: `'${a[i - 1]}' matches: it is part of the LCS. Move diagonally to (${i - 1}, ${j - 1}).`, vars: { i, j }, state: st({ ...path }, [{ label: 'LCS so far', items: [...letters] }]) });
      i -= 1;
      j -= 1;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      t.step({ line: 'traceback', message: `No match; the value came from above (${dp[i - 1][j]} ≥ ${dp[i][j - 1]}). Move up.`, vars: { i, j }, state: st({ ...path }, [{ label: 'LCS so far', items: [...letters] }]) });
      i -= 1;
    } else {
      t.step({ line: 'traceback', message: `No match; the value came from the left (${dp[i][j - 1]} > ${dp[i - 1][j]}). Move left.`, vars: { i, j }, state: st({ ...path }, [{ label: 'LCS so far', items: [...letters] }]) });
      j -= 1;
    }
  }
  const lcs = letters.join('');
  t.step({ line: 'done', message: `LCS length ${dp[m][n]}: "${lcs || '(empty)'}". Time O(m·n) for ${m}·${n} = ${m * n} cells.`, vars: { length: dp[m][n], lcs }, state: st({ ...path, [cell(m, n)]: 'found' }, [{ label: 'LCS', items: letters }]) });
  return t.steps;
}

/**
 * Longest increasing subsequence, O(n²) DP (DSA batch 2). dp[i] = length of the longest strictly
 * increasing subsequence ENDING at a[i]. Table rows: value, dp, prev. Counter: comparisons = n(n−1)/2.
 */
export function traceLis(a) {
  const n = a.length;
  const t = createTrace({ comparisons: 0 });
  const dp = Array(n).fill(null);
  const prev = Array(n).fill(null);
  const st = (marks = {}, lists) => ({
    table: [a.slice(), dp.slice(), prev.map((p, k) => (dp[k] === null ? null : p === null ? '—' : p))],
    rowLabels: ['a[i]', 'dp[i]', 'prev[i]'], colLabels: a.map((_, i) => `${i}`), marks, lists,
    caption: 'dp[i] = length of the longest increasing subsequence ending at index i',
  });
  t.step({ line: 'init', message: `dp[i] will be the length of the longest increasing subsequence that ENDS at a[i]. Every element alone has length 1.`, vars: { n }, state: st() });
  for (let i = 0; i < n; i++) {
    dp[i] = 1;
    prev[i] = null;
    t.step({ line: 'start', message: `i = ${i} (a[${i}] = ${a[i]}): start with dp[${i}] = 1 (just ${a[i]} itself).`, vars: { i, val: a[i] }, state: st({ [`1,${i}`]: 'active' }) });
    for (let j = 0; j < i; j++) {
      t.count('comparisons');
      if (a[j] < a[i] && dp[j] + 1 > dp[i]) {
        dp[i] = dp[j] + 1;
        prev[i] = j;
        t.step({ line: 'extend', message: `a[${j}] = ${a[j]} < ${a[i]} and dp[${j}] + 1 = ${dp[i]} is longer: extend the subsequence ending at ${j}. dp[${i}] = ${dp[i]}, prev[${i}] = ${j}.`, vars: { i, j, aj: a[j], ai: a[i], len: dp[i] }, state: st({ [`0,${j}`]: 'compare', [`1,${j}`]: 'compare', [`1,${i}`]: 'active' }) });
      } else {
        t.step({ line: 'no-extend', message: a[j] < a[i] ? `a[${j}] = ${a[j]} < ${a[i]}, but dp[${j}] + 1 = ${dp[j] + 1} is not longer than ${dp[i]} — keep dp[${i}] = ${dp[i]}.` : `a[${j}] = ${a[j]} ≥ ${a[i]}: ${a[i]} cannot follow it in an increasing subsequence — skip.`, vars: { i, j, aj: a[j], ai: a[i], len: dp[i] }, state: st({ [`0,${j}`]: 'compare', [`1,${i}`]: 'active' }) });
      }
    }
  }
  if (!n) {
    t.step({ line: 'done', message: 'Empty array: LIS length 0.', vars: { length: 0, lis: [] }, state: st() });
    return t.steps;
  }
  let end = 0;
  for (let i = 1; i < n; i++) if (dp[i] > dp[end]) end = i;
  const seq = [];
  const path = {};
  for (let k = end; k !== null; k = prev[k]) {
    seq.unshift(a[k]);
    path[`0,${k}`] = 'path';
    path[`1,${k}`] = 'path';
    t.step({ line: 'traceback', message: `Follow prev from index ${k} (a = ${a[k]}). Subsequence so far: ${seq.join(', ')}.`, vars: { k }, state: st({ ...path }, [{ label: 'LIS', items: [...seq] }]) });
  }
  t.step({ line: 'done', message: `LIS length ${dp[end]}: ${seq.join(', ')} (ends at index ${end}, the largest dp). Time O(n²); a binary-search version runs in O(n log n).`, vars: { length: dp[end], lis: seq }, state: st({ ...path }, [{ label: 'LIS', items: seq }]) });
  return t.steps;
}

/**
 * Matrix-chain multiplication (DSA batch 3). Matrices A1..An with dims p0×p1, p1×p2, …;
 * m[i][j] = fewest scalar multiplications for Ai..Aj. Filled by chain length.
 * Counter: split points tried (= (n³ − n) / 6).
 */
export function traceMatrixChain(p) {
  const n = p.length - 1;
  const m = Array.from({ length: n }, () => Array(n).fill(null));
  const split = Array.from({ length: n }, () => Array(n).fill(null));
  const t = createTrace({ 'split points tried': 0 });
  const labels = Array.from({ length: n }, (_, i) => `A${i + 1}`);
  const st = (marks = {}, lists) => ({ table: m, rowLabels: labels, colLabels: labels, marks, lists, caption: 'm[i][j] = fewest multiplications for Ai…Aj (rows i, columns j)' });
  for (let i = 0; i < n; i++) m[i][i] = 0;
  t.step({ line: 'init', message: `${n} matrices: ${labels.map((l, i) => `${l} ${p[i]}×${p[i + 1]}`).join(', ')}. A single matrix needs no multiplication: m[i][i] = 0.`, vars: { n }, state: st(Object.fromEntries(labels.map((_, i) => [cell(i, i), 'found']))) });
  for (let len = 2; len <= n; len++) {
    for (let i = 0; i + len - 1 < n; i++) {
      const j = i + len - 1;
      for (let k = i; k < j; k++) {
        t.count('split points tried');
        const cost = m[i][k] + m[k + 1][j] + p[i] * p[k + 1] * p[j + 1];
        const before = m[i][j];
        const better = m[i][j] === null || cost < m[i][j];
        if (better) { m[i][j] = cost; split[i][j] = k; }
        t.step({ line: better ? 'better' : 'worse', message: `A${i + 1}…A${j + 1}, split after A${k + 1}: m[${i + 1}][${k + 1}] + m[${k + 2}][${j + 1}] + ${p[i]}·${p[k + 1]}·${p[j + 1]} = ${cost}${better ? ` — best so far, m[${i + 1}][${j + 1}] = ${cost}` : ` — not better than ${m[i][j]}`}.`, vars: { i: i + 1, j: j + 1, k: k + 1, cost, best: m[i][j], before, left: m[i][k], right: m[k + 1][j], pi: p[i], pk: p[k + 1], pj: p[j + 1] }, state: st({ [cell(i, k)]: 'compare', [cell(k + 1, j)]: 'compare', [cell(i, j)]: 'active' }) });
      }
    }
  }
  const paren = (i, j) => (i === j ? `A${i + 1}` : `(${paren(i, split[i][j])}${paren(split[i][j] + 1, j)})`);
  const order = n ? paren(0, n - 1) : '';
  t.step({ line: 'done', message: `Fewest multiplications: ${m[0][n - 1]}, with the order ${order}. Time O(n³), space O(n²).`, vars: { best: m[0][n - 1], order }, state: st({ [cell(0, n - 1)]: 'found' }, [{ label: 'Best order', items: [order] }]) });
  return t.steps;
}
