import { createTrace } from '../engine/trace';

/* Advanced trees (DSA advanced phase, milestone A). Rooted trees come as undirected edges, root 0. */

/** parent/children/depth of the tree given by `edges`, rooted at 0 (BFS order). */
export function rootTree(n, edges) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }
  adj.forEach((a) => a.sort((x, y) => x - y));
  const parent = Array(n).fill(-1); const depth = Array(n).fill(0); const order = [0];
  const seen = Array(n).fill(false); seen[0] = true;
  for (let q = 0; q < order.length; q++) {
    const u = order[q];
    for (const v of adj[u]) if (!seen[v]) { seen[v] = true; parent[v] = u; depth[v] = depth[u] + 1; order.push(v); }
  }
  const children = Array.from({ length: n }, () => []);
  for (const v of order) if (parent[v] !== -1) children[parent[v]].push(v);
  return { parent, depth, order, children, connected: order.length === n };
}

// ── LCA with binary lifting ─────────────────────────────────────────────────
export function traceLca(n, edges, u0, v0) {
  const { parent, depth } = rootTree(n, edges);
  const LOG = Math.max(1, Math.ceil(Math.log2(n)));
  const up = Array.from({ length: LOG }, () => Array(n).fill(-1));
  const t = createTrace({ jumps: 0 });
  const tableList = () => up.map((row, j) => ({ label: `up[${j}] (2^${j} = ${2 ** j} up)`, items: row.map((p, v) => `${v}→${p === -1 ? '–' : p}`) }));
  const st = (marks = {}, extra = []) => ({ parent: [...parent], marks, subs: Object.fromEntries(depth.map((d, v) => [v, `d=${d}`])), lists: [...tableList(), ...extra], label: 'Rooted tree (root 0)' });
  t.step({ line: 'init', message: `Root the tree at 0 and record every node’s depth. up[j][v] will be the ancestor 2^j levels above v.`, vars: {}, state: st({ 0: 'current' }) });
  up[0] = [...parent];
  t.step({ line: 'table', message: `up[0][v] = parent of v.`, vars: { j: 0 }, state: st() });
  for (let j = 1; j < LOG; j++) {
    up[j] = up[j - 1].map((p) => (p === -1 ? -1 : up[j - 1][p]));
    t.step({ line: 'table', message: `up[${j}][v] = up[${j - 1}][ up[${j - 1}][v] ]: two jumps of ${2 ** (j - 1)} make one jump of ${2 ** j}.`, vars: { j }, state: st() });
  }
  let u = u0; let v = v0;
  if (depth[u] < depth[v]) [u, v] = [v, u];
  let diff = depth[u] - depth[v];
  t.step({ line: 'query', message: `LCA(${u0}, ${v0}): ${u} is deeper (depth ${depth[u]} vs ${depth[v]}). First lift ${u} by ${diff} level${diff === 1 ? '' : 's'} = ${diff.toString(2)}₂.`, vars: { u, v, diff }, state: st({ [u]: 'active', [v]: 'active' }) });
  for (let j = 0; diff > 0; j++, diff >>= 1) {
    if (diff & 1) {
      const from = u; u = up[j][u]; t.count('jumps');
      t.step({ line: 'lift', message: `Bit ${j} of the difference is set: jump ${2 ** j} up, ${from} → ${u}.`, vars: { j, from, u }, state: st({ [u]: 'active', [v]: 'active', [from]: 'compare' }) });
    }
  }
  if (u === v) {
    t.step({ line: 'done', message: `Now both are at ${u}: ${v0 === u || u0 === u ? `one node is an ancestor of the other, so ` : ''}LCA(${u0}, ${v0}) = ${u}.`, vars: { lca: u }, state: st({ [u]: 'found' }) });
    return t.steps;
  }
  for (let j = LOG - 1; j >= 0; j--) {
    if (up[j][u] !== up[j][v]) {
      const fu = u; const fv = v; u = up[j][u]; v = up[j][v]; t.count('jumps'); t.count('jumps');
      t.step({ line: 'jump-both', message: `up[${j}]: ${fu} → ${u} and ${fv} → ${v} differ, so the LCA is still above — jump both ${2 ** j} up.`, vars: { j, u, v }, state: st({ [u]: 'active', [v]: 'active' }) });
    } else {
      t.step({ line: 'skip', message: `up[${j}]: both would land on ${up[j][u] === -1 ? 'nothing (above the root)' : up[j][u]} — that may be above the LCA, so do not jump.`, vars: { j, u, v }, state: st({ [u]: 'active', [v]: 'active' }) });
    }
  }
  const lca = parent[u];
  t.step({ line: 'done', message: `${u} and ${v} are now children of the same node: LCA(${u0}, ${v0}) = parent(${u}) = ${lca}.`, vars: { lca }, state: st({ [lca]: 'found', [u]: 'compare', [v]: 'compare' }) });
  return t.steps;
}

// ── AVL insert ──────────────────────────────────────────────────────────────
const h = (x) => (x ? x.h : 0);
const fix = (x) => { x.h = 1 + Math.max(h(x.left), h(x.right)); return x; };
const snap = (x) => (x ? { id: x.val, val: x.val, left: snap(x.left), right: snap(x.right) } : null);
const bf = (x) => h(x.left) - h(x.right);
function rotRight(y) { const x = y.left; y.left = x.right; x.right = y; fix(y); return fix(x); }
function rotLeft(x) { const y = x.right; x.right = y.left; y.left = x; fix(x); return fix(y); }
export function traceAvl(values) {
  let root = null;
  const t = createTrace({ rotations: 0 });
  const subsOf = (x, out = {}) => { if (x) { out[x.val] = `bf ${bf(x) > 0 ? '+' : ''}${bf(x)}`; subsOf(x.left, out); subsOf(x.right, out); } return out; };
  const st = (marks = {}) => ({ root: snap(root), marks, subs: subsOf(root), label: 'AVL tree' });
  t.step({ line: 'init', message: `Insert ${values.join(', ')} one by one. After each insert, every node on the way back up checks its balance factor bf = height(left) − height(right); |bf| ≤ 1 must hold.`, vars: {}, state: st() });
  const insert = (node, v) => {
    if (!node) return fix({ val: v, left: null, right: null, h: 0 });
    if (v < node.val) node.left = insert(node.left, v); else if (v > node.val) node.right = insert(node.right, v); else return node;
    fix(node);
    const b = bf(node);
    const rot = (kind, res) => { t.count('rotations'); return { kind, res }; };
    let out = node; let r = null;
    if (b > 1 && v < node.left.val) { out = rotRight(node); r = rot('LL — single right rotation', out); }
    else if (b < -1 && v > node.right.val) { out = rotLeft(node); r = rot('RR — single left rotation', out); }
    else if (b > 1) { node.left = rotLeft(node.left); out = rotRight(node); r = rot('LR — left rotation at the child, then right rotation', out); }
    else if (b < -1) { node.right = rotRight(node.right); out = rotLeft(node); r = rot('RL — right rotation at the child, then left rotation', out); }
    if (r) pending.push({ at: node.val, bf: b, kind: r.kind, newTop: out.val });
    return out;
  };
  let pending = [];
  for (const v of values) {
    pending = [];
    const existed = contains(root, v);
    root = insert(root, v);
    if (existed) { t.step({ line: 'duplicate', message: `${v} is already in the tree — ignored.`, vars: { v }, state: st({ [v]: 'compare' }) }); continue; }
    if (!pending.length) t.step({ line: 'insert', message: `Insert ${v} as a leaf. Every balance factor on its path stays within −1 … +1: no rotation needed.`, vars: { v }, state: st({ [v]: 'active' }) });
    for (const p of pending) t.step({ line: 'rotate', message: `Insert ${v}: node ${p.at} becomes unbalanced (bf ${p.bf > 0 ? '+' : ''}${p.bf}). Case ${p.kind}; ${p.newTop} becomes the root of this subtree.`, vars: { v, at: p.at, kind: p.kind.slice(0, 2), newTop: p.newTop }, state: st({ [p.newTop]: 'found', [v]: 'active' }) });
  }
  const inorder = []; const walk = (x) => { if (x) { walk(x.left); inorder.push(x.val); walk(x.right); } }; walk(root);
  t.step({ line: 'done', message: `${inorder.length} keys, height ${h(root)} (a plain BST could reach ${inorder.length}). ${t.counters.rotations} rotation${t.counters.rotations === 1 ? '' : 's'}.`, vars: { height: h(root), inorder, root: snapFull(root) }, state: st() });
  return t.steps;
}
function contains(x, v) { while (x) { if (v === x.val) return true; x = v < x.val ? x.left : x.right; } return false; }
const snapFull = (x) => (x ? { val: x.val, h: x.h, left: snapFull(x.left), right: snapFull(x.right) } : null);

// ── Red-black insert (CLRS) ─────────────────────────────────────────────────
export function traceRedBlack(values) {
  let root = null;
  const t = createTrace({ rotations: 0, recolourings: 0 });
  const colours = (x, out = {}) => { if (x) { out[x.val] = x.red ? 'rb-red' : 'rb-black'; colours(x.left, out); colours(x.right, out); } return out; };
  const snapRb = (x) => (x ? { id: x.val, val: x.val, left: snapRb(x.left), right: snapRb(x.right) } : null);
  const st = (focus = {}) => ({ root: snapRb(root), marks: colours(root), subs: focus, label: 'Red-black tree' });
  const rotate = (x, dir) => {
    const y = dir === 'left' ? x.right : x.left;
    if (dir === 'left') { x.right = y.left; if (y.left) y.left.p = x; } else { x.left = y.right; if (y.right) y.right.p = x; }
    y.p = x.p;
    if (!x.p) root = y; else if (x === x.p.left) x.p.left = y; else x.p.right = y;
    if (dir === 'left') y.left = x; else y.right = x;
    x.p = y;
    t.count('rotations');
  };
  t.step({ line: 'init', message: `Rules: every node is red or black; the root is black; a red node has no red child; every path from a node down to an empty leaf has the same number of black nodes. Insert ${values.join(', ')}.`, vars: {}, state: st() });
  for (const v of values) {
    let y = null; let x = root;
    while (x) { y = x; if (v === x.val) break; x = v < x.val ? x.left : x.right; }
    if (x && x.val === v) { t.step({ line: 'duplicate', message: `${v} is already in the tree — ignored.`, vars: { v }, state: st({ [v]: 'already here' }) }); continue; }
    let z = { val: v, red: true, left: null, right: null, p: y };
    if (!y) root = z; else if (v < y.val) y.left = z; else y.right = z;
    t.step({ line: 'insert', message: `Insert ${v} as a RED leaf (adding red keeps the black-heights equal).${z.p && z.p.red ? ` Its parent ${z.p.val} is red too: fix the red-red violation.` : ' No red-red conflict.'}`, vars: { v }, state: st({ [v]: 'new' }) });
    while (z.p && z.p.red) {
      const g = z.p.p;
      const left = z.p === g.left;
      const uncle = left ? g.right : g.left;
      if (uncle && uncle.red) {
        z.p.red = false; uncle.red = false; g.red = true; t.count('recolourings');
        t.step({ line: 'recolour', message: `Uncle ${uncle.val} is red: recolour parent ${z.p.val} and uncle black, grandparent ${g.val} red, and continue checking from ${g.val}.`, vars: { v, g: g.val }, state: st({ [g.val]: 'check here' }) });
        z = g;
      } else {
        if (left ? z === z.p.right : z === z.p.left) {
          const child = z.val; const par = z.p.val;
          z = z.p; rotate(z, left ? 'left' : 'right');
          t.step({ line: 'rotate-inner', message: `Uncle ${uncle ? uncle.val : '(empty)'} is black and ${child} is an inner grandchild of ${g.val} (a zig-zag). Rotate ${left ? 'left' : 'right'} at ${par} to make it a straight line.`, vars: { v }, state: st({ [par]: 'rotated' }) });
        }
        z.p.red = false; g.red = true; rotate(g, left ? 'right' : 'left');
        t.step({ line: 'rotate-outer', message: `Straight line: colour ${z.p.val} black and ${g.val} red, then rotate ${left ? 'right' : 'left'} at ${g.val}. The violation is gone.`, vars: { v }, state: st({ [z.p.val]: 'new subtree root' }) });
      }
    }
    if (root.red) { root.red = false; t.step({ line: 'root-black', message: `The root ${root.val} must be black: recolour it.`, vars: { v }, state: st({ [root.val]: 'root' }) }); }
  }
  const bh = (x) => (x ? (x.red ? 0 : 1) + bh(x.left) : 1);
  const height = (x) => (x ? 1 + Math.max(height(x.left), height(x.right)) : 0);
  const full = (x) => (x ? { val: x.val, red: x.red, left: full(x.left), right: full(x.right) } : null);
  t.step({ line: 'done', message: `All rules hold. Height ${height(root)}, black-height ${bh(root)}; ${t.counters.rotations} rotation(s), ${t.counters.recolourings} recolouring step(s).`, vars: { root: full(root), height: height(root) }, state: st() });
  return t.steps;
}

// ── Sparse table (range minimum) ────────────────────────────────────────────
export function traceSparseTable(a, l, r) {
  const n = a.length;
  const K = Math.floor(Math.log2(n)) + 1;
  const st = [a.slice()];
  const t = createTrace({ 'cells built': 0, 'cells read': 0 });
  const view = (marks = {}) => ({ table: Array.from({ length: K }, (_, j) => Array.from({ length: n }, (_, i) => (st[j] && i + (1 << j) <= n ? st[j][i] : null))), rowLabels: Array.from({ length: K }, (_, j) => `j=${j} (len ${1 << j})`), colLabels: a.map((_, i) => String(i)), marks, caption: 'st[j][i] = min of a[i … i + 2^j − 1]' });
  t.count('cells built', n);
  t.step({ line: 'init', message: `Row 0 is the array itself: st[0][i] = a[i].`, vars: {}, state: view() });
  for (let j = 1; j < K; j++) {
    st[j] = [];
    for (let i = 0; i + (1 << j) <= n; i++) { st[j][i] = Math.min(st[j - 1][i], st[j - 1][i + (1 << (j - 1))]); t.count('cells built'); }
    t.step({ line: 'build', message: `Row ${j}: each block of length ${1 << j} is the minimum of two overlapping-free halves of length ${1 << (j - 1)}: st[${j}][i] = min(st[${j - 1}][i], st[${j - 1}][i + ${1 << (j - 1)}]).`, vars: { j }, state: view(Object.fromEntries(st[j].map((_, i) => [`${j},${i}`, 'active']))) });
  }
  const len = r - l + 1;
  const k = Math.floor(Math.log2(len));
  t.count('cells read', 2);
  const ans = Math.min(st[k][l], st[k][r - (1 << k) + 1]);
  t.step({ line: 'query', message: `min(a[${l}…${r}]): length ${len}, k = ⌊log₂ ${len}⌋ = ${k}. Two blocks of length ${1 << k} cover the range (they may overlap — fine for min): st[${k}][${l}] = ${st[k][l]} and st[${k}][${r - (1 << k) + 1}] = ${st[k][r - (1 << k) + 1]}. Answer ${ans}.`, vars: { k, answer: ans }, state: view({ [`${k},${l}`]: 'found', [`${k},${r - (1 << k) + 1}`]: 'found' }) });
  t.step({ line: 'done', message: `Built in O(n log n) once; every later query reads just 2 cells: O(1).`, vars: { answer: ans }, state: view({ [`${k},${l}`]: 'found', [`${k},${r - (1 << k) + 1}`]: 'found' }) });
  return t.steps;
}

// ── Heavy-light decomposition: path sums ────────────────────────────────────
export function traceHld(n, edges, values, u0, v0) {
  const { parent, depth, order, children } = rootTree(n, edges);
  const size = Array(n).fill(1);
  for (let k = order.length - 1; k > 0; k--) size[parent[order[k]]] += size[order[k]];
  const heavy = Array(n).fill(-1);
  for (let v = 0; v < n; v++) for (const c of children[v]) if (heavy[v] === -1 || size[c] > size[heavy[v]]) heavy[v] = c;
  const head = Array(n).fill(0); const pos = Array(n).fill(0); let cur = 0;
  const decompose = (v, hd) => { head[v] = hd; pos[v] = cur++; if (heavy[v] !== -1) decompose(heavy[v], hd); for (const c of children[v]) if (c !== heavy[v]) decompose(c, c); };
  decompose(0, 0);
  const base = Array(n); for (let v = 0; v < n; v++) base[pos[v]] = values[v];
  const t = createTrace({ 'chain segments': 0 });
  const chains = () => [...new Set(head)].map((hd) => ({ label: `chain from ${hd}`, items: Array.from({ length: n }, (_, v) => v).filter((v) => head[v] === hd).sort((x, y) => pos[x] - pos[y]).map((v) => `${v}(${values[v]})`) }));
  const st = (marks = {}) => ({ parent: [...parent], labels: Object.fromEntries(values.map((x, v) => [v, `${v}`])), marks, subs: Object.fromEntries(values.map((x, v) => [v, `val ${x} · pos ${pos[v]}`])), lists: chains(), label: 'Tree split into heavy chains' });
  t.step({ line: 'sizes', message: `Subtree sizes: ${size.map((s, v) => `${v}:${s}`).join(', ')}. Each node’s heavy child is the child with the biggest subtree.`, vars: { size: [...size] }, state: st(Object.fromEntries(heavy.map((c) => [c, c === -1 ? undefined : 'key']).filter(([k, m]) => m && k !== '-1'))) });
  t.step({ line: 'decompose', message: `Follow heavy edges to form chains, numbering nodes so each chain is contiguous in one array: ${chains().map((c) => `[${c.items.join(' ')}]`).join(' ')}. Any root-to-node path crosses at most O(log n) chains.`, vars: {}, state: st() });
  let u = u0; let v = v0; let sum = 0;
  t.step({ line: 'query', message: `Path sum ${u0} → ${v0}: repeatedly lift the node whose chain head is deeper, adding that chain segment.`, vars: {}, state: st({ [u]: 'active', [v]: 'active' }) });
  while (head[u] !== head[v]) {
    if (depth[head[u]] < depth[head[v]]) [u, v] = [v, u];
    const seg = base.slice(pos[head[u]], pos[u] + 1).reduce((s, x) => s + x, 0);
    sum += seg; t.count('chain segments');
    const covered = Array.from({ length: n }, (_, w) => w).filter((w) => head[w] === head[u] && pos[w] <= pos[u]);
    t.step({ line: 'segment', message: `Chain of ${head[u]}: add positions ${pos[head[u]]}…${pos[u]} (nodes ${covered.join(', ')}), sum ${seg}. Jump to ${parent[head[u]]}, the parent of the chain head. Total ${sum}.`, vars: { seg, sum }, state: st(Object.fromEntries(covered.map((w) => [w, 'found']))) });
    u = parent[head[u]];
  }
  if (depth[u] > depth[v]) [u, v] = [v, u];
  const last = base.slice(pos[u], pos[v] + 1).reduce((s, x) => s + x, 0);
  sum += last; t.count('chain segments');
  const covered = Array.from({ length: n }, (_, w) => w).filter((w) => head[w] === head[u] && pos[w] >= pos[u] && pos[w] <= pos[v]);
  t.step({ line: 'segment', message: `Same chain now: add positions ${pos[u]}…${pos[v]} (nodes ${covered.join(', ')}), sum ${last}. Total ${sum}.`, vars: { seg: last, sum }, state: st(Object.fromEntries(covered.map((w) => [w, 'found']))) });
  t.step({ line: 'done', message: `Path sum from ${u0} to ${v0} = ${sum}, using ${t.counters['chain segments']} contiguous chain segment(s) (with a segment tree each is O(log n)).`, vars: { sum }, state: st() });
  return t.steps;
}
