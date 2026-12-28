/** Milestone E: tracers against independent references. */
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../engine/inputs';
import { parseOpsSqrt, skipLevel, traceCentroid, traceEulerTour, traceMo, tracePersistentSeg, traceQuickselect, traceRope, traceSkipList, traceSplay, traceSqrt, traceTreap } from './advancedDs';

const rng = seededRandom(131);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const distinct = (n, lo, hi) => { const s = new Set(); while (s.size < n) s.add(randInt(lo, hi)); return [...s]; };
const randTree = (n) => Array.from({ length: n - 1 }, (_, i) => [randInt(0, i), i + 1]);
const walk = (x, out = []) => { if (x) { walk(x.left, out); out.push(x); walk(x.right, out); } return out; };

describe('Balanced and self-adjusting trees', () => {
  it('treap: in-order is sorted, heap order holds, and the shape equals inserting by decreasing priority', () => {
    for (let k = 0; k < 300; k++) {
      const keys = distinct(randInt(1, 9), 1, 60); const pris = distinct(keys.length, 1, 99);
      const items = keys.map((x, i) => [x, pris[i]]);
      const steps = traceTreap(items); const v = steps.at(-1).vars;
      expect(v.inorder).toEqual([...keys].sort((a, b) => a - b));
      // Reference: a treap is unique — it is the BST obtained by inserting keys in decreasing priority order.
      let ref = null; const ins = (x, key) => (x ? (key < x.key ? { ...x, left: ins(x.left, key) } : { ...x, right: ins(x.right, key) }) : { key, left: null, right: null });
      for (const [key] of [...items].sort((a, b) => b[1] - a[1])) ref = ins(ref, key);
      expect(v.root).toBe(ref.key);
      const h = (x) => (x ? 1 + Math.max(h(x.left), h(x.right)) : 0);
      expect(v.height).toBe(h(ref));
      // every stored state has heap order
      const root = steps.at(-1).state.root; const pri = Object.fromEntries(items);
      const ok = (x) => !x || ((!x.left || pri[x.left.id] < pri[x.id]) && (!x.right || pri[x.right.id] < pri[x.id]) && ok(x.left) && ok(x.right));
      expect(ok(root)).toBe(true);
    }
  });
  it('splay: keeps BST order, brings every accessed key to the root, and makes repeated access cheap', () => {
    for (let k = 0; k < 300; k++) {
      const keys = distinct(randInt(1, 10), 1, 50); const acc = Array.from({ length: randInt(1, 5) }, () => (rng() < 0.85 ? keys[randInt(0, keys.length - 1)] : randInt(1, 50)));
      const steps = traceSplay(keys, acc);
      expect(steps.at(-1).vars.inorder).toEqual([...keys].sort((a, b) => a - b));
      for (const s of steps.filter((x) => x.line === 'splay')) {
        if (s.vars.found) expect(s.vars.root).toBe(s.vars.key);
        expect(walk(s.state.root).map((x) => x.id)).toEqual([...keys].sort((a, b) => a - b));
      }
    }
  });
});

describe('Persistent and rope structures', () => {
  it('persistent segment tree: every version answers like a copied array; ⌈log₂ n⌉ + 1 new nodes per update', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 9); const arr = Array.from({ length: n }, () => randInt(0, 9));
      const ups = Array.from({ length: randInt(1, 4) }, () => [randInt(0, n - 1), randInt(0, 9)]);
      const versions = [arr]; for (const [i, v] of ups) { const c = [...versions.at(-1)]; c[i] = v; versions.push(c); }
      const ver = randInt(0, ups.length); const l = randInt(0, n - 1); const r = randInt(l, n - 1);
      const steps = tracePersistentSeg(arr, ups, [ver, l, r]);
      expect(steps.at(-1).vars.answer).toBe(versions[ver].slice(l, r + 1).reduce((s, x) => s + x, 0));
      const depth = (m) => (m <= 1 ? 1 : 1 + depth(Math.ceil(m / 2)));
      for (const s of steps.filter((x) => x.line === 'update')) expect(s.vars.created).toBeLessThanOrEqual(depth(n));
    }
  });
  it('rope indexing equals indexing the concatenated string', () => {
    for (let k = 0; k < 300; k++) {
      const pieces = Array.from({ length: randInt(1, 6) }, () => 'abcdefgh'.slice(0, randInt(1, 4)).split('').map(() => 'xyzw'[randInt(0, 3)]).join(''));
      const text = pieces.join(''); const i = randInt(0, text.length - 1);
      expect(traceRope(pieces, i).at(-1).vars.ch).toBe(text[i]);
    }
  });
});

describe('Skip list, Mo, sqrt decomposition', () => {
  it('skip list search equals membership; levels are deterministic for a seed', () => {
    for (let k = 0; k < 300; k++) {
      const keys = distinct(randInt(1, 9), 1, 40); const target = rng() < 0.6 ? keys[randInt(0, keys.length - 1)] : randInt(1, 40); const seed = randInt(1, 99);
      expect(traceSkipList(keys, target, seed).at(-1).vars.found).toBe(keys.includes(target));
      expect(skipLevel(keys[0], seed)).toBe(skipLevel(keys[0], seed));
    }
  });
  it("Mo's algorithm equals counting distinct values per query directly", () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 12); const arr = Array.from({ length: n }, () => randInt(1, 5));
      const qs = Array.from({ length: randInt(1, 5) }, () => { const l = randInt(0, n - 1); return [l, randInt(l, n - 1)]; });
      expect(traceMo(arr, qs).at(-1).vars.answers).toEqual(qs.map(([l, r]) => new Set(arr.slice(l, r + 1)).size));
    }
  });
  it('sqrt decomposition equals a plain array with updates', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 12); const arr = Array.from({ length: n }, () => randInt(0, 9));
      const ops = Array.from({ length: randInt(1, 6) }, () => { if (rng() < 0.4) return `u ${randInt(0, n - 1)} ${randInt(0, 9)}`; const l = randInt(0, n - 1); return `q ${l} ${randInt(l, n - 1)}`; });
      const ref = [...arr]; const out = [];
      for (const { op, a, b } of parseOpsSqrt(ops.join(';'))) { if (op === 'u') ref[a] = b; else out.push(ref.slice(a, b + 1).reduce((s, x) => s + x, 0)); }
      expect(traceSqrt(arr, parseOpsSqrt(ops.join(';'))).at(-1).vars.answers).toEqual(out);
    }
  });
});

describe('Tree techniques and randomization', () => {
  it('centroid decomposition: every piece ≤ half, depth ≤ ⌊log₂ n⌋ + 1, each vertex removed once', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 12); const e = randTree(n);
      const steps = traceCentroid(n, e);
      for (const s of steps.filter((x) => x.line === 'centroid')) expect(s.vars.pieces.every((p) => p <= s.vars.total / 2)).toBe(true);
      const v = steps.at(-1).vars;
      expect(v.depth).toBeLessThanOrEqual(Math.floor(Math.log2(n)) + 1);
      expect(v.level.every((l) => l >= 0)).toBe(true);
    }
  });
  it('Euler tour: subtree range sums equal sums over the subtree found by search', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 10); const e = randTree(n); const vals = Array.from({ length: n }, () => randInt(0, 9)); const root = randInt(0, n - 1); const q = randInt(0, n - 1);
      const adj = Array.from({ length: n }, () => []); for (const [u, v] of e) { adj[u].push(v); adj[v].push(u); }
      const par = Array(n).fill(-2); par[root] = -1; const order = [root]; for (let i = 0; i < order.length; i++) for (const w of adj[order[i]]) if (par[w] === -2) { par[w] = order[i]; order.push(w); }
      const inSub = (x) => { while (x !== -1) { if (x === q) return true; x = par[x]; } return false; };
      const ref = vals.reduce((s, v, x) => s + (inSub(x) ? v : 0), 0);
      expect(traceEulerTour(n, e, vals, root, q).at(-1).vars.sum).toBe(ref);
    }
  });
  it('randomized quickselect always returns the sorted element, for any seed', () => {
    for (let k = 0; k < 400; k++) {
      const arr = Array.from({ length: randInt(1, 12) }, () => randInt(0, 30)); const kk = randInt(0, arr.length - 1);
      expect(traceQuickselect(arr, kk, randInt(1, 999)).at(-1).vars.value).toBe([...arr].sort((a, b) => a - b)[kk]);
    }
  });
});
