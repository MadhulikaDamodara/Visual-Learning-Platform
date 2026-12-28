/** DSA batch 1 — tracers checked against independent reference implementations (random inputs). */
import { describe, expect, it } from 'vitest';
import { traceLcs } from './dp';
import { traceDijkstra, traceTopoSort } from './graphs';
import { traceActivitySelection } from './greedy';
import { seededRandom } from '../engine/inputs';

const rng = seededRandom(7);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const randWord = (len) => Array.from({ length: len }, () => 'ABC'[randInt(0, 2)]).join('');

/** LCS length by trying every subsequence of the shorter string (independent of the DP). */
function bruteLcs(a, b) {
  let best = 0;
  const isSub = (s, t) => { let i = 0; for (const ch of t) if (ch === s[i]) i++; return i === s.length; };
  for (let mask = 0; mask < 1 << a.length; mask++) {
    const s = [...a].filter((_, i) => mask & (1 << i)).join('');
    if (s.length > best && isSub(s, b)) best = s.length;
  }
  return best;
}

describe('LCS', () => {
  it('length equals brute force, the reported string is a common subsequence, and m·n cells are filled', () => {
    const isSub = (s, t) => { let i = 0; for (const ch of t) if (ch === s[i]) i++; return i === s.length; };
    for (let k = 0; k < 200; k++) {
      const a = randWord(randInt(0, 7));
      const b = randWord(randInt(0, 7));
      const steps = traceLcs(a, b);
      const { length, lcs } = steps.at(-1).vars;
      expect(length, `${a} / ${b}`).toBe(bruteLcs(a, b));
      expect(lcs.length).toBe(length);
      expect(isSub(lcs, a) && isSub(lcs, b)).toBe(true);
      expect(steps.at(-1).counters['cells filled']).toBe(a.length * b.length);
    }
    expect(traceLcs('ABCBDAB', 'BDCABA').at(-1).vars.length).toBe(4);   // textbook (CLRS) example
  });
});

describe('Topological sort (Kahn)', () => {
  it('outputs every vertex with all edges forward on DAGs, and reports cycles', () => {
    for (let k = 0; k < 200; k++) {
      const n = randInt(2, 7);
      const perm = [...Array(n).keys()].sort(() => rng() - 0.5);
      const edges = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rng() < 0.35) edges.push([perm[i], perm[j]]);
      if (!edges.length) edges.push([perm[0], perm[1]]);
      const steps = traceTopoSort(edges);
      const last = steps.at(-1);
      const nodes = Math.max(...edges.flat()) + 1;
      expect(last.line).toBe('done');
      const pos = Object.fromEntries(last.vars.order.map((v, i) => [v, i]));
      expect(last.vars.order).toHaveLength(nodes);
      for (const [u, v] of edges) expect(pos[u]).toBeLessThan(pos[v]);
      expect(last.counters['edges processed']).toBe(edges.length);
    }
    expect(traceTopoSort([[0, 1], [1, 2], [2, 0]]).at(-1).line).toBe('cycle');
  });
});

describe('Dijkstra', () => {
  it('distances equal Bellman–Ford on random weighted graphs', () => {
    for (let k = 0; k < 200; k++) {
      const n = randInt(2, 7);
      const edges = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rng() < 0.45) edges.push([i, j, randInt(1, 9)]);
      if (!edges.length) edges.push([0, 1, randInt(1, 9)]);
      const nodes = Math.max(...edges.flatMap(([u, v]) => [u, v])) + 1;
      const ref = Array(nodes).fill(Infinity);
      ref[0] = 0;
      for (let r = 0; r < nodes; r++) for (const [u, v, w] of edges) { ref[v] = Math.min(ref[v], ref[u] + w); ref[u] = Math.min(ref[u], ref[v] + w); }
      const got = traceDijkstra(edges, 0).at(-1).vars.dist.map((d) => (d === '∞' ? Infinity : d));
      expect(got).toEqual(ref);
    }
  });
});

describe('Activity selection', () => {
  it('chooses a maximum set of non-overlapping activities (brute force), with n − 1 comparisons', () => {
    for (let k = 0; k < 200; k++) {
      const n = randInt(1, 8);
      const intervals = Array.from({ length: n }, () => { const s = randInt(0, 10); return [s, s + randInt(1, 5)]; });
      let best = 0;
      for (let mask = 0; mask < 1 << n; mask++) {
        const pick = intervals.filter((_, i) => mask & (1 << i)).sort((a, b) => a[0] - b[0]);
        if (pick.every((a, i) => i === 0 || pick[i - 1][1] <= a[0])) best = Math.max(best, pick.length);
      }
      const last = traceActivitySelection(intervals).at(-1);
      expect(last.vars.count).toBe(best);
      expect(last.counters.comparisons).toBe(n - 1);
    }
  });
});
