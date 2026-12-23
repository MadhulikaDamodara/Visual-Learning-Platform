/** DSA batch 3 — tracers checked against independent reference implementations (random inputs). */
import { describe, expect, it } from 'vitest';
import { traceMatrixChain } from './dp';
import { traceBellmanFord, traceKruskal, traceUnionFind } from './graphAlgorithms';
import { seededRandom } from '../engine/inputs';

const rng = seededRandom(23);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

describe('Union-find', () => {
  it('connectivity and set count match a graph search; parent links stay within the union-by-rank bound', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(2, 8);
      const unions = Array.from({ length: randInt(1, 7) }, () => [randInt(0, n - 1), randInt(0, n - 1)]);
      const query = [randInt(0, n - 1), randInt(0, n - 1)];
      const adj = Array.from({ length: n }, () => []);
      for (const [a, b] of unions) { adj[a].push(b); adj[b].push(a); }
      const comp = Array(n).fill(-1);
      let c = 0;
      for (let s = 0; s < n; s++) {
        if (comp[s] !== -1) continue;
        const stack = [s];
        comp[s] = c;
        while (stack.length) for (const v of adj[stack.pop()]) if (comp[v] === -1) { comp[v] = c; stack.push(v); }
        c++;
      }
      const last = traceUnionFind(n, unions, query).at(-1);
      expect(last.vars.connected).toBe(comp[query[0]] === comp[query[1]]);
      expect(last.vars.sets).toBe(c);
      const finds = 2 * unions.length + 2;
      expect(last.counters['parent links followed']).toBeLessThanOrEqual(finds * Math.floor(Math.log2(n)));
    }
  });
});

describe('Kruskal', () => {
  it('total weight equals Prim\'s algorithm on connected random graphs', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(2, 7);
      const edges = [];
      for (let v = 1; v < n; v++) edges.push([randInt(0, v - 1), v, randInt(1, 20)]);
      for (let e = 0; e < randInt(0, 6); e++) {
        const u = randInt(0, n - 1); const v = randInt(0, n - 1);
        if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([u, v, randInt(1, 20)]);
      }
      const inTree = new Set([0]);
      let prim = 0;
      while (inTree.size < n) {
        let best = null;
        for (const [u, v, w] of edges) if (inTree.has(u) !== inTree.has(v) && (!best || w < best[2])) best = [u, v, w];
        inTree.add(best[0]); inTree.add(best[1]); prim += best[2];
      }
      const last = traceKruskal(edges).at(-1);
      expect(last.vars.total).toBe(prim);
      expect(last.vars.edges).toBe(n - 1);
    }
  });
});

describe('Bellman–Ford', () => {
  it('distances and negative-cycle detection match Floyd–Warshall', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(2, 6);
      const edges = [];
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && rng() < 0.3) edges.push([u, v, randInt(-4, 9)]);
      if (!edges.length) edges.push([0, 1, 3]);
      const N = Math.max(...edges.flatMap(([u, v]) => [u, v])) + 1;
      const d = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (i === j ? 0 : Infinity)));
      for (const [u, v, w] of edges) d[u][v] = Math.min(d[u][v], w);
      for (let m = 0; m < N; m++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (d[i][m] + d[m][j] < d[i][j]) d[i][j] = d[i][m] + d[m][j];
      const negReachable = Array.from({ length: N }, (_, v) => v).some((v) => d[0][v] < Infinity && d[v][v] < 0);
      const last = traceBellmanFord(edges, 0).at(-1);
      expect(last.vars.negativeCycle).toBe(negReachable);
      if (!negReachable) expect(last.vars.dist.map((x) => (x === '∞' ? Infinity : x))).toEqual(d[0]);
    }
  });
});

describe('Matrix-chain multiplication', () => {
  it('equals brute-force recursion over every parenthesisation; (n³ − n)/6 split points', () => {
    for (let k = 0; k < 200; k++) {
      const n = randInt(1, 6);
      const p = Array.from({ length: n + 1 }, () => randInt(1, 30));
      const brute = (i, j) => (i === j ? 0 : Math.min(...Array.from({ length: j - i }, (_, x) => brute(i, i + x) + brute(i + x + 1, j) + p[i] * p[i + x + 1] * p[j + 1])));
      const last = traceMatrixChain(p).at(-1);
      expect(last.vars.best).toBe(brute(0, n - 1));
      expect(last.counters['split points tried']).toBe((n ** 3 - n) / 6);
    }
  });
});
