import { createTrace } from '../engine/trace';

/**
 * Binary tree from a level-order list (null = no child), then a post-order pass that
 * computes every node's height, the size and the number of leaves (DSA batch 3c).
 * Height counts levels: a single node has height 1, an empty tree 0.
 */
export function buildLevelOrder(values) {
  if (!values.length || values[0] === null) return null;
  const nodes = values.map((v, i) => (v === null ? null : { id: i, val: v, left: null, right: null }));
  const root = nodes[0];
  const queue = [root];
  let k = 1;
  while (queue.length && k < values.length) {
    const p = queue.shift();
    if (k < values.length) { p.left = nodes[k]; if (nodes[k]) queue.push(nodes[k]); k++; }
    if (k < values.length) { p.right = nodes[k]; if (nodes[k]) queue.push(nodes[k]); k++; }
  }
  return root;
}

export function traceTreeProperties(values) {
  const root = buildLevelOrder(values);
  const t = createTrace({ 'nodes visited': 0 });
  const heights = {};
  const st = (marks = {}) => ({ root, marks, subs: Object.fromEntries(Object.entries(heights).map(([id, h]) => [id, `h=${h}`])), label: 'Binary tree' });
  if (!root) {
    t.step({ line: 'empty', message: 'The tree is empty: height 0, size 0, no leaves.', vars: { height: 0, size: 0, leaves: 0 }, state: st() });
    return t.steps;
  }
  t.step({ line: 'init', message: `Level-order input [${values.map((v) => v ?? 'null').join(', ')}] gives this tree. Now visit it in post-order: both children before their parent.`, vars: {}, state: st() });
  let leaves = 0;
  let size = 0;
  const visit = (node) => {
    if (!node) return 0;
    const hl = visit(node.left);
    const hr = visit(node.right);
    t.count('nodes visited');
    size += 1;
    heights[node.id] = 1 + Math.max(hl, hr);
    if (!node.left && !node.right) {
      leaves += 1;
      t.step({ line: 'leaf', message: `${node.val} has no children: it is a leaf, height 1. Leaves so far: ${leaves}.`, vars: { node: node.val, height: 1, leaves }, state: st({ [node.id]: 'found' }) });
    } else {
      t.step({ line: 'combine', message: `${node.val}: left height ${hl}, right height ${hr}, so height = 1 + max(${hl}, ${hr}) = ${heights[node.id]}.`, vars: { node: node.val, hl, hr, height: heights[node.id] }, state: st({ [node.id]: 'active', ...(node.left ? { [node.left.id]: 'compare' } : {}), ...(node.right ? { [node.right.id]: 'compare' } : {}) }) });
    }
    return heights[node.id];
  };
  const h = visit(root);
  t.step({ line: 'done', message: `Height ${h}, ${size} nodes, ${leaves} leaves, ${size - leaves} internal nodes.`, vars: { height: h, size, leaves }, state: st({ [root.id]: 'found' }) });
  return t.steps;
}
