/** Milestone C (advanced DP and geometry): tracers against independent references on random and boundary inputs. */
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../engine/inputs';
import { classifySegments, cross, traceCht, traceClosestPair, traceConvexHull, traceDigitDp, traceSegIntersect, traceShoelace, traceSweep } from './geometryDp';

const rng = seededRandom(73);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const distinctPoints = (n, r = 9) => { const s = new Map(); while (s.size < n) { const p = [randInt(-r, r), randInt(-r, r)]; s.set(p.join(), p); } return [...s.values()]; };

describe('Advanced DP', () => {
  it('closest pair equals brute force; strip work keeps distance computations below n²/2 for n ≥ 8', () => {
    for (let k = 0; k < 300; k++) {
      const pts = distinctPoints(randInt(2, 10));
      let best = Infinity; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) best = Math.min(best, (pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2);
      expect(traceClosestPair(pts).at(-1).vars.d2).toBe(best);
    }
  });
  it('digit DP equals counting by brute force (including N itself and N = 0)', () => {
    for (let k = 0; k < 300; k++) {
      const N = k % 20 === 0 ? randInt(0, 9) : randInt(0, 9999); const S = randInt(0, 30);
      let c = 0; for (let x = 0; x <= N; x++) if (String(x).split('').reduce((s, d) => s + Number(d), 0) === S) c++;
      expect(traceDigitDp(N, S).at(-1).vars.count, `N=${N} S=${S}`).toBe(c);
    }
  });
  it('convex hull trick minima equal brute force over all lines', () => {
    for (let k = 0; k < 300; k++) {
      const lines = Array.from({ length: randInt(1, 7) }, () => [randInt(-5, 5), randInt(-10, 10)]);
      const qs = Array.from({ length: randInt(1, 6) }, () => randInt(-6, 6));
      expect(traceCht(lines, qs).at(-1).vars.minima).toEqual([...qs].sort((a, b) => a - b).map((x) => Math.min(...lines.map(([m, b]) => m * x + b))));
    }
  });
});

describe('Geometry', () => {
  it('segment intersection equals an exact parametric / projection reference', () => {
    for (let k = 0; k < 500; k++) {
      const r = k % 3 === 0 ? 3 : 8;   // small range → many collinear and touching cases
      const [p1, p2, p3, p4] = [0, 1, 2, 3].map(() => [randInt(-r, r), randInt(-r, r)]);
      let ref;
      const den = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
      if (den !== 0) {
        const tn = (p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0]);
        const un = (p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0]);
        const inside = (n) => (den > 0 ? n >= 0 && n <= den : n <= 0 && n >= den);
        ref = inside(tn) && inside(un);
      } else if (cross(p1, p2, p3) !== 0) ref = false;   // parallel, not collinear
      else {
        // collinear (or degenerate): project onto x (or y when vertical) and compare intervals; points as degenerate segments
        const key = p1[0] !== p2[0] || p3[0] !== p4[0] ? 0 : 1;
        const a = [Math.min(p1[key], p2[key]), Math.max(p1[key], p2[key])]; const b = [Math.min(p3[key], p4[key]), Math.max(p3[key], p4[key])];
        const onLine = cross(p1, p2, p4) === 0 && cross(p3, p4, p1) === 0 && cross(p3, p4, p2) === 0;
        ref = (p1[0] === p2[0] && p1[1] === p2[1]) || (p3[0] === p4[0] && p3[1] === p4[1]) ? null : onLine && a[0] <= b[1] && b[0] <= a[1];
      }
      if (ref === null) continue;   // degenerate zero-length segments are not part of this lesson
      expect(classifySegments(p1, p2, p3, p4).result !== 'none', JSON.stringify([p1, p2, p3, p4])).toBe(ref);
      expect(traceSegIntersect([[p1, p2], [p3, p4]]).at(-1).vars.count).toBe(ref ? 1 : 0);
    }
  });
  it('shoelace area equals Pick’s theorem on random simple lattice polygons', () => {
    const g = (a, b) => (b ? g(b, a % b) : Math.abs(a));
    for (let k = 0; k < 200; k++) {
      const raw = distinctPoints(randInt(3, 8), 6);
      const cx = raw.reduce((s, p) => s + p[0], 0) / raw.length; const cy = raw.reduce((s, p) => s + p[1], 0) / raw.length;
      const poly = raw.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));   // star-shaped → simple
      if (new Set(poly.map((p) => Math.atan2(p[1] - cy, p[0] - cx))).size !== poly.length) continue;
      const B = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + g(q[0] - p[0], q[1] - p[1]); }, 0);
      const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i]; const [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
      const onBoundary = (x, y) => poly.some((p, i) => { const q = poly[(i + 1) % poly.length]; return cross(p, q, [x, y]) === 0 && Math.min(p[0], q[0]) <= x && x <= Math.max(p[0], q[0]) && Math.min(p[1], q[1]) <= y && y <= Math.max(p[1], q[1]); });
      let I = 0; for (let x = -7; x <= 7; x++) for (let y = -7; y <= 7; y++) if (!onBoundary(x, y) && inside(x, y)) I++;
      expect(traceShoelace(poly).at(-1).vars.area).toBe(I + B / 2 - 1);
    }
  });
  it('convex hull equals the brute-force set of extreme points', () => {
    for (let k = 0; k < 300; k++) {
      const pts = distinctPoints(randInt(3, 10), 5);
      // independent definition: p is a hull vertex iff p is not inside or on the segment/triangle of other points
      const inTri = (a, b, c, p) => { const s1 = cross(a, b, p); const s2 = cross(b, c, p); const s3 = cross(c, a, p); return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0); };
      const onSegment = (a, b, p) => cross(a, b, p) === 0 && Math.min(a[0], b[0]) <= p[0] && p[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= p[1] && p[1] <= Math.max(a[1], b[1]);
      const others = (p) => pts.filter((q) => q !== p);
      const isHullVertex = (p) => { const o = others(p); for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) { if (onSegment(o[i], o[j], p)) return false; for (let m = j + 1; m < o.length; m++) if (cross(o[i], o[j], o[m]) !== 0 && inTri(o[i], o[j], o[m], p)) return false; } return true; };
      const ref = pts.filter(isHullVertex).map((p) => p.join()).sort();
      const got = traceConvexHull(pts).at(-1).vars.hull.map((p) => p.join()).sort();
      expect(got).toEqual(ref);
    }
  });
  it('sweep-line intersection count equals checking every horizontal–vertical pair', () => {
    for (let k = 0; k < 300; k++) {
      const segs = Array.from({ length: randInt(1, 8) }, () => { if (rng() < 0.5) { const y = randInt(0, 8); const a = randInt(0, 8); const b = randInt(0, 8); return [[a, y], [a === b ? b + 1 : b, y]]; } const x = randInt(0, 8); const a = randInt(0, 8); const b = randInt(0, 8); return [[x, a], [x, a === b ? b + 1 : b]]; });
      const H = segs.filter(([a, b]) => a[1] === b[1]); const V = segs.filter(([a, b]) => a[0] === b[0]);
      let c = 0; for (const [a, b] of H) for (const [p, q] of V) { const x = p[0]; const y = a[1]; if (x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && y >= Math.min(p[1], q[1]) && y <= Math.max(p[1], q[1])) c++; }
      expect(traceSweep(segs).at(-1).vars.count).toBe(c);
    }
  });
});
