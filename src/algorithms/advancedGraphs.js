import { createTrace } from '../engine/trace';

/* Advanced graphs (DSA advanced phase, milestone B). */
const dk = (u, v) => `${u}>${v}`;
const uk = (u, v) => (u < v ? `${u}-${v}` : `${v}-${u}`);

// ── Strongly connected components (Kosaraju) ────────────────────────────────
export function traceScc(n, edges) {
  const adj = Array.from({ length: n }, () => []); const radj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) { adj[u].push(v); radj[v].push(u); }
  adj.forEach((a) => a.sort((x, y) => x - y)); radj.forEach((a) => a.sort((x, y) => x - y));
  const t = createTrace({ 'edges examined': 0 });
  const order = []; const seen = Array(n).fill(false); const comp = Array(n).fill(null);
  let pass = 1;
  const st = (marks = {}, reversed = false) => ({ n, directed: true, edges: reversed ? edges.map(([u, v]) => [v, u]) : edges, marks: { ...Object.fromEntries(comp.map((c, v) => [v, c === null ? (seen[v] && pass === 1 ? 'visited' : undefined) : 'visited']).filter(([, m]) => m)), ...marks }, sub: Object.fromEntries(Array.from({ length: n }, (_, v) => [v, comp[v] !== null ? `SCC ${comp[v]}` : order.includes(v) ? `fin #${order.indexOf(v) + 1}` : ''])), lists: [{ label: 'finish order', items: order.map(String) }] });
  t.step({ line: 'init', message: `Pass 1: DFS over the graph and record each vertex when it FINISHES (all its descendants are done).`, vars: {}, state: st() });
  const dfs1 = (u) => { seen[u] = true; for (const v of adj[u]) { t.count('edges examined'); if (!seen[v]) dfs1(v); } order.push(u); t.step({ line: 'finish', message: `${u} finishes (finish #${order.length}).`, vars: { u, order: [...order] }, state: st({ [u]: 'active' }) }); };
  for (let s = 0; s < n; s++) if (!seen[s]) dfs1(s);
  pass = 2;
  t.step({ line: 'transpose', message: `Reverse every edge. Pass 2: take vertices in DECREASING finish time (${[...order].reverse().join(', ')}); each DFS in the reversed graph collects exactly one strongly connected component.`, vars: {}, state: st({}, true) });
  let c = 0;
  for (const s of [...order].reverse()) {
    if (comp[s] !== null) continue;
    const members = []; const stack = [s]; comp[s] = c;
    while (stack.length) { const u = stack.pop(); members.push(u); for (const v of radj[u]) { t.count('edges examined'); if (comp[v] === null) { comp[v] = c; stack.push(v); } } }
    members.sort((x, y) => x - y);
    t.step({ line: 'component', message: `DFS from ${s} in the reversed graph reaches [${members.join(', ')}]: SCC ${c}. Every vertex in it can reach every other.`, vars: { c, members }, state: st(Object.fromEntries(members.map((v) => [v, 'found'])), true) });
    c++;
  }
  t.step({ line: 'done', message: `${c} strongly connected component${c === 1 ? '' : 's'}.`, vars: { count: c, comp: [...comp] }, state: st() });
  return t.steps;
}

// ── Bridges and articulation points (Tarjan low-link) ───────────────────────
function lowLink(n, edges, kind) {
  const adj = Array.from({ length: n }, () => []);
  edges.forEach(([u, v], id) => { adj[u].push([v, id]); adj[v].push([u, id]); });
  adj.forEach((a) => a.sort((x, y) => x[0] - y[0]));
  const tin = Array(n).fill(-1); const low = Array(n).fill(-1);
  let timer = 0;
  const bridges = []; const cut = new Set();
  const t = createTrace({ 'edges examined': 0 });
  const st = (marks = {}) => ({ n, edges, treeEdges: kind === 'bridges' ? bridges.map(([u, v]) => uk(u, v)) : [], marks: { ...Object.fromEntries(tin.map((x, v) => [v, x === -1 ? undefined : 'visited']).filter(([, m]) => m)), ...(kind === 'articulation' ? Object.fromEntries([...cut].map((v) => [v, 'found'])) : {}), ...marks }, sub: Object.fromEntries(tin.map((x, v) => [v, x === -1 ? '' : `tin ${x} · low ${low[v]}`])), lists: [{ label: kind === 'bridges' ? 'bridges' : 'articulation points', items: kind === 'bridges' ? bridges.map(([u, v]) => `${u}–${v}`) : [...cut].sort((a, b) => a - b).map(String) }] });
  t.step({ line: 'init', message: `DFS assigns each vertex a discovery time tin. low[v] = the smallest tin reachable from v’s subtree using tree edges down and at most ONE back edge up.`, vars: {}, state: st() });
  const dfs = (u, parentEdge) => {
    tin[u] = low[u] = timer++;
    let children = 0;
    t.step({ line: 'visit', message: `Visit ${u}: tin = low = ${tin[u]}.`, vars: { u }, state: st({ [u]: 'current' }) });
    for (const [v, id] of adj[u]) {
      if (id === parentEdge) continue;
      t.count('edges examined');
      if (tin[v] !== -1) {
        if (tin[v] < low[u]) { low[u] = tin[v]; t.step({ line: 'back-edge', message: `Back edge ${u}–${v} to an ancestor: low[${u}] = min(low, tin[${v}]) = ${low[u]}.`, vars: { u, v, low: low[u] }, state: st({ [u]: 'current', [v]: 'compare' }) }); }
        continue;
      }
      children++;
      dfs(v, id);
      const before = low[u];
      low[u] = Math.min(low[u], low[v]);
      if (kind === 'bridges') {
        const isBridge = low[v] > tin[u];
        if (isBridge) bridges.push([Math.min(u, v), Math.max(u, v)]);
        t.step({ line: isBridge ? 'bridge' : 'no-bridge', message: isBridge ? `Back at ${u} from ${v}: low[${v}] = ${low[v]} > tin[${u}] = ${tin[u]} — nothing below ${v} reaches ${u} or above, so ${u}–${v} is a BRIDGE.` : `Back at ${u} from ${v}: low[${v}] = ${low[v]} ≤ tin[${u}] = ${tin[u]} — the subtree of ${v} has another way up, so ${u}–${v} is not a bridge. low[${u}] = ${low[u]}.`, vars: { u, v, lowV: low[v], tinU: tin[u], before }, state: st({ [u]: 'current', [v]: isBridge ? 'compare' : 'active' }) });
      } else {
        const isCut = parentEdge !== -1 && low[v] >= tin[u];
        if (isCut) cut.add(u);
        t.step({ line: isCut ? 'cut' : 'not-cut', message: parentEdge === -1 ? `Back at the root ${u} from ${v} (child #${children}). The root is a cut vertex exactly when it has two or more DFS children.` : isCut ? `Back at ${u} from ${v}: low[${v}] = ${low[v]} ≥ tin[${u}] = ${tin[u]} — the subtree of ${v} cannot get around ${u}, so ${u} is an ARTICULATION POINT.` : `Back at ${u} from ${v}: low[${v}] = ${low[v]} < tin[${u}] = ${tin[u]} — the subtree of ${v} reaches above ${u}. low[${u}] = ${low[u]}.`, vars: { u, v, lowV: low[v], tinU: tin[u] }, state: st({ [u]: 'current', [v]: 'active' }) });
      }
    }
    if (kind === 'articulation' && parentEdge === -1 && children >= 2) { cut.add(u); t.step({ line: 'root-cut', message: `Root ${u} has ${children} DFS children: removing it separates them, so it is an articulation point.`, vars: { u, children }, state: st({ [u]: 'found' }) }); }
  };
  for (let s = 0; s < n; s++) if (tin[s] === -1) dfs(s, -1);
  t.step({ line: 'done', message: kind === 'bridges' ? (bridges.length ? `Bridges: ${[...bridges].sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(([u, v]) => `${u}–${v}`).join(', ')}. Removing any one of them disconnects the graph.` : 'No bridges: every edge lies on a cycle.') : (cut.size ? `Articulation points: ${[...cut].sort((a, b) => a - b).join(', ')}.` : 'No articulation points: the graph stays connected after removing any single vertex.'), vars: { bridges: bridges.map(([u, v]) => uk(u, v)).sort(), cut: [...cut].sort((a, b) => a - b) }, state: st() });
  return t.steps;
}
export const traceBridges = (n, edges) => lowLink(n, edges, 'bridges');
export const traceArticulation = (n, edges) => lowLink(n, edges, 'articulation');

// ── Dinic's maximum flow ────────────────────────────────────────────────────
export function traceDinic(edges, source, sink) {
  const n = Math.max(source, sink, ...edges.flatMap(([u, v]) => [u, v])) + 1;
  const cap = Array.from({ length: n }, () => Array(n).fill(0)); const flow = Array.from({ length: n }, () => Array(n).fill(0));
  for (const [u, v, c] of edges) cap[u][v] += c;
  const res = (u, v) => cap[u][v] - flow[u][v] + flow[v][u];
  const t = createTrace({ phases: 0, 'augmenting paths': 0 });
  let total = 0; let level = Array(n).fill(-1);
  const st = (path = [], marks = {}) => ({ n, directed: true, edges: edges.map(([u, v]) => [u, v, `${flow[u][v]}/${cap[u][v]}`]), treeEdges: path.slice(1).map((v, k) => dk(path[k], v)), marks: { [source]: 'current', [sink]: 'found', ...marks }, sub: Object.fromEntries(level.map((l, v) => [v, l === -1 ? '' : `level ${l}`])), lists: [{ label: 'total flow', items: [String(total)] }] });
  t.step({ line: 'init', message: `Dinic works in phases. Each phase builds a LEVEL GRAPH by BFS from ${source}, then pushes a blocking flow along shortest paths only.`, vars: {}, state: st() });
  for (;;) {
    level = Array(n).fill(-1); level[source] = 0; const q = [source];
    while (q.length) { const u = q.shift(); for (let v = 0; v < n; v++) if (level[v] === -1 && res(u, v) > 0) { level[v] = level[u] + 1; q.push(v); } }
    if (level[sink] === -1) {
      t.step({ line: 'done', message: `BFS cannot reach ${sink}: no augmenting path remains. Maximum flow = ${total} after ${t.counters.phases} phase(s).`, vars: { maxFlow: total }, state: st() });
      return t.steps;
    }
    t.count('phases');
    t.step({ line: 'levels', message: `Phase ${t.counters.phases}: BFS levels ${level.map((l, v) => (l === -1 ? null : `${v}:${l}`)).filter(Boolean).join(', ')}. Only edges from level L to level L + 1 may be used.`, vars: { phase: t.counters.phases }, state: st() });
    const it = Array(n).fill(0);
    const dfs = (u, pushed, path) => {
      if (u === sink) return { f: pushed, path };
      for (; it[u] < n; it[u]++) {
        const v = it[u];
        if (level[v] === level[u] + 1 && res(u, v) > 0) {
          const r = dfs(v, Math.min(pushed, res(u, v)), [...path, v]);
          if (r.f > 0) { const undo = Math.min(flow[v][u], r.f); flow[v][u] -= undo; flow[u][v] += r.f - undo; return r; }
        }
      }
      return { f: 0, path };
    };
    for (;;) {
      const r = dfs(source, Infinity, [source]);
      if (!r.f) break;
      total += r.f; t.count('augmenting paths');
      t.step({ line: 'augment', message: `Level-graph path ${r.path.join(' → ')}: push ${r.f}. Total ${total}.`, vars: { pushed: r.f, total, path: r.path }, state: st(r.path) });
    }
    t.step({ line: 'blocked', message: `No more paths in this level graph: the flow is blocking. Rebuild the levels.`, vars: { total }, state: st() });
  }
}
