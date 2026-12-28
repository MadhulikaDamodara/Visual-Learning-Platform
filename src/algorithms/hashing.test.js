import { describe, expect, it } from 'vitest';
import { DELETED, hashOf, traceChaining, traceProbing } from './hashing';
import { seededRandom } from '../engine/inputs';

function randomOps(rng, count, keyMax = 30) {
  const ops = [];
  for (let i = 0; i < count; i++) {
    const r = rng();
    ops.push({ op: r < 0.55 ? 'insert' : r < 0.8 ? 'search' : 'delete', arg: Math.floor(rng() * keyMax) });
  }
  return ops;
}

/** Reference semantics: a set of keys, with search results recorded in order. */
function reference(ops) {
  const set = new Set();
  const results = [];
  for (const { op, arg } of ops) {
    if (op === 'insert') set.add(arg);
    else if (op === 'delete') set.delete(arg);
    else results.push(set.has(arg));
  }
  return { set, results };
}

describe('hashing helpers', () => {
  it('hashOf is k mod m in [0, m)', () => {
    expect(hashOf(23, 7)).toBe(2);
    expect(hashOf(7, 7)).toBe(0);
    expect(hashOf(-3, 7)).toBe(4);
  });
});

describe('separate chaining', () => {
  it('matches a reference set on 300 random operation sequences', () => {
    const rng = seededRandom(11);
    for (let run = 0; run < 300; run++) {
      const m = 1 + Math.floor(rng() * 7);
      const ops = randomOps(rng, 1 + Math.floor(rng() * 12));
      const steps = traceChaining(m, ops);
      const { set, results } = reference(ops);
      const { buckets, size } = steps.at(-1).state;
      expect(new Set(buckets.flat())).toEqual(set);
      expect(size).toBe(set.size);
      buckets.forEach((chain, b) => chain.forEach((k) => expect(hashOf(k, m)).toBe(b)));
      const found = steps.filter((s) => s.vars.op?.startsWith('search') && ['found', 'not-found'].includes(s.line)).map((s) => s.line === 'found');
      expect(found).toEqual(results);
    }
  });

  it('counts exactly the comparisons along the chain', () => {
    // 3, 10, 17 all hash to bucket 3 with m = 7.
    const steps = traceChaining(7, [{ op: 'insert', arg: 3 }, { op: 'insert', arg: 10 }, { op: 'insert', arg: 17 }, { op: 'search', arg: 17 }, { op: 'search', arg: 24 }]);
    expect(steps.at(-1).state.buckets[3]).toEqual([3, 10, 17]);
    // inserts: 0 + 1 + 2; search 17: 3; search 24: 3 → 9
    expect(steps.at(-1).counters.comparisons).toBe(9);
    expect(steps.find((s) => s.line === 'found').message).toBe('Found 17 in bucket 3 after 3 comparisons.');
  });
});

describe('linear probing', () => {
  it('matches a reference set and keeps every key reachable from its home slot', () => {
    const rng = seededRandom(5);
    for (let run = 0; run < 300; run++) {
      const m = 3 + Math.floor(rng() * 6);
      const ops = randomOps(rng, 1 + Math.floor(rng() * 10));
      // Never overfill: drop inserts beyond m − 1 live keys so the reference stays comparable.
      const steps = traceProbing(m, ops);
      if (steps.some((s) => s.state.note === 'Table full!')) continue;
      const { set, results } = reference(ops);
      const { slots, size } = steps.at(-1).state;
      const stored = slots.filter((v) => v !== null && v !== DELETED);
      expect(new Set(stored)).toEqual(set);
      expect(stored.length).toBe(set.size);
      expect(size).toBe(set.size);
      // Invariant: no empty slot between a key's home slot and the slot where it lives.
      slots.forEach((k, s) => {
        if (k === null || k === DELETED) return;
        for (let p = hashOf(k, m); p !== s; p = (p + 1) % m) expect(slots[p], `key ${k}`).not.toBeNull();
      });
      const found = steps.filter((s) => s.vars.op?.startsWith('search') && ['found', 'not-found'].includes(s.line)).map((s) => s.line === 'found');
      expect(found).toEqual(results);
    }
  });

  it('wraps around, reuses tombstones and reports a full table', () => {
    const steps = traceProbing(5, [{ op: 'insert', arg: 4 }, { op: 'insert', arg: 9 }, { op: 'delete', arg: 4 }, { op: 'search', arg: 9 }, { op: 'insert', arg: 14 }]);
    // 4 → slot 4; 9 → home 4, wraps to 0; delete 4 leaves a tombstone, so 9 is still found;
    // 14 → home 4 (tombstone) — 14 is not present, so it reuses the tombstone.
    expect(steps.at(-1).state.slots).toEqual([9, null, null, null, 14]);
    expect(steps.some((s) => s.line === 'found' && s.message === 'Found 9 in slot 0.')).toBe(true);
    const full = traceProbing(2, [{ op: 'insert', arg: 1 }, { op: 'insert', arg: 2 }, { op: 'insert', arg: 3 }]);
    expect(full.some((s) => s.state.note === 'Table full!')).toBe(true);
  });

  it('a deleted key does not cut the probe path (why tombstones exist)', () => {
    const steps = traceProbing(7, [{ op: 'insert', arg: 1 }, { op: 'insert', arg: 8 }, { op: 'insert', arg: 15 }, { op: 'delete', arg: 8 }, { op: 'search', arg: 15 }]);
    expect(steps.at(-1).state.slots.slice(1, 4)).toEqual([1, DELETED, 15]);
    expect(steps.filter((s) => s.line === 'found')).toHaveLength(1);
  });
});
