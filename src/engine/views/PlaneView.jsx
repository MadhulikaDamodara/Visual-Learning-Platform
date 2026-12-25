/**
 * Coordinate plane (DSA advanced phase, geometry). y points up.
 * state = {
 *   points?: [{ x, y, label?, mark? }],
 *   segments?: [{ a: [x, y], b: [x, y], mark?, dashed? }],
 *   polygons?: [{ pts: [[x, y], …], mark? }],
 *   bounds?: [xmin, xmax, ymin, ymax], note?, lists?
 * }
 */
export default function PlaneView({ state }) {
  const { points = [], segments = [], polygons = [], note, lists = [] } = state;
  const xs = [...points.map((p) => p.x), ...segments.flatMap((s) => [s.a[0], s.b[0]]), ...polygons.flatMap((p) => p.pts.map((q) => q[0]))];
  const ys = [...points.map((p) => p.y), ...segments.flatMap((s) => [s.a[1], s.b[1]]), ...polygons.flatMap((p) => p.pts.map((q) => q[1]))];
  const [x0, x1, y0, y1] = state.bounds ?? [Math.min(0, ...xs) - 1, Math.max(1, ...xs) + 1, Math.min(0, ...ys) - 1, Math.max(1, ...ys) + 1];
  const W = 520; const H = 340; const pad = 26;
  const sx = (x) => pad + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * pad);
  const sy = (y) => H - pad - ((y - y0) / (y1 - y0 || 1)) * (H - 2 * pad);
  const step = Math.max(1, Math.ceil((x1 - x0) / 12));
  const ticks = [];
  for (let t = Math.ceil(x0); t <= x1; t += step) ticks.push(['x', t]);
  for (let t = Math.ceil(y0); t <= y1; t += Math.max(1, Math.ceil((y1 - y0) / 10))) ticks.push(['y', t]);
  return (
    <div className="heap-view plane-view">
      <svg className="svg-view" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W }} role="img" aria-label={`Plane with ${points.length} points${segments.length ? `, ${segments.length} segments` : ''}${polygons.length ? `, ${polygons.length} polygon(s)` : ''}: ${points.map((p) => `${p.label ?? ''}(${p.x}, ${p.y})`).join(', ')}`}>
        {ticks.map(([axis, t]) => (axis === 'x'
          ? <line key={`gx${t}`} x1={sx(t)} y1={pad / 2} x2={sx(t)} y2={H - pad} className="plane-grid" />
          : <line key={`gy${t}`} x1={pad} y1={sy(t)} x2={W - pad / 2} y2={sy(t)} className="plane-grid" />))}
        {x0 <= 0 && x1 >= 0 && <line x1={sx(0)} y1={pad / 2} x2={sx(0)} y2={H - pad} className="plane-axis" />}
        {y0 <= 0 && y1 >= 0 && <line x1={pad} y1={sy(0)} x2={W - pad / 2} y2={sy(0)} className="plane-axis" />}
        {ticks.filter(([a]) => a === 'x').map(([, t]) => <text key={`tx${t}`} x={sx(t)} y={H - 8} className="plane-tick" textAnchor="middle">{t}</text>)}
        {ticks.filter(([a]) => a === 'y').map(([, t]) => <text key={`ty${t}`} x={10} y={sy(t)} className="plane-tick" dominantBaseline="central">{t}</text>)}
        {polygons.map((p, k) => <polygon key={`pg${k}`} points={p.pts.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ')} className={`plane-poly${p.mark ? ` mark-${p.mark}` : ''}`} />)}
        {segments.map((s, k) => <line key={`sg${k}`} x1={sx(s.a[0])} y1={sy(s.a[1])} x2={sx(s.b[0])} y2={sy(s.b[1])} className={`plane-seg${s.mark ? ` mark-${s.mark}` : ''}${s.dashed ? ' is-dashed' : ''}`} />)}
        {points.map((p, k) => (
          <g key={`pt${k}`} className={`plane-pt${p.mark ? ` mark-${p.mark}` : ''}`} transform={`translate(${sx(p.x)},${sy(p.y)})`}>
            <circle r="6" />
            {p.label !== undefined && <text x="9" y="-9" className="plane-label">{p.label}</text>}
          </g>
        ))}
      </svg>
      {lists.length > 0 && <div className="struct-row">{lists.map((l) => <div key={l.label} className="list-block"><div className="slot-label">{l.label}</div><div className="list-chips">{l.items.map((x, i) => <span key={i} className="chip">{x}</span>)}</div></div>)}</div>}
      {note && <p className="view-note">{note}</p>}
    </div>
  );
}
