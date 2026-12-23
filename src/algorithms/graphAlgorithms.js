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
