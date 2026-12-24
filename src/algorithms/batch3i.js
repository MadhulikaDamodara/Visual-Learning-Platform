import { createTrace } from '../engine/trace';

/* Hash map and hash set applications, recursion trees, job sequencing (DSA batch 3i). */

/** Two-sum with a hash map value → index: one pass, O(n). */
export function traceTwoSum(a, target) {
  const map = new Map();
  const t = createTrace({ 'map lookups': 0 });
  const st = (i, marks = {}) => ({ array: [...a], display: 'cells', marks, pointers: i === null ? {} : { i }, rows: [{ label: 'map: value → index', values: [...map.entries()].map(([v, k]) => `${v}→${k}`) }], note: `target ${target}` });
  t.step({ line: 'init', message: `Find two positions whose values add up to ${target}. Keep a hash map from each value seen so far to its index.`, vars: { pair: null }, state: st(null) });
  for (let i = 0; i < a.length; i++) {
    const need = target - a[i];
    t.count('map lookups');
    if (map.has(need)) {
      const j = map.get(need);
      t.step({ line: 'found', message: `a[${i}] = ${a[i]} needs ${target} − ${a[i]} = ${need}. The map has ${need} at index ${j}: answer (${j}, ${i}).`, vars: { i, need, pair: [j, i] }, state: st(i, { [i]: 'found', [j]: 'found' }) });
      return t.steps;
    }
    map.set(a[i], i);
    t.step({ line: 'store', message: `a[${i}] = ${a[i]} needs ${need}, which is not in the map yet. Store ${a[i]} → ${i}.`, vars: { i, need, pair: null }, state: st(i, { [i]: 'active' }) });
  }
  t.step({ line: 'none', message: `No two values add up to ${target}.`, vars: { pair: null }, state: st(null) });
  return t.steps;
}

/** Longest run of consecutive integers using a hash set: only run starts (x − 1 absent) are extended. */
export function traceLongestConsecutive(a) {
  const set = new Set(a);
  const t = createTrace({ 'set lookups': 0 });
  let best = 0; let bestStart = null;
  const values = [...set];
  const st = (marks = {}, run = []) => ({ array: values, display: 'cells', marks, rows: [{ label: 'current run', values: run }, { label: 'best so far', values: bestStart === null ? [] : Array.from({ length: best }, (_, k) => bestStart + k) }] });
  t.step({ line: 'init', message: `Put all ${a.length} values in a hash set (${set.size} distinct). A run can only start at x when x − 1 is NOT in the set.`, vars: {}, state: st() });
  values.forEach((x, idx) => {
    t.count('set lookups');
    if (set.has(x - 1)) {
      t.step({ line: 'skip', message: `${x}: ${x - 1} is in the set, so ${x} is not the start of a run — skip it.`, vars: { x, best }, state: st({ [idx]: 'compare' }) });
      return;
    }
    const run = [x];
    t.count('set lookups');
    while (set.has(run.at(-1) + 1)) { run.push(run.at(-1) + 1); t.count('set lookups'); }
    const better = run.length > best;
    if (better) { best = run.length; bestStart = x; }
    t.step({ line: 'run', message: `${x} starts a run (${x - 1} absent): ${run.join(', ')} — length ${run.length}${better ? ', the best so far' : ''}.`, vars: { x, length: run.length, best }, state: st(Object.fromEntries(run.map((v) => [values.indexOf(v), 'found'])), run) });
  });
  t.step({ line: 'done', message: best ? `Longest consecutive run: ${Array.from({ length: best }, (_, k) => bestStart + k).join(', ')} (length ${best}).` : 'The array is empty.', vars: { best }, state: st() });
  return t.steps;
}

/** Recursion tree of fib(n), naive or memoised. Nodes are calls; repeated subproblems are highlighted. */
export function traceFibTree(n, memo) {
  const t = createTrace({ calls: 0 });
  let nextId = 0;
  const root = { id: nextId++, val: `f(${n})`, left: null, right: null };
  const subs = {};
  const marks = {};
  const seen = new Map();
  const cache = new Map();
  const snapshot = (nd) => (nd ? { id: nd.id, val: nd.val, left: snapshot(nd.left), right: snapshot(nd.right) } : null);
  const st = (extra = {}) => ({ root: snapshot(root), marks: { ...marks, ...extra }, subs: { ...subs }, label: `Recursion tree of fib(${n})${memo ? ' with memoization' : ''}` });
  t.step({ line: 'init', message: `Call fib(${n}). Each call is a node; its children are the calls it makes. fib(k) = fib(k − 1) + fib(k − 2), fib(0) = 0, fib(1) = 1.`, vars: {}, state: st() });
  const call = (k, node) => {
    t.count('calls');
    if (memo && cache.has(k)) {
      subs[node.id] = `=${cache.get(k)}`; marks[node.id] = 'visited';
      t.step({ line: 'cache-hit', message: `fib(${k}) is already in the memo: return ${cache.get(k)} immediately — no children.`, vars: { k, value: cache.get(k) }, state: st({ [node.id]: 'found' }) });
      return cache.get(k);
    }
    if (seen.has(k) && !memo) marks[node.id] = 'compare';
    seen.set(k, (seen.get(k) ?? 0) + 1);
    if (k <= 1) {
      subs[node.id] = `=${k}`;
      if (memo) cache.set(k, k);
      t.step({ line: 'base', message: `fib(${k}) is a base case: return ${k}.${!memo && seen.get(k) > 1 ? ` (fib(${k}) has now been called ${seen.get(k)} times.)` : ''}`, vars: { k, value: k, repeats: seen.get(k) }, state: st({ [node.id]: 'active' }) });
      return k;
    }
    node.left = { id: nextId++, val: `f(${k - 1})`, left: null, right: null };
    node.right = { id: nextId++, val: `f(${k - 2})`, left: null, right: null };
    t.step({ line: 'call', message: `fib(${k}) calls fib(${k - 1}) and fib(${k - 2}).${!memo && seen.get(k) > 1 ? ` fib(${k}) is being computed for the ${seen.get(k) === 2 ? 'second' : `${seen.get(k)}th`} time!` : ''}`, vars: { k, repeats: seen.get(k) }, state: st({ [node.id]: 'current' }) });
    const v = call(k - 1, node.left) + call(k - 2, node.right);
    subs[node.id] = `=${v}`;
    if (memo) cache.set(k, v);
    t.step({ line: 'return', message: `fib(${k}) = ${v - fibOf(k - 2)} + ${fibOf(k - 2)} = ${v}${memo ? ' — stored in the memo' : ''}.`, vars: { k, value: v }, state: st({ [node.id]: 'found' }) });
    return v;
  };
  const value = call(n, root);
  t.step({ line: 'done', message: `fib(${n}) = ${value} after ${t.counters.calls} calls${memo ? ' (each subproblem computed once)' : ` — the same subproblems were solved again and again`}.`, vars: { value, calls: t.counters.calls }, state: st() });
  return t.steps;
}
function fibOf(k) { let a = 0; let b = 1; for (let i = 0; i < k; i++) [a, b] = [b, a + b]; return a; }

/** Job sequencing with deadlines: take jobs by profit, each into the latest free slot ≤ its deadline. */
export function traceJobSequencing(jobs) {
  const maxD = Math.max(...jobs.map(([, d]) => d));
  const slots = Array(maxD + 1).fill(null);   // slot t = the unit of time ending at t (1-based)
  const order = jobs.map(([p, d], i) => ({ i, p, d })).sort((x, y) => y.p - x.p || x.i - y.i);
  let profit = 0;
  const t = createTrace({ 'slots checked': 0 });
  const st = (marks = {}) => ({ array: slots.slice(1).map((s) => (s === null ? null : jobs[s][0])), display: 'cells', marks, rows: [{ label: 'job in slot', values: slots.slice(1).map((s) => (s === null ? '' : `J${s}`)) }], note: `profit so far ${profit} · each job takes one unit of time and must finish by its deadline` });
  t.step({ line: 'sort', message: `Sort jobs by profit: ${order.map((o) => `J${o.i}(${o.p}, d${o.d})`).join(', ')}. Time slots 1 … ${maxD}.`, vars: {}, state: st() });
  for (const { i, p, d } of order) {
    let s = d;
    t.count('slots checked');
    while (s >= 1 && slots[s] !== null) { s--; t.count('slots checked'); }
    if (s >= 1) {
      slots[s] = i; profit += p;
      t.step({ line: 'place', message: `J${i} (profit ${p}, deadline ${d}): the latest free slot ≤ ${d} is ${s}. Schedule it there. Profit ${profit}.`, vars: { i, slot: s, profit }, state: st({ [s - 1]: 'found' }) });
    } else {
      t.step({ line: 'skip', message: `J${i} (profit ${p}, deadline ${d}): slots 1 … ${d} are all taken — skip it.`, vars: { i, slot: null, profit }, state: st(Object.fromEntries(Array.from({ length: d }, (_, k) => [k, 'compare']))) });
    }
  }
  t.step({ line: 'done', message: `Scheduled ${slots.filter((x) => x !== null).map((x) => `J${x}`).join(', ')}: total profit ${profit}.`, vars: { profit, scheduled: slots.filter((x) => x !== null).sort((x, y) => x - y) }, state: st() });
  return t.steps;
}
