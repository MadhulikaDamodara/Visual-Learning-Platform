import { createTrace } from '../engine/trace';

/* Graph state: { n, edges: [[u,v]], marks: {node: mark}, treeEdges: ['u-v'], active: 'u-v'|null, sub: {node: label}, lists: [{label, items}] } */

export function graphSize(edges, start = 0) {
  return Math.max(start, ...edges.flat()) + 1;
}

/** Undirected adjacency lists with neighbours in ascending order (makes traces deterministic). */
export function adjacency(n, edges) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }
  for (const list of adj) list.sort((a, b) => a - b);
  return adj;
}

const ek = (u, v) => (u < v ? `${u}-${v}` : `${v}-${u}`);

export function traceBfs(edges, start) {
  const n = graphSize(edges, start);
  const adj = adjacency(n, edges);
  const t = createTrace({ 'edges checked': 0 });
  const visited = new Set([start]);
  const dist = { [start]: 0 };
  const queue = [start];
  const order = [];
  const tree = [];
  const marks = () => {
    const m = {};
    for (const v of visited) m[v] = 'frontier';
    for (const v of order) m[v] = 'visited';
    return m;
  };
  const st = (extra = {}, active = null) => ({
    n, edges, marks: { ...marks(), ...extra }, treeEdges: [...tree], active,
    sub: Object.fromEntries(Object.entries(dist).map(([k, d]) => [k, `d=${d}`])),
    lists: [{ label: 'Queue (front → rear)', items: [...queue] }, { label: 'Visit order', items: [...order] }],
  });
  t.step({ line: 'init', message: `Mark ${start} visited (distance 0) and put it in the queue.`, vars: { start }, state: st() });
  while (queue.length) {
    const u = queue.shift();
    order.push(u);
    t.step({ line: 'dequeue', message: `Dequeue ${u} (distance ${dist[u]}) and visit it. Neighbours of ${u}: [${adj[u].join(', ')}].`, vars: { u, dist: dist[u] }, state: st({ [u]: 'current' }) });
    for (const v of adj[u]) {
      t.count('edges checked');
      if (visited.has(v)) {
        t.step({ line: 'check', message: `Edge ${u}–${v}: ${v} is already visited/queued — skip it.`, vars: { u, v }, state: st({ [u]: 'current' }, ek(u, v)) });
      } else {
        visited.add(v);
        dist[v] = dist[u] + 1;
        queue.push(v);
        tree.push(ek(u, v));
        t.step({ line: 'enqueue', message: `Edge ${u}–${v}: ${v} is new. Mark it visited, distance ${dist[v]}, and enqueue it.`, vars: { u, v, dist: dist[v] }, state: st({ [u]: 'current', [v]: 'frontier' }, ek(u, v)) });
      }
    }
  }
  const unreached = Array.from({ length: n }, (_, i) => i).filter((i) => !visited.has(i));
  t.step({ line: 'done', message: `Queue empty. BFS order: [${order.join(', ')}]. Purple edges form the BFS tree; d = fewest edges from ${start}.${unreached.length ? ` Not reachable: ${unreached.join(', ')}.` : ''}`, vars: { start }, state: st() });
  return t.steps;
}

export function traceDfs(edges, start) {
  const n = graphSize(edges, start);
  const adj = adjacency(n, edges);
  const t = createTrace({ 'edges checked': 0 });
  const visited = new Set();
  const order = [];
  const stack = [];
  const tree = [];
  const st = (extra = {}, active = null) => {
    const m = {};
    for (const v of visited) m[v] = 'visited';
    for (const v of stack) m[v] = 'frontier';
    return {
      n, edges, marks: { ...m, ...extra }, treeEdges: [...tree], active,
      sub: Object.fromEntries(order.map((v, i) => [v, `#${i + 1}`])),
      lists: [{ label: 'Call stack (bottom → top)', items: [...stack] }, { label: 'Visit order', items: [...order] }],
    };
  };
  const dfs = (u) => {
    visited.add(u);
    order.push(u);
    stack.push(u);
    t.step({ line: 'visit', message: `Visit ${u}: mark it visited. Neighbours: [${adj[u].join(', ')}].`, vars: { u }, state: st({ [u]: 'current' }) });
    for (const v of adj[u]) {
      t.count('edges checked');
      if (visited.has(v)) {
        t.step({ line: 'check', message: `Edge ${u}–${v}: ${v} already visited — skip.`, vars: { u, v }, state: st({ [u]: 'current' }, ek(u, v)) });
      } else {
        tree.push(ek(u, v));
        t.step({ line: 'recurse', message: `Edge ${u}–${v}: ${v} is unvisited — go deeper: call dfs(${v}). ${u} waits on the call stack.`, vars: { u, v }, state: st({ [u]: 'active' }, ek(u, v)) });
        dfs(v);
        t.step({ line: 'scan', message: `Back in dfs(${u}) after finishing ${v}; continue with ${u}'s remaining neighbours.`, vars: { u }, state: st({ [u]: 'current' }) });
      }
    }
    stack.pop();
    t.step({ line: 'backtrack', message: `All neighbours of ${u} explored — return (backtrack)${stack.length ? ` to ${stack[stack.length - 1]}` : ''}.`, vars: { u }, state: st() });
  };
  t.step({ line: null, message: `Depth-first search from ${start}: go as deep as possible along one path before backtracking.`, vars: { start }, state: st() });
  dfs(start);
  const unreached = Array.from({ length: n }, (_, i) => i).filter((i) => !visited.has(i));
  t.step({ line: 'done', message: `DFS order: [${order.join(', ')}]. Purple edges form the DFS tree.${unreached.length ? ` Not reachable from ${start}: ${unreached.join(', ')}.` : ''}`, vars: { start }, state: st() });
  return t.steps;
}

// ── DSA batch 1 ─────────────────────────────────────────────────────────────

/** Topological sort (Kahn's algorithm) of a directed graph. Counters: edges processed (= E). */
export function traceTopoSort(edges) {
  const n = Math.max(...edges.flat()) + 1;
  const out = Array.from({ length: n }, () => []);
  const indeg = Array(n).fill(0);
  for (const [u, v] of edges) { out[u].push(v); indeg[v] += 1; }
  for (const list of out) list.sort((x, y) => x - y);
  const t = createTrace({ 'edges processed': 0 });
  const queue = [];
  const order = [];
  const done = new Set();
  const st = (extra = {}, active = null) => {
    const marks = {};
    for (const v of queue) marks[v] = 'frontier';
    for (const v of order) marks[v] = 'visited';
    return {
      n, edges, directed: true, marks: { ...marks, ...extra }, active, treeEdges: [...done],
      sub: Object.fromEntries(indeg.map((d, v) => [v, order.includes(v) ? '✓' : `in=${d}`])),
      lists: [{ label: 'Queue (in-degree 0)', items: [...queue] }, { label: 'Topological order', items: [...order] }],
    };
  };
  t.step({ line: 'indegree', message: `Count incoming edges: in-degrees [${indeg.join(', ')}]. A vertex with in-degree 0 has no prerequisites left.`, vars: { n }, state: st() });
  for (let v = 0; v < n; v++) if (indeg[v] === 0) queue.push(v);
  t.step({ line: 'sources', message: `Queue every vertex with in-degree 0: [${queue.join(', ')}].`, vars: { sources: [...queue] }, state: st() });
  while (queue.length) {
    const u = queue.shift();
    order.push(u);
    t.step({ line: 'dequeue', message: `Take ${u} from the queue and append it to the order. Its outgoing edges: [${out[u].map((v) => `${u}→${v}`).join(', ')}].`, vars: { u }, state: st({ [u]: 'current' }) });
    for (const v of out[u]) {
      t.count('edges processed');
      indeg[v] -= 1;
      done.add(`${u}>${v}`);
      if (indeg[v] === 0) {
        queue.push(v);
        t.step({ line: 'enqueue', message: `Remove edge ${u}→${v}: in-degree of ${v} drops to 0, so all its prerequisites are done. Queue ${v}.`, vars: { u, v, indeg: 0 }, state: st({ [u]: 'current', [v]: 'frontier' }, `${u}>${v}`) });
      } else {
        t.step({ line: 'decrement', message: `Remove edge ${u}→${v}: in-degree of ${v} drops to ${indeg[v]} — it still waits for ${indeg[v]} more.`, vars: { u, v, indeg: indeg[v] }, state: st({ [u]: 'current' }, `${u}>${v}`) });
      }
    }
  }
  if (order.length < n) {
    const stuck = Array.from({ length: n }, (_, v) => v).filter((v) => !order.includes(v));
    t.step({ line: 'cycle', message: `Queue empty but ${stuck.length} vertices [${stuck.join(', ')}] still have incoming edges: the graph has a CYCLE, so no topological order exists.`, vars: { cycle: true }, state: st(Object.fromEntries(stuck.map((v) => [v, 'compare']))) });
  } else {
    t.step({ line: 'done', message: `All ${n} vertices output: [${order.join(', ')}]. Every edge goes from earlier to later in this order. Time O(V + E).`, vars: { order: [...order] }, state: st() });
  }
  return t.steps;
}

/** Dijkstra's shortest paths (O(V²) array version) on a weighted undirected graph. */
export function traceDijkstra(edges, start) {
  const n = Math.max(start, ...edges.flatMap(([u, v]) => [u, v])) + 1;
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v, w] of edges) { adj[u].push([v, w]); adj[v].push([u, w]); }
  for (const list of adj) list.sort((a, b) => a[0] - b[0]);
  const INF = Infinity;
  const dist = Array(n).fill(INF);
  const prev = Array(n).fill(null);
  const settled = new Set();
  const t = createTrace({ 'edges relaxed': 0, 'vertices settled': 0 });
  const ek = (u, v) => (u < v ? `${u}-${v}` : `${v}-${u}`);
  const show = (d) => (d === INF ? '∞' : d);
  const st = (extra = {}, active = null) => {
    const marks = {};
    for (let v = 0; v < n; v++) if (dist[v] !== INF && !settled.has(v)) marks[v] = 'frontier';
    for (const v of settled) marks[v] = 'visited';
    return {
      n, edges, marks: { ...marks, ...extra }, active,
      treeEdges: prev.map((p, v) => (p === null ? null : ek(p, v))).filter(Boolean),
      sub: Object.fromEntries(dist.map((d, v) => [v, `d=${show(d)}`])),
      lists: [{ label: 'Settled (final)', items: [...settled] }, { label: 'dist', items: dist.map((d, v) => `${v}:${show(d)}`) }],
    };
  };
  dist[start] = 0;
  t.step({ line: 'init', message: `dist[${start}] = 0; every other distance is ∞ (not reached yet).`, vars: { start }, state: st({ [start]: 'current' }) });
  for (;;) {
    let u = -1;
    for (let v = 0; v < n; v++) if (!settled.has(v) && dist[v] !== INF && (u === -1 || dist[v] < dist[u])) u = v;
    if (u === -1) break;
    settled.add(u);
    t.count('vertices settled');
    t.step({ line: 'pick', message: `Pick the unsettled vertex with the smallest distance: ${u} (d = ${dist[u]}). With non-negative weights no shorter path to ${u} can appear later — settle it.`, vars: { u, d: dist[u] }, state: st({ [u]: 'current' }) });
    for (const [v, w] of adj[u]) {
      if (settled.has(v)) continue;
      t.count('edges relaxed');
      const cand = dist[u] + w;
      if (cand < dist[v]) {
        const old = dist[v];
        dist[v] = cand;
        prev[v] = u;
        t.step({ line: 'relax', message: `Edge ${u}–${v} (weight ${w}): ${dist[u]} + ${w} = ${cand} < ${show(old)}. Improve dist[${v}] to ${cand} (via ${u}).`, vars: { u, v, w, cand, old: show(old) }, state: st({ [u]: 'current', [v]: 'frontier' }, ek(u, v)) });
      } else {
        t.step({ line: 'keep', message: `Edge ${u}–${v} (weight ${w}): ${dist[u]} + ${w} = ${cand} ≥ ${dist[v]}. Keep dist[${v}] = ${dist[v]}.`, vars: { u, v, w, cand, old: dist[v] }, state: st({ [u]: 'current' }, ek(u, v)) });
      }
    }
  }
  const unreached = dist.map((d, v) => (d === INF ? v : null)).filter((v) => v !== null);
  t.step({ line: 'done', message: `Shortest distances from ${start}: [${dist.map(show).join(', ')}]. Purple edges form the shortest-path tree.${unreached.length ? ` Not reachable: ${unreached.join(', ')}.` : ''}`, vars: { dist: dist.map(show) }, state: st() });
  return t.steps;
}

// ── DSA batch 2: cycle detection in a directed graph (DFS colours) ─────────

/** White = unvisited, grey = on the current DFS path, black = finished. A grey neighbour = cycle. */
export function traceCycleDetection(edges) {
  const n = Math.max(...edges.flat()) + 1;
  const out = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) out[u].push(v);
  for (const list of out) list.sort((x, y) => x - y);
  const colour = Array(n).fill('white');
  const stack = [];
  const t = createTrace({ 'edges checked': 0 });
  let cycle = null;
  const marks = () => Object.fromEntries(colour.map((c, v) => [v, c === 'grey' ? 'frontier' : c === 'black' ? 'visited' : undefined]).filter(([, m]) => m));
  const st = (extra = {}, active = null, tree = []) => ({
    n, edges, directed: true, marks: { ...marks(), ...extra }, active, treeEdges: tree,
    sub: Object.fromEntries(colour.map((c, v) => [v, c])),
    lists: [{ label: 'Current path (grey)', items: [...stack] }, ...(cycle ? [{ label: 'Cycle', items: [...cycle, cycle[0]] }] : [])],
  });
  t.step({ line: 'init', message: 'All vertices start WHITE (unvisited). Grey = on the current DFS path; black = completely finished.', vars: { n }, state: st() });
  function dfs(u) {
    colour[u] = 'grey';
    stack.push(u);
    t.step({ line: 'grey', message: `Visit ${u}: colour it GREY (on the current path [${stack.join(' → ')}]).`, vars: { u }, state: st({ [u]: 'current' }) });
    for (const v of out[u]) {
      t.count('edges checked');
      if (colour[v] === 'grey') {
        cycle = stack.slice(stack.indexOf(v));
        t.step({ line: 'back-edge', message: `Edge ${u}→${v}: ${v} is GREY — it is on the current path, so ${u}→${v} closes a cycle: ${[...cycle, v].join(' → ')}.`, vars: { u, v, colour: 'grey' }, state: st({ [u]: 'current', [v]: 'compare' }, `${u}>${v}`, cycle.map((x, k) => `${x}>${cycle[(k + 1) % cycle.length]}`)) });
        return true;
      }
      if (colour[v] === 'black') {
        t.step({ line: 'black', message: `Edge ${u}→${v}: ${v} is BLACK — already fully explored and no cycle was found through it. Skip.`, vars: { u, v, colour: 'black' }, state: st({ [u]: 'current' }, `${u}>${v}`) });
        continue;
      }
      t.step({ line: 'white', message: `Edge ${u}→${v}: ${v} is WHITE — explore it (call dfs(${v})).`, vars: { u, v, colour: 'white' }, state: st({ [u]: 'current' }, `${u}>${v}`) });
      if (dfs(v)) return true;
    }
    colour[u] = 'black';
    stack.pop();
    t.step({ line: 'finish', message: `All edges of ${u} explored: colour it BLACK and leave the path.`, vars: { u }, state: st({ [u]: 'visited' }) });
    return false;
  }
  for (let s = 0; s < n && !cycle; s++) {
    if (colour[s] !== 'white') continue;
    if (s > 0) t.step({ line: 'restart', message: `${s} is still white: start a new DFS from it (the graph may have several parts).`, vars: { s }, state: st() });
    dfs(s);
  }
  if (cycle) t.step({ line: 'cycle', message: `Cycle found: ${[...cycle, cycle[0]].join(' → ')}. A directed graph has a cycle exactly when DFS meets a grey vertex.`, vars: { cycle: true, path: [...cycle] }, state: st({}, null, cycle.map((x, k) => `${x}>${cycle[(k + 1) % cycle.length]}`)) });
  else t.step({ line: 'done', message: `Every vertex is black and no edge led to a grey vertex: the graph is ACYCLIC (a DAG). Time O(V + E).`, vars: { cycle: false, path: [] }, state: st() });
  return t.steps;
}
