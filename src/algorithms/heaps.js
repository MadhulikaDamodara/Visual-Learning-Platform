import { createTrace } from '../engine/trace';

/*
 * Min-heap tracers. State (for HeapView/ArrayView):
 * { array: heap values, heapSize, marks: { i: mark }, pointers: { name: i }, rows?: [{ label, values }], note }
 */

const parent = (i) => Math.floor((i - 1) / 2);

/** Sifts a[i] up; records one step per comparison. */
function siftUp(t, a, i, st) {
  while (i > 0) {
    const p = parent(i);
    t.count('comparisons');
    if (a[i] < a[p]) {
      [a[i], a[p]] = [a[p], a[i]];
      t.count('swaps');
      t.step({ line: 'sift-up', message: `${a[p]} < its parent ${a[i]} (index ${p}) → swap them; ${a[p]} moves up to index ${p}.`, vars: { i: p, parent: parent(p) }, state: st({ [p]: 'swap', [i]: 'swap' }, { i: p }) });
      i = p;
    } else {
      t.step({ line: 'sift-up', message: `${a[i]} ≥ its parent ${a[p]} (index ${p}) → the heap property holds; stop.`, vars: { i, parent: p }, state: st({ [i]: 'found', [p]: 'compare' }, { i }) });
      return;
    }
  }
  t.step({ line: 'sift-up', message: `${a[0]} reached the root (index 0) — it is the new minimum; stop.`, vars: { i: 0 }, state: st({ 0: 'found' }, { i: 0 }) });
}

/** Sifts a[i] down within a[0..size−1]; records one step per level. */
function siftDown(t, a, i, size, st) {
  for (;;) {
    const l = 2 * i + 1;
    const r = l + 1;
    if (l >= size) {
      t.step({ line: 'sift-down', message: `${a[i]} at index ${i} has no children — stop.`, vars: { i }, state: st({ [i]: 'found' }, { i }) });
      return;
    }
    const kids = r < size ? `children ${a[l]} and ${a[r]}` : `only child ${a[l]}`;
    t.count('comparisons');
    let c = l;
    if (r < size) { t.count('comparisons'); if (a[r] < a[l]) c = r; }
    if (a[c] < a[i]) {
      const v = a[i];
      [a[i], a[c]] = [a[c], a[i]];
      t.count('swaps');
      t.step({ line: 'sift-down', message: `${v} at index ${i} has ${kids}. The smaller child ${a[i]} < ${v} → swap them; ${v} moves down to index ${c}.`, vars: { i: c, smallerChild: a[i] }, state: st({ [i]: 'swap', [c]: 'swap' }, { i: c }) });
      i = c;
    } else {
      t.step({ line: 'sift-down', message: `${a[i]} at index ${i} has ${kids}. The smaller child ${a[c]} ≥ ${a[i]} → the heap property holds; stop.`, vars: { i, smallerChild: a[c] }, state: st({ [i]: 'found', [c]: 'compare' }, { i }) });
      return;
    }
  }
}

// ── Min-heap / priority queue operations ────────────────────────────────────
export function traceMinHeap(ops) {
  const a = [];
  const extracted = [];
  const t = createTrace({ comparisons: 0, swaps: 0 });
  const st = (marks = {}, pointers = {}, note) => ({ array: a, heapSize: a.length, marks, pointers, rows: [{ label: 'extracted', values: [...extracted] }], note });
  t.step({ line: null, message: 'Empty min-heap. Rule: every parent ≤ its children, so the minimum is always at the root, index 0. Children of index i are 2i + 1 and 2i + 2.', vars: { size: 0 }, state: st() });
  for (const { op, arg } of ops) {
    if (op === 'insert') {
      a.push(arg);
      t.step({ line: 'insert', message: `insert ${arg}: put it at the end, index ${a.length - 1} (the next free leaf), then sift it up.`, vars: { op: `insert ${arg}`, i: a.length - 1, size: a.length }, state: st({ [a.length - 1]: 'active' }, { i: a.length - 1 }) });
      siftUp(t, a, a.length - 1, st);
    } else if (op === 'peek') {
      t.step({ line: 'peek', message: a.length ? `peek: the minimum is the root, ${a[0]} — O(1), nothing changes.` : 'peek: the heap is empty — there is no minimum.', vars: { op, min: a[0] ?? null }, state: st(a.length ? { 0: 'active' } : {}, {}, a.length ? undefined : 'Empty!') });
    } else if (!a.length) {
      t.step({ line: 'extract', message: 'extractMin: the heap is empty — nothing to remove.', vars: { op, size: 0 }, state: st({}, {}, 'Empty!') });
    } else {
      const min = a[0];
      const last = a.pop();
      extracted.push(min);
      if (!a.length) {
        t.step({ line: 'extract', message: `extractMin: remove the root ${min}, the only element. The heap is now empty.`, vars: { op, min, size: 0 }, state: st() });
        continue;
      }
      a[0] = last;
      t.step({ line: 'extract', message: `extractMin: the minimum is the root, ${min}. Move the last element ${last} to the root (size ${a.length}) and sift it down.`, vars: { op, min, size: a.length }, state: st({ 0: 'active' }, { i: 0 }) });
      siftDown(t, a, 0, a.length, st);
    }
  }
  t.step({ line: null, message: `Done. Heap: [${a.join(', ')}]. Extracted in order: [${extracted.join(', ')}] — always ascending, which is why a heap is a priority queue.`, vars: { size: a.length }, state: st() });
  return t.steps;
}

// ── Building a heap: bottom-up (Floyd) or one insert at a time ──────────────
export function traceHeapify(input, method = 'bottom-up') {
  const n = input.length;
  const t = createTrace({ comparisons: 0, swaps: 0 });
  if (method === 'insert') {
    const a = [];
    const st = (marks = {}, pointers = {}) => ({ array: a, heapSize: a.length, marks, pointers });
    t.step({ line: null, message: `Build a min-heap from [${input.join(', ')}] by inserting the values one at a time (each insert sifts up).`, vars: { n }, state: st() });
    for (const x of input) {
      a.push(x);
      t.step({ line: 'insert', message: `insert ${x}: put it at index ${a.length - 1}, then sift it up.`, vars: { i: a.length - 1 }, state: st({ [a.length - 1]: 'active' }, { i: a.length - 1 }) });
      siftUp(t, a, a.length - 1, st);
    }
    t.step({ line: 'done', message: `Min-heap built: [${a.join(', ')}] with ${t.counters.swaps} swaps and ${t.counters.comparisons} comparisons. One-by-one insertion is O(n log n) in the worst case (each new value may climb the whole height).`, vars: { n }, state: st() });
    return t.steps;
  }
  const a = [...input];
  const st = (marks = {}, pointers = {}) => ({ array: a, heapSize: n, marks, pointers });
  const firstLeaf = Math.floor(n / 2);
  t.step({ line: null, message: `Build a min-heap from [${input.join(', ')}] bottom-up. Indices ${firstLeaf}–${n - 1} are leaves (already tiny heaps), so start sifting down from the last parent, index ${firstLeaf - 1}.`, vars: { n }, state: st(Object.fromEntries(Array.from({ length: n - firstLeaf }, (_, k) => [firstLeaf + k, 'sorted']))) });
  for (let i = firstLeaf - 1; i >= 0; i--) {
    t.step({ line: 'heapify-node', message: `Sift down from index ${i} (value ${a[i]}). Both subtrees below it are already heaps.`, vars: { i }, state: st({ [i]: 'active' }, { i }) });
    siftDown(t, a, i, n, st);
  }
  t.step({ line: 'done', message: `Min-heap built: [${a.join(', ')}] with ${t.counters.swaps} swaps and ${t.counters.comparisons} comparisons. Most nodes are near the bottom and sift only a little, so bottom-up heapify is O(n).`, vars: { n }, state: st() });
  return t.steps;
}
