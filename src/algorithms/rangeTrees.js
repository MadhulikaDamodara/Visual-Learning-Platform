import { createTrace } from '../engine/trace';

/* Fenwick tree and segment tree for range sums (DSA batch 3g). Arrays are 1-indexed for Fenwick. */
const lowbit = (i) => i & -i;
const range = (i) => `${i - lowbit(i) + 1}…${i}`;

/**
 * Fenwick (binary indexed) tree: build by adding each a[i], then one operation:
 * op 'prefix' (sum of a[1..x]), 'range' (sum of a[x..y]) or 'update' (a[x] += y).
 */
export function traceFenwick(values, op, x, y) {
  const n = values.length;
  const tree = Array(n + 1).fill(0);
  const a = [null, ...values];
  const t = createTrace({ 'tree nodes touched': 0 });
  const st = (marks = {}, note) => ({ array: [null, ...tree.slice(1)], display: 'cells', marks, rows: [{ label: 'a[i]', values: a.map((v) => v ?? '') }, { label: 'tree[i] covers', values: [''].concat(Array.from({ length: n }, (_, k) => range(k + 1))) }], note });
  const add = (i, delta, line, why) => {
    const path = [];
    for (let k = i; k <= n; k += lowbit(k)) { tree[k] += delta; path.push(k); t.count('tree nodes touched'); }
    t.step({ line, message: `${why}: add ${delta} to tree[${path.join('], tree[')}] (i += i & −i: ${path.join(' → ')}).`, vars: { i, delta, path }, state: st(Object.fromEntries(path.map((k) => [k, 'active']))) });
    return path;
  };
  const prefix = (i, label) => {
    let s = 0; const path = [];
    for (let k = i; k > 0; k -= lowbit(k)) { s += tree[k]; path.push(k); t.count('tree nodes touched'); }
    t.step({ line: 'query', message: path.length ? `${label}: prefix(${i}) = tree[${path.join('] + tree[')}] = ${path.map((k) => tree[k]).join(' + ')} = ${s} (i −= i & −i: ${path.join(' → ')}).` : `${label}: prefix(0) = 0 (an empty range).`, vars: { i, sum: s, path }, state: st(Object.fromEntries(path.map((k) => [k, 'found'])), `ranges used: ${path.map(range).join(', ')}`) });
    return s;
  };
  t.step({ line: 'init', message: `tree[i] stores the sum of a range of length i & −i ending at i. Build by adding every a[i].`, vars: {}, state: st() });
  values.forEach((v, k) => add(k + 1, v, 'build', `Build: a[${k + 1}] = ${v}`));
  let result;
  if (op === 'prefix') result = prefix(x, `Sum of a[1…${x}]`);
  if (op === 'range') {
    const r = prefix(y, `Sum of a[${x}…${y}], part 1`);
    const l = prefix(x - 1, `Part 2`);
    result = r - l;
    t.step({ line: 'combine', message: `sum(a[${x}…${y}]) = prefix(${y}) − prefix(${x - 1}) = ${r} − ${l} = ${result}.`, vars: { result }, state: st() });
  }
  let changed = 0;
  if (op === 'update') {
    a[x] += y;
    changed = add(x, y, 'update', `Update: a[${x}] += ${y}`).length;
    result = a[x];
  }
  t.step({ line: 'done', message: op === 'update' ? `a[${x}] is now ${a[x]}; only ${changed} tree entr${changed === 1 ? 'y' : 'ies'} changed (at most ⌊log₂ n⌋ + 1).` : `Answer: ${result}, using O(log n) tree entries instead of adding up to ${op === 'prefix' ? x : y - x + 1} values.`, vars: { result, tree: tree.slice(1) }, state: st() });
  return t.steps;
}

/**
 * Segment tree for range sums over a[0..n−1]: build, then op 'query' (sum of a[x..y]) or 'update' (a[x] = y).
 * State for BstView: nodes labelled with their sum, sub-label [l..r].
 */
export function traceSegmentTree(values, op, x, y) {
  const n = values.length;
  let nextId = 0;
  const build = (l, r) => {
    const node = { id: nextId++, l, r, val: 0, left: null, right: null };
    if (l === r) { node.val = values[l]; return node; }
    const m = (l + r) >> 1;
    node.left = build(l, m); node.right = build(m + 1, r);
    node.val = node.left.val + node.right.val;
    return node;
  };
  const t = createTrace({ 'nodes visited': 0 });
  const root = build(0, n - 1);
  const subs = {};
  const walkAll = (nd) => { if (!nd) return; subs[nd.id] = `[${nd.l}..${nd.r}]`; walkAll(nd.left); walkAll(nd.right); };
  walkAll(root);
  const snapshot = (nd) => (nd ? { id: nd.id, val: nd.val, left: snapshot(nd.left), right: snapshot(nd.right) } : null);
  const st = (marks = {}) => ({ root: snapshot(root), marks, subs, label: 'Segment tree (sums)' });
  t.step({ line: 'build', message: `Build: every node stores the sum of its range [l..r]; a node’s children split the range in half. Root = sum of everything = ${root.val}.`, vars: {}, state: st() });
  let result;
  if (op === 'query') {
    const parts = [];
    const query = (nd) => {
      t.count('nodes visited');
      if (nd.r < x || nd.l > y) {
        t.step({ line: 'outside', message: `[${nd.l}..${nd.r}] lies outside [${x}..${y}]: contributes 0, do not go deeper.`, vars: { l: nd.l, r: nd.r, sum: nd.val }, state: st({ [nd.id]: 'eliminated' }) });
        return 0;
      }
      if (x <= nd.l && nd.r <= y) {
        parts.push(nd.val);
        t.step({ line: 'inside', message: `[${nd.l}..${nd.r}] lies completely inside [${x}..${y}]: use its stored sum ${nd.val} without going deeper.`, vars: { l: nd.l, r: nd.r, sum: nd.val }, state: st({ [nd.id]: 'found' }) });
        return nd.val;
      }
      t.step({ line: 'split', message: `[${nd.l}..${nd.r}] overlaps [${x}..${y}] partly: ask both children.`, vars: { l: nd.l, r: nd.r, sum: nd.val }, state: st({ [nd.id]: 'compare' }) });
      return query(nd.left) + query(nd.right);
    };
    result = query(root);
    t.step({ line: 'done', message: `sum(a[${x}..${y}]) = ${parts.join(' + ')} = ${result}.`, vars: { result }, state: st() });
  } else {
    const update = (nd) => {
      t.count('nodes visited');
      if (nd.l === nd.r) {
        const old = nd.val; nd.val = y;
        t.step({ line: 'update-leaf', message: `Leaf [${x}..${x}]: a[${x}] changes from ${old} to ${y}.`, vars: { old }, state: st({ [nd.id]: 'active' }) });
        return;
      }
      const m = (nd.l + nd.r) >> 1;
      update(x <= m ? nd.left : nd.right);
      const old = nd.val;
      nd.val = nd.left.val + nd.right.val;
      t.step({ line: 'update-combine', message: `[${nd.l}..${nd.r}]: recompute ${nd.left.val} + ${nd.right.val} = ${nd.val} (was ${old}).`, vars: { l: nd.l, r: nd.r, sum: nd.val }, state: st({ [nd.id]: 'active' }) });
    };
    update(root);
    result = root.val;
    const changed = t.counters['nodes visited'];
    t.step({ line: 'done', message: `Only the ${changed} node${changed === 1 ? '' : 's'} on the path from the leaf to the root changed. Total sum now ${root.val}.`, vars: { result }, state: st() });
  }
  const leaves = [];
  const collect = (nd) => { if (!nd.left) leaves.push(nd.val); else { collect(nd.left); collect(nd.right); } };
  collect(root);
  t.steps.at(-1).vars.leaves = leaves;
  return t.steps;
}
