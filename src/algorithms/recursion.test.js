import { describe, expect, it } from 'vitest';
import { DEMO_DEPTH_LIMIT, traceFactorial, traceSubsetSum } from './recursion';
import { seededRandom } from '../engine/inputs';

describe('factorial and the call stack', () => {
  it('computes n! with n calls and n frames at the deepest point', () => {
    let f = 1;
    for (let n = 0; n <= 8; n++) {
      if (n > 0) f *= n;
      const steps = traceFactorial(n);
      expect(steps.at(-1).vars.result).toBe(f);
      expect(steps.at(-1).counters.calls).toBe(Math.max(1, n));
      expect(Math.max(...steps.map((s) => s.state.frames.length))).toBe(Math.max(1, n));
      expect(steps.at(-1).state.frames).toHaveLength(0); // everything unwound
    }
  });

  it('frames unwind in reverse order and only the top frame runs', () => {
    for (const s of traceFactorial(5)) {
      const active = s.state.frames.filter((f) => f.status === 'active');
      expect(active.length).toBeLessThanOrEqual(1);
      if (active.length) expect(s.state.frames.at(-1).status).toBe('active');
    }
  });

  it('without a base case it overflows at the demo limit', () => {
    const steps = traceFactorial(3, 'no-base-case');
    expect(steps.at(-1).state.note).toBe('Stack overflow!');
    expect(steps.at(-1).counters.calls).toBe(DEMO_DEPTH_LIMIT);
    expect(steps.some((s) => s.line === 'base')).toBe(false);
  });
});

describe('subset sum backtracking', () => {
  const brute = (a, target) => {
    const out = [];
    for (let mask = 0; mask < 1 << a.length; mask++) {
      const pick = a.filter((_, i) => mask & (1 << i));
      if (pick.reduce((s, v) => s + v, 0) === target) out.push(pick.join(','));
    }
    return out.sort();
  };

  it('finds exactly the subsets a brute-force search finds (300 random cases)', () => {
    const rng = seededRandom(3);
    for (let run = 0; run < 300; run++) {
      const n = 1 + Math.floor(rng() * 6);
      const a = Array.from({ length: n }, () => 1 + Math.floor(rng() * 9));
      const target = 1 + Math.floor(rng() * 20);
      const steps = traceSubsetSum(a, target);
      expect(steps.at(-1).state.solutions.map((s) => s.join(',')).sort()).toEqual(brute(a, target));
      expect(steps.at(-1).counters.calls).toBeLessThanOrEqual(2 ** (n + 1) - 1);
    }
  });

  it('prunes overshooting branches and restores the path after each branch', () => {
    const steps = traceSubsetSum([5, 6, 7, 8], 5);
    expect(steps.at(-1).counters.pruned).toBeGreaterThan(0);
    expect(steps.at(-1).state.solutions).toEqual([[5]]);
    expect(steps.at(-1).state.decisions.every((d) => d === null)).toBe(true);
    // at every "skip" step the undone element is marked excluded and the shown sum leaves it out
    for (const s of steps.filter((x) => x.line === 'skip')) {
      expect(s.state.decisions[s.vars.i]).toBe('out');
      expect(s.state.sum).toBe(s.state.array.filter((_, j) => s.state.decisions[j] === 'in').reduce((x, y) => x + y, 0));
    }
  });
});
