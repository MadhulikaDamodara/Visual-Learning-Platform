import { describe, expect, it } from 'vitest';
import { tracePalindrome, traceFrequency } from './strings';
import { seededRandom } from '../engine/inputs';

const randomWord = (rng, n, letters = 'abc') => Array.from({ length: n }, () => letters[Math.floor(rng() * letters.length)]).join('');

describe('palindrome (two pointers)', () => {
  it('agrees with "equals its reverse" on 500 random strings, with at most ⌊n/2⌋ comparisons', () => {
    const rng = seededRandom(9);
    for (let k = 0; k < 500; k++) {
      const s = randomWord(rng, Math.floor(rng() * 9), 'ab');
      const steps = tracePalindrome(s);
      const expected = s === [...s].reverse().join('');
      expect(steps.at(-1).state.result, s).toBe(expected);
      expect(steps.at(-1).counters.comparisons).toBeLessThanOrEqual(Math.floor(s.length / 2));
      if (expected) expect(steps.at(-1).counters.comparisons).toBe(Math.floor(s.length / 2));
    }
  });

  it('clean mode ignores case and non-alphanumerics; exact mode does not', () => {
    const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const s of ['Never odd or even', 'A man, a plan, a canal: Panama!', 'No lemon, no melon', 'Hello', 'ab_BA', '']) {
      const c = clean(s);
      expect(tracePalindrome(s, 'clean').at(-1).state.result, s).toBe(c === [...c].reverse().join(''));
    }
    expect(tracePalindrome('Never odd or even', 'exact').at(-1).state.result).toBe(false);
  });

  it('stops at the first mismatch', () => {
    const steps = tracePalindrome('abcdba');
    const m = steps.find((s) => s.line === 'mismatch');
    expect([m.vars.i, m.vars.j]).toEqual([2, 3]);
    expect(steps.filter((s) => s.line === 'compare')).toHaveLength(2);
  });
});

describe('frequency counting', () => {
  it('counts match a reference on random strings', () => {
    const rng = seededRandom(4);
    for (let k = 0; k < 200; k++) {
      const s = randomWord(rng, Math.floor(rng() * 12), 'abcde');
      const ref = {};
      for (const c of s) ref[c] = (ref[c] ?? 0) + 1;
      const steps = traceFrequency(s);
      expect(steps.at(-1).state.counts).toEqual(ref);
      expect(steps.at(-1).counters['characters read']).toBe(s.length);
    }
  });

  it('anagram answers match "sorted letters are equal" on 500 random pairs', () => {
    const rng = seededRandom(8);
    const sorted = (w) => [...w].sort().join('');
    for (let k = 0; k < 500; k++) {
      const a = randomWord(rng, 1 + Math.floor(rng() * 6));
      const b = rng() < 0.5 ? [...a].sort(() => rng() - 0.5).join('') : randomWord(rng, 1 + Math.floor(rng() * 6));
      const steps = traceFrequency(a, b, 'anagram');
      expect(steps.at(-1).state.result, `${a} / ${b}`).toBe(sorted(a) === sorted(b));
      expect(steps.at(-1).counters['characters read']).toBeLessThanOrEqual(a.length + b.length);
    }
    expect(traceFrequency('aab', 'abb', 'anagram').at(-1).state.result).toBe(false);
    expect(traceFrequency('apple', 'ape', 'anagram').at(-1).line).toBe('length');
  });
});
