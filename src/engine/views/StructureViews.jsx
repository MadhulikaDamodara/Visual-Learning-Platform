/**
 * Views for non-array structures. Each receives `state` from a tracer step.
 * Colours come from `mark-*` classes defined in styles/app.css.
 */
import TreeSvg, { layoutLinkedTree } from './TreeSvg';

function Chips({ label, items }) {
  return (
    <div className="list-block">
      <div className="slot-label">{label}</div>
      <div className="list-chips">
        {items.length ? items.map((x, i) => <span key={i} className="chip">{x}</span>) : <span className="muted small">(empty)</span>}
      </div>
    </div>
  );
}

// ── Stack ───────────────────────────────────────────────────────────────────
export function StackView({ state }) {
  const { items, capacity, marks = {}, output = [], note } = state;
  const slots = Array.from({ length: capacity }, (_, i) => i);
  return (
    <div className="struct-row">
      <div>
        <div className="slot-label">Stack (capacity {capacity})</div>
        <div className="stack-col" role="list" aria-label={`Stack bottom to top: ${items.join(', ') || 'empty'}`}>
          {slots.map((i) => (
            i < items.length ? (
              <div key={i} role="listitem" className={`stack-item${marks[i] ? ` mark-${marks[i]}` : ''}`}>
                {items[i]}{i === items.length - 1 && <span className="tag">← top</span>}
              </div>
            ) : (
              <div key={i} className="stack-item stack-empty" aria-hidden="true" style={{ opacity: 0.35, borderStyle: 'dashed' }}>&nbsp;</div>
            )
          ))}
        </div>
        <div className="small muted center">top = {items.length - 1}</div>
      </div>
      <div style={{ minWidth: 160 }}>
        {note && <p className="form-error" role="status">{note}</p>}
        <Chips label="Returned by pop (in order)" items={output} />
      </div>
    </div>
  );
}

// ── Balanced brackets: input tape + stack ───────────────────────────────────
export function BracketView({ state }) {
  const { chars, tapeMarks = {}, stack, result } = state;
  return (
    <div className="struct-row" style={{ flexDirection: 'column', alignItems: 'center' }}>
      <div>
        <div className="slot-label">Input</div>
        <div className="tape" role="list" aria-label="Input characters">
          {chars.length ? chars.map((c, i) => (
            <span key={i} role="listitem" className={`t${tapeMarks[i] ? ` mark-${tapeMarks[i]}` : ''}`} aria-label={`position ${i}: ${c}`}>{c === ' ' ? '␣' : c}</span>
          )) : <span className="muted small">(empty string)</span>}
        </div>
      </div>
      <div>
        <div className="slot-label">Stack of unmatched openers (bottom → top)</div>
        <div className="tape">
          {stack.length ? stack.map((s, i) => <span key={i} className={`t${i === stack.length - 1 ? ' mark-active' : ''}`}>{s.ch}</span>) : <span className="muted small">(empty)</span>}
        </div>
      </div>
      {result !== null && result !== undefined && (
        <p className={`result-line ${result ? 'o-good' : 'o-bad'}`} role="status">{result ? '✓ Balanced' : '✗ Not balanced'}</p>
      )}
    </div>
  );
}

// ── Queue (unbounded) ───────────────────────────────────────────────────────
export function QueueView({ state }) {
  const { items, marks = {}, output = [], note } = state;
  return (
    <div className="struct-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
      <div style={{ overflowX: 'auto' }}>
        <div className="queue-row" role="list" aria-label={`Queue front to rear: ${items.join(', ') || 'empty'}`}>
          <span className="small muted">front →</span>
          {items.length ? items.map((v, i) => (
            <div key={i} role="listitem" className={`q-cell${marks[i] ? ` mark-${marks[i]}` : ''}`}>
              <div className="box">{v}</div>
              <div className="ptrs">{i === 0 && <span className="ptr">front</span>}{i === items.length - 1 && <span className="ptr">rear</span>}</div>
            </div>
          )) : <span className="muted small">(empty)</span>}
          <span className="small muted">← rear</span>
        </div>
      </div>
      {note && <p className="form-error center" role="status">{note}</p>}
      <Chips label="Returned by dequeue (in order)" items={output} />
    </div>
  );
}

// ── Circular queue (fixed buffer) ───────────────────────────────────────────
export function CircularQueueView({ state }) {
  const { buffer, front, rear, size, capacity, marks = {}, output = [], note } = state;
  return (
    <div className="struct-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
      <div style={{ overflowX: 'auto' }}>
        <div className="queue-row" role="list" aria-label="Circular buffer">
          {buffer.map((v, i) => (
            <div key={i} role="listitem" className={`q-cell${v === null ? ' empty' : ''}${marks[i] ? ` mark-${marks[i]}` : ''}`}>
              <div className="box">{v === null ? '' : v}</div>
              <div className="idx">[{i}]</div>
              <div className="ptrs">
                {i === front && <span className="ptr">front</span>}
                {size > 0 && i === rear && <span className="ptr">rear</span>}
              </div>
            </div>
          ))}
          <span className="small muted" title="index wraps back to 0">↺</span>
        </div>
      </div>
      <p className="small center muted">size = {size} / {capacity} · next free index = (front + size) % {capacity} = {(front + size) % capacity}</p>
      {note && <p className="form-error center" role="status">{note}</p>}
      <Chips label="Returned by dequeue (in order)" items={output} />
    </div>
  );
}

// ── Linked list (SVG, arrows follow each node's real `next`) ────────────────
export function LinkedListView({ state }) {
  const { nodes, head, pointers = {}, marks = {}, note } = state;
  const W = 64;
  const H = 40;
  const GAP = 42;
  const X0 = 70;
  const Y = 50;
  const width = Math.max(320, X0 + nodes.length * (W + GAP) + 40);
  const pos = Object.fromEntries(nodes.map((n, i) => [n.id, X0 + i * (W + GAP)]));
  const ptrsAt = (id) => Object.entries(pointers).filter(([, p]) => p === id).map(([name]) => name);
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg className="svg-view" viewBox={`0 0 ${width} 140`} style={{ minWidth: width * 0.8 }} role="img"
        aria-label={`Linked list nodes: ${nodes.map((n) => n.val).join(', ') || 'none'}`}>
        <defs>
          <marker id="ll-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#64748b" />
          </marker>
        </defs>
        {head !== null && head !== undefined && pos[head] !== undefined && (
          <g>
            <text x={pos[head] - 58} y={Y + 4} className="ptr-label" style={{ fill: '#1d4ed8' }}>head</text>
            <line x1={pos[head] - 22} y1={Y} x2={pos[head] - 2} y2={Y} className="ll-arrow" markerEnd="url(#ll-arrow)" />
          </g>
        )}
        {nodes.map((n) => {
          const x = pos[n.id];
          if (n.next === null || n.next === undefined) {
            return <text key={`null-${n.id}`} x={x + W - 10} y={Y + 38} className="null-text">∅</text>;
          }
          const tx = pos[n.next];
          if (tx === undefined) return null;
          if (tx > x) {
            const adjacent = tx - x === W + GAP;
            return adjacent
              ? <line key={`e-${n.id}`} x1={x + W - 8} y1={Y} x2={tx - 2} y2={Y} className="ll-arrow" markerEnd="url(#ll-arrow)" />
              : <path key={`e-${n.id}`} d={`M${x + W - 8},${Y - H / 2} C${x + W},${Y - 55} ${tx},${Y - 55} ${tx + 10},${Y - H / 2 - 2}`} className="ll-arrow is-new" markerEnd="url(#ll-arrow)" />;
          }
          return <path key={`e-${n.id}`} d={`M${x + 6},${Y + H / 2} C${x},${Y + 40} ${tx + W},${Y + 40} ${tx + W - 4},${Y + H / 2 + 2}`} className="ll-arrow is-new" markerEnd="url(#ll-arrow)" />;
        })}
        {nodes.map((n) => {
          const x = pos[n.id];
          const ptrs = ptrsAt(n.id);
          return (
            <g key={n.id} className={`ll-node${marks[n.id] ? ` mark-${marks[n.id]}` : ''}`}>
              <rect x={x} y={Y - H / 2} width={W - 18} height={H} rx="6" />
              <rect x={x + W - 18} y={Y - H / 2} width={18} height={H} rx="4" style={{ fill: '#f8fafc' }} />
              <text x={x + (W - 18) / 2} y={Y + 5} textAnchor="middle">{n.val}</text>
              {ptrs.map((p, i) => (
                <g key={p} transform={`translate(${x + (W - 18) / 2},${Y + 46 + i * 17})`}>
                  <rect x={-p.length * 4 - 4} y={-11} width={p.length * 8 + 8} height={15} rx="3" className="ptr-bg" />
                  <text textAnchor="middle" className="ptr-label">{p}</text>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      {nodes.length === 0 && <p className="muted center">The list is empty (head = null).</p>}
      {note && <p className="view-note">{note}</p>}
    </div>
  );
}

// ── Binary search tree ──────────────────────────────────────────────────────
export function BstView({ state }) {
  const { root, marks = {}, subs = {}, lists = [], label = 'Binary search tree' } = state;
  const { nodes, edges } = layoutLinkedTree(root, marks, subs);
  return (
    <div className="heap-view">
      {root ? <TreeSvg nodes={nodes} edges={edges} label={label} /> : <p className="muted tree-empty">(empty tree)</p>}
      {lists.length > 0 && <div className="struct-row">{lists.map((l) => <Chips key={l.label} label={l.label} items={l.items} />)}</div>}
    </div>
  );
}

// ── Graph ───────────────────────────────────────────────────────────────────
export function GraphView({ state }) {
  // bipartite = number of left vertices (0 … bipartite−1 on the left, the rest on the right); labels replace vertex numbers.
  const { n, edges, marks = {}, treeEdges = [], active, sub = {}, lists = [], directed = false, bipartite, labels = {} } = state;
  const W = 520;
  const H = 300;
  const R = 22;
  const cx = W / 2;
  const cy = H / 2;
  const rad = Math.min(W, H) / 2 - 40;
  const column = (i, count, x) => ({ x, y: count <= 1 ? cy : 34 + ((H - 68) * i) / (count - 1) });
  const pos = Array.from({ length: n }, (_, i) => (bipartite !== undefined
    ? (i < bipartite ? column(i, bipartite, 150) : column(i - bipartite, n - bipartite, 370))
    : { x: cx + rad * Math.cos((2 * Math.PI * i) / n - Math.PI / 2), y: cy + rad * Math.sin((2 * Math.PI * i) / n - Math.PI / 2) }));
  const tree = new Set(treeEdges);
  // Undirected edges are keyed "small-large"; directed ones "from>to" (DSA batch 1).
  const key = (u, v) => (directed ? `${u}>${v}` : u < v ? `${u}-${v}` : `${v}-${u}`);
  const weighted = edges.some((e) => e.length > 2);
  return (
    <div className="heap-view">
      <svg className="svg-view" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W }} role="img"
        aria-label={`${directed ? 'Directed' : 'Undirected'}${weighted ? ' weighted' : ''} graph with ${n} nodes and ${edges.length} edges`}>
        {directed && (
          <defs>
            <marker id="graph-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="graph-arrow" />
            </marker>
          </defs>
        )}
        {edges.map(([u, v, w]) => {
          const k = key(u, v);
          const cls = `graph-edge${tree.has(k) ? ' is-tree' : ''}${active === k ? ' mark-compare' : ''}`;
          const dx = pos[v].x - pos[u].x;
          const dy = pos[v].y - pos[u].y;
          const len = Math.hypot(dx, dy) || 1;
          // Directed edges stop at the target circle so the arrow head is visible.
          const x2 = directed ? pos[v].x - (dx / len) * (R + 3) : pos[v].x;
          const y2 = directed ? pos[v].y - (dy / len) * (R + 3) : pos[v].y;
          const mx = (pos[u].x + pos[v].x) / 2 - (dy / len) * 10;
          const my = (pos[u].y + pos[v].y) / 2 + (dx / len) * 10;
          return (
            <g key={k}>
              <line x1={pos[u].x} y1={pos[u].y} x2={x2} y2={y2} className={cls} markerEnd={directed ? 'url(#graph-arrow)' : undefined}
                style={active === k ? { stroke: '#f59e0b', strokeWidth: 5 } : undefined} />
              {w !== undefined && <text x={mx} y={my} className="edge-weight" textAnchor="middle" dominantBaseline="central">{w}</text>}
            </g>
          );
        })}
        {pos.map((p, i) => (
          <g key={i} className={`graph-node${marks[i] ? ` mark-${marks[i]}` : ''}`} transform={`translate(${p.x},${p.y})`}>
            <circle r={R} />
            <text textAnchor="middle" dominantBaseline="central">{labels[i] ?? i}</text>
            {sub[i] !== undefined && <text className="node-sub" y={R + 13} textAnchor="middle">{sub[i]}</text>}
          </g>
        ))}
      </svg>
      <div className="struct-row">{lists.map((l) => <Chips key={l.label} label={l.label} items={l.items} />)}</div>
    </div>
  );
}

// ── General rooted tree / forest from a parent array (DSA advanced phase) ────
/** state = { parent: (number|-1)[], labels?: {[v]: text}, marks?, subs?, lists?, label? } */
export function TreeView({ state }) {
  const { parent, labels = {}, marks = {}, subs = {}, lists = [], label = 'Tree' } = state;
  const n = parent.length;
  const children = Array.from({ length: n }, () => []);
  parent.forEach((p, v) => { if (p !== -1 && p !== null && p !== v) children[p].push(v); });
  const roots = parent.map((p, v) => (p === -1 || p === null || p === v ? v : null)).filter((v) => v !== null);
  const width = (v) => Math.max(1, children[v].reduce((s, c) => s + width(c), 0));
  const total = Math.max(1, roots.reduce((s, r) => s + width(r), 0));
  const nodes = [];
  const edges = [];
  let slot = 0;
  const place = (v, depth) => {
    let fx;
    if (!children[v].length) { fx = (slot + 0.5) / total; slot += 1; } else {
      const xs = children[v].map((c) => { edges.push([v, c]); return place(c, depth + 1); });
      fx = (xs[0] + xs.at(-1)) / 2;
    }
    nodes.push({ id: v, label: labels[v] ?? v, depth, fx, mark: marks[v], sub: subs[v] });
    return fx;
  };
  for (const r of roots) place(r, 0);
  return (
    <div className="heap-view">
      <TreeSvg nodes={nodes} edges={edges} label={`${label}: ${n} nodes`} />
      {lists.length > 0 && <div className="struct-row">{lists.map((l) => <Chips key={l.label} label={l.label} items={l.items} />)}</div>}
    </div>
  );
}

// ── Union-find forest (DSA batch 3) ─────────────────────────────────────────
export function UnionFindView({ state }) {
  const { parent, rank, marks = {}, lists = [] } = state;
  const n = parent.length;
  const children = Array.from({ length: n }, () => []);
  parent.forEach((p, v) => { if (p !== v) children[p].push(v); });
  const roots = parent.map((p, v) => (p === v ? v : null)).filter((v) => v !== null);
  const width = (v) => Math.max(1, children[v].reduce((s, c) => s + width(c), 0));
  const total = roots.reduce((s, r) => s + width(r), 0);
  const nodes = [];
  const edges = [];
  let slot = 0;
  const place = (v, depth) => {
    let fx;
    if (!children[v].length) { fx = (slot + 0.5) / total; slot += 1; } else {
      const xs = children[v].map((c) => { edges.push([v, c]); return place(c, depth + 1); });
      fx = (xs[0] + xs.at(-1)) / 2;
    }
    nodes.push({ id: v, label: v, depth, fx, mark: marks[v], sub: parent[v] === v ? `root, rank ${rank[v]}` : undefined });
    return fx;
  };
  for (const r of roots) place(r, 0);
  return (
    <div className="heap-view">
      <TreeSvg nodes={nodes} edges={edges} label={`Union-find forest with ${roots.length} sets`} />
      <div className="struct-row">{lists.map((l) => <Chips key={l.label} label={l.label} items={l.items} />)}</div>
    </div>
  );
}

// ── Trie (DSA batch 2) ──────────────────────────────────────────────────────
function layoutTrie(root, marks) {
  const nodes = [];
  const edges = [];
  let leaf = 0;
  const leaves = (n) => { const kids = Object.keys(n.children); return kids.length ? kids.reduce((s, k) => s + leaves(n.children[k]), 0) : 1; };
  const total = Math.max(1, leaves(root));
  const visit = (n, depth) => {
    const kids = Object.keys(n.children).sort();
    let fx;
    if (!kids.length) { fx = (leaf + 0.5) / total; leaf += 1; } else {
      const xs = kids.map((k) => { edges.push([n.id || '·', n.children[k].id]); return visit(n.children[k], depth + 1); });
      fx = (xs[0] + xs.at(-1)) / 2;
    }
    nodes.push({ id: n.id || '·', label: n.id ? n.ch : '•', depth, fx, mark: marks[n.id] ?? (n.end ? 'end' : undefined), sub: n.end ? 'end' : undefined });
    return fx;
  };
  visit(root, 0);
  return { nodes, edges };
}

export function TrieView({ state }) {
  const { root, marks = {}, lists = [] } = state;
  const { nodes, edges } = layoutTrie(root, marks);
  return (
    <div className="heap-view trie-view">
      {nodes.length > 1 ? <TreeSvg nodes={nodes} edges={edges} label="Trie" /> : <p className="muted tree-empty">(empty trie: just the root)</p>}
      {lists.length > 0 && <div className="struct-row">{lists.map((l) => <Chips key={l.label} label={l.label} items={l.items} />)}</div>}
    </div>
  );
}

// ── Doubly linked list (DSA batch 2) ────────────────────────────────────────
export function DoublyListView({ state }) {
  const { nodes, pointers = {}, marks = {}, note } = state;
  const W = 60;
  const GAP = 46;
  const X0 = 60;
  const Y = 56;
  const width = Math.max(320, X0 + nodes.length * (W + GAP) + 40);
  const x = (i) => X0 + i * (W + GAP);
  const ptrsAt = (id) => Object.entries(pointers).filter(([, p]) => p === id).map(([name]) => name);
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg className="svg-view" viewBox={`0 0 ${width} 150`} style={{ minWidth: width * 0.8 }} role="img"
        aria-label={`Doubly linked list: ${nodes.length ? `null, ${nodes.map((n) => n.val).join(', ')}, null — linked both ways` : 'empty'}`}>
        <defs>
          <marker id="dl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#64748b" />
          </marker>
        </defs>
        {nodes.length > 0 && <text x={x(0) - 46} y={Y + 4} className="null-text">null</text>}
        {nodes.length > 0 && <text x={x(nodes.length - 1) + W + 8} y={Y + 4} className="null-text">null</text>}
        {nodes.slice(0, -1).map((n, i) => (
          <g key={`l-${n.id}`}>
            <line x1={x(i) + W} y1={Y - 8} x2={x(i + 1) - 2} y2={Y - 8} className="ll-arrow" markerEnd="url(#dl-arrow)" />
            <line x1={x(i + 1)} y1={Y + 8} x2={x(i) + W + 2} y2={Y + 8} className="ll-arrow dl-prev" markerEnd="url(#dl-arrow)" />
          </g>
        ))}
        {nodes.map((n, i) => (
          <g key={n.id} className={`ll-node${marks[n.id] ? ` mark-${marks[n.id]}` : ''}`}>
            <rect x={x(i)} y={Y - 20} width={W} height={40} rx="6" />
            <text x={x(i) + W / 2} y={Y + 5} textAnchor="middle">{n.val}</text>
            {ptrsAt(n.id).map((p, k) => (
              <g key={p} transform={`translate(${x(i) + W / 2},${Y + 42 + k * 17})`}>
                <rect x={-p.length * 4 - 4} y={-11} width={p.length * 8 + 8} height={15} rx="3" className="ptr-bg" />
                <text textAnchor="middle" className="ptr-label">{p}</text>
              </g>
            ))}
          </g>
        ))}
        <text x={8} y={16} className="view-caption-svg">top arrows: next · bottom arrows: prev</text>
      </svg>
      {nodes.length === 0 && <p className="muted center">The list is empty (head = tail = null).</p>}
      {note && <p className="view-note">{note}</p>}
    </div>
  );
}

// ── Interval timeline (DSA batch 1: activity selection) ─────────────────────
export function IntervalView({ state }) {
  const { items, marks = {}, lists = [] } = state;
  const maxEnd = Math.max(1, ...items.map((a) => a.end));
  const W = 520;
  const left = 48;
  const rowH = 26;
  const H = items.length * rowH + 30;
  const x = (v) => left + (v / maxEnd) * (W - left - 12);
  return (
    <div className="heap-view interval-view">
      <svg className="svg-view" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W }} role="img"
        aria-label={`${items.length} activities on a timeline from 0 to ${maxEnd}, sorted by finishing time`}>
        {items.map((a, i) => (
          <g key={a.id} transform={`translate(0, ${i * rowH + 4})`}>
            <text x={4} y={rowH / 2} dominantBaseline="central">{a.id}</text>
            <rect className={`bar${marks[a.id] ? ` mark-${marks[a.id]}` : ''}`} x={x(a.start)} y={3} width={Math.max(4, x(a.end) - x(a.start))} height={rowH - 8} rx={4} />
            <text x={x(a.start) + 4} y={rowH / 2} dominantBaseline="central">{a.start}–{a.end}</text>
          </g>
        ))}
        <line className="axis" x1={left} y1={H - 20} x2={W - 12} y2={H - 20} />
        {Array.from({ length: Math.min(maxEnd, 12) + 1 }, (_, k) => Math.round((k * maxEnd) / Math.min(maxEnd, 12))).map((v) => (
          <text key={v} x={x(v)} y={H - 6} textAnchor="middle">{v}</text>
        ))}
      </svg>
      <div className="struct-row">{lists.map((l) => <Chips key={l.label} label={l.label} items={l.items} />)}</div>
    </div>
  );
}

// ── DP table ────────────────────────────────────────────────────────────────
export function DPView({ state }) {
  const { table, rowLabels = [], colLabels = [], marks = {}, lists = [], caption } = state;
  return (
    <div className="heap-view">
      <div style={{ overflowX: 'auto' }}>
        <table className="dp-table">
          {caption && <caption className="view-caption">{caption}</caption>}
          <thead><tr><th scope="col" />{colLabels.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>
            {table.map((row, r) => (
              <tr key={r}>
                <th scope="row">{rowLabels[r]}</th>
                {row.map((v, c) => {
                  const m = marks[`${r},${c}`];
                  return <td key={c} className={m ? `mark-${m}` : undefined}>{v === null ? '' : v}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {lists?.length > 0 && <div className="struct-row">{lists.map((l) => <Chips key={l.label} label={l.label} items={l.items} />)}</div>}
    </div>
  );
}

// ── Hash table: chaining (bucket rows) or open addressing (slot row) ───────
export function HashTableView({ state }) {
  const { kind, m, size, marks = {}, note } = state;
  if (kind === 'chaining') {
    const { buckets, bucket } = state;
    return (
      <div className="struct-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <ol className="hash-buckets" aria-label={`Hash table with ${m} buckets`} start={0}>
          {buckets.map((chain, b) => (
            <li key={b} className={`hash-bucket${b === bucket ? ' is-active' : ''}`}>
              <span className="hash-index">[{b}]</span>
              <span className="hash-chain" aria-label={`bucket ${b}: ${chain.length ? chain.join(', ') : 'empty'}`}>
                {chain.length ? chain.map((k, i) => (
                  <span key={`${k}-${i}`} className="hash-node-wrap">
                    {i > 0 && <span className="hash-arrow" aria-hidden="true">→</span>}
                    <span className={`hash-node${marks[`${b},${i}`] ? ` mark-${marks[`${b},${i}`]}` : ''}`}>{k}</span>
                  </span>
                )) : <span className="muted small">empty</span>}
              </span>
            </li>
          ))}
        </ol>
        <p className="small center muted">n = {size} keys · m = {m} buckets · load factor α = {(size / m).toFixed(2)}</p>
        {note && <p className="form-error center" role="status">{note}</p>}
      </div>
    );
  }
  const { slots, slot } = state;
  return (
    <div className="struct-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
      <div style={{ overflowX: 'auto' }}>
        <div className="queue-row" role="list" aria-label={`Hash table with ${m} slots`}>
          {slots.map((v, i) => (
            <div key={i} role="listitem" className={`q-cell${v === null ? ' empty' : ''}${marks[i] ? ` mark-${marks[i]}` : ''}`} aria-label={`slot ${i}: ${v === null ? 'empty' : v === 'DEL' ? 'tombstone' : v}`}>
              <div className={`box${v === 'DEL' ? ' tombstone' : ''}`}>{v === null ? '' : v === 'DEL' ? '✝' : v}</div>
              <div className="idx">[{i}]</div>
              <div className="ptrs">{i === slot && <span className="ptr">probe</span>}</div>
            </div>
          ))}
        </div>
      </div>
      <p className="small center muted">n = {size} keys · m = {m} slots · load factor α = {(size / m).toFixed(2)} · ✝ = tombstone (deleted)</p>
      {note && <p className="form-error center" role="status">{note}</p>}
    </div>
  );
}

// ── Call stack (recursion): newest frame on top ─────────────────────────────
export function CallStackView({ state }) {
  const { frames, depthLimit, note, result } = state;
  const shown = [...frames].reverse();
  return (
    <div className="struct-row">
      <div>
        <div className="slot-label">Call stack (top = running call)</div>
        <ol className="call-stack" aria-label={`Call stack, top first: ${shown.map((f) => f.label).join(', ') || 'empty'}`}>
          {shown.length ? shown.map((f, i) => (
            <li key={`${f.label}-${frames.length - i}`} className={`call-frame is-${f.status}`}>
              <span className="mono">{f.label}</span>
              <span className="small muted">
                {f.status === 'active' && 'running'}
                {f.status === 'waiting' && `waiting for ${f.label.replace(/\((-?\d+)\)/, (_, k) => `(${Number(k) - 1})`)}`}
                {f.status === 'returning' && `returns ${f.result}`}
              </span>
            </li>
          )) : <li className="muted small">(empty)</li>}
        </ol>
        <div className="small muted center">depth {frames.length}{depthLimit ? ` · limit ${depthLimit}` : ''}</div>
      </div>
      <div style={{ minWidth: 160 }}>
        {note && <p className="form-error" role="status">{note}</p>}
        {result !== null && result !== undefined && <p className="big-score" role="status">Result: {result}</p>}
      </div>
    </div>
  );
}

// ── Backtracking (subset sum): decisions per element + solutions ────────────
export function BacktrackView({ state }) {
  const { array, decisions, index, sum, target, solutions, note } = state;
  const label = { in: 'in', out: 'out' };
  return (
    <div className="struct-row" style={{ flexDirection: 'column', alignItems: 'center' }}>
      <div className="queue-row" role="list" aria-label="Elements and the current choices">
        {array.map((v, i) => (
          <div key={i} role="listitem" className={`q-cell${decisions[i] === 'in' ? ' mark-found' : decisions[i] === 'out' ? ' mark-eliminated' : i === index ? ' mark-active' : ''}`} aria-label={`a[${i}] = ${v}: ${decisions[i] ? label[decisions[i]] : 'undecided'}`}>
            <div className="box">{v}</div>
            <div className="idx">[{i}]</div>
            <div className="ptrs"><span className="small">{decisions[i] ? label[decisions[i]] : i === index ? 'next' : ''}</span></div>
          </div>
        ))}
      </div>
      <p className="center"><strong>sum = {sum}</strong> · target = {target}</p>
      {note && <p className="form-error center" role="status">{note}</p>}
      <Chips label="Solutions found" items={solutions.map((s) => `[${s.join(', ')}]`)} />
    </div>
  );
}

// ── String tape with pointers, plus an optional character-count table ───────
export function StringView({ state }) {
  const { chars, marks = {}, pointers = {}, counts, result, label = 'String', second, note, arrays = [] } = state;
  const at = (i) => Object.entries(pointers).filter(([, p]) => p === i).map(([n]) => n);
  return (
    <div className="struct-row" style={{ flexDirection: 'column', alignItems: 'center' }}>
      <div>
        <div className="slot-label">{label}</div>
        <div className="tape" role="list" aria-label={`${label}: ${chars.join('')}`}>
          {chars.length ? chars.map((c, i) => (
            <span key={i} role="listitem" className={`t${marks[i] ? ` mark-${marks[i]}` : ''}`} aria-label={`position ${i}: ${c === ' ' ? 'space' : c}${at(i).length ? ` (${at(i).join(', ')})` : ''}`}>
              {c === ' ' ? '␣' : c}
              {at(i).length > 0 && <span className="tape-ptr">{at(i).join(',')}</span>}
            </span>
          )) : <span className="muted small">(empty string)</span>}
        </div>
      </div>
      {second && (
        <div>
          <div className="slot-label">{second.label}</div>
          <div className="tape" role="list" aria-label={`${second.label}: ${second.chars.join('')}`}>
            {Array.from({ length: second.offset ?? 0 }, (_, k) => <span key={`pad${k}`} className="t is-pad" aria-hidden="true" />)}
            {second.chars.length ? second.chars.map((c, i) => (
              <span key={i} role="listitem" className={`t${second.marks?.[i] ? ` mark-${second.marks[i]}` : ''}`} aria-label={`position ${i}: ${c === ' ' ? 'space' : c}`}>{c === ' ' ? '␣' : c}</span>
            )) : <span className="muted small">(empty string)</span>}
          </div>
        </div>
      )}
      {arrays.map((arr) => (
        <div key={arr.label}>
          <div className="slot-label">{arr.label}</div>
          <div className="tape" role="list" aria-label={`${arr.label}: ${arr.values.map((v) => v ?? 'not computed').join(', ')}`}>
            {Array.from({ length: arr.offset ?? 0 }, (_, k) => <span key={`pad${k}`} className="t is-pad" aria-hidden="true" />)}
            {arr.values.map((v, i) => <span key={i} role="listitem" className={`t${arr.marks?.[i] ? ` mark-${arr.marks[i]}` : ''}`}>{v ?? ''}</span>)}
          </div>
        </div>
      ))}
      {note && <p className="view-note">{note}</p>}
      {counts && (
        <div className="list-block">
          <div className="slot-label">Counts</div>
          <div className="list-chips" aria-label="Character counts">
            {Object.keys(counts).length ? Object.entries(counts).map(([ch, n]) => (
              <span key={ch} className={`chip${counts[ch] !== 0 && result === false ? ' mark-error' : ''}`}>'{ch}': {n}</span>
            )) : <span className="muted small">(none yet)</span>}
          </div>
        </div>
      )}
      {result !== null && result !== undefined && <p className={result ? 'center' : 'form-error center'} role="status"><strong>{result ? 'Yes' : 'No'}</strong></p>}
    </div>
  );
}
