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
      t.step({ line: 'base', message: `n = ${n} < 2, so F(${n}) = ${n} directly.`, vars: { n }, state: st({ [cell(0, n)]: 'found' }) });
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
