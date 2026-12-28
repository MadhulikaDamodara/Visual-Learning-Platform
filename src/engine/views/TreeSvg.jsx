/**
 * Generic SVG tree renderer.
 * nodes: [{ id, label, fx (0..1 horizontal position), depth, mark? , sub? }]
 * edges: [[parentId, childId, side?]]
 */
export default function TreeSvg({ nodes, edges, height, label = 'Tree' }) {
  if (!nodes.length) return <p className="muted tree-empty">(empty tree)</p>;
  const maxDepth = Math.max(...nodes.map((n) => n.depth));
  const W = 640;
  const levelH = 64;
  const H = height ?? (maxDepth + 1) * levelH + 20;
  const pos = Object.fromEntries(nodes.map((n) => [n.id, { x: 24 + n.fx * (W - 48), y: 30 + n.depth * levelH }]));
  return (
    <svg className="tree-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${nodes.map((n) => n.label).join(', ')}`}>
      {edges.map(([p, c]) => (
        pos[p] && pos[c] ? <line key={`${p}-${c}`} x1={pos[p].x} y1={pos[p].y} x2={pos[c].x} y2={pos[c].y} className="tree-edge" /> : null
      ))}
      {nodes.map((n) => (
        <g key={n.id} className={`tree-node${n.mark ? ` mark-${n.mark}` : ''}`} transform={`translate(${pos[n.id].x},${pos[n.id].y})`}>
          <circle r="19" />
          <text textAnchor="middle" dominantBaseline="central">{n.label}</text>
          {n.sub !== undefined && <text className="tree-sub" y="32" textAnchor="middle">{n.sub}</text>}
        </g>
      ))}
    </svg>
  );
}

/** Layout for an array-backed complete binary tree (heap). */
export function layoutHeap(values, size, marks = {}) {
  const nodes = [];
  const edges = [];
  for (let i = 0; i < size; i++) {
    const depth = Math.floor(Math.log2(i + 1));
    const first = 2 ** depth - 1;
    nodes.push({ id: i, label: values[i], depth, fx: (i - first + 0.5) / 2 ** depth, mark: marks[i], sub: `[${i}]` });
    if (i > 0) edges.push([Math.floor((i - 1) / 2), i]);
  }
  return { nodes, edges };
}

/**
 * Layout for a linked binary tree given as nested objects { val, left, right }.
 * x = in-order position, so a BST is drawn left-to-right in sorted order.
 */
export function layoutLinkedTree(root, marks = {}, subs = {}) {
  const nodes = [];
  const edges = [];
  let order = 0;
  // Nodes are identified by node.id when present (general binary trees may repeat values), else by value.
  const walk = (node, depth, parent) => {
    if (!node) return;
    const id = node.id ?? node.val;
    walk(node.left, depth + 1, id);
    nodes.push({ id, label: node.val, depth, order: order++, mark: marks[id], sub: subs[id] });
    if (parent !== null) edges.push([parent, id]);
    walk(node.right, depth + 1, id);
  };
  walk(root, 0, null);
  const count = nodes.length || 1;
  for (const n of nodes) n.fx = (n.order + 0.5) / count;
  return { nodes, edges };
}
