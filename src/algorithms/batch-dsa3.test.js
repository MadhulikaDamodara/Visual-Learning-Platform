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

describe('Array fundamentals (batch 3b)', () => {
  it('dynamic array matches a plain list model; doubling keeps copies below 2 × elements ever stored', async () => {
    const { traceDynamicArray } = await import('./arrayBasics');
    for (let k = 0; k < 300; k++) {
      const initial = Array.from({ length: randInt(0, 4) }, () => randInt(1, 50));
      const ops = Array.from({ length: randInt(1, 8) }, () => { const r = rng(); return r < 0.6 ? { op: 'append', arg: randInt(1, 50) } : r < 0.85 ? { op: 'get', arg: randInt(-1, 6) } : { op: 'pop' }; });
      const model = [...initial];
      let stored = initial.length;
      for (const { op, arg } of ops) { if (op === 'append') { model.push(arg); stored += 1; } else if (op === 'pop') model.pop(); }
      const steps = traceDynamicArray(initial, ops);
      const last = steps.at(-1);
      expect(last.vars.array).toEqual(model);
      expect(last.vars.capacity).toBeGreaterThanOrEqual(Math.max(1, model.length));
      expect(last.vars.copies).toBeLessThan(2 * Math.max(1, stored));
      for (const s of steps.filter((x) => x.line === 'get')) expect(s.vars.address).toBe(s.state.rows[0].values[s.vars.i]);
    }
  });

  it('traversal sum/max and in-place reversal match built-ins', async () => {
    const { traceTraversal } = await import('./arrayBasics');
    for (let k = 0; k < 300; k++) {
      const a = Array.from({ length: randInt(1, 9) }, () => randInt(-20, 40));
      const s = traceTraversal(a, 'sum-max').at(-1);
      expect([s.vars.sum, s.vars.max]).toEqual([a.reduce((x, y) => x + y, 0), Math.max(...a)]);
      expect(s.counters['elements visited']).toBe(a.length);
      const r = traceTraversal(a, 'reverse').at(-1);
      expect(r.vars.array).toEqual([...a].reverse());
      expect(r.counters.swaps).toBe(Math.floor(a.length / 2));
    }
  });

  it('insertion and deletion match splice; shifts are n − k and n − 1 − k', async () => {
    const { traceInsert, traceDelete } = await import('./arrayBasics');
    for (let k = 0; k < 300; k++) {
      const a = Array.from({ length: randInt(0, 7) }, () => randInt(1, 9));
      const cap = a.length + randInt(0, 2);
      const idx = randInt(0, a.length);
      const v = randInt(10, 99);
      const ins = traceInsert(a, idx, v, cap).at(-1);
      if (a.length === cap) expect(ins.vars.inserted).toBe(false);
      else {
        const ref = [...a]; ref.splice(idx, 0, v);
        expect(ins.vars.array).toEqual(ref);
        expect(ins.counters.shifts).toBe(a.length - idx);
      }
      const target = randInt(0, 10);
      const delV = traceDelete(a, 'value', target).at(-1);
      const pos = a.indexOf(target);
      if (pos === -1) expect(delV.vars.deleted).toBe(false);
      else {
        const ref = [...a]; ref.splice(pos, 1);
        expect(delV.vars.array).toEqual(ref);
        expect([delV.counters.comparisons, delV.counters.shifts]).toEqual([pos + 1, a.length - 1 - pos]);
      }
      const di = randInt(-1, a.length);
      const delI = traceDelete(a, 'index', di).at(-1);
      if (di < 0 || di >= a.length) expect(delI.vars.deleted).toBe(false);
      else { const ref = [...a]; ref.splice(di, 1); expect(delI.vars.array).toEqual(ref); }
    }
  });
});

describe('Converted reading lessons keep mastery honest', () => {
  it('old reading-quiz answers (lesson#index) no longer count towards the interactive lesson', async () => {
    const { currentAnswers, masteryTotal } = await import('../data/lessonKeys');
    const { masteryFrom } = await import('../context/progressModel');
    const latest = { 'arrays/insertion#0': true, 'arrays/insertion#1': true, 'arrays/insertion#2': true, 'ain-mcq-1': true };
    expect(Object.keys(currentAnswers('arrays/insertion', latest))).toEqual(['ain-mcq-1']);
    expect(masteryFrom(currentAnswers('arrays/insertion', latest), masteryTotal('arrays/insertion')).correct).toBe(1);
    // reading lessons keep their quiz answers
    const reading = { 'trees/binary-tree#0': true };
    expect(currentAnswers('trees/binary-tree', reading)).toEqual(reading);
  });
});
