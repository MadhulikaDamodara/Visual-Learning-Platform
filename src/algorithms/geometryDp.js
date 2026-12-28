import { createTrace } from '../engine/trace';

/* Advanced DP and computational geometry (DSA advanced phase, milestone C). Integer coordinates, exact arithmetic. */
export const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
const fmtD = (sq) => `squared distance ${sq}`;
const P = (p) => `(${p[0]}, ${p[1]})`;

// ── Closest pair (divide and conquer) ───────────────────────────────────────
export function traceClosestPair(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const t = createTrace({ 'distance computations': 0 });
  let best = Infinity; let bestPair = null;
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  const bounds = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
  const st = (range = null, marks = {}, line = null, band = null) => ({
    bounds,
    points: pts.map((p, i) => ({ x: p[0], y: p[1], label: i, mark: marks[i] ?? (bestPair && (bestPair[0] === i || bestPair[1] === i) ? 'found' : range && i >= range[0] && i <= range[1] ? 'active' : undefined) })),
    segments: [...(line === null ? [] : [{ a: [line, bounds[2]], b: [line, bounds[3]], mark: 'compare', dashed: true }]), ...(band === null ? [] : [{ a: [line - band, bounds[2]], b: [line - band, bounds[3]], dashed: true }, { a: [line + band, bounds[2]], b: [line + band, bounds[3]], dashed: true }]), ...(bestPair ? [{ a: pts[bestPair[0]], b: pts[bestPair[1]], mark: 'found' }] : [])],
    note: bestPair ? `best so far: points ${bestPair[0]} and ${bestPair[1]}, ${fmtD(best)} (distance ${Math.sqrt(best).toFixed(2)})` : 'no pair compared yet',
  });
  t.step({ line: 'sort', message: `Sort the ${pts.length} points by x (labels 0 … ${pts.length - 1} follow this order).`, vars: {}, state: st() });
  const consider = (i, j) => { t.count('distance computations'); const dd = d2(pts[i], pts[j]); if (dd < best) { best = dd; bestPair = [Math.min(i, j), Math.max(i, j)]; return true; } return false; };
  const rec = (lo, hi) => {
    if (hi - lo + 1 <= 3) {
      for (let i = lo; i <= hi; i++) for (let j = i + 1; j <= hi; j++) consider(i, j);
      t.step({ line: 'base', message: `Points ${lo}…${hi}: at most 3 points, compare every pair. Best so far ${bestPair[0]}–${bestPair[1]} at ${fmtD(best)}.`, vars: { lo, hi, best }, state: st([lo, hi]) });
      return;
    }
    const mid = (lo + hi) >> 1; const midX = pts[mid][0];
    t.step({ line: 'split', message: `Points ${lo}…${hi}: split at x = ${midX} into ${lo}…${mid} and ${mid + 1}…${hi}; solve both halves recursively.`, vars: { lo, hi, mid }, state: st([lo, hi], {}, midX) });
    rec(lo, mid); rec(mid + 1, hi);
    const d = Math.sqrt(best); const before = best;
    const strip = []; for (let i = lo; i <= hi; i++) if (Math.abs(pts[i][0] - midX) < d) strip.push(i);
    strip.sort((a, b) => pts[a][1] - pts[b][1]);
    let improved = false;
    for (let a = 0; a < strip.length; a++) for (let b = a + 1; b < strip.length && pts[strip[b]][1] - pts[strip[a]][1] < d; b++) if (consider(strip[a], strip[b])) improved = true;
    t.step({ line: 'strip', message: `Merge ${lo}…${hi}: only points within ${d.toFixed(2)} of x = ${midX} can beat the best: strip [${strip.join(', ')}], compared by y. ${improved ? `New best: ${bestPair[0]}–${bestPair[1]} at ${fmtD(best)}.` : 'No improvement.'}`, vars: { lo, hi, mid, midX, strip: [...strip], improved, before, sorted: pts }, state: st([lo, hi], Object.fromEntries(strip.map((i) => [i, 'compare'])), midX, d) });
  };
  rec(0, pts.length - 1);
  t.step({ line: 'done', message: `Closest pair: points ${bestPair[0]} ${P(pts[bestPair[0]])} and ${bestPair[1]} ${P(pts[bestPair[1]])}, ${fmtD(best)} (distance ${Math.sqrt(best).toFixed(2)}), after ${t.counters['distance computations']} distance computations (brute force needs ${(pts.length * (pts.length - 1)) / 2}).`, vars: { d2: best, pair: bestPair.map((i) => pts[i]) }, state: st() });
  return t.steps;
}

// ── Digit DP: count x in [0, N] with digit sum S ────────────────────────────
export function traceDigitDp(N, S) {
  const digits = String(N).split('').map(Number);
  const L = digits.length;
  const f = Array.from({ length: L + 1 }, () => Array(S + 1).fill(0));
  f[0][0] = 1;
  const t = createTrace({ 'table cells': 0 });
  const st = (marks = {}, extra) => ({ table: f.map((row) => [...row]), rowLabels: f.map((_, i) => `${i} free digit${i === 1 ? '' : 's'}`), colLabels: Array.from({ length: S + 1 }, (_, s) => `sum ${s}`), marks, caption: 'f[i][s] = how many strings of i digits (0–9) have digit sum s', lists: extra });
  t.step({ line: 'init', message: `Count the numbers x with 0 ≤ x ≤ ${N} whose digits sum to ${S}. First tabulate f[i][s]: f[0][0] = 1 (the empty string).`, vars: {}, state: st({ '0,0': 'found' }) });
  for (let i = 1; i <= L; i++) {
    for (let s = 0; s <= S; s++) { for (let d = 0; d <= 9 && d <= s; d++) f[i][s] += f[i - 1][s - d]; t.count('table cells'); }
    t.step({ line: 'table', message: `Row ${i}: f[${i}][s] = Σ over the first digit d = 0…9 of f[${i - 1}][s − d].`, vars: { i }, state: st(Object.fromEntries(f[i].map((_, s) => [`${i},${s}`, 'active']))) });
  }
  let count = 0; let prefix = 0; let tightOk = true;
  for (let p = 0; p < L; p++) {
    const rem = L - p - 1; const added = [];
    for (let d = 0; d < digits[p]; d++) if (prefix + d <= S) { count += f[rem][S - prefix - d]; added.push(f[rem][S - prefix - d]); }
    t.step({ line: 'tight', message: `Digit ${p + 1} of ${N} is ${digits[p]} (prefix sum ${prefix}). A smaller digit d < ${digits[p]} here leaves ${rem} free position${rem === 1 ? '' : 's'}: add f[${rem}][${S} − ${prefix} − d] = [${added.join(', ')}] → count ${count}.`, vars: { p, count, prefix, rem, digit: digits[p], S, N }, state: st(Object.fromEntries(Array.from({ length: digits[p] }, (_, d) => [`${rem},${S - prefix - d}`, prefix + d <= S ? 'found' : undefined]).filter(([, m]) => m))) });
    prefix += digits[p];
    if (prefix > S) { tightOk = false; t.step({ line: 'over', message: `Keeping digit ${digits[p]} makes the prefix sum ${prefix} > ${S}: numbers that continue to follow ${N} can no longer qualify. Stop.`, vars: { count }, state: st() }); break; }
  }
  if (tightOk && prefix === S) count += 1;
  t.step({ line: 'done', message: `${tightOk && prefix === S ? `${N} itself has digit sum ${S}, so add 1. ` : ''}There are ${count} numbers between 0 and ${N} with digit sum ${S}.`, vars: { count }, state: st() });
  return t.steps;
}

// ── Convex hull trick (minimum of lines, sorted slopes and queries) ─────────
export function traceCht(lines, queries) {
  const L = lines.map((l, i) => Object.assign([...l], { id: i })).sort((a, b) => b[0] - a[0] || a[1] - b[1]).filter((l, i, arr) => i === 0 || l[0] !== arr[i - 1][0]);
  const qs = [...queries].sort((a, b) => a - b);
  const val = (l, x) => l[0] * x + l[1];
  const bad = (l1, l2, l3) => (l3[1] - l1[1]) * (l1[0] - l2[0]) <= (l2[1] - l1[1]) * (l1[0] - l3[0]);
  const hull = []; const answers = [];
  const t = createTrace({ 'line operations': 0 });
  const xmin = Math.min(...qs, 0) - 1; const xmax = Math.max(...qs, 1) + 1;
  const eq = (l) => `y = ${l[0]}x ${l[1] < 0 ? '−' : '+'} ${Math.abs(l[1])}`;
  const name = (l) => `line ${l.id}`;
  const st = (hl = [], qx = null) => {
    const ys = L.flatMap((l) => [val(l, xmin), val(l, xmax)]);
    return { bounds: [xmin, xmax, Math.min(...ys, 0) - 1, Math.max(...ys, 0) + 1], segments: [...L.map((l) => ({ a: [xmin, val(l, xmin)], b: [xmax, val(l, xmax)], mark: hull.includes(l) ? (hl.includes(l) ? 'found' : 'active') : undefined, dashed: !hull.includes(l) })), ...(qx === null ? [] : [{ a: [qx, Math.min(...ys)], b: [qx, Math.max(...ys)], mark: 'compare', dashed: true }])], points: answers.map(([x, y]) => ({ x, y, mark: 'found' })), lists: [{ label: 'hull (deque, front → back)', items: hull.map((l) => `${name(l)}: ${eq(l)}`) }] };
  };
  t.step({ line: 'sort', message: `Sort the lines by decreasing slope: ${L.map((l) => `${name(l)} (${eq(l)})`).join(', ')}. The lower envelope (minimum over all lines) will be kept in a deque.`, vars: {}, state: st() });
  for (const l of L) {
    const popped = [];
    while (hull.length >= 2 && bad(hull.at(-2), hull.at(-1), l)) { popped.push(hull.pop()); t.count('line operations'); }
    hull.push(l); t.count('line operations');
    t.step({ line: 'add', message: `Add ${name(l)} (${eq(l)}) at the back after removing lines [${popped.map((x) => x.id).join(', ')}], which can never be the minimum any more.`, vars: { popped: popped.length, hull: hull.length }, state: st([l]) });
  }
  let ptr = 0;
  for (const x of qs) {
    let moved = 0; const from = ptr;
    while (ptr + 1 < hull.length && val(hull[ptr + 1], x) <= val(hull[ptr], x)) { ptr++; moved++; t.count('line operations'); }
    answers.push([x, val(hull[ptr], x)]);
    t.step({ line: 'query', message: `Query x = ${x}: the pointer moves ${moved} forward; the minimum is ${name(hull[ptr])} → ${val(hull[ptr], x)}.`, vars: { x, min: val(hull[ptr], x), moved, stay: { m: hull[from][0], c: hull[from][1], id: hull[from].id }, all: L.map((l) => ({ m: l[0], c: l[1], id: l.id })) }, state: st([hull[ptr]], x) });
  }
  t.step({ line: 'done', message: `Minima: ${answers.map(([x, y]) => `x=${x} → ${y}`).join(', ')}. Every line was added and removed at most once: O(n + q) after sorting.`, vars: { minima: answers.map(([, y]) => y) }, state: st() });
  return t.steps;
}

// ── Segment intersection ────────────────────────────────────────────────────
const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const onSeg = (p, q, r) => Math.min(p[0], r[0]) <= q[0] && q[0] <= Math.max(p[0], r[0]) && Math.min(p[1], r[1]) <= q[1] && q[1] <= Math.max(p[1], r[1]);
export function classifySegments(p1, p2, p3, p4) {
  const o = [cross(p1, p2, p3), cross(p1, p2, p4), cross(p3, p4, p1), cross(p3, p4, p2)];
  if (sgn(o[0]) * sgn(o[1]) < 0 && sgn(o[2]) * sgn(o[3]) < 0) return { o, result: 'cross' };
  const touch = [[o[0], p1, p3, p2], [o[1], p1, p4, p2], [o[2], p3, p1, p4], [o[3], p3, p2, p4]].some(([v, a, q, b]) => v === 0 && onSeg(a, q, b));
  if (!touch) return { o, result: 'none' };
  return { o, result: o.every((v) => v === 0) ? 'overlap' : 'touch' };
}
export const VERDICT = { cross: 'they cross', touch: 'they touch at an endpoint', overlap: 'they overlap (collinear)', none: 'no intersection' };
export function traceSegIntersect(segments) {
  const t = createTrace({ 'orientation tests': 0 });
  const found = [];
  const st = (pair = null, pt = null) => ({
    points: [...segments.flatMap(([a, b], i) => [{ x: a[0], y: a[1], label: i }, { x: b[0], y: b[1] }]), ...(pt ? [{ x: pt[0], y: pt[1], mark: 'found', label: '×' }] : [])],
    segments: segments.map(([a, b], i) => ({ a, b, mark: pair && pair[0] === i ? 'active' : pair && pair[1] === i ? 'compare' : found.some(([x, y]) => x === i || y === i) ? 'found' : undefined })),
    lists: [{ label: 'intersecting pairs', items: found.map(([a, b]) => `${a}–${b}`) }],
  });
  t.step({ line: 'init', message: `${segments.length} segments. Test every pair with four orientation tests (signs of cross products).`, vars: {}, state: st() });
  for (let i = 0; i < segments.length; i++) for (let j = i + 1; j < segments.length; j++) {
    const [p1, p2] = segments[i]; const [p3, p4] = segments[j];
    const { o, result } = classifySegments(p1, p2, p3, p4);
    t.count('orientation tests', 4);
    let pt = null;
    if (result === 'cross') { const den = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]); const tn = (p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0]); pt = [p1[0] + (tn / den) * (p2[0] - p1[0]), p1[1] + (tn / den) * (p2[1] - p1[1])]; }
    if (result !== 'none') found.push([i, j]);
    t.step({ line: result === 'cross' ? 'general' : 'special', message: `Segments ${i} and ${j}: cross products [${o.join(', ')}] → ${VERDICT[result]}.`, vars: { i, j, o, result, count: found.length }, state: st([i, j], pt) });
  }
  t.step({ line: 'done', message: `${found.length} intersecting pair${found.length === 1 ? '' : 's'}: [${found.map(([a, b]) => `${a}–${b}`).join(', ')}]. ${segments.length} segments need ${(segments.length * (segments.length - 1)) / 2} pair tests; a sweep line does better when few pairs meet.`, vars: { count: found.length, pairs: found.map((x) => [...x]) }, state: st() });
  return t.steps;
}

// ── Polygon area (shoelace) ─────────────────────────────────────────────────
export function traceShoelace(pts) {
  const n = pts.length;
  const t = createTrace({ 'cross products': 0 });
  let sum = 0;
  const st = (k = null) => ({ polygons: [{ pts, mark: 'active' }], points: pts.map((p, i) => ({ x: p[0], y: p[1], label: i, mark: k !== null && (i === k || i === (k + 1) % n) ? 'found' : undefined })), segments: k === null ? [] : [{ a: [0, 0], b: pts[k], dashed: true }, { a: [0, 0], b: pts[(k + 1) % n], dashed: true }], note: `running sum ${sum} (twice the signed area so far)` });
  t.step({ line: 'init', message: `Twice the signed area = Σ (x_i · y_{i+1} − x_{i+1} · y_i) over the edges, wrapping around from the last vertex to the first.`, vars: {}, state: st() });
  for (let k = 0; k < n; k++) {
    const a = pts[k]; const b = pts[(k + 1) % n];
    const c = a[0] * b[1] - b[0] * a[1];
    sum += c; t.count('cross products');
    t.step({ line: 'edge', message: `Edge ${k}→${(k + 1) % n}: ${a[0]}·${b[1]} − ${b[0]}·${a[1]} = ${c}. Running sum ${sum}.`, vars: { k, c, sum }, state: st(k) });
  }
  const area = Math.abs(sum) / 2;
  t.step({ line: 'done', message: `Area = |${sum}| / 2 = ${area}. The sum is ${sum > 0 ? 'positive: the vertices are listed counter-clockwise' : sum < 0 ? 'negative: the vertices are listed clockwise' : 'zero: the polygon is degenerate'}.`, vars: { area, twice: sum }, state: st() });
  return t.steps;
}

// ── Convex hull (Andrew's monotone chain) ───────────────────────────────────
export function traceConvexHull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter((p, i, arr) => i === 0 || p[0] !== arr[i - 1][0] || p[1] !== arr[i - 1][1]);
  const t = createTrace({ 'cross products': 0 });
  let chain = []; let lower = [];
  const st = (marks = {}, part = 'lower') => ({ points: pts.map((p, i) => ({ x: p[0], y: p[1], label: i, mark: marks[i] ?? (chain.includes(i) || lower.includes(i) ? 'found' : undefined) })), segments: [...lower.slice(1).map((v, k) => ({ a: pts[lower[k]], b: pts[v], mark: 'found' })), ...chain.slice(1).map((v, k) => ({ a: pts[chain[k]], b: pts[v], mark: part === 'lower' ? 'found' : 'active' }))] });
  t.step({ line: 'sort', message: `Sort the points by x, then y (labels follow this order). Build the lower hull left to right, then the upper hull right to left.`, vars: {}, state: st() });
  const build = (order, part) => {
    chain = [];
    for (const i of order) {
      let turn = null;
      while (chain.length >= 2) {
        const c = cross(pts[chain.at(-2)], pts[chain.at(-1)], pts[i]); t.count('cross products');
        if (c > 0) { turn = [chain.at(-2), chain.at(-1), c]; break; }
        const gone = chain.pop();
        t.step({ line: 'pop', message: `${part}: ${chain.at(-1)} → ${gone} → ${i} turns ${c === 0 ? 'straight (collinear)' : 'clockwise'} (cross ${c} ≤ 0): ${gone} cannot be on the hull. Pop it.`, vars: { gone, i, c }, state: st({ [gone]: 'compare', [i]: 'active' }, part) });
      }
      chain.push(i);
      t.step({ line: 'push', message: `${part}: push ${i} ${P(pts[i])}.`, vars: { i, part, turn }, state: st({ [i]: 'active' }, part) });
    }
    return chain;
  };
  if (pts.length <= 2) { t.step({ line: 'done', message: `With ${pts.length} distinct point(s) the hull is just ${pts.map(P).join(', ')}.`, vars: { hull: pts }, state: st() }); return t.steps; }
  lower = build(pts.map((_, i) => i), 'lower');
  const lowerFinal = [...lower];
  lower = lowerFinal;
  const upper = build(pts.map((_, i) => i).reverse(), 'upper');
  const hull = [...lowerFinal.slice(0, -1), ...upper.slice(0, -1)];
  chain = []; lower = [...hull, hull[0]];
  t.step({ line: 'done', message: `Hull (counter-clockwise): ${hull.map((i) => P(pts[i])).join(' → ')} — ${hull.length} vertices.`, vars: { hull: hull.map((i) => pts[i]) }, state: st() });
  return t.steps;
}

// ── Sweep line: horizontal–vertical segment intersections ───────────────────
export function traceSweep(segments) {
  const H = segments.filter(([a, b]) => a[1] === b[1]).map(([a, b]) => ({ x1: Math.min(a[0], b[0]), x2: Math.max(a[0], b[0]), y: a[1] }));
  const V = segments.filter(([a, b]) => a[0] === b[0] && a[1] !== b[1]).map(([a, b]) => ({ x: a[0], y1: Math.min(a[1], b[1]), y2: Math.max(a[1], b[1]) }));
  const events = [...H.map((h) => ({ x: h.x1, type: 0, h })), ...V.map((v) => ({ x: v.x, type: 1, v })), ...H.map((h) => ({ x: h.x2, type: 2, h }))].sort((a, b) => a.x - b.x || a.type - b.type);
  const active = []; let count = 0; let sweepX = null;
  const t = createTrace({ events: 0, 'active checks': 0 });
  const xs = segments.flatMap(([a, b]) => [a[0], b[0]]); const ys = segments.flatMap(([a, b]) => [a[1], b[1]]);
  const bounds = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
  const st = (hl = null) => ({ bounds, segments: [...H.map((h) => ({ a: [h.x1, h.y], b: [h.x2, h.y], mark: hl === h ? 'found' : active.includes(h) ? 'active' : undefined })), ...V.map((v) => ({ a: [v.x, v.y1], b: [v.x, v.y2], mark: hl === v ? 'found' : undefined })), ...(sweepX === null ? [] : [{ a: [sweepX, bounds[2]], b: [sweepX, bounds[3]], mark: 'compare', dashed: true }])], lists: [{ label: 'active horizontal y-values', items: active.map((h) => String(h.y)).sort((a, b) => a - b) }, { label: 'intersections', items: [String(count)] }] });
  t.step({ line: 'init', message: `${H.length} horizontal and ${V.length} vertical segment(s). Sweep a vertical line from left to right through the events: horizontal starts, verticals, horizontal ends (in that order at equal x).`, vars: {}, state: st() });
  for (const e of events) {
    sweepX = e.x; t.count('events');
    if (e.type === 0) { active.push(e.h); t.step({ line: 'start', message: `x = ${e.x}: a horizontal segment at y = ${e.h.y} starts — add y = ${e.h.y} to the active set.`, vars: { x: e.x }, state: st(e.h) }); }
    else if (e.type === 2) { active.splice(active.indexOf(e.h), 1); t.step({ line: 'end', message: `x = ${e.x}: the horizontal segment at y = ${e.h.y} ends — remove it.`, vars: { x: e.x }, state: st(e.h) }); }
    else {
      const hits = active.filter((h) => h.y >= e.v.y1 && h.y <= e.v.y2);
      t.count('active checks', active.length);
      count += hits.length;
      t.step({ line: 'vertical', message: `x = ${e.x}: vertical segment from y = ${e.v.y1} to ${e.v.y2}; active horizontals inside that range: [${hits.map((h) => h.y).sort((a, b) => a - b).join(', ')}] → total ${count}.`, vars: { x: e.x, hits: hits.length, count, y1: e.v.y1, y2: e.v.y2, active: active.map((h) => h.y), before: count - hits.length }, state: st(e.v) });
    }
  }
  sweepX = null;
  t.step({ line: 'done', message: `${count} intersection${count === 1 ? '' : 's'} in total. With a balanced tree for the active set this is O((n + k) log n).`, vars: { count }, state: st() });
  return t.steps;
}
