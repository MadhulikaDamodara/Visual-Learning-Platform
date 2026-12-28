import { createTrace } from '../engine/trace';
import { seededRandom } from '../engine/inputs';

/* Advanced data structures and techniques (DSA advanced phase, milestone E). */
const snapBy = (label) => {
  const snap = (x) => (x ? { id: x.key, val: label(x), left: snap(x.left), right: snap(x.right) } : null);
  return snap;
};
const inorder = (x, out = []) => { if (x) { inorder(x.left, out); out.push(x.key); inorder(x.right, out); } return out; };
const height = (x) => (x ? 1 + Math.max(height(x.left), height(x.right)) : 0);

// ── Treap (BST on keys, max-heap on priorities) ─────────────────────────────
export function traceTreap(items) {
  let root = null;
  const t = createTrace({ rotations: 0, comparisons: 0 });
  const snap = snapBy((x) => `${x.key}/${x.pri}`);
  const st = (marks = {}) => ({ root: snap(root), marks, label: 'Treap (key/priority)' });
  t.step({ line: 'init', message: `Insert ${items.length} keys with priorities. BST order on keys, max-heap order on priorities (parent priority > child priority).`, vars: {}, state: st() });
  const rotateUp = (x) => {
    const p = x.parent; const g = p.parent;
    if (p.left === x) { p.left = x.right; if (x.right) x.right.parent = p; x.right = p; } else { p.right = x.left; if (x.left) x.left.parent = p; x.left = p; }
    p.parent = x; x.parent = g;
    if (!g) root = x; else if (g.left === p) g.left = x; else g.right = x;
  };
  for (const [key, pri] of items) {
    const node = { key, pri, left: null, right: null, parent: null };
    const path = [];
    if (!root) root = node;
    else {
      let x = root;
      for (;;) { t.count('comparisons'); path.push(x.key); if (key < x.key) { if (!x.left) { x.left = node; break; } x = x.left; } else { if (!x.right) { x.right = node; break; } x = x.right; } }
      node.parent = x;
    }
    t.step({ line: 'insert', message: `Insert ${key} (priority ${pri}) as a leaf: BST path [${path.join(', ')}].`, vars: { key, pri, path, parentPri: node.parent?.pri ?? null, parentKey: node.parent?.key ?? null }, state: st({ [key]: 'found' }) });
    while (node.parent && node.pri > node.parent.pri) {
      const p = node.parent; const dir = p.left === node ? 'right' : 'left';
      rotateUp(node); t.count('rotations');
      t.step({ line: 'rotate', message: `Priority ${pri} of ${key} beats its parent ${p.key} (${p.pri}): rotate ${dir} at ${p.key}.`, vars: { key, up: key, down: p.key, dir, nextParentPri: node.parent?.pri ?? null }, state: st({ [key]: 'found', [p.key]: 'compare' }) });
    }
  }
  t.step({ line: 'done', message: `In-order [${inorder(root).join(', ')}], height ${height(root)}. With random priorities the expected height is O(log n).`, vars: { inorder: inorder(root), height: height(root), root: root?.key ?? null }, state: st() });
  return t.steps;
}

// ── Splay tree ──────────────────────────────────────────────────────────────
export function traceSplay(keys, accesses) {
  let root = null;
  const t = createTrace({ rotations: 0 });
  const snap = snapBy((x) => x.key);
  const st = (marks = {}) => ({ root: snap(root), marks, label: 'Splay tree' });
  const rotR = (x) => { const l = x.left; x.left = l.right; l.right = x; return l; };
  const rotL = (x) => { const r = x.right; x.right = r.left; r.left = x; return r; };
  // Top-down recursive splay that records the case used at each level.
  const splay = (x, key, log) => {
    if (!x || x.key === key) return x;
    if (key < x.key) {
      if (!x.left) return x;
      if (key < x.left.key) { x.left.left = splay(x.left.left, key, log); x = rotR(x); log.push('zig-zig'); t.count('rotations'); }
      else if (key > x.left.key) { x.left.right = splay(x.left.right, key, log); if (x.left.right) { x.left = rotL(x.left); log.push('zig-zag'); t.count('rotations'); } }
      if (!x.left) return x;
      t.count('rotations');
      return rotR(x);
    }
    if (!x.right) return x;
    if (key > x.right.key) { x.right.right = splay(x.right.right, key, log); x = rotL(x); log.push('zig-zig'); t.count('rotations'); }
    else if (key < x.right.key) { x.right.left = splay(x.right.left, key, log); if (x.right.left) { x.right = rotR(x.right); log.push('zig-zag'); t.count('rotations'); } }
    if (!x.right) return x;
    t.count('rotations');
    return rotL(x);
  };
  // Build by plain BST insertion (no splaying), so the first accesses show long paths.
  for (const k of keys) {
    const node = { key: k, left: null, right: null };
    if (!root) { root = node; continue; }
    let x = root;
    for (;;) { if (k < x.key) { if (!x.left) { x.left = node; break; } x = x.left; } else if (k > x.key) { if (!x.right) { x.right = node; break; } x = x.right; } else break; }
  }
  const depthOf = (k) => { let d = 0; let x = root; while (x && x.key !== k) { x = k < x.key ? x.left : x.right; d++; } return x ? d : -1; };
  t.step({ line: 'init', message: `A BST built from [${keys.join(', ')}] by plain insertion (height ${height(root)}). Now access [${accesses.join(', ')}]; each access splays the key to the root.`, vars: { height: height(root) }, state: st() });
  for (const k of accesses) {
    const d = depthOf(k);
    const log = [];
    const before = t.counters.rotations;
    root = splay(root, k, log);
    const found = root && root.key === k;
    const rot = t.counters.rotations - before;
    t.step({ line: 'splay', message: found ? `Access ${k} at depth ${d}: ${rot} rotation${rot === 1 ? '' : 's'} bring it to the root. Height now ${height(root)}.` : `Access ${k}: not in the tree; the last key on its search path, ${root.key}, is splayed to the root instead (${rot} rotation${rot === 1 ? '' : 's'}). Height now ${height(root)}.`, vars: { key: k, depth: d, rotations: rot, root: root.key, height: height(root), found }, state: st({ [root.key]: 'found' }) });
  }
  t.step({ line: 'done', message: `${accesses.length} accesses, ${t.counters.rotations} rotations in total. Root ${root.key}, height ${height(root)}. Amortised O(log n) per access.`, vars: { root: root.key, height: height(root), inorder: inorder(root), rotations: t.counters.rotations }, state: st() });
  return t.steps;
}

// ── Persistent segment tree (sum, point assignment) ─────────────────────────
export function tracePersistentSeg(arr, updates, query) {
  const n = arr.length;
  const pool = [];
  const node = (lo, hi, sum, l = null, r = null) => { pool.push({ lo, hi, sum, l, r }); return pool.length - 1; };
  const build = (lo, hi) => { if (lo === hi) return node(lo, hi, arr[lo]); const m = (lo + hi) >> 1; const l = build(lo, m); const r = build(m + 1, hi); return node(lo, hi, pool[l].sum + pool[r].sum, l, r); };
  const t = createTrace({ 'nodes created': 0 });
  const roots = [build(0, n - 1)];
  t.count('nodes created', pool.length);
  const view = (root, fresh = new Set(), active = new Set()) => {
    const parent = []; const labels = {}; const marks = {}; const ids = [];
    const walk = (x, p) => { const id = ids.length; ids.push(x); parent.push(p); const nd = pool[x]; labels[id] = `[${nd.lo},${nd.hi}] ${nd.sum}`; if (fresh.has(x)) marks[id] = 'found'; else if (active.has(x)) marks[id] = 'active'; if (nd.l !== null) { walk(nd.l, id); walk(nd.r, id); } };
    walk(root, -1);
    return { parent, labels, marks, label: `version`, lists: [{ label: 'versions (root node, total nodes)', items: roots.map((r, v) => `v${v}: node ${r}`) }, { label: 'nodes in memory', items: [String(pool.length)] }] };
  };
  t.step({ line: 'build', message: `Version 0: a segment tree over [${arr.join(', ')}] with ${pool.length} nodes.`, vars: { nodes: pool.length, total: pool[roots[0]].sum }, state: view(roots[0]) });
  for (const [i, v] of updates) {
    const fresh = new Set();
    const upd = (x) => { const nd = pool[x]; if (nd.lo === nd.hi) { const y = node(nd.lo, nd.hi, v); fresh.add(y); return y; } const m = (nd.lo + nd.hi) >> 1; const l = i <= m ? upd(nd.l) : nd.l; const r = i <= m ? nd.r : upd(nd.r); const y = node(nd.lo, nd.hi, pool[l].sum + pool[r].sum, l, r); fresh.add(y); return y; };
    const before = pool.length;
    roots.push(upd(roots.at(-1)));
    t.count('nodes created', pool.length - before);
    t.step({ line: 'update', message: `Version ${roots.length - 1}: set a[${i}] = ${v}. Copy only the ${pool.length - before} nodes on the root-to-leaf path; every other node is shared with version ${roots.length - 2}. Total sum ${pool[roots.at(-1)].sum}.`, vars: { version: roots.length - 1, created: pool.length - before, total: pool[roots.at(-1)].sum, nodes: pool.length }, state: view(roots.at(-1), fresh) });
  }
  const [ver, ql, qr] = query;
  const active = new Set();
  const q = (x) => { const nd = pool[x]; if (qr < nd.lo || nd.hi < ql) return 0; if (ql <= nd.lo && nd.hi <= qr) { active.add(x); return nd.sum; } return q(nd.l) + q(nd.r); };
  const ans = q(roots[ver]);
  t.step({ line: 'query', message: `Query version ${ver}, sum of a[${ql}..${qr}] = ${ans}: old versions stay fully usable.`, vars: { answer: ans, version: ver }, state: view(roots[ver], new Set(), active) });
  t.step({ line: 'done', message: `${roots.length} versions using ${pool.length} nodes instead of ${roots.length * (2 * n - 1)} for full copies.`, vars: { answer: ans, nodes: pool.length, versions: roots.length }, state: view(roots.at(-1)) });
  return t.steps;
}

// ── Rope (concatenation tree with weights) ──────────────────────────────────
export function traceRope(pieces, index) {
  const nodes = [];
  const leaf = (s) => { nodes.push({ s, w: s.length, len: s.length, l: null, r: null }); return nodes.length - 1; };
  const concat = (a, b) => { nodes.push({ s: null, w: nodes[a].len, len: nodes[a].len + nodes[b].len, l: a, r: b }); return nodes.length - 1; };
  const t = createTrace({ 'nodes visited': 0 });
  const view = (root, marks = {}) => {
    const parent = []; const labels = {}; const mk = {}; const ids = new Map();
    const walk = (x, p) => { const id = parent.length; ids.set(x, id); parent.push(p); const nd = nodes[x]; labels[id] = nd.s !== null ? `"${nd.s}"` : `w ${nd.w}`; if (marks[x]) mk[id] = marks[x]; if (nd.l !== null) { walk(nd.l, id); walk(nd.r, id); } };
    if (root !== null) walk(root, -1);
    return { parent, labels, marks: mk, label: 'Rope (weight = length of the left subtree)' };
  };
  let level = pieces.map(leaf);
  t.step({ line: 'leaves', message: `Leaves hold the pieces [${pieces.map((p) => `"${p}"`).join(', ')}]. Each internal node stores its weight: the length of its LEFT subtree.`, vars: {}, state: { ...view(level[0]), parent: level.map(() => -1), labels: Object.fromEntries(level.map((x, k) => [k, `"${nodes[x].s}"`])), marks: {} } });
  while (level.length > 1) {
    const next = [];
    for (let k = 0; k < level.length; k += 2) {
      if (k + 1 === level.length) { next.push(level[k]); continue; }
      const c = concat(level[k], level[k + 1]);
      next.push(c);
      t.step({ line: 'concat', message: `Concatenate: new node with weight ${nodes[c].w} (left length) over a total length ${nodes[c].len}. No characters are copied.`, vars: { weight: nodes[c].w, length: nodes[c].len }, state: view(c, { [c]: 'found' }) });
    }
    level = next;
  }
  const root = level[0];
  let x = root; let i = index; const marks = {};
  while (nodes[x].s === null) {
    t.count('nodes visited');
    const nd = nodes[x]; marks[x] = 'active';
    if (i < nd.w) { t.step({ line: 'left', message: `Index ${i} < weight ${nd.w}: go left with index ${i}.`, vars: { i, w: nd.w, dir: 'left' }, state: view(root, { ...marks }) }); x = nd.l; }
    else { t.step({ line: 'right', message: `Index ${i} ≥ weight ${nd.w}: go right with index ${i} − ${nd.w} = ${i - nd.w}.`, vars: { i, w: nd.w, dir: 'right' }, state: view(root, { ...marks }) }); i -= nd.w; x = nd.r; }
  }
  marks[x] = 'found';
  const ch = nodes[x].s[i];
  t.step({ line: 'found', message: `Leaf "${nodes[x].s}", position ${i}: character '${ch}'. Text "${pieces.join('')}" has '${pieces.join('')[index]}' at index ${index}.`, vars: { ch, local: i }, state: view(root, marks) });
  t.step({ line: 'done', message: `Indexing took ${t.counters['nodes visited']} internal steps = the tree height; concatenation of two ropes is O(1) (one new node).`, vars: { ch, steps: t.counters['nodes visited'] }, state: view(root) });
  return t.steps;
}

// ── Skip list ───────────────────────────────────────────────────────────────
export function skipLevel(key, seed, maxLevel = 4) {
  const r = seededRandom(seed * 1009 + key * 7919 + 17);
  let lvl = 1;
  while (lvl < maxLevel && r() < 0.5) lvl++;
  return lvl;
}
export function traceSkipList(keys, target, seed) {
  const sorted = [...new Set(keys)].sort((a, b) => a - b);
  const levels = Object.fromEntries(sorted.map((k) => [k, skipLevel(k, seed)]));
  const top = Math.max(1, ...Object.values(levels));
  const t = createTrace({ 'nodes compared': 0 });
  const cols = ['head', ...sorted.map(String)];
  const table = (marks = {}) => ({ table: Array.from({ length: top }, (_, r) => { const lv = top - r; return ['−∞', ...sorted.map((k) => (levels[k] >= lv ? String(k) : '·'))]; }), rowLabels: Array.from({ length: top }, (_, r) => `level ${top - r}`), colLabels: cols, marks, caption: `skip list (levels from coin flips, seed ${seed})` });
  t.step({ line: 'init', message: `${sorted.length} keys; each key is promoted to the next level with probability ½ (levels ${sorted.map((k) => `${k}:${levels[k]}`).join(', ')}). Search for ${target} from the top-left.`, vars: { levels }, state: table() });
  let pos = -1; const marks = { [`0,0`]: 'active' };
  for (let lv = top; lv >= 1; lv--) {
    const row = top - lv;
    for (;;) {
      const nxt = sorted.findIndex((k, idx) => idx > pos && levels[k] >= lv);
      if (nxt === -1) { t.step({ line: 'down', message: `Level ${lv}: no next node — drop down from ${pos === -1 ? 'head' : sorted[pos]}.`, vars: { lv, at: pos === -1 ? null : sorted[pos], target }, state: table({ ...marks }) }); break; }
      t.count('nodes compared');
      if (sorted[nxt] < target) { const from = pos === -1 ? 'head' : sorted[pos]; pos = nxt; marks[`${row},${nxt + 1}`] = 'active'; t.step({ line: 'right', message: `Level ${lv}: next key ${sorted[nxt]} < ${target} — move right.`, vars: { lv, next: sorted[nxt], target, from }, state: table({ ...marks }) }); }
      else { t.step({ line: 'down', message: `Level ${lv}: next key ${sorted[nxt]} ≥ ${target} — drop down from ${pos === -1 ? 'head' : sorted[pos]}.`, vars: { lv, next: sorted[nxt], at: pos === -1 ? null : sorted[pos], target }, state: table({ ...marks, [`${row},${nxt + 1}`]: 'compare' }) }); break; }
    }
  }
  const found = sorted[pos + 1] === target;
  t.step({ line: found ? 'found' : 'missing', message: found ? `The next key on level 1 is ${target}: found after ${t.counters['nodes compared']} comparisons.` : `The next key on level 1 is ${sorted[pos + 1] ?? 'none'}, not ${target}: not in the list (${t.counters['nodes compared']} comparisons).`, vars: { found, comparisons: t.counters['nodes compared'] }, state: table({ ...marks, ...(found ? { [`${top - 1},${pos + 2}`]: 'found' } : {}) }) });
  return t.steps;
}

// ── Mo's algorithm (distinct values in ranges) ──────────────────────────────
export function traceMo(arr, queries) {
  const n = arr.length; const B = Math.max(1, Math.round(Math.sqrt(n)));
  const order = queries.map((q, i) => ({ l: q[0], r: q[1], i })).sort((a, b) => Math.floor(a.l / B) - Math.floor(b.l / B) || (Math.floor(a.l / B) % 2 ? b.r - a.r : a.r - b.r));
  const t = createTrace({ 'pointer moves': 0 });
  const cnt = new Map(); let distinct = 0; let L = 0; let R = -1;
  const add = (x) => { cnt.set(x, (cnt.get(x) ?? 0) + 1); if (cnt.get(x) === 1) distinct++; };
  const rem = (x) => { cnt.set(x, cnt.get(x) - 1); if (cnt.get(x) === 0) distinct--; };
  const answers = Array(queries.length).fill(0);
  const st = (q = null) => ({ array: arr, display: 'cells', range: R >= L ? [L, R] : null, marks: {}, note: `window [${L}, ${R}] holds ${distinct} distinct value${distinct === 1 ? '' : 's'}${q ? ` · query #${q.i}` : ''}` });
  t.step({ line: 'sort', message: `Block size ⌈√${n}⌉ ≈ ${B}. Process the queries offline in order [${order.map((q) => q.i).join(', ')}] (by block of l, then r).`, vars: { order: order.map((q) => q.i) }, state: st() });
  for (const q of order) {
    let moves = 0;
    while (R < q.r) { add(arr[++R]); moves++; }
    while (L > q.l) { add(arr[--L]); moves++; }
    while (R > q.r) { rem(arr[R--]); moves++; }
    while (L < q.l) { rem(arr[L++]); moves++; }
    t.count('pointer moves', moves);
    answers[q.i] = distinct;
    t.step({ line: 'answer', message: `Query #${q.i} [${q.l}, ${q.r}]: move the window ${moves} step${moves === 1 ? '' : 's'}; it holds ${distinct} distinct value${distinct === 1 ? '' : 's'}.`, vars: { i: q.i, moves, distinct, l: q.l, r: q.r }, state: st(q) });
  }
  t.step({ line: 'done', message: `Answers in the original order: [${answers.join(', ')}] after ${t.counters['pointer moves']} pointer moves in total.`, vars: { answers, moves: t.counters['pointer moves'] }, state: st() });
  return t.steps;
}

// ── Square-root decomposition (block sums) ──────────────────────────────────
export function parseOpsSqrt(text) {
  return String(text).split(/[;,\n]+/).map((s) => s.trim()).filter(Boolean).map((s) => { const [op, a, b] = s.split(/\s+/); return { op, a: Number(a), b: Number(b) }; });
}
export function traceSqrt(arr0, ops) {
  const arr = [...arr0]; const n = arr.length; const B = Math.max(1, Math.ceil(Math.sqrt(n)));
  const blocks = Array.from({ length: Math.ceil(n / B) }, (_, b) => arr.slice(b * B, b * B + B).reduce((s, x) => s + x, 0));
  const t = createTrace({ 'elements + blocks touched': 0 });
  const st = (range = null, extra = '') => ({ array: [...arr], display: 'cells', range, marks: {}, note: `block sums [${blocks.join(', ')}] (block size ${B})${extra}` });
  t.step({ line: 'build', message: `Split ${n} values into blocks of ${B}; block sums [${blocks.join(', ')}].`, vars: { blocks: [...blocks] }, state: st() });
  const answers = [];
  for (const { op, a, b } of ops) {
    if (op === 'u') {
      const blk = Math.floor(a / B);
      blocks[blk] += b - arr[a]; arr[a] = b; t.count('elements + blocks touched', 2);
      t.step({ line: 'update', message: `Set a[${a}] = ${b}: fix block ${blk}'s sum to ${blocks[blk]} in O(1).`, vars: { a, b, blk }, state: st([a, a]) });
    } else {
      let s = 0; let touched = 0; let i = a; const full = [];
      while (i <= b) {
        if (i % B === 0 && i + B - 1 <= b) { s += blocks[i / B]; full.push(i / B); i += B; } else { s += arr[i]; i++; }
        touched++;
      }
      t.count('elements + blocks touched', touched);
      answers.push(s);
      t.step({ line: 'query', message: `Sum a[${a}..${b}] = ${s}: whole blocks [${full.join(', ')}] plus ${touched - full.length} single element${touched - full.length === 1 ? '' : 's'} (${touched} pieces).`, vars: { a, b, sum: s, full, touched }, state: st([a, b]) });
    }
  }
  t.step({ line: 'done', message: `Query answers [${answers.join(', ')}]. Each query touches at most 2√n + √n pieces; each update is O(1).`, vars: { answers }, state: st() });
  return t.steps;
}

// ── Centroid decomposition ──────────────────────────────────────────────────
export function traceCentroid(n, edges) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }
  const removed = Array(n).fill(false); const level = Array(n).fill(-1); const cparent = Array(n).fill(-1);
  const t = createTrace({ 'size computations': 0 });
  const st = (marks = {}) => ({ n, edges, marks: { ...Object.fromEntries(level.map((l, v) => (l === -1 ? null : [v, 'visited'])).filter(Boolean)), ...marks }, sub: Object.fromEntries(level.map((l, v) => (l === -1 ? null : [v, `level ${l}`])).filter(Boolean)), lists: [{ label: 'centroid tree parent', items: cparent.map((p, v) => (level[v] === -1 ? `${v}: ?` : `${v}: ${p === -1 ? 'root' : p}`)) }] });
  t.step({ line: 'init', message: `Tree with ${n} vertices. Repeatedly remove a centroid: a vertex whose removal leaves pieces of at most half the size.`, vars: {}, state: st() });
  const solve = (start, par, lvl) => {
    const sz = {}; const comp = [];
    const dfs = (u, p) => { sz[u] = 1; comp.push(u); t.count('size computations'); for (const v of adj[u]) if (v !== p && !removed[v]) { dfs(v, u); sz[u] += sz[v]; } };
    dfs(start, -1);
    const total = comp.length;
    let c = start; let p = -1;
    for (;;) { const heavy = adj[c].find((v) => v !== p && !removed[v] && sz[v] > total / 2 && sz[v] < sz[c]); if (heavy === undefined) break; p = c; c = heavy; }
    removed[c] = true; level[c] = lvl; cparent[c] = par;
    const pieces = adj[c].filter((v) => !removed[v]).map((v) => { const seen = new Set([v]); const st2 = [v]; while (st2.length) { const x = st2.pop(); for (const y of adj[x]) if (!removed[y] && !seen.has(y)) { seen.add(y); st2.push(y); } } return seen.size; });
    t.step({ line: 'centroid', message: `Component of ${total} vertices: centroid ${c} (level ${lvl}); removing it leaves pieces of sizes [${pieces.join(', ')}], each ≤ ${Math.floor(total / 2)}.`, vars: { c, total, pieces, lvl }, state: st({ [c]: 'found' }) });
    for (const v of adj[c]) if (!removed[v]) solve(v, c, lvl + 1);
  };
  solve(0, -1, 0);
  const depth = Math.max(...level) + 1;
  t.step({ line: 'done', message: `Centroid tree depth ${depth} ≤ ⌊log₂ ${n}⌋ + 1 = ${Math.floor(Math.log2(n)) + 1}. Every path in the tree passes through the centroid of the smallest piece containing both ends.`, vars: { depth, level: [...level], cparent: [...cparent] }, state: st() });
  return t.steps;
}

// ── Euler tour (subtree queries) ────────────────────────────────────────────
export function traceEulerTour(n, edges, values, root, queryVertex) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }
  for (const a of adj) a.sort((x, y) => x - y);
  const tin = Array(n).fill(-1); const tout = Array(n).fill(-1); const flat = []; const parent = Array(n).fill(-1);
  const t = createTrace({ visits: 0 });
  let timer = 0;
  const st = (marks = {}) => ({ parent: [...parent], labels: Object.fromEntries(values.map((x, v) => [v, `${v}`])), subs: Object.fromEntries(Array.from({ length: n }, (_, v) => [v, tin[v] === -1 ? `val ${values[v]}` : `[${tin[v]}, ${tout[v] === -1 ? '…' : tout[v]}]`])), marks, label: 'Tree (subs: [tin, tout])', lists: [{ label: 'flattened values by tin', items: flat.map(String) }] });
  const dfs = (u, p) => {
    parent[u] = p; tin[u] = timer++; flat.push(values[u]); t.count('visits');
    t.step({ line: 'enter', message: `Enter ${u}: tin = ${tin[u]}; position ${tin[u]} of the flat array gets its value ${values[u]}.`, vars: { u, tin: tin[u] }, state: st({ [u]: 'active' }) });
    for (const v of adj[u]) if (v !== p) dfs(v, u);
    tout[u] = timer - 1;
    t.step({ line: 'exit', message: `Leave ${u}: tout = ${tout[u]}. Its subtree is exactly positions [${tin[u]}, ${tout[u]}].`, vars: { u, tin: tin[u], tout: tout[u] }, state: st({ [u]: 'visited' }) });
  };
  dfs(root, -1);
  const q = queryVertex;
  const sum = flat.slice(tin[q], tout[q] + 1).reduce((s, x) => s + x, 0);
  t.step({ line: 'query', message: `Subtree of ${q} = flat positions [${tin[q]}, ${tout[q]}]: sum ${sum}. With a Fenwick tree on the flat array this is O(log n), even after value updates.`, vars: { sum, tin: tin[q], tout: tout[q] }, state: st({ [q]: 'found' }) });
  t.step({ line: 'done', message: `Flat array [${flat.join(', ')}]; every subtree is one contiguous range.`, vars: { flat: [...flat], tin: [...tin], tout: [...tout], sum }, state: st() });
  return t.steps;
}

// ── Randomized quickselect (Las Vegas) ──────────────────────────────────────
export function traceQuickselect(arr0, k, seed) {
  const a = [...arr0]; const r = seededRandom(seed);
  const t = createTrace({ comparisons: 0 });
  let lo = 0; let hi = a.length - 1;
  const st = (marks = {}) => ({ array: [...a], range: [lo, hi], marks, note: `looking for index ${k} (the ${k + 1}${k === 0 ? 'st' : k === 1 ? 'nd' : k === 2 ? 'rd' : 'th'} smallest) inside [${lo}, ${hi}]` });
  t.step({ line: 'init', message: `Find the element that would be at index ${k} after sorting, choosing pivots at random (seed ${seed}).`, vars: {}, state: st() });
  for (;;) {
    if (lo === hi) { t.step({ line: 'found', message: `One element left: a[${lo}] = ${a[lo]} is the answer.`, vars: { value: a[lo] }, state: st({ [lo]: 'found' }) }); break; }
    const p = lo + Math.floor(r() * (hi - lo + 1));
    const pv = a[p];
    t.step({ line: 'pivot', message: `Random pivot: index ${p}, value ${pv}.`, vars: { p, pv }, state: st({ [p]: 'compare' }) });
    [a[p], a[hi]] = [a[hi], a[p]];
    let store = lo;
    for (let i = lo; i < hi; i++) { t.count('comparisons'); if (a[i] < pv) { [a[i], a[store]] = [a[store], a[i]]; store++; } }
    [a[store], a[hi]] = [a[hi], a[store]];
    const side = k === store ? 'here' : k < store ? 'left' : 'right';
    t.step({ line: 'partition', message: `Partition: ${store - lo} smaller element${store - lo === 1 ? '' : 's'} go left; the pivot lands at index ${store}. ${side === 'here' ? `Index ${k} is the pivot's position — done.` : `Index ${k} is to the ${side}: keep only that side.`}`, vars: { store, pv, side }, state: st({ [store]: 'found' }) });
    if (side === 'here') { t.step({ line: 'found', message: `The answer is ${pv}.`, vars: { value: pv }, state: st({ [store]: 'found' }) }); break; }
    if (side === 'left') hi = store - 1; else lo = store + 1;
  }
  const value = t.steps.at(-1).vars.value;
  t.step({ line: 'done', message: `${k + 1}-th smallest = ${value} after ${t.counters.comparisons} comparisons. The answer is always correct (Las Vegas); only the running time is random: expected O(n).`, vars: { value, comparisons: t.counters.comparisons }, state: st() });
  return t.steps;
}
