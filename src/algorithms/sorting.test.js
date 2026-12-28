import { describe, expect, it } from 'vitest';
import {
  traceBubbleSort, traceHeapSort, traceInsertionSort, traceMergeSort, traceQuickSort, traceSelectionSort,
} from './sorting';
import { randomInts, seededRandom } from '../engine/inputs';

const TRACERS = {
  bubble: traceBubbleSort,
  selection: traceSelectionSort,
  insertion: traceInsertionSort,
  merge: traceMergeSort,
  quick: traceQuickSort,
  heap: traceHeapSort,
};

const CASES = [
  [5, 1, 4, 2, 8],
  [1, 2, 3, 4, 5],
  [5, 4, 3, 2, 1],
  [3, 3, 1, 3, 1],
  [42],
  [2, 1],
  [-5, 10, 0, -5, 99, -99],
];

const asc = (a) => [...a].sort((x, y) => x - y);

describe.each(Object.entries(TRACERS))('%s sort tracer', (name, trace) => {
  it.each(CASES.map((c) => [c]))('sorts %j correctly and ends fully marked', (input) => {
    const steps = trace(input);
    const last = steps.at(-1);
    expect(last.state.array).toEqual(asc(input));
    expect(Object.values(last.state.marks ?? {}).filter((m) => m === 'sorted')).toHaveLength(input.length);
  });

  it('does not mutate its input', () => {
    const input = [3, 1, 2];
    trace(input);
    expect(input).toEqual([3, 1, 2]);
  });

  it('produces well-formed steps with non-decreasing counters', () => {
    const steps = trace([7, 3, 9, 1, 5, 3]);
    let prev = null;
    for (const s of steps) {
      expect(typeof s.message).toBe('string');
      expect(s.message.length).toBeGreaterThan(5);
      expect(Array.isArray(s.state.array)).toBe(true);
      if (prev) for (const k of Object.keys(s.counters)) expect(s.counters[k]).toBeGreaterThanOrEqual(prev.counters[k]);
      prev = s;
    }
  });

  it('sorts 200 random arrays (seeded) correctly', () => {
    const rng = seededRandom(1234);
    for (let k = 0; k < 200; k++) {
      const len = 1 + Math.floor(rng() * 12);
      const input = randomInts(len, -99, 99, rng);
      expect(trace(input).at(-1).state.array).toEqual(asc(input));
    }
  });

  // Swap-based sorts only: insertion sort and merge sort legitimately hold a
  // value aside (key / temp arrays) while copying, so mid-step arrays contain
  // a temporary duplicate — exactly as the real algorithm does.
  it.skipIf(name === 'insertion' || name === 'merge')('keeps every recorded state a permutation of the input', () => {
    const input = [4, 2, 4, 1, 3];
    for (const s of trace(input)) expect(asc(s.state.array)).toEqual(asc(input));
  });
});

describe('counter accuracy', () => {
  it('bubble sort counts comparisons/swaps exactly like a reference implementation', () => {
    const rng = seededRandom(7);
    for (let k = 0; k < 50; k++) {
      const input = randomInts(8, 0, 20, rng);
      const a = [...input];
      let comparisons = 0;
      let swaps = 0;
      for (let i = 0; i < a.length - 1; i++) {
        let swapped = false;
        for (let j = 0; j < a.length - 1 - i; j++) {
          comparisons++;
          if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; swaps++; swapped = true; }
        }
        if (!swapped) break;
      }
      expect(traceBubbleSort(input).at(-1).counters).toEqual({ comparisons, swaps });
    }
  });

  it('bubble sort stops after one pass on sorted input (early exit)', () => {
    const steps = traceBubbleSort([1, 2, 3, 4, 5]);
    expect(steps.at(-1).counters).toEqual({ comparisons: 4, swaps: 0 });
  });

  it('selection sort always makes n(n-1)/2 comparisons', () => {
    expect(traceSelectionSort([5, 4, 3, 2, 1, 0]).at(-1).counters.comparisons).toBe(15);
    expect(traceSelectionSort([0, 1, 2, 3, 4, 5]).at(-1).counters.comparisons).toBe(15);
  });

  it('insertion sort does n-1 comparisons and 0 shifts on sorted input', () => {
    expect(traceInsertionSort([1, 2, 3, 4, 5]).at(-1).counters).toEqual({ comparisons: 4, shifts: 0 });
  });

  it('merge sort writes n·⌈log2 n⌉ elements for n = 8', () => {
    expect(traceMergeSort([8, 7, 6, 5, 4, 3, 2, 1]).at(-1).counters.writes).toBe(24);
  });

  it('merge sort is stable-by-construction (≤ takes from the left)', () => {
    const steps = traceMergeSort([2, 1, 2]);
    const cmp = steps.filter((s) => s.line === 'compare');
    expect(cmp.some((s) => s.message.includes('take 2 from the left'))).toBe(true);
  });

  it('heap sort builds a valid max-heap before extracting', () => {
    const steps = traceHeapSort([3, 9, 2, 7, 5, 8, 1]);
    const built = steps.find((s) => s.message.startsWith('Max-heap built'));
    const h = built.state.array;
    for (let i = 0; i < h.length; i++) {
      for (const c of [2 * i + 1, 2 * i + 2]) if (c < h.length) expect(h[i]).toBeGreaterThanOrEqual(h[c]);
    }
  });

  it('quick sort marks each pivot as final once placed', () => {
    const steps = traceQuickSort([4, 7, 2, 6, 1]);
    const placed = steps.filter((s) => s.line === 'place-pivot');
    for (const s of placed) {
      const p = s.vars.p;
      const arr = s.state.array;
      const [lo, hi] = s.state.range;
      for (let k = lo; k < p; k++) expect(arr[k]).toBeLessThanOrEqual(arr[p]);
      for (let k = p + 1; k <= hi; k++) expect(arr[k]).toBeGreaterThan(arr[p]);
    }
  });
});
