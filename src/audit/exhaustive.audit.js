/**
 * DSA audit, part 2 — exhaustive small-input enumeration and seeded randomized checks against INDEPENDENT
 * references (brute force, closed forms, or a different algorithm), run through each lesson's own trace().
 * "Exhaustive" below means every input in the stated finite space was run; "random" means seeded sampling.
 */
import { describe, expect, it } from 'vitest';
import { LESSONS, lessonKey } from '../lessons';
import { seededRandom } from '../engine/inputs';
import { save } from './common';

const BY = Object.fromEntries(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]));
const log = [];
const failures = [];
function family(key, mode, space, cases, checkFn) {
  const lesson = BY[key]; let run = 0; let skipped = 0; let failed = 0;
  for (const input of cases) {
    const full = { ...lesson.visual.defaults, ...input };
    if (lesson.visual.validate?.(full)) { skipped++; continue; }
    const steps = lesson.visual.trace(full);
    run++;
    let ok; try { ok = checkFn(steps, full); } catch (e) { ok = `threw ${e.message}`; }
    if (ok !== true) { failed++; if (failures.length < 200) failures.push({ key, input: full, why: ok === false ? 'mismatch' : ok }); }
  }
  log.push({ key, mode, space, run, skipped, failed });
  return failed;
}
// ── generators ──
function* seqs(alpha, minLen, maxLen) { for (let n = minLen; n <= maxLen; n++) { const idx = Array(n).fill(0); for (;;) { yield idx.map((i) => alpha[i]); let k = n - 1; while (k >= 0 && ++idx[k] === alpha.length) { idx[k] = 0; k--; } if (k < 0) break; } } }
function* perms(a) { if (a.length <= 1) { yield [...a]; return; } for (let i = 0; i < a.length; i++) for (const p of perms([...a.slice(0, i), ...a.slice(i + 1)])) yield [a[i], ...p]; }
const pairsOf = (n) => { const e = []; for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) e.push([u, v]); return e; };
const subsetsOf = (arr) => Array.from({ length: 1 << arr.length }, (_, m) => arr.filter((_, i) => m >> i & 1));
const strs = (alpha, a, b) => [...seqs(alpha.split(''), a, b)].map((x) => x.join(''));
const finalState = (s) => s.at(-1).state;
const last = (s) => s.at(-1);
const msgList = (s, label) => JSON.parse(last(s).message.match(new RegExp(`${label}: (\\[[^\\]]*\\])`))[1]);
const occ = (t, p) => { const r = []; for (let i = 0; i + p.length <= t.length; i++) if (t.slice(i, i + p.length) === p) r.push(i); return r; };
const eqArr = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rng = seededRandom(20261225);
const ri = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const comps = (n, edges) => { const p = Array.from({ length: n }, (_, i) => i); const f = (x) => (p[x] === x ? x : (p[x] = f(p[x]))); for (const [u, v] of edges) p[f(u)] = f(v); return new Set(Array.from({ length: n }, (_, i) => f(i))).size; };
const reach = (n, edges, s, directed) => { const adj = Array.from({ length: n }, () => []); for (const [u, v] of edges) { adj[u].push(v); if (!directed) adj[v].push(u); } const seen = new Set([s]); const q = [s]; while (q.length) { const x = q.shift(); for (const y of adj[x]) if (!seen.has(y)) { seen.add(y); q.push(y); } } return seen; };

describe('DSA audit — exhaustive and randomized families', () => {
  it('sorting (6 lessons): all sequences over {1,2,3} of length 1–6 and all permutations of 1..7', () => {
    const cases = [...[...seqs([1, 2, 3], 1, 6)].map((a) => ({ array: a })), ...[...perms([1, 2, 3, 4, 5, 6, 7])].map((a) => ({ array: a }))];
    for (const k of ['bubble-sort', 'selection-sort', 'insertion-sort', 'merge-sort', 'quick-sort', 'heap-sort']) {
      expect(family(`sorting/${k}`, 'exhaustive', '1092 sequences + 5040 permutations', cases, (s, i) => eqArr(finalState(s).array, [...i.array].sort((x, y) => x - y)) && s.every((st) => !st.state.array || st.state.array.length === i.array.length))).toBe(0);
    }
  });
  it('linear and binary search: all small arrays and targets', () => {
    const lin = []; for (const a of seqs([1, 2, 3], 1, 5)) for (let t = 0; t <= 4; t++) lin.push({ array: a, target: t });
    expect(family('searching-algos/linear-search', 'exhaustive', 'arrays over {1,2,3} len 1–5 × targets 0–4', lin, (s, i) => last(s).vars.result === i.array.indexOf(i.target))).toBe(0);
    const bin = []; for (const a of seqs([0, 1, 2, 3, 4, 5], 1, 5)) { if (a.some((x, k) => k && a[k - 1] > x)) continue; for (let t = -1; t <= 6; t++) bin.push({ array: a, target: t }); }
    expect(family('searching-algos/binary-search', 'exhaustive', 'sorted arrays over 0–5 len 1–5 × targets −1–6', bin, (s, i) => { const r = last(s).vars.result; return i.array.includes(i.target) ? i.array[r] === i.target : r === -1; })).toBe(0);
  });
  it('prefix sums and sliding window: all small arrays and ranges', () => {
    const ps = []; for (const a of seqs([-2, 0, 3], 1, 5)) for (let l = 0; l < a.length; l++) for (let r = l; r < a.length; r++) ps.push({ array: a, l, r });
    expect(family('arrays/prefix-sum', 'exhaustive', 'arrays over {−2,0,3} len 1–5 × all ranges', ps, (s, i) => last(s).vars.sum === i.array.slice(i.l, i.r + 1).reduce((x, y) => x + y, 0))).toBe(0);
    const sw = []; for (const a of seqs([-2, 1, 4], 1, 6)) for (let k = 1; k <= a.length; k++) sw.push({ array: a, k });
    expect(family('arrays/sliding-window', 'exhaustive', 'arrays over {−2,1,4} len 1–6 × all k', sw, (s, i) => { let best = -Infinity; for (let x = 0; x + i.k <= i.array.length; x++) best = Math.max(best, i.array.slice(x, x + i.k).reduce((p, q) => p + q, 0)); return last(s).vars.best === best; })).toBe(0);
  });
  it('balanced brackets and palindromes: all short strings', () => {
    const ok = (t) => { const st = []; const m = { ')': '(', ']': '[', '}': '{' }; for (const c of t) { if ('([{'.includes(c)) st.push(c); else if (m[c]) { if (st.pop() !== m[c]) return false; } } return !st.length; };
    expect(family('stack/balanced-parentheses', 'exhaustive', 'all strings over "()[]a" len 1–6', strs('()[]a', 1, 6).map((text) => ({ text })), (s, i) => /BALANCED/.test(last(s).message) === ok(i.text) && (/NOT balanced/.test(last(s).message) === !ok(i.text)))).toBe(0);
    expect(family('strings/palindrome', 'exhaustive', 'all strings over {a,b,c} len 1–7 (exact mode)', strs('abc', 1, 7).map((text) => ({ text, mode: 'exact' })), (s, i) => last(s).vars.result === (i.text === [...i.text].reverse().join('')))).toBe(0);
  });
  it('string matching (naive, KMP, Rabin–Karp, Z, suffix tree): all texts over {a,b} len 1–8 × patterns len 1–3', () => {
    const cases = []; for (const text of strs('ab', 1, 8)) for (const pattern of strs('ab', 1, 3)) cases.push({ text, pattern });
    for (const k of ['strings/pattern-matching', 'string-algorithms/kmp', 'string-algorithms/rabin-karp', 'string-algorithms/z-algorithm']) expect(family(k, 'exhaustive', '510 texts × 14 patterns', cases, (s, i) => eqArr(last(s).vars.matches, occ(i.text, i.pattern)))).toBe(0);
    expect(family('string-algorithms/suffix-tree', 'exhaustive', '510 texts × 14 patterns', cases, (s, i) => eqArr(last(s).vars.positions, occ(i.text, i.pattern)) && last(s).vars.leaves === i.text.length + 1)).toBe(0);
  });
  it('Manacher, suffix array, LCS, LIS: exhaustive small strings and arrays', () => {
    const pal = (t) => { let b = 0; for (let i = 0; i < t.length; i++) for (let j = i; j < t.length; j++) { const x = t.slice(i, j + 1); if (x === [...x].reverse().join('')) b = Math.max(b, x.length); } return b; };
    expect(family('string-algorithms/manacher', 'exhaustive', 'all strings over {a,b} len 1–10', strs('ab', 1, 10).map((s) => ({ s })), (s, i) => last(s).vars.length === pal(i.s))).toBe(0);
    expect(family('string-algorithms/suffix-array', 'exhaustive', 'all strings over {a,b,c} len 1–6', strs('abc', 1, 6).map((s) => ({ s })), (s, i) => eqArr(last(s).vars.sa, [...Array(i.s.length).keys()].sort((x, y) => (i.s.slice(x) < i.s.slice(y) ? -1 : 1))))).toBe(0);
    const isSub = (x, y) => { let j = 0; for (const c of y) if (c === x[j]) j++; return j === x.length; };
    const lcsBrute = (a, b) => Math.max(0, ...subsetsOf([...a]).map((x) => x.join('')).filter((x) => isSub(x, b)).map((x) => x.length));
    const lc = []; const ss = strs('ab', 1, 5); for (const a of ss) for (const b of ss) lc.push({ a, b });
    expect(family('dp/lcs', 'exhaustive', 'all pairs of strings over {a,b} len 1–5', lc, (s, i) => { const v = last(s).vars; return v.length === lcsBrute(i.a, i.b) && v.lcs.length === v.length && isSub(v.lcs, i.a) && isSub(v.lcs, i.b); })).toBe(0);
    const lisB = (a) => Math.max(...subsetsOf(a.map((x, k) => [x, k])).map((sub) => (sub.every((p, k) => !k || sub[k - 1][0] < p[0]) ? sub.length : 0)));
    expect(family('dp/lis', 'exhaustive', 'all arrays over {0,1,2,3} len 1–6', [...seqs([0, 1, 2, 3], 1, 6)].map((array) => ({ array })), (s, i) => { const v = last(s).vars; return v.length === lisB(i.array) && v.lis.every((x, k) => !k || v.lis[k - 1] < x); })).toBe(0);
  });
  it('graph traversal and structure: all graphs on 4–5 vertices', () => {
    const und5 = subsetsOf(pairsOf(5)).filter((e) => e.length);
    expect(family('graphs/connected-components', 'exhaustive', 'all 1023 non-empty edge sets on 5 vertices', und5.map((edges) => ({ n: 5, edges })), (s, i) => last(s).vars.count === comps(5, i.edges))).toBe(0);
    const validBfs = (order, n, edges, start) => { const adj = Array.from({ length: n }, () => new Set()); for (const [u, v] of edges) { adj[u].add(v); adj[v].add(u); } const R = reach(n, edges, start, false); if (order.length !== R.size || order[0] !== start) return false; const pos = new Map(order.map((x, k) => [x, k])); let head = 0; const seen = new Set([start]); let k = 1; while (head < order.length) { const u = order[head++]; const fresh = [...adj[u]].filter((x) => !seen.has(x)); const next = order.slice(k, k + fresh.length); if (new Set(next).size !== fresh.length || !fresh.every((x) => next.includes(x))) return false; fresh.forEach((x) => seen.add(x)); k += fresh.length; } return pos.size === order.length; };
    const validDfs = (order, n, edges, start) => { const adj = Array.from({ length: n }, () => new Set()); for (const [u, v] of edges) { adj[u].add(v); adj[v].add(u); } if (order.length !== reach(n, edges, start, false).size || order[0] !== start) return false; const seen = new Set([start]); const path = [start]; for (const v of order.slice(1)) { while (path.length && ![...adj[path.at(-1)]].some((x) => !seen.has(x))) path.pop(); if (!path.length || !adj[path.at(-1)].has(v) || seen.has(v)) return false; seen.add(v); path.push(v); } return true; };
    const und4 = subsetsOf(pairsOf(4)).filter((e) => e.length && new Set(e.flat()).has(0));
    const bfs = []; for (const edges of und4) for (const start of new Set(edges.flat())) bfs.push({ edges, start });
    expect(family('graphs/bfs', 'exhaustive', 'all edge sets on 4 vertices × every start', bfs, (s, i) => validBfs(msgList(s, 'BFS order'), 4, i.edges, i.start))).toBe(0);
    expect(family('graphs/dfs', 'exhaustive', 'all edge sets on 4 vertices × every start', bfs, (s, i) => validDfs(msgList(s, 'DFS order'), 4, i.edges, i.start))).toBe(0);
    const dir = []; const arcs = []; for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) if (u !== v) arcs.push([u, v]);
    for (const e of subsetsOf(arcs)) if (e.length && new Set(e.flat()).size >= 2) dir.push(e);
    const acyclic = (edges) => { const n = 4; const indeg = Array(n).fill(0); for (const [, v] of edges) indeg[v]++; const q = [...Array(n).keys()].filter((x) => !indeg[x]); let c = 0; while (q.length) { const x = q.shift(); c++; for (const [u, v] of edges) if (u === x && --indeg[v] === 0) q.push(v); } return c === n; };
    expect(family('graphs/cycle-detection', 'exhaustive', 'all directed edge sets on 4 vertices', dir.map((edges) => ({ edges })), (s, i) => last(s).vars.cycle === !acyclic(i.edges))).toBe(0);
    expect(family('graphs/topological-sort', 'exhaustive', 'all directed edge sets on 4 vertices', dir.map((edges) => ({ edges })), (s, i) => { const o = last(s).vars.order; if (!acyclic(i.edges)) return true; const p = new Map(o.map((x, k) => [x, k])); return i.edges.every(([u, v]) => p.get(u) < p.get(v)); })).toBe(0);
    const sccRef = (edges) => { const R = [0, 1, 2, 3].map((x) => reach(4, edges, x, true)); return new Set([0, 1, 2, 3].map((x) => [0, 1, 2, 3].filter((y) => R[x].has(y) && R[y].has(x)).join())).size; };
    expect(family('graph-algorithms/scc', 'exhaustive', 'all directed edge sets on 4 vertices', dir.map((edges) => ({ n: 4, edges })), (s, i) => last(s).vars.count === sccRef(i.edges))).toBe(0);
    const brRef = (edges) => edges.filter((e, k) => comps(5, edges.filter((_, j) => j !== k)) > comps(5, edges)).length;
    const apRef = (edges) => [0, 1, 2, 3, 4].filter((x) => { const rest = edges.filter(([u, v]) => u !== x && v !== x); const before = comps(5, edges); const after = comps(5, rest) - 1; return edges.some(([u, v]) => u === x || v === x) && after > before; }).length;
    expect(family('graph-algorithms/bridges', 'exhaustive', 'all 1023 edge sets on 5 vertices', und5.map((edges) => ({ n: 5, edges })), (s, i) => last(s).vars.bridges.length === brRef(i.edges))).toBe(0);
    expect(family('graph-algorithms/articulation', 'exhaustive', 'all 1023 edge sets on 5 vertices', und5.map((edges) => ({ n: 5, edges })), (s, i) => last(s).vars.cut.length === apRef(i.edges))).toBe(0);
  });
  it('NP-complete and matching problems: all graphs on 5 vertices / all bipartite graphs 3×3', () => {
    const und5 = subsetsOf(pairsOf(5)).filter((e) => e.length);
    const adjm = (edges) => { const a = Array.from({ length: 5 }, () => new Set()); for (const [u, v] of edges) { a[u].add(v); a[v].add(u); } return a; };
    const cliqueRef = (edges) => { const a = adjm(edges); return Math.max(...subsetsOf([0, 1, 2, 3, 4]).filter((S) => S.every((x, k) => S.slice(k + 1).every((y) => a[x].has(y)))).map((S) => S.length)); };
    expect(family('np-complete/clique', 'exhaustive', 'all 1023 edge sets on 5 vertices', und5.map((edges) => ({ n: 5, edges })), (s, i) => last(s).vars.size === cliqueRef(i.edges))).toBe(0);
    const hamRef = (edges) => { const a = adjm(edges); for (const p of perms([1, 2, 3, 4])) { const c = [0, ...p, 0]; if (c.every((x, k) => !k || a[c[k - 1]].has(x))) return true; } return false; };
    expect(family('np-complete/hamiltonian-cycle', 'exhaustive', 'all 1023 edge sets on 5 vertices', und5.map((edges) => ({ n: 5, edges })), (s, i) => (last(s).vars.cycle !== null) === hamRef(i.edges))).toBe(0);
    const col3 = (edges) => { for (let m = 0; m < 243; m++) { const c = [0, 1, 2, 3, 4].map((v) => Math.floor(m / 3 ** v) % 3); if (edges.every(([u, v]) => c[u] !== c[v])) return true; } return false; };
    expect(family('np-complete/graph-coloring', 'exhaustive', 'all 1023 edge sets on 5 vertices, k = 3', und5.map((edges) => ({ n: 5, edges, k: 3 })), (s, i) => last(s).vars.ok === col3(i.edges))).toBe(0);
    const misRef = (edges) => Math.max(...subsetsOf([0, 1, 2, 3, 4]).filter((S) => edges.every(([u, v]) => !(S.includes(u) && S.includes(v)))).map((S) => S.length));
    expect(family('np-complete/reductions', 'exhaustive', 'all 1023 edge sets on 5 vertices', und5.map((edges) => ({ n: 5, edges })), (s, i) => last(s).vars.mis === misRef(i.edges) && last(s).vars.vc === 5 - misRef(i.edges))).toBe(0);
    const bip = subsetsOf([0, 1, 2].flatMap((l) => [0, 1, 2].map((r) => [l, r]))).filter((e) => e.length);
    const mm = (edges) => Math.max(...subsetsOf(edges).filter((M) => new Set(M.map((e) => e[0])).size === M.length && new Set(M.map((e) => e[1])).size === M.length).map((M) => M.length));
    for (const k of ['graph-matching/bipartite-matching', 'graph-matching/hopcroft-karp']) expect(family(k, 'exhaustive', 'all 511 bipartite edge sets 3×3', bip.map((edges) => ({ a: 3, b: 3, edges })), (s, i) => last(s).vars.size === mm(i.edges))).toBe(0);
    expect(family('graph-matching/min-vertex-cover', 'exhaustive', 'all 511 bipartite edge sets 3×3', bip.map((edges) => ({ a: 3, b: 3, edges })), (s, i) => { const c = new Set(last(s).vars.cover); return c.size === mm(i.edges) && i.edges.every(([l, r]) => c.has(l) || c.has(3 + r)); })).toBe(0);
    const cnf = []; for (let k = 0; k < 3000; k++) { const n = ri(1, 4); cnf.push({ n, cnf: Array.from({ length: ri(1, 7) }, () => Array.from({ length: ri(1, 3) }, () => ri(1, n) * (rng() < 0.5 ? -1 : 1)).join(' ')).join(' | ') }); }
    const satRef = ({ n, cnf: t }) => { const cl = t.split('|').map((c) => c.trim().split(/\s+/).map(Number)); for (let m = 0; m < 1 << n; m++) if (cl.every((c) => c.some((x) => ((m >> (Math.abs(x) - 1)) & 1) === (x > 0 ? 1 : 0)))) return true; return false; };
    expect(family('np-complete/sat', 'random', '3000 seeded CNFs (≤ 4 variables, ≤ 7 clauses) vs all assignments', cnf, (s, i) => last(s).vars.sat === satRef(i))).toBe(0);
  });
  it('weighted graphs and flows: seeded random graphs vs brute force', () => {
    const wg = (n, p, lo, hi, directed) => { const e = []; for (let u = 0; u < n; u++) for (let v = directed ? 0 : u + 1; v < n; v++) if (u !== v && rng() < p) e.push([u, v, ri(lo, hi)]); return e; };
    const sp = (n, edges, s, directed) => { // brute force over all simple paths (independent of Dijkstra/Bellman/Floyd)
      const best = Array(n).fill(Infinity); best[s] = 0; const go = (u, d, seen) => { for (const [a, b, w] of edges) for (const [x, y] of directed ? [[a, b]] : [[a, b], [b, a]]) if (x === u && !seen.has(y)) { if (d + w < best[y]) best[y] = d + w; go(y, d + w, new Set([...seen, y])); } }; go(s, 0, new Set([s])); return best; };
    const dj = []; for (let k = 0; k < 400; k++) { const edges = wg(5, 0.45, 1, 9, false); if (edges.length && edges.some(([u, v]) => u === 0 || v === 0)) dj.push({ edges, start: 0 }); }   // the Dijkstra lesson uses undirected edges
    expect(family('graph-algorithms/dijkstra', 'random', '≤400 seeded undirected graphs, 5 vertices, weights 1–9, vs all simple paths', dj, (s, i) => { const n = s.at(-1).vars.dist.length; const ref = sp(n, i.edges, 0, false); return s.at(-1).vars.dist.every((d, v) => (d === null || d === Infinity || d === '∞' ? ref[v] === Infinity : d === ref[v])); })).toBe(0);
    const mstRef = (n, edges) => { let best = Infinity; for (const T of subsetsOf(edges)) if (T.length === n - 1 && comps(n, T.map(([u, v]) => [u, v])) === 1) best = Math.min(best, T.reduce((x, e) => x + e[2], 0)); return best; };
    const kr = []; for (let k = 0; k < 300; k++) { const edges = wg(5, 0.6, 1, 9, false); if (edges.length >= 4 && comps(5, edges) === 1 && edges.length <= 9) kr.push({ edges }); }
    expect(family('graph-algorithms/kruskals-mst', 'random', 'seeded connected graphs on 5 vertices vs all spanning trees', kr, (s, i) => last(s).vars.total === mstRef(5, i.edges))).toBe(0);
    expect(family('graph-algorithms/prims-mst', 'random', 'same graphs as Kruskal', kr.map((x) => ({ ...x, start: 0 })), (s, i) => last(s).vars.total === mstRef(5, i.edges))).toBe(0);
    const cutRef = (n, edges, sN, tN) => { let best = Infinity; for (let m = 0; m < 1 << n; m++) { if (!(m >> sN & 1) || (m >> tN & 1)) continue; best = Math.min(best, edges.filter(([u, v]) => (m >> u & 1) && !(m >> v & 1)).reduce((x, e) => x + e[2], 0)); } return best; };
    const fl = []; for (let k = 0; k < 400; k++) { const edges = wg(5, 0.5, 1, 9, true).filter(([u, v], _, all) => !all.some(([a, b]) => a === v && b === u)); if (edges.some(([u]) => u === 0) && edges.some(([, v]) => v === 4)) fl.push({ edges, source: 0, sink: 4 }); }
    for (const k of ['network-flow/ford-fulkerson', 'network-flow/dinic']) expect(family(k, 'random', '≤400 seeded networks on 5 vertices vs brute-force minimum cut', fl, (s, i) => last(s).vars.maxFlow === cutRef(5, i.edges, 0, 4))).toBe(0);
  });
  it('DP, greedy, bits and number problems', () => {
    let a = 0; let b = 1; const fib = [0]; for (let k = 1; k <= 40; k++) { [a, b] = [b, a + b]; fib.push(a); }
    const fc = []; for (let n = 0; n <= 40; n++) for (const method of BY['dp/fibonacci'].visual.fields.find((f) => f.name === 'method').options.map((o) => o.value)) fc.push({ n, method });
    expect(family('dp/fibonacci', 'exhaustive', 'n = 0–40 × every method', fc, (s, i) => last(s).vars.result === fib[i.n])).toBe(0);
    const ks = []; for (let k = 0; k < 600; k++) { const m = ri(1, 5); ks.push({ weights: Array.from({ length: m }, () => ri(1, 8)), values: Array.from({ length: m }, () => ri(1, 20)), W: ri(1, 15) }); }
    expect(family('dp/knapsack', 'random', '600 seeded instances vs all subsets', ks, (s, i) => last(s).vars.best === Math.max(...subsetsOf(i.weights.map((w, k) => k)).filter((S) => S.reduce((x, k) => x + i.weights[k], 0) <= i.W).map((S) => S.reduce((x, k) => x + i.values[k], 0))))).toBe(0);
    const ds = []; for (let N = 0; N <= 400; N++) for (let S = 0; S <= 20; S += 1) ds.push({ N, S });
    expect(family('advanced-dp/digit-dp', 'exhaustive', 'N = 0–400 × S = 0–20', ds, (s, i) => { let c = 0; for (let x = 0; x <= i.N; x++) if (String(x).split('').reduce((p, q) => p + Number(q), 0) === i.S) c++; return last(s).vars.count === c; })).toBe(0);
    const jos = []; for (let n = 1; n <= 20; n++) for (let k = 1; k <= 8; k++) jos.push({ n, k });
    expect(family('linked-lists/circular-linked-list', 'exhaustive', 'n = 1–20 × k = 1–8', jos, (s, i) => { const ring = [...Array(i.n).keys()].map((x) => x + 1); let p = 0; while (ring.length > 1) { p = (p + i.k - 1) % ring.length; ring.splice(p, 1); } return last(s).vars.survivor === ring[0] || last(s).vars.survivor === ring[0] - 1; })).toBe(0);
    const xs = []; for (const arr of seqs([0, 1, 2, 3, 5], 1, 5)) xs.push({ array: arr });
    expect(family('bit-manipulation/xor', 'exhaustive', 'all arrays over {0,1,2,3,5} len 1–5', xs, (s, i) => last(s).vars.result === i.array.reduce((p, q) => p ^ q, 0))).toBe(0);
    const act = []; for (let k = 0; k < 500; k++) act.push({ intervals: Array.from({ length: ri(1, 7) }, () => { const st = ri(0, 10); return [st, st + ri(1, 5)]; }) });
    const actRef = (iv) => Math.max(...subsetsOf(iv).filter((S) => { const o = [...S].sort((x, y) => x[0] - y[0]); return o.every((x, k) => !k || o[k - 1][1] <= x[0]); }).map((S) => S.length));
    expect(family('greedy/activity-selection', 'random', '500 seeded interval sets vs all subsets', act, (s, i) => last(s).vars.count === actRef(i.intervals))).toBe(0);
  });
  it('geometry: exhaustive point sets on a 3×3 grid and all segment pairs', () => {
    const grid = []; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) grid.push([x, y]);
    const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
    const sets = subsetsOf(grid).filter((S) => S.length >= 2);
    expect(family('divide-conquer/closest-pair', 'exhaustive', 'all 502 subsets (≥ 2 points) of the 3×3 grid', sets.map((pts) => ({ pts })), (s, i) => { let b = Infinity; for (let p = 0; p < i.pts.length; p++) for (let q = p + 1; q < i.pts.length; q++) b = Math.min(b, (i.pts[p][0] - i.pts[q][0]) ** 2 + (i.pts[p][1] - i.pts[q][1]) ** 2); return last(s).vars.d2 === b; })).toBe(0);
    const hullRef = (P) => P.filter((p) => { const o = P.filter((q) => q !== p); for (let a2 = 0; a2 < o.length; a2++) for (let b2 = a2 + 1; b2 < o.length; b2++) { const [A, B] = [o[a2], o[b2]]; if (cross(A, B, p) === 0 && Math.min(A[0], B[0]) <= p[0] && p[0] <= Math.max(A[0], B[0]) && Math.min(A[1], B[1]) <= p[1] && p[1] <= Math.max(A[1], B[1])) return false; for (let c2 = b2 + 1; c2 < o.length; c2++) { const C = o[c2]; if (cross(A, B, C) === 0) continue; const s1 = cross(A, B, p); const s2 = cross(B, C, p); const s3 = cross(C, A, p); if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return false; } } return true; }).length;
    expect(family('geometry/convex-hull', 'exhaustive', 'all subsets (≥ 3 points, not all collinear) of the 3×3 grid', sets.filter((S) => S.length >= 3).map((pts) => ({ pts })), (s, i) => last(s).vars.hull.length === hullRef(i.pts))).toBe(0);
    const segs = []; for (let a2 = 0; a2 < 9; a2++) for (let b2 = a2 + 1; b2 < 9; b2++) segs.push([grid[a2], grid[b2]]);
    const inter = (p1, p2, p3, p4) => { const on = (p, q, r) => Math.min(p[0], r[0]) <= q[0] && q[0] <= Math.max(p[0], r[0]) && Math.min(p[1], r[1]) <= q[1] && q[1] <= Math.max(p[1], r[1]); const d1 = cross(p3, p4, p1); const d2 = cross(p3, p4, p2); const d3 = cross(p1, p2, p3); const d4 = cross(p1, p2, p4); if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true; return (d1 === 0 && on(p3, p1, p4)) || (d2 === 0 && on(p3, p2, p4)) || (d3 === 0 && on(p1, p3, p2)) || (d4 === 0 && on(p1, p4, p2)); };
    const pairs = []; for (let a2 = 0; a2 < segs.length; a2++) for (let b2 = a2 + 1; b2 < segs.length; b2++) pairs.push({ ends: [...segs[a2], ...segs[b2]] });
    expect(family('geometry/line-intersection', 'exhaustive', 'all 630 pairs of the 36 segments between 3×3 grid points', pairs, (s, i) => last(s).vars.count === (inter(i.ends[0], i.ends[1], i.ends[2], i.ends[3]) ? 1 : 0))).toBe(0);
  });
  it('advanced structures: exhaustive treap priorities, quickselect, centroid, Euler tour', () => {
    const tp = []; for (const pr of perms([1, 2, 3, 4, 5])) tp.push({ items: [10, 20, 30, 40, 50].map((k, j) => [k, pr[j] * 10]) });
    expect(family('advanced-ds/treap', 'exhaustive', 'keys 10–50 × all 120 priority orders', tp, (s, i) => { let root = null; const ins = (x, k) => (x ? (k < x.k ? { ...x, l: ins(x.l, k) } : { ...x, r: ins(x.r, k) }) : { k, l: null, r: null }); for (const [k] of [...i.items].sort((x, y) => y[1] - x[1])) root = ins(root, k); return last(s).vars.root === root.k; })).toBe(0);
    const qs = []; for (const arr of perms([3, 1, 4, 1, 5, 9])) for (let k = 0; k < 6; k++) qs.push({ arr, k, seed: 1 + (k * 7) });
    expect(family('advanced-techniques/randomized', 'exhaustive', 'all 720 arrangements of [3,1,4,1,5,9] × every k', qs, (s, i) => last(s).vars.value === [...i.arr].sort((x, y) => x - y)[i.k])).toBe(0);
    const trees = []; const n6 = 6; for (const pr of seqs([0, 1, 2, 3, 4, 5], n6 - 2, n6 - 2)) { const deg = Array(n6).fill(1); pr.forEach((x) => deg[x]++); const e = []; for (const x of pr) { const leaf = deg.findIndex((d) => d === 1); e.push([leaf, x]); deg[leaf]--; deg[x]--; } const [u, v] = deg.map((d, k) => (d === 1 ? k : -1)).filter((k) => k >= 0); e.push([u, v]); trees.push(e); }
    expect(family('advanced-techniques/centroid-decomp', 'exhaustive', 'all 1296 labelled trees on 6 vertices (Prüfer)', trees.map((edges) => ({ n: 6, edges })), (s) => s.filter((x) => x.line === 'centroid').every((x) => x.vars.pieces.every((p) => p <= x.vars.total / 2)) && last(s).vars.depth <= 3)).toBe(0);
    expect(family('advanced-techniques/euler-tour', 'exhaustive', 'all 1296 labelled trees on 6 vertices, query = every vertex', trees.flatMap((edges) => [0, 1, 2, 3, 4, 5].map((q) => ({ n: 6, edges, values: [1, 2, 4, 8, 16, 32], root: 0, q }))), (s, i) => { const par = Array(6).fill(-2); par[0] = -1; const order = [0]; const adj = Array.from({ length: 6 }, () => []); for (const [u, v] of i.edges) { adj[u].push(v); adj[v].push(u); } for (let k = 0; k < order.length; k++) for (const w of adj[order[k]]) if (par[w] === -2) { par[w] = order[k]; order.push(w); } const inSub = (x) => { while (x !== -1) { if (x === i.q) return true; x = par[x]; } return false; }; return last(s).vars.sum === [0, 1, 2, 3, 4, 5].reduce((t, x) => t + (inSub(x) ? i.values[x] : 0), 0); })).toBe(0);
  });
  it('writes the evidence', () => {
    save('exhaustive-results.json', { families: log, failures });
    expect(failures).toEqual([]);
  });
});
