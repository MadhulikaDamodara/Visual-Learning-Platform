import { createTrace } from '../engine/trace';

/*
 * Array fundamentals (DSA batch 3b): memory and dynamic arrays, traversal, insertion, deletion.
 * Arrays are drawn as a row of memory slots; empty slots are null.
 */
const BASE = 1000;
const WORD = 4;
const slots = (a, cap) => [...a, ...Array(Math.max(0, cap - a.length)).fill(null)];

// ── Dynamic array: indexing by address arithmetic, append with doubling ─────
export function traceDynamicArray(initial, ops) {
  let a = [...initial];
  let cap = Math.max(1, a.length);
  let base = BASE;
  let nextBase = BASE + 4096;
  const t = createTrace({ 'element copies': 0, 'address calculations': 0 });
  const st = (marks = {}, pointers = {}) => ({
    array: slots(a, cap), display: 'cells', marks, pointers,
    rows: [{ label: 'address', values: Array.from({ length: cap }, (_, i) => base + i * WORD) }],
    note: `size ${a.length}, capacity ${cap}, each int takes ${WORD} bytes, block starts at address ${base}`,
  });
  t.step({ line: 'init', message: `The ${a.length} elements sit next to each other in one block starting at address ${base}. Capacity ${cap}.`, vars: { size: a.length, capacity: cap }, state: st() });
  for (const { op, arg } of ops) {
    if (op === 'get') {
      t.count('address calculations');
      if (arg < 0 || arg >= a.length) {
        t.step({ line: 'get-oob', message: `get(${arg}): index ${arg} is outside 0…${a.length - 1}. A bounds check stops the access (C/C++ would silently read whatever is at ${base} + ${arg}·${WORD}).`, vars: { i: arg, size: a.length }, state: st() });
      } else {
        t.step({ line: 'get', message: `get(${arg}): address = ${base} + ${arg} × ${WORD} = ${base + arg * WORD}. One calculation, no scanning: a[${arg}] = ${a[arg]}.`, vars: { i: arg, address: base + arg * WORD, value: a[arg] }, state: st({ [arg]: 'found' }, { i: arg }) });
      }
    } else if (op === 'append') {
      if (a.length === cap) {
        const old = base;
        base = nextBase; nextBase += 4096;
        cap *= 2;
        t.step({ line: 'grow', message: `append(${arg}): the block is full (size = capacity = ${cap / 2}). Allocate a new block of capacity ${cap} at address ${base} and copy every element.`, vars: { capacity: cap, from: old }, state: st() });
        for (let i = 0; i < a.length; i++) {
          t.count('element copies');
          t.step({ line: 'copy', message: `Copy a[${i}] = ${a[i]} from ${old + i * WORD} to ${base + i * WORD}.`, vars: { i, copies: t.counters['element copies'] }, state: st({ [i]: 'active' }, { i }) });
        }
      }
      a = [...a, arg];
      t.step({ line: 'append', message: `Write ${arg} into slot ${a.length - 1} (address ${base + (a.length - 1) * WORD}). Size ${a.length}, capacity ${cap}.`, vars: { value: arg, size: a.length, capacity: cap }, state: st({ [a.length - 1]: 'found' }) });
    } else if (op === 'pop') {
      if (!a.length) {
        t.step({ line: 'empty', message: 'pop(): the array is empty — nothing to remove.', vars: { size: 0 }, state: st() });
      } else {
        const v = a.at(-1);
        a = a.slice(0, -1);
        t.step({ line: 'pop', message: `pop(): remove the last element ${v}. Nothing shifts, so this is O(1). Size ${a.length}, capacity stays ${cap}.`, vars: { value: v, size: a.length }, state: st({ [a.length]: 'compare' }) });
      }
    }
  }
  t.step({ line: 'done', message: `Final array [${a.join(', ')}]: size ${a.length}, capacity ${cap}, ${t.counters['element copies']} element copies in total.`, vars: { array: [...a], capacity: cap, copies: t.counters['element copies'] }, state: st() });
  return t.steps;
}

// ── Traversal: one pass for sum and maximum, two-pointer reversal ───────────
export function traceTraversal(array, mode) {
  const a = [...array];
  const t = createTrace({ 'elements visited': 0, swaps: 0 });
  if (mode === 'reverse') {
    let i = 0;
    let j = a.length - 1;
    t.step({ line: 'rev-init', message: `Reverse in place: i = 0 at the front, j = ${j} at the back.`, vars: { i, j }, state: { array: [...a], display: 'cells', pointers: { i, j } } });
    while (i < j) {
      [a[i], a[j]] = [a[j], a[i]];
      t.count('swaps');
      t.step({ line: 'swap', message: `Swap a[${i}] and a[${j}]: now a[${i}] = ${a[i]} and a[${j}] = ${a[j]}. Move i right and j left.`, vars: { i, j }, state: { array: [...a], display: 'cells', marks: { [i]: 'swap', [j]: 'swap' }, pointers: { i, j } } });
      i++; j--;
    }
    t.step({ line: 'rev-done', message: `i ≥ j: the pointers met, so the array is reversed: [${a.join(', ')}]. ${t.counters.swaps} swaps for ${a.length} elements.`, vars: { array: [...a], swaps: t.counters.swaps }, state: { array: [...a], display: 'cells' } });
    return t.steps;
  }
  let sum = 0;
  let max = a[0];
  t.step({ line: 'init', message: `sum = 0, max = a[0] = ${a[0]}. Visit every index from 0 to ${a.length - 1}.`, vars: { sum, max }, state: { array: [...a], display: 'bars' } });
  for (let i = 0; i < a.length; i++) {
    t.count('elements visited');
    sum += a[i];
    const isMax = a[i] > max;
    if (isMax) max = a[i];
    const visited = Object.fromEntries(Array.from({ length: i }, (_, k) => [k, 'sorted']));
    t.step({ line: isMax ? 'new-max' : 'visit', message: `i = ${i}: sum = ${sum - a[i]} + ${a[i]} = ${sum}. ${isMax ? `${a[i]} > the old maximum, so max = ${max}.` : `${a[i]} is not larger than max = ${max}.`}`, vars: { i, value: a[i], sum, max }, state: { array: [...a], display: 'bars', marks: { ...visited, [i]: isMax ? 'found' : 'active' }, pointers: { i } } });
  }
  t.step({ line: 'done', message: `Visited all ${a.length} elements once: sum = ${sum}, max = ${max}.`, vars: { sum, max }, state: { array: [...a], display: 'bars', marks: Object.fromEntries(a.map((_, k) => [k, 'sorted'])) } });
  return t.steps;
}

// ── Insertion at an index (shift right-to-left) ─────────────────────────────
export function traceInsert(array, index, value, capacity) {
  const a = slots(array, capacity);
  let n = array.length;
  const t = createTrace({ shifts: 0 });
  const st = (marks = {}, pointers = {}) => ({ array: [...a], display: 'cells', marks, pointers, note: `size ${n}, capacity ${capacity}` });
  t.step({ line: 'init', message: `Insert ${value} at index ${index} into [${array.join(', ')}] (size ${n}, capacity ${capacity}).`, vars: { index, value, n }, state: st({ [index]: 'key' }) });
  if (n === capacity) {
    t.step({ line: 'full', message: `The array is full (size = capacity = ${capacity}). A fixed array cannot insert; a dynamic array would first grow to a bigger block.`, vars: { inserted: false, array: array.slice() }, state: st() });
    return t.steps;
  }
  for (let i = n - 1; i >= index; i--) {
    a[i + 1] = a[i];
    t.count('shifts');
    t.step({ line: 'shift', message: `Shift a[${i}] = ${a[i]} one place right into a[${i + 1}] (going from the END, so nothing is overwritten before it moves).`, vars: { i, shifts: t.counters.shifts }, state: st({ [i + 1]: 'active', [i]: 'compare' }, { i }) });
  }
  a[index] = value;
  n += 1;
  t.step({ line: 'write', message: `Slot ${index} is free: write a[${index}] = ${value}. Size is now ${n}.`, vars: { index, value }, state: st({ [index]: 'found' }) });
  const result = a.slice(0, n);
  t.step({ line: 'done', message: `Result [${result.join(', ')}]: ${t.counters.shifts} element${t.counters.shifts === 1 ? '' : 's'} shifted (n − index = ${n - 1} − ${index}).`, vars: { inserted: true, array: result, shifts: t.counters.shifts }, state: st({ [index]: 'found' }) });
  return t.steps;
}

// ── Deletion by index or by value (shift left-to-right) ─────────────────────
export function traceDelete(array, mode, target) {
  const a = [...array];
  let n = a.length;
  const t = createTrace({ comparisons: 0, shifts: 0 });
  const st = (marks = {}, pointers = {}) => ({ array: [...a], display: 'cells', marks, pointers, note: `size ${n}` });
  t.step({ line: 'init', message: mode === 'value' ? `Delete the first ${target} from [${array.join(', ')}]: first find it, then close the gap.` : `Delete the element at index ${target} from [${array.join(', ')}].`, vars: { mode, target }, state: st() });
  let k = -1;
  if (mode === 'value') {
    for (let i = 0; i < n; i++) {
      t.count('comparisons');
      const hit = a[i] === target;
      t.step({ line: 'search', message: `a[${i}] = ${a[i]} ${hit ? '=' : '≠'} ${target}${hit ? ': found it at index ' + i + '.' : '.'}`, vars: { i, found: hit }, state: st({ [i]: hit ? 'found' : 'compare' }, { i }) });
      if (hit) { k = i; break; }
    }
    if (k === -1) {
      t.step({ line: 'missing', message: `${target} is not in the array — nothing is deleted.`, vars: { deleted: false, array: [...a] }, state: st() });
      return t.steps;
    }
  } else {
    if (target < 0 || target >= n) {
      t.step({ line: 'missing', message: `Index ${target} is outside 0…${n - 1} — nothing is deleted.`, vars: { deleted: false, array: [...a] }, state: st() });
      return t.steps;
    }
    k = target;
  }
  const removed = a[k];
  for (let i = k; i < n - 1; i++) {
    a[i] = a[i + 1];
    t.count('shifts');
    t.step({ line: 'shift', message: `Shift a[${i + 1}] = ${a[i + 1]} one place left into a[${i}] (going from the FRONT of the gap).`, vars: { i, shifts: t.counters.shifts }, state: st({ [i]: 'active', [i + 1]: 'compare' }, { i }) });
  }
  a[n - 1] = null;
  n -= 1;
  t.step({ line: 'clear', message: `The last slot is now a duplicate: clear it and reduce the size to ${n}.`, vars: { size: n }, state: st({ [n]: 'eliminated' }) });
  const result = a.slice(0, n);
  t.step({ line: 'done', message: `Removed ${removed} from index ${k}: [${result.join(', ')}]. ${t.counters.shifts} element${t.counters.shifts === 1 ? '' : 's'} shifted.`, vars: { deleted: true, index: k, array: result, shifts: t.counters.shifts }, state: st() });
  return t.steps;
}
