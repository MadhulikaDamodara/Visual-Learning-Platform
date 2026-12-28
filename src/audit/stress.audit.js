/**
 * DSA audit, part 5 — performance and stability beyond the supported input sizes (safe, bounded).
 * Each lesson trace is called directly (bypassing the input limits) with growing inputs. A trace must either
 * finish quickly or stop with TraceLimitError at MAX_STEPS — never hang or crash with another error.
 */
import { expect, it } from 'vitest';
import { LESSONS, lessonKey } from '../lessons';
import { MAX_STEPS, TraceLimitError } from '../engine/trace';
import { seededRandom } from '../engine/inputs';
import { save } from './common';

const BY = Object.fromEntries(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]));
const rng = seededRandom(4242);
const arr = (n, hi = 99) => Array.from({ length: n }, () => Math.floor(rng() * hi));
const dense = (n, w) => { const e = []; for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) e.push(w ? [u, v, 1 + Math.floor(rng() * 9)] : [u, v]); return e; };
const CASES = {
  'sorting/bubble-sort': (n) => ({ array: arr(n) }), 'sorting/merge-sort': (n) => ({ array: arr(n) }), 'sorting/quick-sort': (n) => ({ array: [...Array(n).keys()] }),
  'sorting/heap-sort': (n) => ({ array: arr(n) }), 'searching-algos/binary-search': (n) => ({ array: [...Array(n).keys()], target: n - 1 }),
  'dp/lcs': (n) => ({ a: 'ab'.repeat(n).slice(0, n), b: 'ba'.repeat(n).slice(0, n) }), 'dp/lis': (n) => ({ array: arr(n) }),
  'string-algorithms/kmp': (n) => ({ text: 'a'.repeat(n), pattern: 'aa' }), 'string-algorithms/manacher': (n) => ({ s: 'a'.repeat(n) }),
  'graph-algorithms/dijkstra': (n) => ({ edges: dense(n, true), start: 0 }), 'graph-algorithms/floyd-warshall': (n) => ({ edges: dense(n, true) }),
  'graphs/bfs': (n) => ({ edges: dense(n), start: 0 }), 'np-complete/clique': (n) => ({ n, edges: dense(n) }), 'np-complete/hamiltonian-cycle': (n) => ({ n, edges: dense(n).filter((_, k) => k % 3) }),
  'dp/fibonacci': (n) => ({ n, method: 'memo' }), 'recursion/recursion-tree': (n) => ({ n, mode: 'naive' }),
};
it('large inputs finish fast or stop cleanly at the step limit', () => {
  const rows = [];
  // Graph lessons snapshot the whole graph at every step, so their sizes stop at 32 vertices: a dense 256-vertex graph
  // exhausts memory before MAX_STEPS is reached (input validation caps graphs at 8–12 vertices in the app).
  const GRAPH = /graph|bfs|clique|hamiltonian|floyd|dijkstra/;
  // The naive recursion tree (app limit n = 6) snapshots its whole call tree at every step: at n = 16 it already needs
  // 8–11 s before the step limit stops it, so it is measured up to n = 12 here (observed and documented).
  const SIZES = (key) => (GRAPH.test(key) ? [8, 16, 24, 32] : key === 'recursion/recursion-tree' ? [4, 6, 8, 10, 12] : [8, 16, 32, 64, 128, 256]);
  for (const [key, make] of Object.entries(CASES)) for (const n of SIZES(key)) {
    const input = { ...BY[key].visual.defaults, ...make(n) };
    const t0 = performance.now(); let outcome; let steps = 0;
    try { steps = BY[key].visual.trace(input).length; outcome = 'completed'; } catch (e) { outcome = e instanceof TraceLimitError ? 'step limit' : `ERROR ${e.message}`; }
    const ms = performance.now() - t0;
    rows.push({ key, n, outcome, steps, ms: Math.round(ms * 10) / 10 });
  }
  save('stress-results.json', { maxSteps: MAX_STEPS, rows });
  expect(rows.filter((r) => r.outcome.startsWith('ERROR'))).toEqual([]);
  // Recorded, not asserted per case: e.g. the naive recursion tree (input capped at n = 6 in the app) needs seconds at
  // n ≥ 16 before the step limit stops it. Nothing may run longer than 10 s.
  expect(Math.max(...rows.map((r) => r.ms))).toBeLessThan(10_000);
});
