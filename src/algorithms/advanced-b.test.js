/** Milestone B (graphs and strings): tracers against independent references on random and boundary inputs. */
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../engine/inputs';
import { traceArticulation, traceBridges, traceDinic, traceScc } from './advancedGraphs';
import { traceManacher, traceSuffixArray, traceSuffixTree } from './advancedStrings';
import { traceFordFulkerson } from './networkFlow';

const rng = seededRandom(57);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const components = (n, edges) => { const p = Array.from({ length: n }, (_, i) => i); const f = (x) => (p[x] === x ? x : (p[x] = f(p[x]))); for (const [u, v] of edges) p[f(u)] = f(v); return new Set(Array.from({ length: n }, (_, i) => f(i))).size; };
const randomEdges = (n, m, directed) => { const e = []; for (let k = 0; k < m * 4 && e.length < m; k++) { const u = randInt(0, n - 1); const v = randInt(0, n - 1); if (u !== v && !e.some(([a, b]) => (a === u && b === v) || (!directed && a === v && b === u))) e.push([u, v]); } return e; };

describe('Graphs', () => {
  it('SCCs equal mutual reachability (transitive closure)', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 8); const edges = randomEdges(n, randInt(0, 14), true);
      const r = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
      for (const [u, v] of edges) r[u][v] = true;
      for (let m = 0; m < n; m++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (r[i][m] && r[m][j]) r[i][j] = true;
      const { comp, count } = traceScc(n, edges).at(-1).vars;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) expect(comp[i] === comp[j]).toBe(r[i][j] && r[j][i]);
      expect(count).toBe(new Set(comp).size);
    }
  });

  it('bridges and articulation points equal "remove it and count components"', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 8); const edges = randomEdges(n, randInt(0, 10), false);
      const base = components(n, edges);
      const bridges = edges.filter((_, i) => components(n, edges.filter((__, j) => j !== i)) > base).map(([u, v]) => (u < v ? `${u}-${v}` : `${v}-${u}`)).sort();
      expect(traceBridges(n, edges).at(-1).vars.bridges).toEqual(bridges);
      const cut = Array.from({ length: n }, (_, v) => v).filter((v) => {
        const rest = edges.filter(([a, b]) => a !== v && b !== v);
        return components(n, rest) - 1 > base;   // vertex v becomes isolated, so subtract it
      });
      expect(traceArticulation(n, edges).at(-1).vars.cut).toEqual(cut);
    }
  });

  it('Dinic max flow equals Edmonds–Karp (Ford–Fulkerson) and uses at most V phases', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(2, 7); const edges = [];
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && rng() < 0.4 && !edges.some(([a, b]) => a === v && b === u)) edges.push([u, v, randInt(1, 12)]);
      if (!edges.length) edges.push([0, n - 1, 3]);
      const last = traceDinic(edges, 0, n - 1).at(-1);
      expect(last.vars.maxFlow).toBe(traceFordFulkerson(edges, 0, n - 1).at(-1).vars.maxFlow);
      expect(last.counters.phases).toBeLessThanOrEqual(n);
    }
  });
});

describe('Strings', () => {
  const randStr = (alpha, lo, hi) => Array.from({ length: randInt(lo, hi) }, () => alpha[randInt(0, alpha.length - 1)]).join('');
  it('Manacher finds a longest palindromic substring (brute force) in O(n) comparisons', () => {
    for (let k = 0; k < 400; k++) {
      const s = randStr(k % 2 ? 'ab' : 'abc', 1, 14);
      let best = 0;
      for (let i = 0; i < s.length; i++) for (let j = i; j < s.length; j++) { const sub = s.slice(i, j + 1); if (sub === [...sub].reverse().join('')) best = Math.max(best, sub.length); }
      const last = traceManacher(s).at(-1);
      expect(last.vars.length).toBe(best);
      expect(last.vars.longest).toBe([...last.vars.longest].reverse().join(''));
      expect(s.includes(last.vars.longest)).toBe(true);
      expect(last.counters['character comparisons']).toBeLessThanOrEqual(4 * (2 * s.length + 1));
    }
  });

  it('suffix array equals sorting the suffixes; LCP equals brute force', () => {
    for (let k = 0; k < 300; k++) {
      const s = randStr('abc', 1, 12);
      const ref = Array.from({ length: s.length }, (_, i) => i).sort((a, b) => (s.slice(a) < s.slice(b) ? -1 : 1));
      const { sa, lcp } = traceSuffixArray(s).at(-1).vars;
      expect(sa).toEqual(ref);
      ref.forEach((i, r) => { if (r === 0) return; const j = ref[r - 1]; let h = 0; while (s[i + h] && s[i + h] === s[j + h]) h++; expect(lcp[r]).toBe(h); });
    }
  });

  it('suffix tree: one leaf per suffix and occurrence positions equal naive search', () => {
    for (let k = 0; k < 300; k++) {
      const text = randStr('ab', 1, 10); const pattern = randStr('ab', 1, 3);
      const occ = []; for (let i = text.indexOf(pattern); i !== -1; i = text.indexOf(pattern, i + 1)) occ.push(i);
      const last = traceSuffixTree(text, pattern).at(-1).vars;
      expect(last.leaves).toBe(text.length + 1);
      expect(last.positions).toEqual(occ);
      expect(last.nodes).toBeLessThanOrEqual(2 * (text.length + 1));   // compressed: at most 2n nodes
    }
  });
});
