import { describe, expect, it } from 'vitest';
import { traceHeapify, traceMinHeap } from './heaps';
import { seededRandom } from '../engine/inputs';

const isMinHeap = (a) => a.every((v, i) => i === 0 || a[Math.floor((i - 1) / 2)] <= v);

describe('min-heap operations', () => {
  it('extracts values in ascending order and keeps the heap property (300 random runs)', () => {
    const rng = seededRandom(21);
    for (let run = 0; run < 300; run++) {
      const ops = [];
      const ref = [];
      const extracted = [];
      for (let k = 0; k < 12; k++) {
        if (rng() < 0.6) { const x = Math.floor(rng() * 50); ops.push({ op: 'insert', arg: x }); ref.push(x); } else {
          ops.push({ op: 'extractMin' });
          if (ref.length) { ref.sort((x, y) => x - y); extracted.push(ref.shift()); }
        }
      }
      const steps = traceMinHeap(ops);
      const last = steps.at(-1).state;
      expect(isMinHeap(last.array)).toBe(true);
      expect([...last.array].sort((x, y) => x - y)).toEqual([...ref].sort((x, y) => x - y));
      expect(last.rows[0].values).toEqual(extracted);
      // after every completed operation the heap property holds
      steps.forEach((s, k) => { if (steps[k + 1]?.line && ['insert', 'extract', 'peek'].includes(steps[k + 1].line)) expect(isMinHeap(s.state.array), s.message).toBe(true); });
    }
  });

  it('sift-up / sift-down cost at most the height of the heap', () => {
    const ops = Array.from({ length: 15 }, (_, k) => ({ op: 'insert', arg: 15 - k })); // decreasing: every insert climbs to the root
    const steps = traceMinHeap(ops);
    expect(steps.at(-1).state.array[0]).toBe(1);
    expect(steps.at(-1).counters.comparisons).toBeLessThanOrEqual(15 * 3);
    expect(traceMinHeap([{ op: 'extractMin' }, { op: 'peek' }]).filter((s) => s.state.note === 'Empty!')).toHaveLength(2);
  });
});

describe('heapify', () => {
  it('both methods produce a valid min-heap with the same values (300 random arrays)', () => {
    const rng = seededRandom(13);
    for (let run = 0; run < 300; run++) {
      const a = Array.from({ length: 1 + Math.floor(rng() * 12) }, () => Math.floor(rng() * 40));
      for (const method of ['bottom-up', 'insert']) {
        const out = traceHeapify(a, method).at(-1).state.array;
        expect(isMinHeap(out), `${method} ${a}`).toBe(true);
        expect([...out].sort((x, y) => x - y)).toEqual([...a].sort((x, y) => x - y));
      }
    }
  });

  it('bottom-up uses at most n swaps and 2n comparisons; insertion can need n log n', () => {
    for (const n of [7, 15, 31, 63]) {
      const desc = Array.from({ length: n }, (_, k) => n - k);
      const bu = traceHeapify(desc, 'bottom-up').at(-1).counters;
      const ins = traceHeapify(desc, 'insert').at(-1).counters;
      expect(bu.swaps).toBeLessThanOrEqual(n);
      expect(bu.comparisons).toBeLessThanOrEqual(2 * n);
      expect(ins.swaps).toBeGreaterThan(bu.swaps); // decreasing input: every insert climbs to the root
    }
  });
});

describe('find-the-error examples used in the heap lessons', () => {
  it('processing parents top-down really breaks [2, 3, 4, 1] (hp-err-1)', () => {
    const a = [2, 3, 4, 1];
    const sift = (i, n) => { for (;;) { let c = 2 * i + 1; if (c >= n) return; if (c + 1 < n && a[c + 1] < a[c]) c++; if (a[c] >= a[i]) return; [a[i], a[c]] = [a[c], a[i]]; i = c; } };
    for (let i = 0; i < Math.floor(a.length / 2); i++) sift(i, a.length);
    expect(a).toEqual([2, 1, 4, 3]);
    expect(isMinHeap(a)).toBe(false);
    expect(isMinHeap(traceHeapify([2, 3, 4, 1]).at(-1).state.array)).toBe(true);
  });
});
