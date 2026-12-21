import { createTrace } from '../engine/trace';

/* Tree state for the view: { root: {val,left,right}|null, marks: {val: mark}, lists?: [{label, items}] } */

const node = (val) => ({ val, left: null, right: null });

/** Builds a BST by inserting values in order (duplicates ignored). */
export function buildBst(values) {
  let root = null;
  for (const v of values) {
    if (!root) { root = node(v); continue; }
    let c = root;
    for (;;) {
      if (v === c.val) break;
      const side = v < c.val ? 'left' : 'right';
      if (!c[side]) { c[side] = node(v); break; }
      c = c[side];
    }
  }
  return root;
}

export function inorderValues(root, out = []) {
  if (root) { inorderValues(root.left, out); out.push(root.val); inorderValues(root.right, out); }
  return out;
}

export function isBst(root, lo = -Infinity, hi = Infinity) {
  if (!root) return true;
  if (root.val <= lo || root.val >= hi) return false;
  return isBst(root.left, lo, root.val) && isBst(root.right, root.val, hi);
}

// ── BST insert / search / delete ────────────────────────────────────────────
export function traceBstOps(initial, ops) {
  const ref = { root: buildBst(initial) };
  const t = createTrace({ comparisons: 0 });
  const st = (marks = {}, note) => ({ root: ref.root, marks, note });
  t.step({ line: null, message: `BST built from [${initial.join(', ')}]. For every node: left subtree < node < right subtree. In-order: [${inorderValues(ref.root).join(', ')}].`, vars: {}, state: st() });

  for (const { op, arg: key } of ops) {
    const path = {};
    if (op === 'search') {
      let c = ref.root;
      let found = false;
      while (c) {
        t.count('comparisons');
        if (key === c.val) {
          t.step({ line: 's-compare', message: `search ${key}: ${key} = ${c.val} — found!`, vars: { key, node: c.val }, state: st({ ...path, [c.val]: 'found' }) });
          found = true;
          break;
        }
        const dir = key < c.val ? 'left' : 'right';
        t.step({ line: 's-move', message: `search ${key}: ${key} ${key < c.val ? '<' : '>'} ${c.val}, so go ${dir}${c[dir] ? '' : ' — but there is no ' + dir + ' child'}.`, vars: { key, node: c.val }, state: st({ ...path, [c.val]: 'compare' }) });
        path[c.val] = 'path';
        c = c[dir];
      }
      t.step({ line: found ? 's-found' : 's-none', message: found ? `Found ${key} after ${Object.keys(path).length + 1} comparison(s) — at most the height of the tree.` : `Fell off the tree: ${key} is not in the BST.`, vars: { key, found }, state: st(found ? { ...path, [key]: 'found' } : path) });
    } else if (op === 'insert') {
      if (!ref.root) {
        ref.root = node(key);
        t.step({ line: 'i-create', message: `insert ${key}: the tree is empty, so ${key} becomes the root.`, vars: { key }, state: st({ [key]: 'found' }) });
        continue;
      }
      let c = ref.root;
      for (;;) {
        t.count('comparisons');
        if (key === c.val) {
          t.step({ line: 'i-dup', message: `insert ${key}: ${key} is already in the tree — BSTs here hold unique keys, so nothing changes.`, vars: { key, node: c.val }, state: st({ ...path, [c.val]: 'compare' }) });
          break;
        }
        const dir = key < c.val ? 'left' : 'right';
        t.step({ line: 'i-compare', message: `insert ${key}: ${key} ${key < c.val ? '<' : '>'} ${c.val}, go ${dir}.`, vars: { key, node: c.val }, state: st({ ...path, [c.val]: 'compare' }) });
        path[c.val] = 'path';
        if (!c[dir]) {
          c[dir] = node(key);
          t.step({ line: 'i-create', message: `The ${dir} child of ${c.val} is empty: attach ${key} there as a new leaf.`, vars: { key, parent: c.val }, state: st({ ...path, [key]: 'found' }) });
          break;
        }
        c = c[dir];
      }
    } else if (op === 'delete') {
      let parent = null;
      let c = ref.root;
      while (c && c.val !== key) {
        t.count('comparisons');
        const dir = key < c.val ? 'left' : 'right';
        t.step({ line: 'd-compare', message: `delete ${key}: ${key} ${key < c.val ? '<' : '>'} ${c.val}, go ${dir}.`, vars: { key, node: c.val }, state: st({ ...path, [c.val]: 'compare' }) });
        path[c.val] = 'path';
        parent = c;
        c = c[dir];
      }
      if (!c) {
        t.step({ line: 'd-none', message: `delete ${key}: not found — the tree is unchanged.`, vars: { key }, state: st(path) });
        continue;
      }
      t.count('comparisons');
      const replaceChild = (p, oldNode, newNode) => {
        if (!p) ref.root = newNode;
        else if (p.left === oldNode) p.left = newNode;
        else p.right = newNode;
      };
      if (!c.left || !c.right) {
        const child = c.left || c.right;
        const kind = child ? `one child (${child.val})` : 'no children (a leaf)';
        t.step({ line: 'd-one-child', message: `Found ${key}. It has ${kind}.`, vars: { key }, state: st({ ...path, [key]: 'swap' }) });
        replaceChild(parent, c, child);
        t.step({ line: 'd-one-child', message: child ? `Replace ${key} by its only child ${child.val}; the BST order is preserved.` : `Simply remove the leaf ${key}.`, vars: { key }, state: st(child ? { [child.val]: 'found' } : {}) });
      } else {
        t.step({ line: 'd-successor', message: `Found ${key}. It has two children, so replace it with its in-order successor: the smallest key in its right subtree.`, vars: { key }, state: st({ ...path, [key]: 'swap' }) });
        let sp = c;
        let s = c.right;
        const sPath = { [key]: 'swap' };
        while (s.left) {
          sPath[s.val] = 'path';
          t.step({ line: 'd-successor', message: `${s.val} has a left child — keep going left to find the minimum.`, vars: { key, successor: s.val }, state: st({ ...sPath, [s.val]: 'compare' }) });
          sp = s;
          s = s.left;
        }
        t.step({ line: 'd-successor', message: `${s.val} has no left child: it is the successor.`, vars: { key, successor: s.val }, state: st({ ...sPath, [s.val]: 'found' }) });
        const succ = s.val;
        c.val = succ;
        t.step({ line: 'd-replace', message: `Copy ${succ} into the node that held ${key}.`, vars: { key, successor: succ }, state: st({ [succ]: 'found' }) });
        if (sp === c) sp.right = s.right;
        else sp.left = s.right;
        t.step({ line: 'd-replace', message: `Remove the old successor node (it had at most a right child). ${key} is deleted and the BST property still holds.`, vars: { key, successor: succ }, state: st({ [succ]: 'found' }) });
      }
    }
  }
  t.step({ line: null, message: `Done. In-order traversal: [${inorderValues(ref.root).join(', ')}] — always sorted for a valid BST.`, vars: {}, state: st() });
  return t.steps;
}

// ── Traversals ──────────────────────────────────────────────────────────────
export const TRAVERSALS = ['inorder', 'preorder', 'postorder', 'levelorder'];

export function traceTraversal(values, order) {
  const root = buildBst(values);
  const t = createTrace({ visits: 0 });
  const output = [];
  const visited = {};
  const prefix = { inorder: 'in', preorder: 'pre', postorder: 'post' }[order];
  const st = (marks, aux) => ({ root, marks: { ...visited, ...marks }, lists: [aux, { label: 'Output', items: [...output] }] });

  if (order === 'levelorder') {
    const queue = root ? [root] : [];
    t.step({ line: 'lvl-init', message: 'Level order (breadth-first): start with the root in a queue.', vars: {}, state: st({}, { label: 'Queue', items: queue.map((n) => n.val) }) });
    while (queue.length) {
      const n = queue.shift();
      output.push(n.val);
      visited[n.val] = 'visited';
      t.count('visits');
      t.step({ line: 'lvl-visit', message: `Dequeue ${n.val} and visit it.`, vars: { node: n.val }, state: st({ [n.val]: 'current' }, { label: 'Queue', items: queue.map((x) => x.val) }) });
      for (const side of ['left', 'right']) {
        if (n[side]) {
          queue.push(n[side]);
          t.step({ line: 'lvl-enqueue', message: `Enqueue ${n.val}'s ${side} child ${n[side].val}.`, vars: { node: n.val }, state: st({ [n.val]: 'current', [n[side].val]: 'frontier' }, { label: 'Queue', items: queue.map((x) => x.val) }) });
        }
      }
    }
  } else {
    const stack = [];
    const rec = (n) => {
      if (!n) return;
      stack.push(n.val);
      const aux = () => ({ label: 'Call stack', items: [...stack] });
      const visit = () => {
        output.push(n.val);
        visited[n.val] = 'visited';
        t.count('visits');
        t.step({ line: `${prefix}-visit`, message: `Visit ${n.val} → output [${output.join(', ')}].`, vars: { node: n.val }, state: st({ [n.val]: 'current' }, aux()) });
      };
      t.step({ line: `${prefix}-call`, message: `Call ${order}(${n.val}).`, vars: { node: n.val }, state: st({ [n.val]: 'active' }, aux()) });
      if (order === 'preorder') visit();
      if (n.left) {
        t.step({ line: `${prefix}-left`, message: `Recurse into the left subtree of ${n.val} (${n.left.val}).`, vars: { node: n.val }, state: st({ [n.val]: 'active', [n.left.val]: 'frontier' }, aux()) });
        rec(n.left);
      }
      if (order === 'inorder') visit();
      if (n.right) {
        t.step({ line: `${prefix}-right`, message: `Recurse into the right subtree of ${n.val} (${n.right.val}).`, vars: { node: n.val }, state: st({ [n.val]: 'active', [n.right.val]: 'frontier' }, aux()) });
        rec(n.right);
      }
      if (order === 'postorder') visit();
      stack.pop();
      t.step({ line: `${prefix}-call`, message: `${order}(${n.val}) is finished — return to the caller${stack.length ? ` (${stack[stack.length - 1]})` : ''}.`, vars: { node: n.val }, state: st({}, { label: 'Call stack', items: [...stack] }) });
    };
    rec(root);
  }
  t.step({ line: null, message: `${order[0].toUpperCase()}${order.slice(1)} traversal: [${output.join(', ')}].`, vars: {}, state: st({}, { label: order === 'levelorder' ? 'Queue' : 'Call stack', items: [] }) });
  return t.steps;
}
