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
