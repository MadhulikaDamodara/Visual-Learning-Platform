import { createTrace } from '../engine/trace';

/* Graph representation and connected components (DSA batch 3g). */

/** Build an adjacency matrix and adjacency lists edge by edge, then list the neighbours of q both ways. */
export function traceRepresentation(n, edges, directed, q) {
  const M = Array.from({ length: n }, () => Array(n).fill(0));
  const L = Array.from({ length: n }, () => []);
  const t = createTrace({ 'cells checked': 0, 'list entries read': 0 });
  const labels = Array.from({ length: n }, (_, i) => String(i));
  const st = (marks = {}, listMark = null) => ({
    table: M.map((r) => [...r]), rowLabels: labels, colLabels: labels, marks,
    caption: `adjacency matrix: ${n} × ${n} = ${n * n} cells`,
    lists: [{ label: `adjacency lists (${L.reduce((s, x) => s + x.length, 0)} entries)`, items: L.map((x, v) => `${v === listMark ? '▶ ' : ''}${v}: [${x.join(', ')}]`) }],
  });
  t.step({ line: 'init', message: `${n} vertices, ${directed ? 'directed' : 'undirected'}. Start with an all-zero ${n} × ${n} matrix and ${n} empty lists.`, vars: {}, state: st() });
  for (const [u, v] of edges) {
    M[u][v] = 1; L[u].push(v);
    if (!directed) { M[v][u] = 1; L[v].push(u); }
    t.step({ line: 'add', message: directed ? `Edge ${u} → ${v}: set M[${u}][${v}] = 1 and append ${v} to list ${u}.` : `Edge ${u} – ${v}: set M[${u}][${v}] = M[${v}][${u}] = 1 and append to both lists (${u} gets ${v}, ${v} gets ${u}).`, vars: { u, v }, state: st({ [`${u},${v}`]: 'active', ...(directed ? {} : { [`${v},${u}`]: 'active' }) }) });
  }
  t.count('cells checked', n);
  const viaMatrix = labels.map(Number).filter((v) => M[q][v]);
  t.step({ line: 'scan-row', message: `Neighbours of ${q} with the matrix: scan the whole row ${q} — ${n} cells — and keep the 1s: [${viaMatrix.join(', ')}].`, vars: { q, neighbours: viaMatrix }, state: st(Object.fromEntries(labels.map((_, v) => [`${q},${v}`, M[q][v] ? 'found' : 'compare']))) });
  t.count('list entries read', L[q].length);
  t.step({ line: 'scan-list', message: `With the list: read list ${q} directly — ${L[q].length} entr${L[q].length === 1 ? 'y' : 'ies'}: [${L[q].join(', ')}]. Same neighbours, ${n} vs ${L[q].length} reads.`, vars: { q, neighbours: [...L[q]] }, state: st({}, q) });
  const edgesStored = L.reduce((s, x) => s + x.length, 0);
  t.step({ line: 'done', message: `Matrix: ${n * n} cells whatever the number of edges; "is u–v an edge?" in O(1). Lists: ${edgesStored} entries (O(V + E)); neighbours in O(degree).`, vars: { cells: n * n, entries: edgesStored, neighbours: [...L[q]].sort((a, b) => a - b), matrix: M.map((r) => [...r]) }, state: st() });
  return t.steps;
}

/** Label connected components by running BFS from every vertex not yet labelled. */
export function traceComponents(n, edges) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }
  adj.forEach((a) => a.sort((x, y) => x - y));
  const comp = Array(n).fill(null);
  const t = createTrace({ 'vertices visited': 0, 'edges checked': 0 });
  let count = 0;
  const st = (marks = {}) => ({
    n, edges, marks: { ...Object.fromEntries(comp.map((c, v) => [v, c === null ? undefined : 'visited']).filter(([, m]) => m)), ...marks },
    sub: Object.fromEntries(comp.map((c, v) => [v, c === null ? '?' : `C${c}`])),
    lists: [{ label: 'components', items: Array.from({ length: count }, (_, c) => `C${c}: {${comp.map((x, v) => (x === c ? v : null)).filter((v) => v !== null).join(', ')}}`) }],
  });
  t.step({ line: 'init', message: `${n} vertices, none labelled yet. Scan vertices 0 … ${n - 1}; each unlabelled one starts a new component.`, vars: {}, state: st() });
  for (let s = 0; s < n; s++) {
    if (comp[s] !== null) continue;
    const c = count++;
    comp[s] = c;
    t.step({ line: 'start', message: `Vertex ${s} has no label: start component C${c} here (BFS).`, vars: { s, c }, state: st({ [s]: 'current' }) });
    const queue = [s];
    while (queue.length) {
      const u = queue.shift();
      t.count('vertices visited');
      const added = [];
      for (const v of adj[u]) {
        t.count('edges checked');
        if (comp[v] === null) { comp[v] = c; queue.push(v); added.push(v); }
      }
      t.step({ line: 'visit', message: added.length ? `Visit ${u}: label its unlabelled neighbours ${added.join(', ')} as C${c}.` : `Visit ${u}: no new neighbours.`, vars: { u, c, added }, state: st({ [u]: 'current', ...Object.fromEntries(added.map((v) => [v, 'active'])) }) });
    }
  }
  t.step({ line: 'done', message: `${count} connected component${count === 1 ? '' : 's'}.`, vars: { count, comp: [...comp] }, state: st() });
  return t.steps;
}
