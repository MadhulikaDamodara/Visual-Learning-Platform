import { createTrace } from '../engine/trace';

/* Matching and NP-completeness (DSA advanced phase, milestone D). */
const lab = (a) => (v) => (v < a ? `L${v}` : `R${v - a}`);
const bipState = (a, b, edges, matchL, marks = {}, extra = {}) => ({
  n: a + b, bipartite: a, edges: edges.map(([l, r]) => [l, a + r]),
  labels: Object.fromEntries(Array.from({ length: a + b }, (_, v) => [v, lab(a)(v)])),
  treeEdges: matchL.map((r, l) => (r === -1 ? null : `${l}-${a + r}`)).filter(Boolean), marks, ...extra,
});

// ── Bipartite matching (Kuhn's augmenting paths) ────────────────────────────
export function traceKuhn(a, b, edges) {
  const adj = Array.from({ length: a }, () => []);
  for (const [l, r] of edges) adj[l].push(r);
  const matchL = Array(a).fill(-1); const matchR = Array(b).fill(-1);
  const t = createTrace({ 'edge checks': 0 });
  let size = 0;
  const st = (marks, path = null) => bipState(a, b, edges, matchL, marks, { lists: [{ label: 'matching', items: matchL.map((r, l) => (r === -1 ? null : `L${l}–R${r}`)).filter(Boolean) }, ...(path ? [{ label: 'augmenting path', items: path.map(lab(a)) }] : [])] });
  t.step({ line: 'init', message: `${a} left and ${b} right vertices, ${edges.length} edges. Try each left vertex in turn and look for an augmenting path.`, vars: {}, state: st({}) });
  for (let u = 0; u < a; u++) {
    const seen = Array(b).fill(false);
    const dfs = (x, path) => {
      for (const r of adj[x]) {
        t.count('edge checks');
        if (seen[r]) continue;
        seen[r] = true;
        if (matchR[r] === -1) return [...path, a + r];
        const res = dfs(matchR[r], [...path, a + r, matchR[r]]);
        if (res) return res;
      }
      return null;
    };
    const path = dfs(u, [u]);
    if (path) {
      for (let k = 0; k + 1 < path.length; k += 2) { matchL[path[k]] = path[k + 1] - a; matchR[path[k + 1] - a] = path[k]; }
      size++;
      t.step({ line: 'augment', message: `L${u}: augmenting path of ${path.length - 1} edge${path.length === 2 ? '' : 's'} ending at R${path.at(-1) - a} — flip it. Matching size ${size}.`, vars: { u, len: path.length - 1, end: path.at(-1) - a, size, first: adj[u][0] }, state: st(Object.fromEntries(path.map((v) => [v, 'found'])), path) });
    } else {
      t.step({ line: 'fail', message: `L${u}: no augmenting path — L${u} stays unmatched. Matching size ${size}.`, vars: { u, size, first: adj[u][0] }, state: st({ [u]: 'compare' }) });
    }
  }
  t.step({ line: 'done', message: `Maximum matching of size ${size}: ${matchL.map((r, l) => (r === -1 ? null : `L${l}–R${r}`)).filter(Boolean).join(', ') || 'empty'}.`, vars: { size, matchL: [...matchL] }, state: st({}) });
  return t.steps;
}

// ── Hopcroft–Karp ───────────────────────────────────────────────────────────
export function traceHopcroftKarp(a, b, edges) {
  const adj = Array.from({ length: a }, () => []);
  for (const [l, r] of edges) adj[l].push(r);
  const matchL = Array(a).fill(-1); const matchR = Array(b).fill(-1);
  const t = createTrace({ phases: 0, 'edge checks': 0 });
  let size = 0; let phase = 0;
  const st = (marks, path = null) => bipState(a, b, edges, matchL, marks, { lists: [{ label: 'matching', items: matchL.map((r, l) => (r === -1 ? null : `L${l}–R${r}`)).filter(Boolean) }, ...(path ? [{ label: 'path', items: path.map(lab(a)) }] : [])] });
  t.step({ line: 'init', message: `${a} left and ${b} right vertices. Each phase: BFS from every free left vertex to find the shortest augmenting-path length, then augment along a maximal set of vertex-disjoint shortest paths.`, vars: {}, state: st({}) });
  for (;;) {
    const dist = Array(a).fill(Infinity); const q = [];
    for (let u = 0; u < a; u++) if (matchL[u] === -1) { dist[u] = 0; q.push(u); }
    let found = Infinity;
    while (q.length) {
      const u = q.shift();
      if (dist[u] >= found) continue;
      for (const r of adj[u]) { t.count('edge checks'); const w = matchR[r]; if (w === -1) found = Math.min(found, dist[u]); else if (dist[w] === Infinity) { dist[w] = dist[u] + 1; q.push(w); } }
    }
    if (found === Infinity) break;
    phase++; t.count('phases');
    const len = 2 * found + 1;
    t.step({ line: 'bfs', message: `Phase ${phase}: BFS layers show the shortest augmenting paths have ${len} edge${len === 1 ? '' : 's'}.`, vars: { phase, len }, state: st(Object.fromEntries(dist.map((d, u) => [u, d === Infinity ? undefined : 'active']).filter(([, m]) => m))) });
    const used = Array(b).fill(false);
    const dfs = (u, path) => {
      for (const r of adj[u]) {
        t.count('edge checks');
        if (used[r]) continue;
        const w = matchR[r];
        if (w === -1 ? dist[u] === found : dist[w] === dist[u] + 1) {
          used[r] = true;
          if (w === -1) return [...path, a + r];
          const res = dfs(w, [...path, a + r, w]);
          if (res) return res;
        }
      }
      dist[u] = Infinity;
      return null;
    };
    for (let u = 0; u < a; u++) {
      if (matchL[u] !== -1 || dist[u] !== 0) continue;
      const path = dfs(u, [u]);
      if (!path) continue;
      for (let k = 0; k + 1 < path.length; k += 2) { matchL[path[k]] = path[k + 1] - a; matchR[path[k + 1] - a] = path[k]; }
      size++;
      t.step({ line: 'augment', message: `Phase ${phase}: augmenting path of ${path.length - 1} edge${path.length === 2 ? '' : 's'} from L${u} to R${path.at(-1) - a} — flip it. Matching size ${size}.`, vars: { phase, len: path.length - 1, u, end: path.at(-1) - a, size }, state: st(Object.fromEntries(path.map((v) => [v, 'found'])), path) });
    }
  }
  t.step({ line: 'done', message: `No augmenting path remains: maximum matching of size ${size} after ${phase} phase${phase === 1 ? '' : 's'}.`, vars: { size, phases: phase }, state: st({}) });
  return t.steps;
}

// ── König: minimum vertex cover (and maximum independent set) ───────────────
export function maxMatching(a, b, edges) {
  const adj = Array.from({ length: a }, () => []);
  for (const [l, r] of edges) adj[l].push(r);
  const matchL = Array(a).fill(-1); const matchR = Array(b).fill(-1);
  for (let u = 0; u < a; u++) {
    const seen = Array(b).fill(false);
    const go = (x) => { for (const r of adj[x]) { if (seen[r]) continue; seen[r] = true; if (matchR[r] === -1 || go(matchR[r])) { matchL[x] = r; matchR[r] = x; return true; } } return false; };
    go(u);
  }
  return { matchL, matchR, size: matchL.filter((r) => r !== -1).length };
}
export function traceKonig(a, b, edges) {
  const { matchL, matchR, size } = maxMatching(a, b, edges);
  const adj = Array.from({ length: a }, () => []);
  for (const [l, r] of edges) adj[l].push(r);
  const t = createTrace({ 'edge checks': 0 });
  const zL = Array(a).fill(false); const zR = Array(b).fill(false);
  const marks = () => Object.fromEntries([...zL.map((z, l) => (z ? [l, 'visited'] : null)), ...zR.map((z, r) => (z ? [a + r, 'visited'] : null))].filter(Boolean));
  const st = (extra = {}, lists = []) => bipState(a, b, edges, matchL, { ...marks(), ...extra }, { lists });
  t.step({ line: 'match', message: `A maximum matching has ${size} edge${size === 1 ? '' : 's'} (bold). König: a minimum vertex cover has exactly ${size} vertices too.`, vars: { size }, state: st() });
  const q = [];
  for (let l = 0; l < a; l++) if (matchL[l] === -1) { zL[l] = true; q.push(l); }
  t.step({ line: 'start', message: `Start alternating searches from the unmatched left vertices [${q.join(', ')}].`, vars: { start: [...q] }, state: st() });
  while (q.length) {
    const l = q.shift();
    const reach = [];
    for (const r of adj[l]) { t.count('edge checks'); if (matchL[l] !== r && !zR[r]) { zR[r] = true; reach.push(r); } }
    t.step({ line: 'visit', message: `From L${l}: reach right vertices [${reach.join(', ')}] along unmatched edges.`, vars: { l, reach: [...reach], matched: adj[l].filter((r) => matchL[l] === r), all: [...adj[l]], zR: [...zR] }, state: st({ [l]: 'current' }) });
    for (const r of reach) { const w = matchR[r]; if (w !== -1 && !zL[w]) { zL[w] = true; q.push(w); t.step({ line: 'back', message: `From R${r}: its matched edge leads back to L${w}.`, vars: { r, w }, state: st({ [a + r]: 'current' }) }); } }
  }
  const cover = [...zL.map((z, l) => (z ? null : `L${l}`)), ...zR.map((z, r) => (z ? `R${r}` : null))].filter(Boolean);
  const coverIds = [...zL.map((z, l) => (z ? null : l)), ...zR.map((z, r) => (z ? a + r : null))].filter((x) => x !== null);
  const pick = (zs, want) => zs.map((z, i) => (z === want ? i : null)).filter((x) => x !== null);
  t.step({ line: 'cover', message: `Z = vertices reached. Cover = left vertices NOT in Z [${pick(zL, false).join(', ')}] plus right vertices in Z [${pick(zR, true).join(', ')}]: ${cover.length} vertices.`, vars: { cover: coverIds, zL: [...zL], zR: [...zR] }, state: st(Object.fromEntries(coverIds.map((v) => [v, 'found'])), [{ label: 'vertex cover', items: cover }]) });
  t.step({ line: 'done', message: `Minimum vertex cover: ${cover.length} vertices = matching size ${size}. Its complement is a maximum independent set of ${a + b - cover.length} vertices.`, vars: { cover: coverIds, size, mis: a + b - cover.length }, state: st(Object.fromEntries(coverIds.map((v) => [v, 'found'])), [{ label: 'vertex cover', items: cover }]) });
  return t.steps;
}

// ── SAT (DPLL with unit propagation) ────────────────────────────────────────
export function parseCnf(text) {
  return String(text).split('|').map((c) => c.trim().split(/\s+/).filter(Boolean).map(Number)).filter((c) => c.length);
}
export function traceDpll(clauses, nVars) {
  const t = createTrace({ 'search nodes': 0, decisions: 0 });
  const val = Array(nVars + 1).fill(null);
  const lit = (x) => (val[Math.abs(x)] === null ? null : (x > 0) === (val[Math.abs(x)] === 1));
  const status = (c) => (c.some((x) => lit(x) === true) ? 'satisfied' : c.every((x) => lit(x) === false) ? 'FALSE' : `${c.filter((x) => lit(x) === null).length} open`);
  const show = (x) => (x > 0 ? `x${x}` : `¬x${-x}`);
  const st = (hl = null) => ({
    table: clauses.map((c) => [c.map(show).join(' ∨ '), status(c)]), rowLabels: clauses.map((_, k) => `C${k}`), colLabels: ['clause', 'status'],
    marks: hl === null ? {} : { [`${hl},0`]: 'active', [`${hl},1`]: 'active' }, caption: 'clauses (each must contain a true literal)',
    lists: [{ label: 'assignment', items: val.slice(1).map((v, i) => (v === null ? null : `x${i + 1} = ${v}`)).filter(Boolean) }],
  });
  t.step({ line: 'init', message: `${clauses.length} clauses over x1 … x${nVars}. DPLL: propagate unit clauses, otherwise decide a variable; on a conflict, undo the last decision and try its other value.`, vars: {}, state: st() });
  const solve = () => {
    t.count('search nodes');
    const trail = [];
    for (;;) {
      const bad = clauses.findIndex((c) => c.every((x) => lit(x) === false));
      if (bad !== -1) {
        t.step({ line: 'conflict', message: `Clause C${bad} is false under the current assignment: conflict, so undo.`, vars: { clause: bad }, state: st(bad) });
        for (const v of trail) val[v] = null;
        return false;
      }
      const unitIdx = clauses.findIndex((c) => !c.some((x) => lit(x) === true) && c.filter((x) => lit(x) === null).length === 1);
      if (unitIdx === -1) break;
      const x = clauses[unitIdx].find((y) => lit(y) === null);
      val[Math.abs(x)] = x > 0 ? 1 : 0; trail.push(Math.abs(x));
      t.step({ line: 'unit', message: `Clause C${unitIdx} has one open literal ${show(x)}: unit propagation sets x${Math.abs(x)} = ${x > 0 ? 1 : 0}.`, vars: { clause: unitIdx, v: Math.abs(x), value: x > 0 ? 1 : 0 }, state: st(unitIdx) });
    }
    if (clauses.every((c) => c.some((x) => lit(x) === true))) return true;
    const v = val.findIndex((x, i) => i > 0 && x === null);
    for (const choice of [1, 0]) {
      val[v] = choice;
      t.count('decisions');
      t.step({ line: 'decide', message: `No unit clause: decide x${v} = ${choice}.`, vars: { v, value: choice }, state: st() });
      if (solve()) return true;
      val[v] = null;
    }
    for (const w of trail) val[w] = null;
    return false;
  };
  const result = solve();
  const assignment = val.slice(1).map((v) => (v === null ? 1 : v));
  t.step({ line: result ? 'sat' : 'unsat', message: result ? `Satisfiable: ${assignment.map((v, i) => `x${i + 1} = ${v}`).join(', ')} (unassigned variables can be anything; shown as 1).` : 'Unsatisfiable: every branch ended in a conflict.', vars: { sat: result, assignment: result ? assignment : null }, state: st() });
  return t.steps;
}

// ── Maximum clique (Bron–Kerbosch) ──────────────────────────────────────────
export function traceBronKerbosch(n, edges) {
  const adj = Array.from({ length: n }, () => new Set());
  for (const [u, v] of edges) { adj[u].add(v); adj[v].add(u); }
  const t = createTrace({ calls: 0 });
  let best = [];
  const st = (R, P, X) => ({ n, edges, marks: Object.fromEntries([...P.map((v) => [v, 'active']), ...X.map((v) => [v, 'visited']), ...R.map((v) => [v, 'found'])]), lists: [{ label: 'R (clique)', items: R.map(String) }, { label: 'P (candidates)', items: P.map(String) }, { label: 'X (excluded)', items: X.map(String) }, { label: 'largest so far', items: best.map(String) }] });
  t.step({ line: 'init', message: `Bron–Kerbosch(R = [], P = all ${n} vertices, X = []). Every maximal clique is reported once.`, vars: {}, state: st([], Array.from({ length: n }, (_, i) => i), []) });
  const bk = (R, P, X) => {
    t.count('calls');
    if (!P.length && !X.length) {
      if (R.length > best.length) best = [...R];
      t.step({ line: 'report', message: `P and X are empty: [${R.join(', ')}] is a maximal clique of size ${R.length}. Largest so far: ${best.length}.`, vars: { R: [...R], best: best.length }, state: st(R, P, X) });
      return;
    }
    let P2 = [...P]; let X2 = [...X];
    for (const v of P) {
      const nP = P2.filter((w) => adj[v].has(w)); const nX = X2.filter((w) => adj[v].has(w));
      t.step({ line: 'branch', message: `Add ${v}: R = [${[...R, v].join(', ')}], P = [${nP.join(', ')}], X = [${nX.join(', ')}] (keep only neighbours of ${v}).`, vars: { v, R: [...R], P: [...P2], X: [...X2], nP, nX }, state: st([...R, v], nP, nX) });
      bk([...R, v], nP, nX);
      P2 = P2.filter((w) => w !== v); X2 = [...X2, v];
    }
  };
  bk([], Array.from({ length: n }, (_, i) => i), []);
  t.step({ line: 'done', message: `Maximum clique: [${best.join(', ')}] of size ${best.length}, after ${t.counters.calls} recursive calls.`, vars: { best: [...best], size: best.length }, state: st(best, [], []) });
  return t.steps;
}

// ── Hamiltonian cycle (backtracking) ────────────────────────────────────────
export function traceHamiltonian(n, edges) {
  const adj = Array.from({ length: n }, () => new Set());
  for (const [u, v] of edges) { adj[u].add(v); adj[v].add(u); }
  const t = createTrace({ 'extensions tried': 0 });
  const path = [0]; const on = Array(n).fill(false); on[0] = true;
  const st = (marks = {}) => ({ n, edges, treeEdges: path.slice(1).map((v, k) => (path[k] < v ? `${path[k]}-${v}` : `${v}-${path[k]}`)), marks: { ...Object.fromEntries(path.map((v) => [v, 'visited'])), [path.at(-1)]: 'current', ...marks }, lists: [{ label: 'path', items: path.map(String) }] });
  t.step({ line: 'init', message: `Look for a cycle through all ${n} vertices, starting at 0. Extend the path with an unvisited neighbour; backtrack at dead ends.`, vars: {}, state: st() });
  let found = false;
  const go = () => {
    const u = path.at(-1);
    if (path.length === n) {
      if (adj[u].has(0)) { found = true; t.step({ line: 'found', message: `All ${n} vertices are on the path and ${u}–0 is an edge: Hamiltonian cycle [${[...path, 0].join(', ')}].`, vars: { cycle: [...path, 0] }, state: st({ 0: 'found' }) }); return true; }
      t.step({ line: 'dead', message: `All ${n} vertices are on the path, but ${u}–0 is not an edge: back up.`, vars: { u, path: [...path] }, state: st({ [u]: 'compare' }) });
      return false;
    }
    for (const v of [...adj[u]].sort((x, y) => x - y)) {
      if (on[v]) continue;
      t.count('extensions tried');
      path.push(v); on[v] = true;
      t.step({ line: 'extend', message: `Extend from ${u} to ${v}: path [${path.join(', ')}].`, vars: { u, v, path: [...path], prev: path.slice(0, -1) }, state: st() });
      if (go()) return true;
      path.pop(); on[v] = false;
    }
    if (path.length < n) t.step({ line: 'dead', message: `${u} has no unvisited neighbour left: back up from [${path.join(', ')}].`, vars: { u, path: [...path] }, state: st({ [u]: 'compare' }) });
    return false;
  };
  go();
  if (!found) t.step({ line: 'none', message: `Every extension failed: the graph has no Hamiltonian cycle (${t.counters['extensions tried']} extensions tried).`, vars: { cycle: null }, state: st() });
  else t.step({ line: 'done', message: `Hamiltonian cycle [${[...path, 0].join(', ')}] found after ${t.counters['extensions tried']} extensions.`, vars: { cycle: [...path, 0] }, state: st() });
  return t.steps;
}

// ── Graph colouring (backtracking with k colours) ───────────────────────────
const COLOUR_MARKS = ['found', 'active', 'compare', 'visited'];
export function traceColouring(n, edges, k) {
  const adj = Array.from({ length: n }, () => new Set());
  for (const [u, v] of edges) { adj[u].add(v); adj[v].add(u); }
  const col = Array(n).fill(-1);
  const t = createTrace({ 'colours tried': 0 });
  const st = (hl = null) => ({ n, edges, marks: { ...Object.fromEntries(col.map((c, v) => (c === -1 ? null : [v, COLOUR_MARKS[c]])).filter(Boolean)), ...(hl === null ? {} : {}) }, sub: Object.fromEntries(col.map((c, v) => (c === -1 ? null : [v, `colour ${c}`])).filter(Boolean)), active: undefined, lists: [{ label: 'colours', items: col.map((c, v) => (c === -1 ? `${v}: –` : `${v}: ${c}`)) }] });
  t.step({ line: 'init', message: `Colour vertices 0 … ${n - 1} with colours 0 … ${k - 1} so that no edge joins two equal colours. Try the smallest allowed colour; backtrack when none is left.`, vars: {}, state: st() });
  const go = (v) => {
    if (v === n) return true;
    const used = [...new Set([...adj[v]].map((w) => col[w]).filter((c) => c !== -1))].sort((x, y) => x - y);
    for (let c = 0; c < k; c++) {
      t.count('colours tried');
      if (used.includes(c)) continue;
      col[v] = c;
      t.step({ line: 'assign', message: `Vertex ${v}: neighbours already use [${used.join(', ')}], so give it colour ${c}.`, vars: { v, c, used }, state: st(v) });
      if (go(v + 1)) return true;
      col[v] = -1;
    }
    t.step({ line: 'backtrack', message: `Vertex ${v}: no colour below ${k} is free (neighbours use [${used.join(', ')}]): back up.`, vars: { v, used }, state: st(v) });
    return false;
  };
  const ok = go(0);
  t.step({ line: 'done', message: ok ? `A proper ${k}-colouring: [${col.join(', ')}].` : `The graph cannot be coloured with ${k} colours.`, vars: { ok, colours: ok ? [...col] : null }, state: st() });
  return t.steps;
}

// ── Reductions: independent set ↔ vertex cover ↔ clique ─────────────────────
export function maxIndependentSet(n, edges) {
  let best = [];
  for (let m = 0; m < 1 << n; m++) {
    const s = []; for (let v = 0; v < n; v++) if (m >> v & 1) s.push(v);
    if (s.length > best.length && edges.every(([u, v]) => !((m >> u & 1) && (m >> v & 1)))) best = s;
  }
  return best;
}
export function traceReductions(n, edges) {
  const S = maxIndependentSet(n, edges);
  const inS = new Set(S); const cover = Array.from({ length: n }, (_, v) => v).filter((v) => !inS.has(v));
  const t = createTrace({ 'pairs checked': 0 });
  const has = (u, v) => edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u));
  const comp = []; for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) if (!has(u, v)) comp.push([u, v]);
  const st = (g, active, extra = {}) => ({ n, edges: g, marks: Object.fromEntries(Array.from({ length: n }, (_, v) => [v, inS.has(v) ? 'found' : 'visited'])), active, sub: Object.fromEntries(Array.from({ length: n }, (_, v) => [v, inS.has(v) ? 'in S' : 'cover'])), lists: [{ label: 'S (independent set)', items: S.map(String) }, { label: 'V − S (vertex cover)', items: cover.map(String) }], ...extra });
  t.step({ line: 'init', message: `A maximum independent set S = [${S.join(', ')}] (${S.length} vertices, found by brute force over all subsets: this problem is NP-hard). Now see what S says about two other problems.`, vars: { S }, state: st(edges) });
  for (const [u, v] of edges) {
    t.count('pairs checked');
    const w = inS.has(u) ? v : u;
    const ins = [u, v].filter((x) => inS.has(x)); const outs = [u, v].filter((x) => !inS.has(x));
    t.step({ line: 'edge', message: `Edge ${u}–${v}: ends in S [${ins.join(', ')}], so it is covered by [${outs.join(', ')}] from V − S.`, vars: { u, v, w, ins, outs }, state: st(edges, u < v ? `${u}-${v}` : `${v}-${u}`) });
  }
  t.step({ line: 'cover', message: `Every edge has an end in V − S = [${cover.join(', ')}], so it is a vertex cover of size ${cover.length} = n − |S|. Minimum vertex cover ↔ maximum independent set.`, vars: { cover }, state: st(edges) });
  t.step({ line: 'complement', message: `In the complement graph (edges exactly where G has none), no two vertices of S were adjacent in G, so S is a clique of size ${S.length}. Maximum clique in the complement ↔ maximum independent set in G.`, vars: { S }, state: st(comp, undefined, { edges: comp }) });
  t.step({ line: 'done', message: `|S| = ${S.length}, minimum vertex cover = ${cover.length}, maximum clique of the complement = ${S.length}. A fast algorithm for any one of these would solve all three.`, vars: { mis: S.length, vc: cover.length, clique: S.length }, state: st(edges) });
  return t.steps;
}
