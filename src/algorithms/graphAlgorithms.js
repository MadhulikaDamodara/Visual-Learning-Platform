import { createTrace } from '../engine/trace';

/*
 * DSA batch 3: union-find, Kruskal's MST and Bellman–Ford.
 * Union-find state for UnionFindView: { parent: number[], rank: number[], marks, lists }.
 */

// ── Union-find (disjoint set union) with union by rank + path compression ──
export function traceUnionFind(n, unions, query) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const rank = Array(n).fill(0);
  const t = createTrace({ 'parent links followed': 0 });
  const st = (marks = {}, lists = []) => ({ parent: [...parent], rank: [...rank], marks, lists: [{ label: 'parent[]', items: parent.map((p, i) => `${i}→${p}`) }, ...lists] });
  t.step({ line: 'init', message: `Every element 0…${n - 1} starts in its own set: parent[i] = i (each is its own root).`, vars: { n }, state: st() });
  const find = (x, why) => {
    const path = [x];
    let r = x;
    while (parent[r] !== r) { r = parent[r]; path.push(r); t.count('parent links followed'); }
    t.step({ line: 'find', message: `find(${x})${why}: follow parent links ${path.join(' → ')}; the root is ${r}.`, vars: { x, root: r, path: [...path] }, state: st(Object.fromEntries(path.map((v) => [v, v === r ? 'found' : 'compare']))) });
    const moved = path.filter((v) => v !== r && parent[v] !== r);
    if (moved.length) {
      for (const v of moved) parent[v] = r;
      t.step({ line: 'compress', message: `Path compression: point ${moved.join(', ')} straight at the root ${r}, so the next find is shorter.`, vars: { x, root: r, moved }, state: st(Object.fromEntries([...moved.map((v) => [v, 'active']), [r, 'found']])) });
    }
    return r;
  };
  for (const [a, b] of unions) {
    const ra = find(a, ` (union ${a}, ${b})`);
    const rb = find(b, ` (union ${a}, ${b})`);
    if (ra === rb) {
      t.step({ line: 'same', message: `${a} and ${b} already have the same root ${ra}: they are in the same set — nothing to do.`, vars: { a, b, ra, rb }, state: st({ [ra]: 'found' }) });
      continue;
    }
    const [hi, lo] = rank[ra] >= rank[rb] ? [ra, rb] : [rb, ra];
    parent[lo] = hi;
    const grew = rank[ra] === rank[rb];
    if (grew) rank[hi] += 1;
    t.step({ line: 'link', message: `Union by rank: rank[${ra}] = ${grew ? rank[hi] - 1 : rank[ra]}, rank[${rb}] = ${rank[rb]}. Attach root ${lo} under ${hi}${grew ? ` (equal ranks, so rank[${hi}] becomes ${rank[hi]})` : ' (the shorter tree goes under the taller one)'}.`, vars: { a, b, ra, rb, child: lo, root: hi }, state: st({ [lo]: 'active', [hi]: 'found' }) });
  }
  const roots = new Set(Array.from({ length: n }, (_, i) => i).filter((i) => parent[i] === i));
  if (query) {
    const [x, y] = query;
    const rx = find(x, ' (query)');
    const ry = find(y, ' (query)');
    t.step({ line: 'done', message: `${x} and ${y} are ${rx === ry ? '' : 'NOT '}connected (roots ${rx} and ${ry}). ${roots.size === 1 ? 'Everything is in one set.' : `There are ${roots.size} sets.`}`, vars: { connected: rx === ry, sets: roots.size }, state: st({ [rx]: 'found', [ry]: 'found' }) });
  } else {
    t.step({ line: 'done', message: roots.size === 1 ? 'Everything is in one set.' : `${roots.size} sets remain.`, vars: { connected: null, sets: roots.size }, state: st() });
  }
  return t.steps;
}

// ── Kruskal's minimum spanning tree ─────────────────────────────────────────
export function traceKruskal(edges) {
  const n = Math.max(...edges.flatMap(([u, v]) => [u, v])) + 1;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const sorted = [...edges].sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]);
  const t = createTrace({ 'edges considered': 0 });
  const mst = [];
  const ek = (u, v) => (u < v ? `${u}-${v}` : `${v}-${u}`);
  const total = () => mst.reduce((s, e) => s + e[2], 0);
  const st = (extra = {}, active = null) => ({
    n, edges, treeEdges: mst.map(([u, v]) => ek(u, v)), active,
    marks: { ...Object.fromEntries(mst.flatMap(([u, v]) => [[u, 'visited'], [v, 'visited']])), ...extra },
    sub: Object.fromEntries(Array.from({ length: n }, (_, v) => [v, `set ${find(v)}`])),
    lists: [{ label: 'Edges by weight', items: sorted.map(([u, v, w]) => `${u}-${v}:${w}`) }, { label: `MST (total ${total()})`, items: mst.map(([u, v, w]) => `${u}-${v}:${w}`) }],
  });
  t.step({ line: 'sort', message: `Sort the ${edges.length} edges by weight: ${sorted.map(([u, v, w]) => `${u}-${v}(${w})`).join(', ')}. Every vertex starts in its own set.`, vars: {}, state: st() });
  for (const [u, v, w] of sorted) {
    if (mst.length === n - 1) break;
    t.count('edges considered');
    const ru = find(u);
    const rv = find(v);
    if (ru === rv) {
      t.step({ line: 'skip', message: `Edge ${u}-${v} (${w}): ${u} and ${v} are already in the same set — adding it would close a cycle. Skip.`, vars: { u, v, w }, state: st({ [u]: 'compare', [v]: 'compare' }, ek(u, v)) });
    } else {
      parent[ru] = rv;
      mst.push([u, v, w]);
      t.step({ line: 'take', message: `Edge ${u}-${v} (${w}): different sets — take it (cheapest edge joining two components) and merge the sets. MST weight ${total()}.`, vars: { u, v, w, total: total() }, state: st({ [u]: 'found', [v]: 'found' }, ek(u, v)) });
    }
  }
  const connected = mst.length === n - 1;
  t.step({ line: 'done', message: connected ? `${mst.length} edges = V − 1: the spanning tree is complete. Minimum total weight ${total()}.` : `Only ${mst.length} edges could be added: the graph is not connected, so this is a minimum spanning FOREST (total ${total()}).`, vars: { total: total(), edges: mst.length, connected }, state: st() });
  return t.steps;
}

// ── Bellman–Ford (directed, negative weights allowed) ───────────────────────
export function traceBellmanFord(edges, start) {
  const n = Math.max(start, ...edges.flatMap(([u, v]) => [u, v])) + 1;
  const INF = Infinity;
  const dist = Array(n).fill(INF);
  const prev = Array(n).fill(null);
  dist[start] = 0;
  const t = createTrace({ relaxations: 0 });
  const show = (d) => (d === INF ? '∞' : d);
  const dkey = (u, v) => `${u}>${v}`;
  const st = (extra = {}, active = null) => ({
    n, edges, directed: true, active,
    treeEdges: prev.map((p, v) => (p === null ? null : dkey(p, v))).filter(Boolean),
    marks: { ...Object.fromEntries(dist.map((d, v) => [v, d === INF ? undefined : 'visited']).filter(([, m]) => m)), ...extra },
    sub: Object.fromEntries(dist.map((d, v) => [v, `d=${show(d)}`])),
    lists: [{ label: 'dist', items: dist.map((d, v) => `${v}:${show(d)}`) }],
  });
  t.step({ line: 'init', message: `dist[${start}] = 0, every other distance ∞. Then relax EVERY edge, V − 1 = ${n - 1} times.`, vars: { start, n }, state: st({ [start]: 'current' }) });
  for (let round = 1; round <= n - 1; round++) {
    let changed = false;
    for (const [u, v, w] of edges) {
      t.count('relaxations');
      if (dist[u] !== INF && dist[u] + w < dist[v]) {
        const old = dist[v];
        dist[v] = dist[u] + w;
        prev[v] = u;
        changed = true;
        t.step({ line: 'relax', message: `Round ${round}, edge ${u}→${v} (${w}): ${dist[u]} + ${w} = ${dist[v]} < ${show(old)}. Improve dist[${v}].`, vars: { round, u, v, w, d: dist[v] }, state: st({ [v]: 'active' }, dkey(u, v)) });
      }
    }
    t.step({ line: 'round', message: changed ? `End of round ${round}: some distance improved, so continue.` : `End of round ${round}: nothing changed — the distances are final (stop early).`, vars: { round, changed }, state: st() });
    if (!changed) break;
  }
  for (const [u, v, w] of edges) {
    if (dist[u] !== INF && dist[u] + w < dist[v]) {
      t.step({ line: 'negative-cycle', message: `Check pass: edge ${u}→${v} (${w}) can STILL improve dist[${v}] after ${n - 1} rounds. That is only possible if a negative cycle is reachable — shortest paths are undefined.`, vars: { negativeCycle: true, dist: dist.map(show) }, state: st({ [u]: 'compare', [v]: 'compare' }, dkey(u, v)) });
      return t.steps;
    }
  }
  t.step({ line: 'done', message: `No edge can improve any distance: no negative cycle. Shortest distances from ${start}: [${dist.map(show).join(', ')}].`, vars: { negativeCycle: false, dist: dist.map(show) }, state: st() });
  return t.steps;
}

// ── Prim's minimum spanning tree (array version, O(V²)) ─────────────────────
export function tracePrim(edges, start) {
  const n = Math.max(start, ...edges.flatMap(([u, v]) => [u, v])) + 1;
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v, w] of edges) { adj[u].push([v, w]); adj[v].push([u, w]); }
  const INF = Infinity;
  const key = Array(n).fill(INF);
  const parent = Array(n).fill(null);
  const inTree = Array(n).fill(false);
  const ek = (u, v) => (u < v ? `${u}-${v}` : `${v}-${u}`);
  const t = createTrace({ 'key updates': 0 });
  const show = (k) => (k === INF ? '∞' : k);
  let total = 0;
  const treeEdges = () => parent.map((p, v) => (p !== null && inTree[v] ? ek(p, v) : null)).filter(Boolean);
  const st = (extra = {}, active = null) => ({
    n, edges, active, treeEdges: treeEdges(),
    marks: { ...Object.fromEntries(inTree.map((b, v) => [v, b ? 'visited' : undefined]).filter(([, m]) => m)), ...extra },
    sub: Object.fromEntries(key.map((k, v) => [v, inTree[v] ? 'in tree' : `key ${show(k)}`])),
    lists: [{ label: `MST (total ${total})`, items: treeEdges() }],
  });
  key[start] = 0;
  t.step({ line: 'init', message: `key[${start}] = 0, every other key ∞. key[v] = cheapest known edge joining v to the tree.`, vars: { start }, state: st({ [start]: 'current' }) });
  for (let round = 0; round < n; round++) {
    let u = -1;
    for (let v = 0; v < n; v++) if (!inTree[v] && (u === -1 || key[v] < key[u])) u = v;
    if (u === -1 || key[u] === INF) {
      t.step({ line: 'unreachable', message: `The remaining vertices have key ∞: they are not connected to the tree. Prim spans only ${start}'s component.`, vars: {}, state: st() });
      break;
    }
    const candidates = key.map((k, v) => [v, k, parent[v]]).filter(([v, k]) => !inTree[v] && k !== INF);
    inTree[u] = true;
    total += key[u];
    t.step({ line: 'pick', message: parent[u] === null ? `Start the tree at ${u}.` : `Pick ${u}: the smallest key outside the tree (${key[u]}, edge ${parent[u]}-${u}). MST weight ${total}.`, vars: { u, key: key[u], via: parent[u], total, candidates }, state: st({ [u]: 'found' }, parent[u] === null ? null : ek(parent[u], u)) });
    for (const [v, w] of adj[u]) {
      if (!inTree[v] && w < key[v]) {
        const old = key[v];
        key[v] = w; parent[v] = u;
        t.count('key updates');
        t.step({ line: 'update', message: `Edge ${u}-${v} (${w}) is cheaper than key[${v}] = ${show(old)}: set key[${v}] = ${w}, parent ${u}.`, vars: { u, v, w, old: show(old), ku: key[u] }, state: st({ [v]: 'active', [u]: 'current' }, ek(u, v)) });
      }
    }
  }
  const count = inTree.filter(Boolean).length;
  t.step({ line: 'done', message: `${count - 1} edges join ${count} vertices: the minimum spanning tree weighs ${total}.`, vars: { total, edges: count - 1 }, state: st() });
  return t.steps;
}

// ── Floyd–Warshall all-pairs shortest paths ─────────────────────────────────
export function traceFloydWarshall(edges, nodes) {
  const n = Math.max(nodes ?? 0, ...edges.flatMap(([u, v]) => [u + 1, v + 1]));
  const INF = Infinity;
  const d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : INF)));
  for (const [u, v, w] of edges) d[u][v] = Math.min(d[u][v], w);
  const t = createTrace({ checks: 0 });
  const labels = Array.from({ length: n }, (_, i) => String(i));
  const show = (x) => (x === INF ? '∞' : x);
  const cell = (i, j) => `${i},${j}`;
  const st = (marks = {}, k = null) => ({ table: d.map((r) => r.map(show)), rowLabels: labels, colLabels: labels, marks, caption: `dist[i][j] (row i = from, column j = to)${k === null ? '' : ` — intermediate vertices 0…${k} allowed`}` });
  t.step({ line: 'init', message: `dist[i][j] = the direct edge weight (0 on the diagonal, ∞ if there is no edge).`, vars: { n }, state: st() });
  for (let k = 0; k < n; k++) {
    t.step({ line: 'phase', message: `Phase k = ${k}: may a path from i to j get cheaper by going through vertex ${k}?`, vars: { k }, state: st(Object.fromEntries(labels.flatMap((_, x) => [[cell(x, k), 'compare'], [cell(k, x), 'compare']])), k) });
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        t.count('checks');
        if (d[i][k] + d[k][j] < d[i][j]) {
          const old = d[i][j];
          d[i][j] = d[i][k] + d[k][j];
          t.step({ line: 'relax', message: `dist[${i}][${k}] + dist[${k}][${j}] = ${d[i][k]} + ${d[k][j]} = ${d[i][j]} < ${show(old)}: route ${i} → ${j} through ${k}.`, vars: { i, j, k, d: d[i][j], old: show(old), a: d[i][k], b: d[k][j] }, state: st({ [cell(i, k)]: 'compare', [cell(k, j)]: 'compare', [cell(i, j)]: 'active' }, k) });
        }
      }
    }
  }
  const neg = labels.map((_, i) => i).filter((i) => d[i][i] < 0);
  if (neg.length) {
    t.step({ line: 'negative-cycle', message: `dist[${neg[0]}][${neg[0]}] = ${d[neg[0]][neg[0]]} < 0: vertex ${neg[0]} lies on a negative cycle, so some shortest paths are undefined.`, vars: { negativeCycle: true, dist: d.map((r) => r.map(show)) }, state: st(Object.fromEntries(neg.map((i) => [cell(i, i), 'eliminated']))) });
    return t.steps;
  }
  t.step({ line: 'done', message: `All ${n * n} distances are final: dist[i][j] is the shortest path from i to j.`, vars: { negativeCycle: false, dist: d.map((r) => r.map(show)) }, state: st() });
  return t.steps;
}
