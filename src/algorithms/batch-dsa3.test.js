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
    // keys that are not interactive lessons are left untouched
    const other = { 'no-such-topic/none#0': true };   // a key that is not an interactive lesson
    expect(currentAnswers('no-such-topic/none', other)).toEqual(other);
  });
});

describe('Batch 3c tracers against independent references', () => {
  it('Prim equals Kruskal on connected graphs', async () => {
    const { tracePrim } = await import('./graphAlgorithms');
    for (let k = 0; k < 300; k++) {
      const n = randInt(2, 7);
      const edges = [];
      for (let v = 1; v < n; v++) edges.push([randInt(0, v - 1), v, randInt(1, 20)]);
      for (let e = 0; e < randInt(0, 6); e++) { const u = randInt(0, n - 1); const v = randInt(0, n - 1); if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([u, v, randInt(1, 20)]); }
      expect(tracePrim(edges, randInt(0, n - 1)).at(-1).vars.total).toBe(traceKruskal(edges).at(-1).vars.total);
    }
  });

  it('Floyd–Warshall equals Bellman–Ford from every source, including negative cycles', async () => {
    const { traceFloydWarshall } = await import('./graphAlgorithms');
    for (let k = 0; k < 200; k++) {
      const n = randInt(2, 5);
      const edges = [];
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && rng() < 0.35) edges.push([u, v, randInt(-3, 9)]);
      edges.push([0, n - 1, randInt(1, 9)].slice(0, 3));
      const uniq = edges.filter(([u, v], i) => edges.findIndex(([a, b]) => a === u && b === v) === i);
      const fw = traceFloydWarshall(uniq, n).at(-1).vars;
      const anyNeg = Array.from({ length: n }, (_, s) => s).some((s) => traceBellmanFord(uniq.concat(Array.from({ length: n }, (_, v) => [s, v, 10 ** 6]).filter(([a, b]) => a !== b && !uniq.some(([x, y]) => x === a && y === b))), s).at(-1).vars.negativeCycle);
      expect(fw.negativeCycle).toBe(anyNeg);
      if (!anyNeg) {
        for (let s = 0; s < n; s++) {
          const bf = traceBellmanFord(uniq.length ? uniq : [[0, 1, 1]], s).at(-1).vars.dist;
          for (let v = 0; v < n; v++) expect(fw.dist[s][v]).toEqual(bf[v] ?? '∞');
        }
      }
    }
  });

  it('max flow equals the brute-force minimum cut (max-flow min-cut theorem)', async () => {
    const { traceFordFulkerson } = await import('./networkFlow');
    for (let k = 0; k < 300; k++) {
      const n = randInt(2, 6);
      const edges = [];
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && rng() < 0.4 && !edges.some(([a, b]) => a === v && b === u)) edges.push([u, v, randInt(1, 12)]);
      if (!edges.length) edges.push([0, n - 1, 5]);
      const s = 0; const sink = n - 1;
      let best = Infinity;
      for (let mask = 0; mask < 1 << n; mask++) {
        if (!(mask & 1) || mask & (1 << sink)) continue;
        best = Math.min(best, edges.filter(([u, v]) => mask & (1 << u) && !(mask & (1 << v))).reduce((x, e) => x + e[2], 0));
      }
      const last = traceFordFulkerson(edges, s, sink).at(-1);
      expect(last.vars.maxFlow).toBe(best);
      expect(last.vars.cut).toBe(best);
    }
  });

  it('binary tree height, size and leaves equal a direct recursive computation', async () => {
    const { traceTreeProperties, buildLevelOrder } = await import('./binaryTree');
    const height = (t) => (t ? 1 + Math.max(height(t.left), height(t.right)) : 0);
    const size = (t) => (t ? 1 + size(t.left) + size(t.right) : 0);
    const leaves = (t) => (!t ? 0 : !t.left && !t.right ? 1 : leaves(t.left) + leaves(t.right));
    for (let k = 0; k < 300; k++) {
      const values = Array.from({ length: randInt(0, 12) }, (_, i) => (i > 0 && rng() < 0.3 ? null : randInt(1, 9)));
      const tree = buildLevelOrder(values);
      const v = traceTreeProperties(values).at(-1).vars;
      expect([v.height, v.size, v.leaves]).toEqual([height(tree), size(tree), leaves(tree)]);
    }
  });

  it('string comparison agrees with the language; concatenation copies Σ prefix lengths, a builder Σ piece lengths', async () => {
    const { traceCompare, traceBuild } = await import('./stringOps');
    const word = () => Array.from({ length: randInt(0, 5) }, () => 'abcz'[randInt(0, 3)]).join('');
    for (let k = 0; k < 300; k++) {
      const a = word(); const b = word();
      expect(traceCompare(a, b).at(-1).vars.result).toBe(a < b ? -1 : a > b ? 1 : 0);
      const pieces = Array.from({ length: randInt(1, 6) }, () => word() || 'x');
      let len = 0; let concat = 0;
      for (const p of pieces) { len += p.length; concat += len; }
      expect(traceBuild(pieces, 'concat').at(-1).vars.copied).toBe(concat);
      expect(traceBuild(pieces, 'builder').at(-1).vars.copied).toBe(len);
      expect(traceBuild(pieces, 'builder').at(-1).vars.result).toBe(pieces.join(''));
    }
  });
});

describe('Ford–Fulkerson cancellation preset', () => {
  it('the second augmenting path really uses a backward edge (flow on 1>2 drops from 1 to 0)', async () => {
    const { traceFordFulkerson } = await import('./networkFlow');
    const { CANCEL } = await import('../lessons/networkFlow');
    const steps = traceFordFulkerson(CANCEL, 0, 5);
    const flow12 = steps.filter((s) => s.line === 'augment').map((s) => s.state.edges.find(([u, v]) => u === 1 && v === 2)[2]);
    expect(flow12).toEqual(['1/1', '0/1']);
    expect(steps.filter((s) => s.line === 'path')[1].vars.path).toEqual([0, 3, 2, 1, 4, 5]);
    expect(steps.at(-1).vars.maxFlow).toBe(2);
  });
});

describe('Batch 3d tracers against independent references', () => {
  it('Held–Karp TSP equals brute force over all tours', async () => {
    const { traceTsp } = await import('./advancedDp');
    const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
    for (let k = 0; k < 150; k++) {
      const n = randInt(2, 5);
      const edges = [];
      for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) if (rng() < 0.85) edges.push([u, v, randInt(1, 20)]);
      if (!edges.length || Math.max(...edges.flatMap(([u, v]) => [u, v])) !== n - 1) edges.push([0, n - 1, randInt(1, 20)]);
      const w = (a, b) => edges.find(([u, v]) => (u === a && v === b) || (u === b && v === a))?.[2] ?? Infinity;
      let best = Infinity;
      for (const p of perms(Array.from({ length: n - 1 }, (_, i) => i + 1))) {
        const tour = [0, ...p, 0];
        best = Math.min(best, tour.slice(1).reduce((s, c, i) => s + w(tour[i], c), 0));
      }
      const v = traceTsp(edges).at(-1).vars;
      expect(v.cost ?? Infinity).toBe(best);
      if (v.tour) expect(v.tour.slice(1).reduce((s, c, i) => s + w(v.tour[i], c), 0)).toBe(best);
    }
  });

  it('tree independent set equals brute force over all subsets', async () => {
    const { traceTreeIndependentSet } = await import('./advancedDp');
    const { buildLevelOrder } = await import('./binaryTree');
    for (let k = 0; k < 200; k++) {
      const values = Array.from({ length: randInt(1, 11) }, (_, i) => (i > 0 && rng() < 0.25 ? null : randInt(1, 20)));
      const root = buildLevelOrder(values);
      const nodes = []; const parent = new Map();
      const walk = (x, p) => { if (!x) return; nodes.push(x); parent.set(x, p); walk(x.left, x); walk(x.right, x); };
      walk(root, null);
      let best = 0;
      for (let mask = 0; mask < 1 << nodes.length; mask++) {
        const chosen = new Set(nodes.filter((_, i) => mask & (1 << i)));
        if ([...chosen].some((x) => chosen.has(parent.get(x)))) continue;
        best = Math.max(best, [...chosen].reduce((s, x) => s + x.val, 0));
      }
      const steps = traceTreeIndependentSet(values);
      expect(steps.at(-1).vars.best).toBe(best);
      const picked = Object.entries(steps.at(-1).state.marks).filter(([, m]) => m === 'found').map(([id]) => Number(id));
      const byId = new Map(nodes.map((x) => [x.id, x]));
      expect(picked.reduce((s, id) => s + byId.get(id).val, 0)).toBe(best);
      expect(picked.some((id) => picked.includes(parent.get(byId.get(id))?.id))).toBe(false);
    }
  });

  it('fractional knapsack equals the best fill over every item order', async () => {
    const { traceFractionalKnapsack } = await import('./greedyMore');
    const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
    for (let k = 0; k < 200; k++) {
      const items = Array.from({ length: randInt(1, 5) }, () => [randInt(1, 60), randInt(1, 20)]);
      const cap = randInt(1, 40);
      let best = 0;
      for (const p of perms(items.map((_, i) => i))) {
        let room = cap; let v = 0;
        for (const i of p) { const take = Math.min(room, items[i][1]); v += items[i][0] * (take / items[i][1]); room -= take; }
        best = Math.max(best, v);
      }
      expect(traceFractionalKnapsack(items, cap).at(-1).vars.total).toBeCloseTo(best, 9);
    }
  });

  it('Huffman: prefix-free, decodes the text, and its cost equals an independent two-queue Huffman', async () => {
    const { traceHuffman } = await import('./greedyMore');
    for (let k = 0; k < 300; k++) {
      const text = Array.from({ length: randInt(1, 24) }, () => 'aaabbcdef '[randInt(0, 9)]).join('');
      const { bits, codes } = traceHuffman(text).at(-1).vars;
      const list = Object.values(codes);
      for (const a of list) for (const b of list) if (a !== b) expect(b.startsWith(a)).toBe(false);
      const encoded = [...text].map((c) => codes[c]).join('');
      expect(encoded.length).toBe(bits);
      const inverse = Object.fromEntries(Object.entries(codes).map(([c, code]) => [code, c]));
      let out = ''; let cur = '';
      for (const bit of encoded) { cur += bit; if (inverse[cur] !== undefined) { out += inverse[cur]; cur = ''; } }
      expect(out).toBe(text);
      // independent: two-queue Huffman on the sorted frequencies (cost = Σ merged weights)
      const freq = Object.values([...text].reduce((m, c) => ({ ...m, [c]: (m[c] ?? 0) + 1 }), {})).sort((a, b) => a - b);
      if (freq.length > 1) {
        const q1 = [...freq]; const q2 = []; let cost = 0;
        const pop = () => (q2.length && (!q1.length || q2[0] < q1[0]) ? q2.shift() : q1.shift());
        while (q1.length + q2.length > 1) { const s = pop() + pop(); cost += s; q2.push(s); }
        expect(bits).toBe(cost);
      }
    }
  });
});

describe('Batch 3e string matching against independent references', () => {
  const occurrences = (text, p) => { const out = []; for (let i = text.indexOf(p); i !== -1; i = text.indexOf(p, i + 1)) out.push(i); return out; };
  const randStr = (alpha, lo, hi) => Array.from({ length: randInt(lo, hi) }, () => alpha[randInt(0, alpha.length - 1)]).join('');
  it('naive, KMP, Rabin–Karp and Z find exactly the occurrences String.indexOf finds', async () => {
    const m = await import('./stringMatching');
    for (let k = 0; k < 400; k++) {
      const p = randStr(k % 2 ? 'ab' : 'abc', 1, 4);
      const text = randStr(k % 2 ? 'ab' : 'abc', p.length, 18);
      const ref = occurrences(text, p);
      expect(m.traceNaiveMatch(text, p).at(-1).vars.matches, `naive ${text}/${p}`).toEqual(ref);
      expect(m.traceKmp(text, p).at(-1).vars.matches, `kmp ${text}/${p}`).toEqual(ref);
      expect(m.traceRabinKarp(text, p).at(-1).vars.matches, `rk ${text}/${p}`).toEqual(ref);
      expect(m.traceRabinKarp(text, p, 3).at(-1).vars.matches, `rk mod 3 ${text}/${p}`).toEqual(ref);   // many collisions, still correct
      expect(m.traceZ(text, p).at(-1).vars.matches, `z ${text}/${p}`).toEqual(ref);
    }
  });
  it('prefix function and Z array equal brute-force definitions; KMP stays within 2n + 2m comparisons', async () => {
    const m = await import('./stringMatching');
    for (let k = 0; k < 300; k++) {
      const p = randStr('aab', 1, 8);
      const lps = p.split('').map((_, i) => { let best = 0; for (let len = 1; len <= i; len++) if (p.slice(0, len) === p.slice(i - len + 1, i + 1)) best = len; return best; });
      expect(m.prefixFunction(p)).toEqual(lps);
      const text = randStr('ab', 1, 16);
      const s = `${p}$${text}`;
      const z = s.split('').map((_, i) => { if (i === 0) return 0; let q = 0; while (i + q < s.length && s[q] === s[i + q]) q++; return q; });
      expect(m.traceZ(text, p).at(-1).vars.z).toEqual(z);
      expect(m.traceKmp(text, p).at(-1).counters['character comparisons']).toBeLessThanOrEqual(2 * text.length + 2 * p.length);
    }
  });
});

describe('Batch 3f bit manipulation against independent references', () => {
  it('bitwise ops, single-bit ops, XOR fold, shifts and subset enumeration agree with arithmetic definitions', async () => {
    const b = await import('./bits');
    for (let k = 0; k < 300; k++) {
      const x = randInt(0, 255); const y = randInt(0, 255); const bit = randInt(0, 7);
      // bitwise via base-2 arithmetic (no bit operators)
      const digits = (v) => Array.from({ length: 8 }, (_, i) => Math.floor(v / 2 ** i) % 2);
      const combine = (f) => digits(x).reduce((s, d, i) => s + f(d, digits(y)[i]) * 2 ** i, 0);
      expect(b.traceBitwise(x, y, 'and').at(-1).vars.result).toBe(combine((p, q) => p * q));
      expect(b.traceBitwise(x, y, 'or').at(-1).vars.result).toBe(combine((p, q) => Math.max(p, q)));
      expect(b.traceBitwise(x, y, 'xor').at(-1).vars.result).toBe(combine((p, q) => (p + q) % 2));
      const d = digits(x)[bit];
      expect(b.traceBitOp(x, bit, 'get').at(-1).vars.result).toBe(d);
      expect(b.traceBitOp(x, bit, 'set').at(-1).vars.result).toBe(x + (1 - d) * 2 ** bit);
      expect(b.traceBitOp(x, bit, 'clear').at(-1).vars.result).toBe(x - d * 2 ** bit);
      expect(b.traceBitOp(x, bit, 'toggle').at(-1).vars.result).toBe(d ? x - 2 ** bit : x + 2 ** bit);
      const s = randInt(0, 4);
      expect(b.traceShift(x, s, 'left').at(-1).vars.value).toBe((x * 2 ** s) % 256);
      expect(b.traceShift(x, s, 'logical').at(-1).vars.value).toBe(Math.floor(x / 2 ** s));
      const signed = x >= 128 ? x - 256 : x;
      expect(b.traceShift(x, s, 'arithmetic').at(-1).vars.value).toBe(Math.floor(signed / 2 ** s));
    }
    for (let k = 0; k < 200; k++) {
      const pairs = Array.from({ length: randInt(0, 4) }, () => randInt(0, 255));
      const single = randInt(0, 255);
      const arr = [...pairs, ...pairs, single].sort(() => rng() - 0.5);
      expect(b.traceXorFold(arr).at(-1).vars.result).toBe(single);
      const values = Array.from({ length: randInt(1, 5) }, () => randInt(1, 9));
      const target = randInt(0, 20);
      // independent: recursive include/exclude count
      const count = (i, rest) => (i === values.length ? (rest === 0 ? 1 : 0) : count(i + 1, rest) + count(i + 1, rest - values[i]));
      expect(b.traceSubsets(values, target).at(-1).vars.count).toBe(count(0, target));
    }
  });
});

describe('Batch 3g tracers against independent references', () => {
  it('representation: matrix and lists agree with the edge list; components agree with a union-find', async () => {
    const g = await import('./graphBasics');
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 7);
      const edges = [];
      for (let e = 0; e < randInt(0, 8); e++) { const u = randInt(0, n - 1); const v = randInt(0, n - 1); if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([u, v]); }
      const directed = rng() < 0.5;
      const q = randInt(0, n - 1);
      const last = g.traceRepresentation(n, edges, directed, q).at(-1).vars;
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) expect(last.matrix[u][v]).toBe(edges.some(([a, b]) => (a === u && b === v) || (!directed && a === v && b === u)) ? 1 : 0);
      expect(last.neighbours).toEqual(edges.flatMap(([a, b]) => (a === q ? [b] : !directed && b === q ? [a] : [])).sort((a, b) => a - b));
      expect(last.entries).toBe(directed ? edges.length : 2 * edges.length);
      const parent = Array.from({ length: n }, (_, i) => i);
      const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
      for (const [u, v] of edges) parent[find(u)] = find(v);
      const roots = new Set(Array.from({ length: n }, (_, i) => find(i)));
      const comp = g.traceComponents(n, edges).at(-1).vars;
      expect(comp.count).toBe(roots.size);
      for (const [u, v] of edges) expect(comp.comp[u]).toBe(comp.comp[v]);
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) expect(comp.comp[u] === comp.comp[v]).toBe(find(u) === find(v));
    }
  });

  it('Fenwick and segment tree answers equal naive sums; updates change exactly one element', async () => {
    const r = await import('./rangeTrees');
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 8);
      const a = Array.from({ length: n }, () => randInt(-9, 20));
      const sum = (l, h) => a.slice(l, h + 1).reduce((s, v) => s + v, 0);
      const x = randInt(1, n); const y = randInt(x, n);
      expect(r.traceFenwick(a, 'prefix', x).at(-1).vars.result).toBe(sum(0, x - 1));
      expect(r.traceFenwick(a, 'range', x, y).at(-1).vars.result).toBe(sum(x - 1, y - 1));
      const d = randInt(-5, 5);
      const tree = r.traceFenwick(a, 'update', x, d).at(-1).vars.tree;
      const b = [...a]; b[x - 1] += d;
      for (let i = 1; i <= n; i++) expect(tree[i - 1]).toBe(b.slice(i - (i & -i), i).reduce((s, v) => s + v, 0));   // definition of tree[i]
      const l = randInt(0, n - 1); const h = randInt(l, n - 1);
      expect(r.traceSegmentTree(a, 'query', l, h).at(-1).vars.result).toBe(sum(l, h));
      const v = randInt(-9, 20);
      const upd = r.traceSegmentTree(a, 'update', l, v).at(-1).vars;
      const c = [...a]; c[l] = v;
      expect(upd.result).toBe(c.reduce((s, z) => s + z, 0));
      expect(upd.leaves).toEqual(c);
    }
  });
});

describe('Batch 3h tracers against independent references', () => {
  it('Josephus survivor and order, next greater element, sliding-window maximum', async () => {
    const m = await import('./stackQueueApps');
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 9); const step = randInt(1, 5);
      const josephus = (nn, kk) => (nn === 1 ? 0 : (josephus(nn - 1, kk) + kk) % nn);   // recurrence
      const sim = Array.from({ length: n }, (_, i) => i); const order = []; let pos = 0;   // array simulation
      while (sim.length > 1) { pos = (pos + step - 1) % sim.length; order.push(sim.splice(pos, 1)[0]); }
      const last = m.traceJosephus(n, step).at(-1).vars;
      expect(last.survivor).toBe(josephus(n, step));
      expect(last.order).toEqual(order);
      const a = Array.from({ length: randInt(1, 10) }, () => randInt(1, 9));
      expect(m.traceNextGreater(a).at(-1).vars.result).toEqual(a.map((v, i) => a.slice(i + 1).find((w) => w > v) ?? -1));
      const w = randInt(1, a.length);
      expect(m.traceSlidingMax(a, w).at(-1).vars.maxima).toEqual(a.slice(0, a.length - w + 1).map((_, i) => Math.max(...a.slice(i, i + w))));
    }
  });

  it('shunting-yard postfix equals a recursive-descent parser; the value equals JavaScript evaluation', async () => {
    const { traceInfixToPostfix } = await import('./stackQueueApps');
    // independent: recursive descent producing postfix (+ - left, * / left, ^ right)
    const toPostfix = (s) => {
      let p = 0;
      const prim = () => { if (s[p] === '(') { p++; const r = add(); p++; return r; } return s[p++]; };
      const pow = () => { const b = prim(); if (s[p] === '^') { p++; return b + pow() + '^'; } return b; };
      const mul = () => { let r = pow(); while (s[p] === '*' || s[p] === '/') { const o = s[p++]; r += pow() + o; } return r; };
      const add = () => { let r = mul(); while (s[p] === '+' || s[p] === '-') { const o = s[p++]; r += mul() + o; } return r; };
      return add();
    };
    const gen = (d) => { if (d === 0 || rng() < 0.3) return String(randInt(1, 9)); const o = '+-*/^'[randInt(0, 4)]; const e = gen(d - 1) + o + gen(d - 1); return rng() < 0.3 ? `(${e})` : e; };
    for (let k = 0; k < 400; k++) {
      const e = gen(3);
      const last = traceInfixToPostfix(e).at(-1).vars;
      expect(last.postfix, e).toBe(toPostfix(e));
      const js = Function(`return (${e.replace(/\^/g, '**')})`)();
      if (Number.isFinite(js)) expect(last.value, e).toBeCloseTo(js, 6);
    }
  });
});

describe('Batch 3i tracers against independent references', () => {
  it('two-sum, longest consecutive run, recursion-tree call counts and job sequencing', async () => {
    const m = await import('./batch3i');
    for (let k = 0; k < 300; k++) {
      const a = Array.from({ length: randInt(1, 9) }, () => randInt(-5, 15));
      const target = randInt(-5, 25);
      let ref = null;   // brute force: first i with an earlier partner; partner = the latest such j
      for (let i = 0; i < a.length && !ref; i++) for (let j = i - 1; j >= 0; j--) if (a[i] + a[j] === target) { ref = [j, i]; break; }
      expect(m.traceTwoSum(a, target).at(-1).vars.pair).toEqual(ref);
      const sorted = [...new Set(a)].sort((x, y) => x - y);
      let best = 0; let run = 0;
      sorted.forEach((v, i) => { run = i && v === sorted[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
      expect(m.traceLongestConsecutive(a).at(-1).vars.best).toBe(best);
    }
    const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
    const naiveCalls = (n) => (n < 2 ? 1 : 1 + naiveCalls(n - 1) + naiveCalls(n - 2));
    for (let n = 0; n <= 7; n++) {
      const naive = m.traceFibTree(n, false).at(-1).vars;
      expect([naive.value, naive.calls]).toEqual([fib(n), naiveCalls(n)]);
      const memo = m.traceFibTree(n, true).at(-1).vars;
      expect([memo.value, memo.calls]).toEqual([fib(n), n < 2 ? 1 : 2 * n - 1]);
    }
    for (let k = 0; k < 200; k++) {
      const jobs = Array.from({ length: randInt(1, 7) }, () => [randInt(1, 50), randInt(1, 5)]);
      let best = 0;   // brute force: a set is feasible if, sorted by deadline, the r-th job's deadline ≥ r
      for (let mask = 0; mask < 1 << jobs.length; mask++) {
        const chosen = jobs.filter((_, i) => mask & (1 << i)).sort((x, y) => x[1] - y[1]);
        if (chosen.every(([, d], r) => d >= r + 1)) best = Math.max(best, chosen.reduce((s, [p]) => s + p, 0));
      }
      expect(m.traceJobSequencing(jobs).at(-1).vars.profit).toBe(best);
    }
  });
});

describe('Recursion-tree question', () => {
  it('fib(k) appears fib(n − k + 1) times in naive fib(n) for k ≥ 1 (and fib(n − 1) times for k = 0)', async () => {
    const { traceFibTree } = await import('./batch3i');
    const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
    for (let n = 2; n <= 8; n++) for (let k = 0; k < n; k++) {
      const times = traceFibTree(n, false).filter((x) => (x.line === 'call' || x.line === 'base') && x.vars.k === k).length;
      expect(times, `n=${n} k=${k}`).toBe(k === 0 ? fib(n - 1) : fib(n - k + 1));
    }
  });
});

// DSA execution audit (D-A1): a skipped non-bracket character used to highlight no code line mid-trace.
describe('balanced brackets highlights the scanning loop for skipped characters', () => {
  it('every middle step has a code line', async () => {
    const { LESSONS } = await import('../lessons');
    const lesson = LESSONS.find((l) => l.subtopicId === 'balanced-parentheses');
    const steps = lesson.visual.trace({ text: 'a+(b*[c])' });
    expect(steps.slice(1, -1).every((s) => s.line)).toBe(true);
    expect(steps.filter((s) => s.message.includes('is not a bracket')).every((s) => s.line === 'scan')).toBe(true);
  });
});

// DSA execution audit (D-A2): bottom-up Fibonacci for n < 2 showed no result variable.
describe('Fibonacci reports its result variable for every n and method', () => {
  it('n = 0 … 5, memo and tab', async () => {
    const { traceFibonacci } = await import('./dp');
    const fib = [0, 1, 1, 2, 3, 5];
    for (let n = 0; n <= 5; n++) for (const m of ['memo', 'tab']) expect(traceFibonacci(n, m).at(-1).vars.result).toBe(fib[n]);
  });
});

// DSA execution audit (D-A3): some random trace questions expected an empty list, which cannot be submitted.
describe('trace questions always have a non-empty answer', () => {
  it('doubly linked list, Rabin–Karp and suffix tree over 200 sessions', async () => {
    const { LESSONS } = await import('../lessons');
    const { seededRandom } = await import('../engine/inputs');
    for (const sub of ['doubly-linked-list', 'rabin-karp', 'suffix-tree']) {
      const lesson = LESSONS.find((l) => l.subtopicId === sub);
      for (let seed = 1; seed <= 200; seed++) for (const q of lesson.practice(seededRandom(seed)).filter((x) => x.type === 'trace')) expect(q.answer.length, `${sub} seed ${seed}`).toBeGreaterThan(0);
    }
  });
});
