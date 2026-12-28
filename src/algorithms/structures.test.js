import { describe, expect, it } from 'vitest';
import { traceBinarySearch, traceBuildPrefix, traceLinearSearch, traceSlidingWindow } from './searching';
import { traceBalanced, traceCircularQueue, traceQueueOps, traceStackOps } from './stackQueue';
import { listValues, traceLinkedListOps, traceReverse } from './linkedList';
import { buildBst, inorderValues, isBst, traceBstOps, traceTraversal } from './trees';
import { adjacency, traceBfs, traceDfs } from './graphs';
import { naiveCalls, traceFibonacci, traceKnapsack } from './dp';
import { randomDistinct, randomInts, seededRandom } from '../engine/inputs';

const last = (steps) => steps.at(-1);

describe('searching', () => {
  it('linear search finds the first occurrence or reports -1', () => {
    expect(last(traceLinearSearch([4, 2, 7, 2], 2)).vars.result).toBe(1);
    expect(last(traceLinearSearch([4, 2, 7], 9)).vars.result).toBe(-1);
    expect(last(traceLinearSearch([4, 2, 7], 9)).counters.comparisons).toBe(3);
  });

  it('binary search agrees with indexOf on 300 random sorted arrays and uses ≤ ⌊log2 n⌋+1 comparisons', () => {
    const rng = seededRandom(99);
    for (let k = 0; k < 300; k++) {
      const n = 1 + Math.floor(rng() * 12);
      const a = randomDistinct(n, -50, 50, rng).sort((x, y) => x - y);
      const target = rng() < 0.6 ? a[Math.floor(rng() * n)] : Math.floor(rng() * 101) - 50;
      const end = last(traceBinarySearch(a, target));
      expect(end.vars.result).toBe(a.indexOf(target));
      expect(end.counters.comparisons).toBeLessThanOrEqual(Math.floor(Math.log2(n)) + 1);
    }
  });

  it('prefix sums answer range queries correctly', () => {
    const rng = seededRandom(5);
    for (let k = 0; k < 100; k++) {
      const a = randomInts(1 + Math.floor(rng() * 10), -20, 20, rng);
      const l = Math.floor(rng() * a.length);
      const r = l + Math.floor(rng() * (a.length - l));
      const end = last(traceBuildPrefix(a, l, r));
      expect(end.vars.sum).toBe(a.slice(l, r + 1).reduce((s, x) => s + x, 0));
      expect(end.state.rows[0].values).toHaveLength(a.length + 1);
    }
  });

  it('sliding window finds the maximum window sum (checked by brute force)', () => {
    const rng = seededRandom(11);
    for (let t = 0; t < 100; t++) {
      const a = randomInts(2 + Math.floor(rng() * 10), -20, 20, rng);
      const k = 1 + Math.floor(rng() * a.length);
      let brute = -Infinity;
      for (let i = 0; i + k <= a.length; i++) brute = Math.max(brute, a.slice(i, i + k).reduce((s, x) => s + x, 0));
      expect(last(traceSlidingWindow(a, k)).vars.best).toBe(brute);
    }
  });
});

describe('stack and queue', () => {
  it('stack enforces LIFO, overflow and underflow', () => {
    const steps = traceStackOps([{ op: 'push', arg: 1 }, { op: 'push', arg: 2 }, { op: 'push', arg: 3 }, { op: 'pop' }, { op: 'peek' }, { op: 'pop' }, { op: 'pop' }, { op: 'pop' }], 5);
    expect(last(steps).state.output).toEqual([3, 2, 1]);
    expect(steps.some((s) => s.state.note === 'Underflow!')).toBe(true);
    const full = traceStackOps([{ op: 'push', arg: 1 }, { op: 'push', arg: 2 }, { op: 'push', arg: 3 }], 2);
    expect(last(full).state.items).toEqual([1, 2]);
    expect(full.some((s) => s.state.note === 'Overflow!')).toBe(true);
  });

  it.each([
    ['()', true], ['([]{})', true], ['(]', false], ['((', false], ['())', false], ['a+(b*c)', true], ['{[(])}', false], ['', true],
  ])('balanced brackets: %j → %s', (s, expected) => {
    const steps = traceBalanced(s);
    expect(last(steps).state.result).toBe(expected);
  });

  it('simple queue is FIFO and reports underflow', () => {
    const steps = traceQueueOps([{ op: 'enqueue', arg: 5 }, { op: 'enqueue', arg: 7 }, { op: 'dequeue' }, { op: 'peek' }, { op: 'dequeue' }, { op: 'dequeue' }]);
    expect(last(steps).state.output).toEqual([5, 7]);
    expect(steps.some((s) => s.state.note === 'Underflow!')).toBe(true);
  });

  it('circular queue wraps around and matches a reference queue', () => {
    const rng = seededRandom(3);
    for (let trial = 0; trial < 100; trial++) {
      const k = 2 + Math.floor(rng() * 5);
      const ops = [];
      const ref = [];
      const expectedOut = [];
      for (let i = 0; i < 10; i++) {
        if (rng() < 0.6) {
          const v = Math.floor(rng() * 50);
          ops.push({ op: 'enqueue', arg: v });
          if (ref.length < k) ref.push(v);
        } else {
          ops.push({ op: 'dequeue' });
          if (ref.length) expectedOut.push(ref.shift());
        }
      }
      const end = last(traceCircularQueue(ops, k)).state;
      expect(end.output).toEqual(expectedOut);
      expect(end.size).toBe(ref.length);
      const contents = Array.from({ length: end.size }, (_, i) => end.buffer[(end.front + i) % k]);
      expect(contents).toEqual(ref);
    }
  });
});

describe('linked list', () => {
  it('applies operations like an array model', () => {
    const steps = traceLinkedListOps([10, 20, 30], [
      { op: 'insertHead', arg: 5 }, { op: 'insertTail', arg: 40 }, { op: 'delete', arg: 20 }, { op: 'delete', arg: 5 }, { op: 'delete', arg: 99 }, { op: 'search', arg: 30 },
    ]);
    expect(listValues(last(steps).state)).toEqual([10, 30, 40]);
    expect(steps.some((s) => s.line === 's-found')).toBe(true);
    expect(steps.some((s) => s.line === 'd-none')).toBe(true);
  });

  it('insertTail into an empty list makes the node the head', () => {
    expect(listValues(last(traceLinkedListOps([], [{ op: 'insertTail', arg: 1 }])).state)).toEqual([1]);
  });

  it('display order always matches list order (singly operations)', () => {
    const steps = traceLinkedListOps([1, 2, 3], [{ op: 'insertHead', arg: 0 }, { op: 'delete', arg: 2 }, { op: 'insertTail', arg: 9 }]);
    const s = last(steps).state;
    expect(s.nodes.map((n) => n.val)).toEqual(listValues(s));
  });

  it.each([[[1, 2, 3, 4]], [[7]], [[]]])('reversal of %j', (values) => {
    const steps = traceReverse(values);
    expect(listValues(last(steps).state)).toEqual([...values].reverse());
    expect(last(steps).counters['links reversed']).toBe(values.length);
  });
});

describe('binary search tree', () => {
  it('keeps the BST property through random operations', () => {
    const rng = seededRandom(21);
    for (let trial = 0; trial < 60; trial++) {
      const initial = randomDistinct(6, 1, 60, rng);
      const ops = Array.from({ length: 6 }, () => ({ op: ['insert', 'delete', 'search'][Math.floor(rng() * 3)], arg: 1 + Math.floor(rng() * 60) }));
      const model = new Set(initial);
      for (const o of ops) { if (o.op === 'insert') model.add(o.arg); if (o.op === 'delete') model.delete(o.arg); }
      const end = last(traceBstOps(initial, ops)).state;
      expect(isBst(end.root)).toBe(true);
      expect(inorderValues(end.root)).toEqual([...model].sort((a, b) => a - b));
    }
  });

  it('deleting a node with two children uses the in-order successor', () => {
    const steps = traceBstOps([50, 30, 70, 60, 80, 65], [{ op: 'delete', arg: 50 }]);
    expect(last(steps).state.root.val).toBe(60);
    expect(steps.some((s) => s.line === 'd-successor')).toBe(true);
  });

  it.each([
    ['inorder', [20, 30, 40, 50, 60, 70, 80]],
    ['preorder', [50, 30, 20, 40, 70, 60, 80]],
    ['postorder', [20, 40, 30, 60, 80, 70, 50]],
    ['levelorder', [50, 30, 70, 20, 40, 60, 80]],
  ])('%s traversal', (order, expected) => {
    const end = last(traceTraversal([50, 30, 70, 20, 40, 60, 80], order));
    expect(end.state.lists[1].items).toEqual(expected);
  });

  it('buildBst ignores duplicates', () => {
    expect(inorderValues(buildBst([5, 3, 5, 3, 8]))).toEqual([3, 5, 8]);
  });
});

describe('graphs', () => {
  const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]];

  it('BFS visits in non-decreasing distance order with correct distances', () => {
    const end = last(traceBfs(edges, 0)).state;
    expect(end.lists[1].items).toEqual([0, 1, 2, 3, 4]);
    expect(end.sub).toEqual({ 0: 'd=0', 1: 'd=1', 2: 'd=1', 3: 'd=2', 4: 'd=3' });
    expect(end.treeEdges).toHaveLength(4); // spanning tree of 5 reachable nodes
  });

  it('DFS goes deep first and reports unreachable nodes', () => {
    const end = last(traceDfs([[0, 1], [0, 2], [1, 3], [2, 3], [5, 6]], 0));
    expect(end.state.lists[1].items).toEqual([0, 1, 3, 2]);
    expect(end.message).toContain('Not reachable');
  });

  it('adjacency lists are symmetric and sorted', () => {
    expect(adjacency(4, [[2, 0], [0, 1], [3, 0]])).toEqual([[1, 2, 3], [0], [0], [0]]);
  });

  it('BFS distances equal shortest path lengths on random graphs', () => {
    const rng = seededRandom(8);
    for (let trial = 0; trial < 50; trial++) {
      const n = 6;
      const es = [];
      for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) if (rng() < 0.35) es.push([u, v]);
      if (!es.length) continue;
      const end = last(traceBfs(es, 0)).state;
      // Floyd–Warshall reference
      const d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
      for (const [u, v] of es) { d[u][v] = 1; d[v][u] = 1; }
      for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
      for (const [node, label] of Object.entries(end.sub)) expect(label).toBe(`d=${d[0][node]}`);
    }
  });
});

describe('dynamic programming', () => {
  const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));

  it.each([0, 1, 2, 5, 10, 15])('fibonacci(%i) by tabulation and memoisation', (n) => {
    expect(last(traceFibonacci(n, 'tab')).state.table[0][n]).toBe(fib(n));
    expect(last(traceFibonacci(n, 'memo')).state.table[0][n]).toBe(fib(n));
  });

  it('memoised fib makes 2n−1 calls for n ≥ 1 (vs exponential naive calls)', () => {
    expect(last(traceFibonacci(10, 'memo')).counters.calls).toBe(19);
    expect(naiveCalls(10)).toBe(177);
  });

  it('knapsack matches brute force over all subsets', () => {
    const rng = seededRandom(17);
    for (let trial = 0; trial < 60; trial++) {
      const n = 1 + Math.floor(rng() * 4);
      const w = randomInts(n, 1, 6, rng);
      const v = randomInts(n, 1, 15, rng);
      const W = 1 + Math.floor(rng() * 10);
      let best = 0;
      for (let mask = 0; mask < 1 << n; mask++) {
        let tw = 0;
        let tv = 0;
        for (let i = 0; i < n; i++) if (mask & (1 << i)) { tw += w[i]; tv += v[i]; }
        if (tw <= W) best = Math.max(best, tv);
      }
      const end = last(traceKnapsack(w, v, W));
      expect(end.vars.best).toBe(best);
      const chosen = end.state.lists[0].items.map((s) => Number(s.slice(1)) - 1);
      expect(chosen.reduce((s, i) => s + w[i], 0)).toBeLessThanOrEqual(W);
      expect(chosen.reduce((s, i) => s + v[i], 0)).toBe(best);
    }
  });
});
