/** Measures how long the tracers take on the largest inputs the UI allows. Run: npm run perf:traces */
import { performance } from 'node:perf_hooks';
import { it } from 'vitest';
import * as S from '../../src/algorithms/sorting';
import * as Q from '../../src/algorithms/searching';
import * as G from '../../src/algorithms/graphs';
import * as D from '../../src/algorithms/dp';
import * as T from '../../src/algorithms/trees';

const rev12 = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const dense = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 4], [2, 5], [3, 5], [4, 5], [5, 6], [6, 7], [4, 7], [3, 6], [2, 7], [1, 6]];
const CASES = [
  ['Bubble sort, reversed, n = 12', () => S.traceBubbleSort(rev12)],
  ['Insertion sort, reversed, n = 12', () => S.traceInsertionSort(rev12)],
  ['Merge sort, n = 12', () => S.traceMergeSort(rev12)],
  ['Quick sort, sorted (worst case), n = 12', () => S.traceQuickSort([...rev12].reverse())],
  ['Heap sort, n = 12', () => S.traceHeapSort(rev12)],
  ['Binary search, n = 12', () => Q.traceBinarySearch([...rev12].reverse(), 11)],
  ['BFS, 8 nodes / 14 edges', () => G.traceBfs(dense, 0)],
  ['DFS, 8 nodes / 14 edges', () => G.traceDfs(dense, 0)],
  ['0/1 knapsack, n = 5, W = 10', () => D.traceKnapsack([1, 2, 3, 4, 5], [5, 4, 8, 6, 9], 10)],
  ['Fibonacci memo, n = 15', () => D.traceFibonacci(15, 'memo')],
  ['Postorder traversal, 10 nodes', () => T.traceTraversal([50, 30, 70, 20, 40, 60, 80, 10, 25, 90], 'postorder')],
];

it('trace generation timings', () => {
  const lines = ['| Case | Steps | Median (ms) | Max (ms) |', '|---|---:|---:|---:|'];
  for (const [name, fn] of CASES) {
    fn(); // warm-up
    const times = [];
    let steps = 0;
    for (let i = 0; i < 50; i++) {
      const t0 = performance.now();
      steps = fn().length;
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    lines.push(`| ${name} | ${steps} | ${times[25].toFixed(2)} | ${times[49].toFixed(2)} |`);
  }
  console.log(lines.join('\n'));
});
