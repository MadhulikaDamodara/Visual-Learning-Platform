/** DSA batch 2 — tracers checked against independent reference implementations (random inputs). */
import { describe, expect, it } from 'vitest';
import { traceLis } from './dp';
import { traceCycleDetection, traceTopoSort } from './graphs';
import { traceDoublyOps } from './doublyLinkedList';
import { traceTrie, trieNodeCount } from './trie';
import { seededRandom } from '../engine/inputs';

const rng = seededRandom(11);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const word = () => Array.from({ length: randInt(1, 4) }, () => 'abc'[randInt(0, 2)]).join('');

describe('Trie', () => {
  it('search and prefix results match a Set / filter; node count = distinct prefixes + root', () => {
    for (let k = 0; k < 300; k++) {
      const words = Array.from({ length: randInt(1, 6) }, word);
      const query = word();
      const search = traceTrie(words, query, 'search').at(-1).vars;
      expect(search.found, `${words} ? ${query}`).toBe(words.includes(query));
      const prefix = traceTrie(words, query, 'prefix').at(-1).vars;
      expect([...prefix.words].sort()).toEqual([...new Set(words.filter((w) => w.startsWith(query)))].sort());
      const root = traceTrie(words, query, 'search').at(-1).state.root;
      const prefixes = new Set(words.flatMap((w) => Array.from({ length: w.length }, (_, i) => w.slice(0, i + 1))));
      expect(trieNodeCount(root)).toBe(prefixes.size + 1);
    }
  });
});

describe('Doubly linked list', () => {
  it('matches an array model; head/tail are consistent at every step', () => {
    const OPS = ['pushFront', 'pushBack', 'popFront', 'popBack', 'delete', 'printReverse'];
    for (let k = 0; k < 300; k++) {
      const initial = Array.from({ length: randInt(0, 4) }, () => randInt(1, 9));
      const ops = Array.from({ length: randInt(1, 6) }, () => { const op = OPS[randInt(0, 5)]; return ['pushFront', 'pushBack', 'delete'].includes(op) ? { op, arg: randInt(1, 9) } : { op }; });
      const model = [...initial];
      let printed = null;
      for (const { op, arg } of ops) {
        if (op === 'pushFront') model.unshift(arg);
        else if (op === 'pushBack') model.push(arg);
        else if (op === 'popFront') model.shift();
        else if (op === 'popBack') model.pop();
        else if (op === 'delete') { const i = model.indexOf(arg); if (i >= 0) model.splice(i, 1); }
        else printed = [...model].reverse();
      }
      const steps = traceDoublyOps(initial, ops);
      expect(steps.at(-1).vars.values).toEqual(model);
      for (const s of steps) {
        const { nodes, head, tail } = s.state;
        expect(head).toBe(nodes[0]?.id ?? null);
        expect(tail).toBe(nodes.at(-1)?.id ?? null);
      }
      if (printed) expect(steps.filter((s) => s.line === 'r-walk').at(-1).vars.printed).toEqual(printed);
    }
  });
});

describe('Cycle detection', () => {
  it('finds a cycle exactly when Kahn\'s algorithm cannot order the graph; the reported cycle is real', () => {
    for (let k = 0; k < 300; k++) {
      const n = randInt(2, 6);
      const edges = [];
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && rng() < 0.25) edges.push([u, v]);
      if (!edges.length) edges.push([0, 1]);
      const last = traceCycleDetection(edges).at(-1);
      expect(last.vars.cycle).toBe(traceTopoSort(edges).at(-1).line === 'cycle');
      const p = last.vars.path;
      for (let i = 0; i < p.length; i++) expect(edges.some(([u, v]) => u === p[i] && v === p[(i + 1) % p.length])).toBe(true);
    }
  });
});

describe('LIS', () => {
  it('length equals brute force; the reported subsequence is strictly increasing and in order', () => {
    for (let k = 0; k < 300; k++) {
      const a = Array.from({ length: randInt(0, 9) }, () => randInt(1, 9));
      let best = 0;
      for (let mask = 0; mask < 1 << a.length; mask++) {
        const s = a.filter((_, i) => mask & (1 << i));
        if (s.every((x, i) => i === 0 || s[i - 1] < x)) best = Math.max(best, s.length);
      }
      const last = traceLis(a).at(-1);
      expect(last.vars.length, a.join(',')).toBe(best);
      const seq = last.vars.lis;
      expect(seq).toHaveLength(best);
      expect(seq.every((x, i) => i === 0 || seq[i - 1] < x)).toBe(true);
      let j = 0;
      for (const x of a) if (x === seq[j]) j++;
      expect(j).toBe(seq.length);                       // a subsequence of a
      expect(last.counters.comparisons).toBe((a.length * Math.max(0, a.length - 1)) / 2);
    }
  });
});
