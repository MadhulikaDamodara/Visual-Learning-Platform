/**
 * Sorting tracers. Each function sorts a COPY of the input with the real
 * algorithm and records a step at every comparison, swap/write and decision.
 * The `line` of each step matches a marker in the lesson's code listings.
 */
import { createTrace } from '../engine/trace';

const sortedMarks = (from, to, extra = {}) => {
  const m = {};
  for (let k = from; k <= to; k++) m[k] = 'sorted';
  return { ...m, ...extra };
};

const allSorted = (n) => sortedMarks(0, n - 1);

// ── Bubble sort (with early exit) ───────────────────────────────────────────
export function traceBubbleSort(input) {
  const a = [...input];
  const n = a.length;
  const t = createTrace({ comparisons: 0, swaps: 0 });
  const done = {}; // indices known to be in final position
  t.step({ line: null, message: `Start with ${n} elements. Each pass compares neighbours and pushes the largest remaining value to the end.`, vars: { n }, state: { array: a, marks: {} } });

  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    t.step({ line: 'outer', message: `Pass ${i + 1}: scan indices 0 to ${n - 2 - i}. After this pass, index ${n - 1 - i} will hold its final value.`, vars: { n, i, swapped }, state: { array: a, marks: { ...done } } });
    for (let j = 0; j < n - 1 - i; j++) {
      t.count('comparisons');
      const bigger = a[j] > a[j + 1];
      t.step({
        line: 'compare',
        message: `Compare a[${j}]=${a[j]} and a[${j + 1}]=${a[j + 1]}: ${bigger ? `${a[j]} > ${a[j + 1]}, so they are out of order` : `${a[j]} ≤ ${a[j + 1]}, already in order — no swap`}.`,
        vars: { n, i, j, swapped },
        state: { array: a, marks: { ...done, [j]: 'compare', [j + 1]: 'compare' }, pointers: { j, 'j+1': j + 1 } },
      });
      if (bigger) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swapped = true;
        t.count('swaps');
        t.step({
          line: 'swap',
          message: `Swap them: ${a[j + 1]} moves right, ${a[j]} moves left.`,
          vars: { n, i, j, swapped },
          state: { array: a, marks: { ...done, [j]: 'swap', [j + 1]: 'swap' }, pointers: { j, 'j+1': j + 1 } },
        });
      }
    }
    done[n - 1 - i] = 'sorted';
    if (!swapped) {
      for (let k = 0; k < n; k++) done[k] = 'sorted';
      t.step({ line: 'check', message: `No swaps in pass ${i + 1}, so every neighbour pair is in order — the array is sorted. Stop early.`, vars: { n, i, swapped }, state: { array: a, marks: { ...done } } });
      break;
    }
    t.step({ line: 'check', message: `End of pass ${i + 1}: ${a[n - 1 - i]} is now fixed at index ${n - 1 - i}. There were swaps, so continue.`, vars: { n, i, swapped }, state: { array: a, marks: { ...done } } });
  }
  t.step({ line: 'done', message: `Sorted: [${a.join(', ')}].`, vars: { n }, state: { array: a, marks: allSorted(n) } });
  return t.steps;
}

// ── Selection sort ──────────────────────────────────────────────────────────
export function traceSelectionSort(input) {
  const a = [...input];
  const n = a.length;
  const t = createTrace({ comparisons: 0, swaps: 0 });
  const fixed = (upto) => sortedMarks(0, upto - 1);
  t.step({ line: null, message: `Start with ${n} elements. Repeatedly select the smallest value of the unsorted part and place it at the front.`, vars: { n }, state: { array: a } });

  for (let i = 0; i < n - 1; i++) {
    let m = i;
    t.step({ line: 'init-min', message: `Pass ${i + 1}: assume a[${i}]=${a[i]} is the minimum of the unsorted part a[${i}..${n - 1}].`, vars: { i, minIdx: m }, state: { array: a, marks: { ...fixed(i), [m]: 'min' }, pointers: { i, min: m } } });
    for (let j = i + 1; j < n; j++) {
      t.count('comparisons');
      const smaller = a[j] < a[m];
      t.step({ line: 'compare', message: `Is a[${j}]=${a[j]} smaller than the current minimum ${a[m]}? ${smaller ? 'Yes.' : 'No.'}`, vars: { i, j, minIdx: m }, state: { array: a, marks: { ...fixed(i), [m]: 'min', [j]: 'compare' }, pointers: { i, j, min: m } } });
      if (smaller) {
        m = j;
        t.step({ line: 'new-min', message: `New minimum found: ${a[m]} at index ${m}.`, vars: { i, j, minIdx: m }, state: { array: a, marks: { ...fixed(i), [m]: 'min' }, pointers: { i, j, min: m } } });
      }
    }
    if (m !== i) {
      [a[i], a[m]] = [a[m], a[i]];
      t.count('swaps');
      t.step({ line: 'swap', message: `Swap the minimum ${a[i]} into position ${i} (it trades places with ${a[m]}).`, vars: { i, minIdx: m }, state: { array: a, marks: { ...fixed(i), [i]: 'swap', [m]: 'swap' }, pointers: { i, min: m } } });
    } else {
      t.step({ line: 'swap', message: `The minimum is already at index ${i}; no swap needed.`, vars: { i, minIdx: m }, state: { array: a, marks: { ...fixed(i), [i]: 'sorted' }, pointers: { i } } });
    }
  }
  t.step({ line: 'done', message: `Sorted: [${a.join(', ')}]. The last element is automatically in place.`, vars: { n }, state: { array: a, marks: allSorted(n) } });
  return t.steps;
}

// ── Insertion sort ──────────────────────────────────────────────────────────
export function traceInsertionSort(input) {
  const a = [...input];
  const n = a.length;
  const t = createTrace({ comparisons: 0, shifts: 0 });
  const left = (upto) => sortedMarks(0, upto, {}); // a[0..upto] sorted relative to each other
  t.step({ line: null, message: 'a[0] alone is a sorted prefix. Insert every later element into its correct place in that prefix.', vars: { n }, state: { array: a, marks: { 0: 'sorted' } } });

  for (let i = 1; i < n; i++) {
    const key = a[i];
    let j = i - 1;
    t.step({ line: 'key', message: `Take key = a[${i}] = ${key}. The prefix a[0..${i - 1}] is sorted; find where ${key} belongs.`, vars: { i, j, key }, state: { array: a, marks: { ...left(i - 1), [i]: 'key' }, pointers: { i, j } } });
    while (j >= 0) {
      t.count('comparisons');
      const greater = a[j] > key;
      t.step({ line: 'compare', message: `Is a[${j}]=${a[j]} > key ${key}? ${greater ? `Yes — shift ${a[j]} one place right.` : 'No — the key goes just after it.'}`, vars: { i, j, key }, state: { array: a, marks: { ...left(i - 1), [j]: 'compare', [j + 1]: 'key' }, pointers: { j } } });
      if (!greater) break;
      a[j + 1] = a[j];
      t.count('shifts');
      t.step({ line: 'shift', message: `Copy ${a[j]} from index ${j} to ${j + 1}. (Index ${j} will be overwritten later.)`, vars: { i, j, key }, state: { array: a, marks: { ...left(i - 1), [j + 1]: 'swap', [j]: 'key' }, pointers: { j } } });
      j--;
    }
    if (j < 0) {
      t.step({ line: 'compare', message: `Reached the start (j = -1): ${key} is smaller than everything in the prefix.`, vars: { i, j, key }, state: { array: a, marks: { ...left(i - 1), 0: 'key' }, pointers: {} } });
    }
    a[j + 1] = key;
    t.step({ line: 'insert', message: `Place key ${key} at index ${j + 1}. Now a[0..${i}] is sorted.`, vars: { i, j, key }, state: { array: a, marks: { ...left(i), [j + 1]: 'found' }, pointers: {} } });
  }
  t.step({ line: 'done', message: `Sorted: [${a.join(', ')}].`, vars: { n }, state: { array: a, marks: allSorted(n) } });
  return t.steps;
}

// ── Merge sort (top-down) ───────────────────────────────────────────────────
export function traceMergeSort(input) {
  const a = [...input];
  const n = a.length;
  const t = createTrace({ comparisons: 0, writes: 0 });
  t.step({ line: null, message: 'Merge sort: split the array in halves until pieces have one element, then merge sorted pieces back together.', vars: { n }, state: { array: a } });

  const rec = (lo, hi, depth) => {
    if (lo >= hi) {
      t.step({ line: 'base', message: `a[${lo}..${hi}] has ${hi - lo + 1} element — already sorted (base case).`, vars: { lo, hi, depth }, state: { array: a, range: [lo, hi], marks: { [lo]: 'active' } } });
      return;
    }
    const mid = Math.floor((lo + hi) / 2);
    t.step({ line: 'split', message: `Split a[${lo}..${hi}] into a[${lo}..${mid}] and a[${mid + 1}..${hi}] (mid = ${mid}).`, vars: { lo, mid, hi, depth }, state: { array: a, range: [lo, hi], pointers: { lo, mid, hi } } });
    rec(lo, mid, depth + 1);
    rec(mid + 1, hi, depth + 1);

    const L = a.slice(lo, mid + 1);
    const R = a.slice(mid + 1, hi + 1);
    const rows = (li, rj) => [
      { label: 'left', values: L, marks: li < L.length ? { [li]: 'compare' } : {} },
      { label: 'right', values: R, marks: rj < R.length ? { [rj]: 'compare' } : {} },
    ];
    t.step({ line: 'copy', message: `Merge: copy the sorted halves left=[${L.join(', ')}] and right=[${R.join(', ')}].`, vars: { lo, mid, hi }, state: { array: a, range: [lo, hi], rows: rows(0, 0) } });
    let i = 0;
    let j = 0;
    let k = lo;
    while (i < L.length && j < R.length) {
      t.count('comparisons');
      const takeLeft = L[i] <= R[j];
      t.step({ line: 'compare', message: `Compare left[${i}]=${L[i]} with right[${j}]=${R[j]}: take ${takeLeft ? `${L[i]} from the left (≤ keeps equal values in order — stable)` : `${R[j]} from the right`}.`, vars: { lo, hi, i, j, k }, state: { array: a, range: [lo, hi], rows: rows(i, j), marks: { [k]: 'active' }, pointers: { k } } });
      a[k] = takeLeft ? L[i++] : R[j++];
      t.count('writes');
      t.step({ line: takeLeft ? 'take-left' : 'take-right', message: `Write ${a[k]} into a[${k}].`, vars: { lo, hi, i, j, k }, state: { array: a, range: [lo, hi], rows: rows(i, j), marks: { [k]: 'swap' }, pointers: { k } } });
      k++;
    }
    while (i < L.length) {
      a[k] = L[i++];
      t.count('writes');
      t.step({ line: 'rest', message: `Right half is used up; copy the remaining left value ${a[k]} into a[${k}].`, vars: { lo, hi, i, j, k }, state: { array: a, range: [lo, hi], rows: rows(i, j), marks: { [k]: 'swap' }, pointers: { k } } });
      k++;
    }
    while (j < R.length) {
      a[k] = R[j++];
      t.count('writes');
      t.step({ line: 'rest', message: `Left half is used up; copy the remaining right value ${a[k]} into a[${k}].`, vars: { lo, hi, i, j, k }, state: { array: a, range: [lo, hi], rows: rows(i, j), marks: { [k]: 'swap' }, pointers: { k } } });
      k++;
    }
    t.step({ line: 'merge-call', message: `a[${lo}..${hi}] is now sorted: [${a.slice(lo, hi + 1).join(', ')}].`, vars: { lo, hi }, state: { array: a, range: [lo, hi], marks: sortedMarks(lo, hi) } });
  };
  rec(0, n - 1, 0);
  t.step({ line: 'done', message: `Sorted: [${a.join(', ')}].`, vars: { n }, state: { array: a, marks: allSorted(n) } });
  return t.steps;
}

// ── Quick sort (Lomuto partition, last element as pivot) ────────────────────
export function traceQuickSort(input) {
  const a = [...input];
  const n = a.length;
  const t = createTrace({ comparisons: 0, swaps: 0 });
  const final = {};
  t.step({ line: null, message: 'Quick sort: pick a pivot, partition so smaller-or-equal values go left of it and larger go right, then sort each side.', vars: { n }, state: { array: a } });

  const rec = (lo, hi) => {
    if (lo >= hi) {
      if (lo === hi) final[lo] = 'sorted';
      t.step({ line: 'check-range', message: lo === hi ? `a[${lo}..${hi}] has one element — it is in its final place.` : `Empty range (lo=${lo} > hi=${hi}) — nothing to do.`, vars: { lo, hi }, state: { array: a, marks: { ...final }, range: lo <= hi ? [lo, hi] : null } });
      return;
    }
    const pivot = a[hi];
    let i = lo - 1;
    t.step({ line: 'pivot', message: `Partition a[${lo}..${hi}] using pivot = a[${hi}] = ${pivot}. i = ${i} marks the end of the "≤ pivot" zone.`, vars: { lo, hi, pivot, i }, state: { array: a, range: [lo, hi], marks: { ...final, [hi]: 'pivot' }, pointers: { lo, hi } } });
    for (let j = lo; j < hi; j++) {
      t.count('comparisons');
      const le = a[j] <= pivot;
      t.step({ line: 'compare', message: `a[${j}]=${a[j]} ${le ? '≤' : '>'} pivot ${pivot}${le ? ' → grow the left zone and swap it in.' : ' → leave it on the right side.'}`, vars: { lo, hi, pivot, i, j }, state: { array: a, range: [lo, hi], marks: { ...final, [hi]: 'pivot', [j]: 'compare' }, pointers: { i: i >= lo ? i : null, j } } });
      if (le) {
        i++;
        [a[i], a[j]] = [a[j], a[i]];
        t.count('swaps');
        t.step({ line: 'swap', message: i === j ? `i = ${i}; a[${i}] is already in the left zone (swap with itself).` : `i = ${i}; swap a[${i}] and a[${j}] → ${a[i]} joins the left zone.`, vars: { lo, hi, pivot, i, j }, state: { array: a, range: [lo, hi], marks: { ...final, [hi]: 'pivot', [i]: 'swap', [j]: 'swap' }, pointers: { i, j } } });
      }
    }
    [a[i + 1], a[hi]] = [a[hi], a[i + 1]];
    t.count('swaps');
    final[i + 1] = 'sorted';
    t.step({ line: 'place-pivot', message: `Put the pivot ${pivot} at index ${i + 1}: everything left is ≤ ${pivot}, everything right is > ${pivot}. Its position is final.`, vars: { lo, hi, pivot, p: i + 1 }, state: { array: a, range: [lo, hi], marks: { ...final }, pointers: { p: i + 1 } } });
    rec(lo, i);
    rec(i + 2, hi);
  };
  rec(0, n - 1);
  t.step({ line: 'done', message: `Sorted: [${a.join(', ')}].`, vars: { n }, state: { array: a, marks: allSorted(n) } });
  return t.steps;
}

// ── Heap sort (max-heap) ────────────────────────────────────────────────────
export function traceHeapSort(input) {
  const a = [...input];
  const n = a.length;
  const t = createTrace({ comparisons: 0, swaps: 0 });
  const final = {};
  const st = (size, marks = {}, pointers = {}) => ({ array: a, heapSize: size, marks: { ...final, ...marks }, pointers });
  t.step({ line: null, message: 'Heap sort: view the array as a binary tree (children of i are 2i+1 and 2i+2), turn it into a max-heap, then repeatedly move the maximum to the end.', vars: { n }, state: st(n) });

  const sift = (i, size, phase) => {
    for (;;) {
      let largest = i;
      const l = 2 * i + 1;
      const r = 2 * i + 2;
      if (l < size) {
        t.count('comparisons');
        const bigger = a[l] > a[largest];
        t.step({ line: 'compare', message: `${phase}: left child a[${l}]=${a[l]} ${bigger ? '>' : '≤'} a[${largest}]=${a[largest]}.`, vars: { i, l, r, largest: bigger ? l : largest, heapSize: size }, state: st(size, { [i]: 'active', [l]: 'compare' }, { i }) });
        if (bigger) largest = l;
      }
      if (r < size) {
        t.count('comparisons');
        const bigger = a[r] > a[largest];
        t.step({ line: 'compare', message: `${phase}: right child a[${r}]=${a[r]} ${bigger ? '>' : '≤'} current largest a[${largest}]=${a[largest]}.`, vars: { i, l, r, largest: bigger ? r : largest, heapSize: size }, state: st(size, { [i]: 'active', [r]: 'compare' }, { i }) });
        if (bigger) largest = r;
      }
      if (largest === i) {
        t.step({ line: 'settled', message: `${phase}: a[${i}]=${a[i]} is at least as large as its children — heap property holds here.`, vars: { i, largest, heapSize: size }, state: st(size, { [i]: 'found' }, { i }) });
        return;
      }
      [a[i], a[largest]] = [a[largest], a[i]];
      t.count('swaps');
      t.step({ line: 'swap', message: `${phase}: swap a[${i}] and a[${largest}] so the larger value ${a[i]} moves up; continue sifting down from index ${largest}.`, vars: { i, largest, heapSize: size }, state: st(size, { [i]: 'swap', [largest]: 'swap' }, { i: largest }) });
      i = largest;
    }
  };

  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
    t.step({ line: 'build', message: `Build heap: sift down from index ${i} (the last parent first, moving towards the root).`, vars: { i, heapSize: n }, state: st(n, { [i]: 'active' }, { i }) });
    sift(i, n, 'Build');
  }
  t.step({ line: 'build', message: `Max-heap built: the largest value ${a[0]} is at the root (index 0).`, vars: { heapSize: n }, state: st(n, { 0: 'found' }) });
  for (let end = n - 1; end > 0; end--) {
    [a[0], a[end]] = [a[end], a[0]];
    t.count('swaps');
    final[end] = 'sorted';
    t.step({ line: 'extract', message: `Move the maximum ${a[end]} from the root to index ${end} (its final place). The heap shrinks to size ${end}.`, vars: { end, heapSize: end }, state: st(end, { 0: 'swap' }) });
    sift(0, end, 'Extract');
  }
  final[0] = 'sorted';
  t.step({ line: 'done', message: `Sorted: [${a.join(', ')}].`, vars: { n }, state: { array: a, heapSize: 0, marks: allSorted(n) } });
  return t.steps;
}
