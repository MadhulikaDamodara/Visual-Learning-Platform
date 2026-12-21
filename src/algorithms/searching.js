import { createTrace } from '../engine/trace';

const cells = (a, marks, pointers = {}) => ({ array: a, display: 'cells', marks, pointers });

export function traceLinearSearch(input, target) {
  const a = [...input];
  const t = createTrace({ comparisons: 0 });
  const elim = {};
  t.step({ line: null, message: `Look for ${target} by checking every element from left to right.`, vars: { target }, state: cells(a, {}) });
  for (let i = 0; i < a.length; i++) {
    t.count('comparisons');
    const hit = a[i] === target;
    t.step({ line: 'compare', message: `Is a[${i}] = ${a[i]} equal to ${target}? ${hit ? 'Yes!' : 'No — move to the next element.'}`, vars: { target, i }, state: cells(a, { ...elim, [i]: 'compare' }, { i }) });
    if (hit) {
      t.step({ line: 'found', message: `Found ${target} at index ${i} after ${i + 1} comparison${i ? 's' : ''}.`, vars: { target, i, result: i }, state: cells(a, { ...elim, [i]: 'found' }, { i }) });
      return t.steps;
    }
    elim[i] = 'eliminated';
  }
  t.step({ line: 'not-found', message: `Checked all ${a.length} elements — ${target} is not in the array. Return -1.`, vars: { target, result: -1 }, state: cells(a, elim) });
  return t.steps;
}

export function traceBinarySearch(input, target) {
  const a = [...input];
  const t = createTrace({ comparisons: 0 });
  let lo = 0;
  let hi = a.length - 1;
  const marksFor = (l, h, extra = {}) => {
    const m = {};
    for (let k = 0; k < a.length; k++) if (k < l || k > h) m[k] = 'eliminated';
    return { ...m, ...extra };
  };
  t.step({ line: 'init', message: `The array is sorted, so we can halve the search range each step. Start with lo = 0, hi = ${hi}.`, vars: { target, lo, hi }, state: cells(a, {}, { lo, hi }) });
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    t.step({ line: 'mid', message: `Range a[${lo}..${hi}] has ${hi - lo + 1} element${hi === lo ? '' : 's'}. mid = ⌊(${lo} + ${hi}) / 2⌋ = ${mid}.`, vars: { target, lo, hi, mid }, state: cells(a, marksFor(lo, hi, { [mid]: 'active' }), { lo, hi, mid }) });
    t.count('comparisons');
    if (a[mid] === target) {
      t.step({ line: 'compare', message: `a[${mid}] = ${a[mid]} equals ${target}.`, vars: { target, lo, hi, mid }, state: cells(a, marksFor(lo, hi, { [mid]: 'compare' }), { lo, hi, mid }) });
      t.step({ line: 'found', message: `Found ${target} at index ${mid} using ${t.counters.comparisons} comparison${t.counters.comparisons > 1 ? 's' : ''} (linear search could need up to ${a.length}).`, vars: { target, mid, result: mid }, state: cells(a, marksFor(lo, hi, { [mid]: 'found' }), { mid }) });
      return t.steps;
    }
    if (a[mid] < target) {
      t.step({ line: 'go-right', message: `a[${mid}] = ${a[mid]} < ${target}: the target can only be to the right. Discard a[${lo}..${mid}] and set lo = ${mid + 1}.`, vars: { target, lo, hi, mid }, state: cells(a, marksFor(lo, hi, { [mid]: 'compare' }), { lo, hi, mid }) });
      lo = mid + 1;
    } else {
      t.step({ line: 'go-left', message: `a[${mid}] = ${a[mid]} > ${target}: the target can only be to the left. Discard a[${mid}..${hi}] and set hi = ${mid - 1}.`, vars: { target, lo, hi, mid }, state: cells(a, marksFor(lo, hi, { [mid]: 'compare' }), { lo, hi, mid }) });
      hi = mid - 1;
    }
  }
  t.step({ line: 'not-found', message: `lo = ${lo} > hi = ${hi}: the range is empty, so ${target} is not present. Return -1.`, vars: { target, lo, hi, result: -1 }, state: cells(a, marksFor(lo, hi), {}) });
  return t.steps;
}

export function traceBuildPrefix(input, l, r) {
  const a = [...input];
  const n = a.length;
  const p = Array(n + 1).fill(null);
  const t = createTrace({ additions: 0 });
  const st = (marks = {}, pmarks = {}, pointers = {}, range = null) => ({
    array: a, display: 'cells', marks, pointers, range, rows: [{ label: 'prefix P', values: p, marks: pmarks }],
  });
  p[0] = 0;
  t.step({ line: 'init', message: `Create P with n + 1 = ${n + 1} slots. P[0] = 0 (the sum of zero elements). P[i] will be the sum of the first i elements.`, vars: { n }, state: st({}, { 0: 'found' }) });
  for (let i = 0; i < n; i++) {
    p[i + 1] = p[i] + a[i];
    t.count('additions');
    t.step({ line: 'add', message: `P[${i + 1}] = P[${i}] + a[${i}] = ${p[i]} + ${a[i]} = ${p[i + 1]}.`, vars: { i, 'P[i]': p[i], 'a[i]': a[i], 'P[i+1]': p[i + 1] }, state: st({ [i]: 'active' }, { [i]: 'compare', [i + 1]: 'found' }, { i }) });
  }
  const sum = p[r + 1] - p[l];
  const winMarks = {};
  for (let k = l; k <= r; k++) winMarks[k] = 'window';
  t.step({ line: 'query', message: `Query sum(a[${l}..${r}]) = P[${r + 1}] − P[${l}] = ${p[r + 1]} − ${p[l]} = ${sum}. One subtraction, O(1), no matter how long the range is.`, vars: { l, r, 'P[r+1]': p[r + 1], 'P[l]': p[l], sum }, state: st(winMarks, { [r + 1]: 'found', [l]: 'compare' }, { l, r }) });
  return t.steps;
}

export function traceSlidingWindow(input, k) {
  const a = [...input];
  const n = a.length;
  const t = createTrace({ operations: 0 });
  const win = (s, e, extra = {}) => {
    const m = {};
    for (let x = s; x <= e; x++) m[x] = 'window';
    return { ...m, ...extra };
  };
  let window = 0;
  for (let i = 0; i < k; i++) { window += a[i]; t.count('operations'); }
  let best = window;
  let bestStart = 0;
  t.step({ line: 'init', message: `Sum the first window a[0..${k - 1}] = ${window}. This is our best so far.`, vars: { k, window, best }, state: { array: a, display: 'cells', marks: win(0, k - 1), pointers: { L: 0, R: k - 1 } } });
  for (let i = k; i < n; i++) {
    const out = a[i - k];
    window += a[i] - out;
    t.count('operations', 2);
    t.step({ line: 'slide', message: `Slide right: add a[${i}] = ${a[i]}, remove a[${i - k}] = ${out}. New window sum = ${window}. (Only 2 operations, instead of re-adding ${k} numbers.)`, vars: { k, i, window, best }, state: { array: a, display: 'cells', marks: win(i - k + 1, i, { [i]: 'active', [i - k]: 'eliminated' }), pointers: { L: i - k + 1, R: i } } });
    const better = window > best;
    if (better) { best = window; bestStart = i - k + 1; }
    t.step({ line: 'best', message: better ? `${window} is larger than the previous best — best = ${best}.` : `${window} is not larger than best = ${best}; keep the old best.`, vars: { k, i, window, best }, state: { array: a, display: 'cells', marks: win(i - k + 1, i, better ? {} : {}), pointers: { L: i - k + 1, R: i } } });
  }
  t.step({ line: 'done', message: `Maximum sum of ${k} consecutive elements is ${best} (window a[${bestStart}..${bestStart + k - 1}]).`, vars: { k, best }, state: { array: a, display: 'cells', marks: win(bestStart, bestStart + k - 1, Object.fromEntries(Array.from({ length: k }, (_, x) => [bestStart + x, 'found']))), pointers: { L: bestStart, R: bestStart + k - 1 } } });
  return t.steps;
}
