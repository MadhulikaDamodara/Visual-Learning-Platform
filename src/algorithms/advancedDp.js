import { createTrace } from '../engine/trace';
import { buildLevelOrder } from './binaryTree';

const setLabel = (mask, n) => `{${Array.from({ length: n }, (_, i) => i).filter((i) => mask & (1 << i)).join(',')}}`;

/**
 * Travelling salesman by bitmask DP (Held–Karp), DSA batch 3d. Start and end at city 0.
 * dp[mask][j] = cheapest path from 0 that visits exactly the cities in mask and ends at j.
 */
export function traceTsp(edges) {
  const n = Math.max(...edges.flatMap(([u, v]) => [u, v])) + 1;
  const INF = Infinity;
  const w = Array.from({ length: n }, () => Array(n).fill(INF));
  for (const [u, v, c] of edges) { w[u][v] = Math.min(w[u][v], c); w[v][u] = Math.min(w[v][u], c); }
  const FULL = (1 << n) - 1;
  const masks = Array.from({ length: 1 << n }, (_, m) => m).filter((m) => m & 1).sort((a, b) => popcount(a) - popcount(b) || a - b);
  const dp = new Map(masks.map((m) => [m, Array(n).fill(INF)]));
  const prev = new Map(masks.map((m) => [m, Array(n).fill(null)]));
  dp.get(1)[0] = 0;
  const t = createTrace({ transitions: 0 });
  const show = (x) => (x === INF ? '∞' : x);
  const cityLabels = Array.from({ length: n }, (_, j) => `end ${j}`);
  const st = (marks = {}) => ({ table: masks.map((m) => dp.get(m).map((x, j) => (j === 0 && m !== 1 ? '–' : show(x)))), rowLabels: masks.map((m) => setLabel(m, n)), colLabels: cityLabels, marks, caption: 'dp[set][j] = cheapest path from 0 through exactly this set of cities, ending at j' });
  t.step({ line: 'init', message: `${n} cities, start at 0. dp[{0}][0] = 0: standing at city 0 having visited only 0.`, vars: { n }, state: st({ [`0,0`]: 'found' }) });
  masks.forEach((m, row) => {
    if (m === 1) return;
    for (let j = 1; j < n; j++) {
      if (!(m & (1 << j))) continue;
      const pm = m ^ (1 << j);
      const pr = masks.indexOf(pm);
      let best = INF; let arg = null;
      const cands = [];
      for (let k = 0; k < n; k++) {
        if (!(pm & (1 << k))) continue;
        t.count('transitions');
        const c = dp.get(pm)[k] + w[k][j];
        if (c !== INF) cands.push([k, dp.get(pm)[k], w[k][j]]);
        if (c < best) { best = c; arg = k; }
      }
      dp.get(m)[j] = best; prev.get(m)[j] = arg;
      if (best === INF) continue;
      t.step({ line: 'cell', message: `dp[${setLabel(m, n)}][${j}]: arrive at ${j} from the best city k of ${setLabel(pm, n)}: min over k of dp[${setLabel(pm, n)}][k] + w(k, ${j}) = dp[${setLabel(pm, n)}][${arg}] + ${w[arg][j]} = ${best}.`, vars: { mask: setLabel(m, n), prevMask: setLabel(pm, n), j, k: arg, best, before: dp.get(pm)[arg], edge: w[arg][j], cands }, state: st({ [`${row},${j}`]: 'active', [`${pr},${arg}`]: 'compare' }) });
    }
  });
  let best = INF; let last = null;
  for (let j = 1; j < n; j++) { t.count('transitions'); const c = dp.get(FULL)[j] + w[j][0]; if (c < best) { best = c; last = j; } }
  if (best === INF) {
    t.step({ line: 'no-tour', message: 'No round trip visits every city exactly once (some needed roads are missing).', vars: { cost: null, tour: null }, state: st() });
    return t.steps;
  }
  const tour = [0];
  let m = FULL; let j = last;
  while (j !== 0) { tour.unshift(j); const k = prev.get(m)[j]; m ^= 1 << j; j = k; }
  tour.unshift(0);
  t.step({ line: 'done', message: `Close the tour: min over j of dp[all][j] + w(j, 0) = ${best}, via ${last}. Best tour ${tour.join(' → ')} costs ${best}.`, vars: { cost: best, tour }, state: st({ [`${masks.indexOf(FULL)},${last}`]: 'found' }) });
  return t.steps;
}
function popcount(x) { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; }

/**
 * Maximum-weight independent set on a binary tree (no two chosen nodes adjacent), DSA batch 3d.
 * take[v] = v + Σ skip[child]; skip[v] = Σ max(take[child], skip[child]). Post-order.
 */
export function traceTreeIndependentSet(values) {
  const root = buildLevelOrder(values);
  const t = createTrace({ 'nodes visited': 0 });
  const res = {};
  const st = (marks = {}) => ({ root, marks, subs: Object.fromEntries(Object.entries(res).map(([id, [tk, sk]]) => [id, `T${tk} S${sk}`])), label: 'Tree DP' });
  if (!root) { t.step({ line: 'done', message: 'Empty tree: the best total is 0.', vars: { best: 0 }, state: st() }); return t.steps; }
  t.step({ line: 'init', message: 'Choose nodes with the largest total so that no chosen node is the parent of another. Post-order: for every node compute T (take it) and S (skip it).', vars: {}, state: st() });
  const visit = (node) => {
    if (!node) return [0, 0];
    const [lt, ls] = visit(node.left);
    const [rt, rs] = visit(node.right);
    t.count('nodes visited');
    const take = node.val + ls + rs;
    const skip = Math.max(lt, ls) + Math.max(rt, rs);
    res[node.id] = [take, skip];
    const kids = [node.left, node.right].filter(Boolean);
    t.step({ line: kids.length ? 'combine' : 'leaf', message: kids.length
      ? `${node.val}: T = ${node.val} + S(children) = ${node.val} + ${ls + rs} = ${take}; S = best of each child = ${Math.max(lt, ls)} + ${Math.max(rt, rs)} = ${skip}.`
      : `${node.val} is a leaf: T = ${take} (take it), S = 0 (skip it).`, vars: { node: node.val, take, skip, ls, rs, bestL: Math.max(lt, ls), bestR: Math.max(rt, rs) }, state: st({ [node.id]: 'active', ...Object.fromEntries(kids.map((c) => [c.id, 'compare'])) }) });
    return [take, skip];
  };
  const [rt, rs] = visit(root);
  // Reconstruct the chosen set
  const chosen = [];
  const pick = (node, parentTaken) => {
    if (!node) return;
    const [tk, sk] = res[node.id];
    const take = !parentTaken && tk >= sk;
    if (take) chosen.push(node.id);
    pick(node.left, take); pick(node.right, take);
  };
  pick(root, false);
  const best = Math.max(rt, rs);
  t.step({ line: 'done', message: `Answer at the root: max(T, S) = max(${rt}, ${rs}) = ${best}.`, vars: { best }, state: st(Object.fromEntries(chosen.map((id) => [id, 'found']))) });
  return t.steps;
}
