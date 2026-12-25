/** Milestone A (advanced trees): tracers against independent references on random and boundary inputs. */
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../engine/inputs';
import { rootTree, traceAvl, traceHld, traceLca, traceRedBlack, traceSparseTable } from './advancedTrees';

const rng = seededRandom(91);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const randomTree = (n) => Array.from({ length: n - 1 }, (_, k) => [randInt(0, k), k + 1]);

describe('LCA (binary lifting)', () => {
  it('equals naive climbing on random trees, including u = v and ancestor pairs', () => {
    for (let k = 0; k < 400; k++) {
      const n = randInt(1, 12);
      const edges = randomTree(n);
      const { parent, depth } = rootTree(n, edges);
      const u = randInt(0, n - 1); const v = k % 10 === 0 ? u : randInt(0, n - 1);
      let a = u; let b = v;
      while (depth[a] > depth[b]) a = parent[a];
      while (depth[b] > depth[a]) b = parent[b];
      while (a !== b) { a = parent[a]; b = parent[b]; }
      expect(traceLca(n, edges, u, v).at(-1).vars.lca).toBe(a);
    }
  });
});

const keys = (x) => (x ? [...keys(x.left), x.val, ...keys(x.right)] : []);
describe('AVL insert', () => {
  it('keeps BST order, the right key set, correct heights and |balance| ≤ 1 (sorted and random inserts)', () => {
    for (let k = 0; k < 300; k++) {
      const vals = k % 5 === 0 ? Array.from({ length: randInt(1, 12) }, (_, i) => i + 1) : Array.from({ length: randInt(1, 12) }, () => randInt(1, 30));
      const { root, height } = traceAvl(vals).at(-1).vars;
      expect(keys(root)).toEqual([...new Set(vals)].sort((a, b) => a - b));
      const check = (x) => { if (!x) return 0; const hl = check(x.left); const hr = check(x.right); expect(Math.abs(hl - hr)).toBeLessThanOrEqual(1); expect(x.h).toBe(1 + Math.max(hl, hr)); return 1 + Math.max(hl, hr); };
      expect(check(root)).toBe(height);
      const n = new Set(vals).size;
      expect(height).toBeLessThanOrEqual(1.4405 * Math.log2(n + 2));
    }
  });
});

describe('Red-black insert', () => {
  it('root black, no red-red, equal black-heights, BST order, height ≤ 2·log₂(n + 1)', () => {
    for (let k = 0; k < 300; k++) {
      const vals = k % 5 === 0 ? Array.from({ length: randInt(1, 14) }, (_, i) => i + 1) : Array.from({ length: randInt(1, 14) }, () => randInt(1, 40));
      const { root, height } = traceRedBlack(vals).at(-1).vars;
      expect(root.red).toBe(false);
      expect(keys(root)).toEqual([...new Set(vals)].sort((a, b) => a - b));
      const bh = (x) => { if (!x) return 1; if (x.red) { expect(x.left?.red ?? false).toBe(false); expect(x.right?.red ?? false).toBe(false); } const l = bh(x.left); const r = bh(x.right); expect(l).toBe(r); return l + (x.red ? 0 : 1); };
      bh(root);
      expect(height).toBeLessThanOrEqual(2 * Math.log2(new Set(vals).size + 1));
    }
  });
});

describe('Sparse table', () => {
  it('range minimum equals Math.min over the range', () => {
    for (let k = 0; k < 400; k++) {
      const a = Array.from({ length: randInt(1, 12) }, () => randInt(-20, 50));
      const l = randInt(0, a.length - 1); const r = randInt(l, a.length - 1);
      expect(traceSparseTable(a, l, r).at(-1).vars.answer).toBe(Math.min(...a.slice(l, r + 1)));
    }
  });
});

describe('Heavy-light decomposition', () => {
  it('path sums equal naive climbing; at most O(log n) chain segments', () => {
    for (let k = 0; k < 400; k++) {
      const n = randInt(1, 12);
      const edges = k % 7 === 0 ? Array.from({ length: n - 1 }, (_, i) => [i, i + 1]) : randomTree(n);
      const values = Array.from({ length: n }, () => randInt(-5, 20));
      const { parent, depth } = rootTree(n, edges);
      const u = randInt(0, n - 1); const v = randInt(0, n - 1);
      let a = u; let b = v; let s = 0;
      while (a !== b) { if (depth[a] >= depth[b]) { s += values[a]; a = parent[a]; } else { s += values[b]; b = parent[b]; } }
      s += values[a];
      const last = traceHld(n, edges, values, u, v).at(-1);
      expect(last.vars.sum).toBe(s);
      expect(last.counters['chain segments']).toBeLessThanOrEqual(2 * Math.floor(Math.log2(n)) + 2);
    }
  });
});
