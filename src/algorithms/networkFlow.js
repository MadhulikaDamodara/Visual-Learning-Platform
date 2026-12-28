import { createTrace } from '../engine/trace';

/**
 * Ford–Fulkerson with BFS augmenting paths (the Edmonds–Karp rule), DSA batch 3c.
 * edges: [[u, v, capacity]] directed, no duplicates. Edge labels show flow/capacity.
 */
export function traceFordFulkerson(edges, source, sink) {
  const n = Math.max(source, sink, ...edges.flatMap(([u, v]) => [u, v])) + 1;
  const cap = Array.from({ length: n }, () => Array(n).fill(0));
  const flow = Array.from({ length: n }, () => Array(n).fill(0));
  for (const [u, v, c] of edges) cap[u][v] += c;
  const t = createTrace({ 'augmenting paths': 0 });
  let total = 0;
  const residual = (u, v) => cap[u][v] - flow[u][v] + flow[v][u];
  const dk = (u, v) => `${u}>${v}`;
  const st = (path = [], marks = {}) => ({
    n, directed: true,
    edges: edges.map(([u, v]) => [u, v, `${flow[u][v]}/${cap[u][v]}`]),
    treeEdges: path.slice(1).map((v, k) => dk(path[k], v)),
    marks: { [source]: 'current', [sink]: 'found', ...marks },
    lists: [{ label: 'Flow out of source', items: [String(total)] }],
  });
  t.step({ line: 'init', message: `All flows start at 0. Look for an augmenting path from ${source} to ${sink} in the residual graph (breadth-first, so the shortest one).`, vars: { total }, state: st() });
  for (;;) {
    const prev = Array(n).fill(-1);
    prev[source] = source;
    const q = [source];
    while (q.length && prev[sink] === -1) {
      const u = q.shift();
      for (let v = 0; v < n; v++) if (prev[v] === -1 && residual(u, v) > 0) { prev[v] = u; q.push(v); }
    }
    if (prev[sink] === -1) {
      const reach = prev.map((p, v) => (p !== -1 ? v : null)).filter((v) => v !== null);
      const cut = edges.filter(([u, v]) => prev[u] !== -1 && prev[v] === -1);
      t.step({ line: 'done', message: `No augmenting path is left: the maximum flow is ${total}. Vertices reachable in the residual graph {${reach.join(', ')}} form a minimum cut; its edges ${cut.map(([u, v, c]) => `${u}→${v} (${c})`).join(', ') || 'none'} add up to ${cut.reduce((s, e) => s + e[2], 0)}.`, vars: { maxFlow: total, cut: cut.reduce((s, e) => s + e[2], 0) }, state: st([], Object.fromEntries(reach.map((v) => [v, 'visited']))) });
      return t.steps;
    }
    const path = [sink];
    while (path[0] !== source) path.unshift(prev[path[0]]);
    const bottleneck = Math.min(...path.slice(1).map((v, k) => residual(path[k], v)));
    t.count('augmenting paths');
    t.step({ line: 'path', message: `Augmenting path ${path.join(' → ')}: the smallest residual capacity on it (the bottleneck) is ${bottleneck}.`, vars: { path: [...path], bottleneck, caps: path.slice(1).map((v, k) => residual(path[k], v)) }, state: st(path, Object.fromEntries(path.slice(1, -1).map((v) => [v, 'active']))) });
    for (let k = 1; k < path.length; k++) {
      const u = path[k - 1];
      const v = path[k];
      const undo = Math.min(flow[v][u], bottleneck);   // cancel opposite flow first (a backward residual edge)
      flow[v][u] -= undo;
      flow[u][v] += bottleneck - undo;
    }
    total += bottleneck;
    t.step({ line: 'augment', message: `Push ${bottleneck} more units along the path. Total flow ${total}.`, vars: { bottleneck, total, before: total - bottleneck }, state: st(path) });
  }
}
