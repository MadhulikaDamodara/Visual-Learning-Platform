/** Milestone D (matching and NP-completeness): tracers against independent brute-force references. */
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../engine/inputs';
import { maxIndependentSet, traceBronKerbosch, traceColouring, traceDpll, traceHamiltonian, traceHopcroftKarp, traceKonig, traceKuhn, traceReductions } from './npMatching';

const rng = seededRandom(97);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const randBip = () => { const a = randInt(1, 5); const b = randInt(1, 5); const e = []; for (let l = 0; l < a; l++) for (let r = 0; r < b; r++) if (rng() < 0.4) e.push([l, r]); return { a, b, e }; };
const randGraph = (n, p) => { const e = []; for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) if (rng() < p) e.push([u, v]); return e; };
const bruteMatching = (a, b, e) => { let best = 0; const go = (k, usedL, usedR, c) => { best = Math.max(best, c); for (let i = k; i < e.length; i++) { const [l, r] = e[i]; if (!(usedL >> l & 1) && !(usedR >> r & 1)) go(i + 1, usedL | 1 << l, usedR | 1 << r, c + 1); } }; go(0, 0, 0, 0); return best; };

describe('Matching', () => {
  it('Kuhn and Hopcroft–Karp equal brute-force maximum matching; HK phases ≤ 2√V + 1', () => {
    for (let k = 0; k < 300; k++) {
      const { a, b, e } = randBip(); const ref = bruteMatching(a, b, e);
      expect(traceKuhn(a, b, e).at(-1).vars.size).toBe(ref);
      const hk = traceHopcroftKarp(a, b, e).at(-1).vars;
      expect(hk.size).toBe(ref);
      expect(hk.phases).toBeLessThanOrEqual(2 * Math.sqrt(a + b) + 1);
    }
  });
  it('König cover is a vertex cover, has matching size, and equals brute-force minimum cover', () => {
    for (let k = 0; k < 300; k++) {
      const { a, b, e } = randBip();
      const v = traceKonig(a, b, e).at(-1).vars; const cover = new Set(v.cover);
      for (const [l, r] of e) expect(cover.has(l) || cover.has(a + r)).toBe(true);
      expect(v.cover.length).toBe(bruteMatching(a, b, e));
      const ge = e.map(([l, r]) => [l, a + r]);
      expect(v.mis).toBe(maxIndependentSet(a + b, ge).length);
    }
  });
});

describe('NP-complete problems', () => {
  it('DPLL agrees with trying all assignments, and its assignment satisfies every clause', () => {
    for (let k = 0; k < 400; k++) {
      const n = randInt(1, 5); const clauses = Array.from({ length: randInt(1, 8) }, () => Array.from({ length: randInt(1, 3) }, () => randInt(1, n) * (rng() < 0.5 ? -1 : 1)));
      let sat = false; for (let m = 0; m < 1 << n && !sat; m++) sat = clauses.every((c) => c.some((x) => ((m >> (Math.abs(x) - 1)) & 1) === (x > 0 ? 1 : 0)));
      const v = traceDpll(clauses, n).at(-1).vars;
      expect(v.sat).toBe(sat);
      if (sat) expect(clauses.every((c) => c.some((x) => v.assignment[Math.abs(x) - 1] === (x > 0 ? 1 : 0)))).toBe(true);
    }
  });
  it('Bron–Kerbosch finds a clique of brute-force maximum size', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(1, 7); const e = randGraph(n, 0.5);
      const has = (u, v) => e.some(([x, y]) => (x === u && y === v) || (x === v && y === u));
      let best = 0; for (let m = 1; m < 1 << n; m++) { const s = []; for (let v = 0; v < n; v++) if (m >> v & 1) s.push(v); if (s.every((u, i) => s.slice(i + 1).every((w) => has(u, w)))) best = Math.max(best, s.length); }
      const v = traceBronKerbosch(n, e).at(-1).vars;
      expect(v.size).toBe(best);
      expect(v.best.every((u, i) => v.best.slice(i + 1).every((w) => has(u, w)))).toBe(true);
    }
  });
  it('Hamiltonian backtracking agrees with checking every permutation', () => {
    const perms = (arr) => (arr.length <= 1 ? [arr] : arr.flatMap((x, i) => perms([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p])));
    for (let k = 0; k < 200; k++) {
      const n = randInt(3, 6); const e = randGraph(n, 0.55);
      const has = (u, v) => e.some(([x, y]) => (x === u && y === v) || (x === v && y === u));
      const ref = perms(Array.from({ length: n - 1 }, (_, i) => i + 1)).some((p) => [0, ...p, 0].every((v, i, c) => i === 0 || has(c[i - 1], v)));
      const v = traceHamiltonian(n, e).at(-1).vars;
      expect(v.cycle !== null).toBe(ref);
      if (v.cycle) { expect(new Set(v.cycle).size).toBe(n); expect(v.cycle.every((x, i, c) => i === 0 || has(c[i - 1], x))).toBe(true); }
    }
  });
  it('k-colouring backtracking agrees with trying every colouring', () => {
    for (let k = 0; k < 200; k++) {
      const n = randInt(1, 6); const e = randGraph(n, 0.5); const kk = randInt(1, 3);
      let ref = false; for (let m = 0; m < kk ** n && !ref; m++) { const c = Array.from({ length: n }, (_, v) => Math.floor(m / kk ** v) % kk); ref = e.every(([u, v]) => c[u] !== c[v]); }
      const v = traceColouring(n, e, kk).at(-1).vars;
      expect(v.ok).toBe(ref);
      if (v.ok) expect(e.every(([a, b]) => v.colours[a] !== v.colours[b])).toBe(true);
    }
  });
  it('reductions: V − S is a vertex cover and S is a clique in the complement', () => {
    for (let k = 0; k < 200; k++) {
      const n = randInt(1, 7); const e = randGraph(n, 0.45);
      const v = traceReductions(n, e).at(-1).vars;
      const steps = traceReductions(n, e); const S = steps[0].vars.S; const cover = new Set(Array.from({ length: n }, (_, x) => x).filter((x) => !S.includes(x)));
      expect(e.every(([a, b]) => cover.has(a) || cover.has(b))).toBe(true);
      expect(v.mis + v.vc).toBe(n);
      expect(S.every((a, i) => S.slice(i + 1).every((b) => !e.some(([x, y]) => (x === a && y === b) || (x === b && y === a))))).toBe(true);
    }
  });
});
