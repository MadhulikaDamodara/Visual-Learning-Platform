// Batch 3 (Stage 1 audit ED-01, ED-02, ED-03): randomised practice, misconception-based
// distractors and lesson-specific hints. Answers of generated questions are checked against
// INDEPENDENT reference implementations written here, not against the tracers that made them.
import { describe, expect, it } from 'vitest';
import { LESSONS, lessonKey } from '../lessons';
import { createRng, prepareSession } from './generators';

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
const sessions = (lesson, seeds = SEEDS) => seeds.map((seed) => lesson.practice(createRng(seed)));
const quoted = (prompt) => prompt.match(/“([\s\S]*)”/)[1];

// ── Independent reference implementations ───────────────────────────────────
const sortAsc = (a) => [...a].sort((x, y) => x - y);
function bubbleFirstPass(a) {
  const b = [...a];
  for (let j = 0; j < b.length - 1; j++) if (b[j] > b[j + 1]) [b[j], b[j + 1]] = [b[j + 1], b[j]];
  return b;
}
function selectionPasses(a, passes) {
  const b = [...a];
  for (let i = 0; i < passes; i++) {
    const m = b.indexOf(Math.min(...b.slice(i)), i);
    [b[i], b[m]] = [b[m], b[i]];
  }
  return b;
}
function lomuto(a) {
  const b = [...a];
  const p = b.at(-1);
  let i = -1;
  for (let j = 0; j < b.length - 1; j++) if (b[j] <= p) { i++; [b[i], b[j]] = [b[j], b[i]]; }
  [b[i + 1], b[b.length - 1]] = [b[b.length - 1], b[i + 1]];
  return b;
}
function buildHeap(a) {
  const b = [...a];
  const sift = (i) => {
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < b.length && b[l] > b[m]) m = l;
      if (r < b.length && b[r] > b[m]) m = r;
      if (m === i) return;
      [b[i], b[m]] = [b[m], b[i]];
      i = m;
    }
  };
  for (let i = Math.floor(b.length / 2) - 1; i >= 0; i--) sift(i);
  return b;
}
function binaryMids(a, t) {
  const mids = [];
  for (let lo = 0, hi = a.length - 1; lo <= hi;) {
    const mid = Math.floor((lo + hi) / 2);
    mids.push(mid);
    if (a[mid] === t) break;
    if (a[mid] < t) lo = mid + 1; else hi = mid - 1;
  }
  return mids;
}
function bstInsertAll(values) {
  let root = null;
  const ins = (n, v) => (n ? (v < n.v ? { ...n, l: ins(n.l, v) } : { ...n, r: ins(n.r, v) }) : { v, l: null, r: null });
  for (const v of values) root = ins(root, v);
  return root;
}
const preorder = (n) => (n ? [n.v, ...preorder(n.l), ...preorder(n.r)] : []);
const postorder = (n) => (n ? [...postorder(n.l), ...postorder(n.r), n.v] : []);
function neighbours(edges) {
  const adj = {};
  for (const [u, v] of edges) { (adj[u] ??= []).push(v); (adj[v] ??= []).push(u); }
  for (const k of Object.keys(adj)) adj[k].sort((x, y) => x - y);
  return adj;
}
function bfsOrder(edges) {
  const adj = neighbours(edges);
  const seen = new Set([0]);
  const q = [0];
  const out = [];
  while (q.length) { const u = q.shift(); out.push(u); for (const v of adj[u] ?? []) if (!seen.has(v)) { seen.add(v); q.push(v); } }
  return out;
}
function dfsOrder(edges) {
  const adj = neighbours(edges);
  const seen = new Set();
  const out = [];
  const go = (u) => { seen.add(u); out.push(u); for (const v of adj[u] ?? []) if (!seen.has(v)) go(v); };
  go(0);
  return out;
}
function knapsackBest(weights, values, W) {
  let best = 0;
  for (let mask = 0; mask < 1 << weights.length; mask++) {
    let w = 0;
    let v = 0;
    weights.forEach((wt, i) => { if (mask & (1 << i)) { w += wt; v += values[i]; } });
    if (w <= W) best = Math.max(best, v);
  }
  return best;
}
function listAfter(initial, ops) {
  let list = [...initial];
  for (const { op, arg } of ops) {
    if (op === 'insertHead') list = [arg, ...list];
    else if (op === 'insertTail') list = [...list, arg];
    else if (op === 'delete') { const k = list.indexOf(arg); if (k >= 0) list.splice(k, 1); }
  }
  return list;
}
function circular(ops, k) {
  const buf = Array(k).fill(null);
  let front = 0;
  let size = 0;
  for (const { op, arg } of ops) {
    if (op === 'enqueue' && size < k) { buf[(front + size) % k] = arg; size++; } else if (op === 'dequeue' && size) { buf[front] = null; front = (front + 1) % k; size--; }
  }
  return buf;
}

const REFERENCE = {
  'bubble-trace-1': (a) => bubbleFirstPass(a),
  'sel-trace-1': (a) => selectionPasses(a, 2),
  'ins-trace-1': (a) => [...sortAsc(a.slice(0, 4)), ...a.slice(4)],
  'merge-trace-1': (a) => [...sortAsc(a.slice(0, 2)), ...sortAsc(a.slice(2, 4))],
  'quick-trace-1': (a) => lomuto(a),
  'heap-trace-1': (a) => buildHeap(a),
  'bin-trace-1': ({ array, target }) => binaryMids(array, target),
  'pre-trace-1': (a) => a.reduce((p, v) => [...p, p.at(-1) + v], [0]),
  'win-trace-1': ({ array, k }) => array.slice(0, array.length - k + 1).map((_, i) => array.slice(i, i + k).reduce((s, v) => s + v, 0)),
  'stk-trace-1': ({ ops }) => { const s = []; const out = []; for (const o of ops) if (o.op === 'push') s.push(o.arg); else out.push(s.pop()); return out; },
  'q-trace-1': ({ ops }) => { const q = []; const out = []; for (const o of ops) if (o.op === 'enqueue') q.push(o.arg); else out.push(q.shift()); return out; },
  'cq-trace-1': ({ ops }) => circular(ops, 3),
  'll-trace-1': ({ initial, ops }) => listAfter(initial, ops),
  'rev-trace-1': ({ values }) => [...values].reverse(),
  'bst-trace-1': ({ values, del }) => sortAsc(values.filter((v) => v !== del)),
  'bfs-trace-1': ({ edges }) => bfsOrder(edges),
  'dfs-trace-1': ({ edges }) => dfsOrder(edges),
  'fib-trace-1': (n) => Array.from({ length: n + 1 }, (_, k) => { let [a, b] = [0, 1]; for (let i = 0; i < k; i++) [a, b] = [b, a + b]; return a; }),
  'ks-trace-1': ({ weights, values, W }) => Array.from({ length: W + 1 }, (_, w) => knapsackBest(weights, values, w)),
};

describe('seeded randomness (ED-01)', () => {
  it('the same seed gives the same session; different seeds give different exercises', () => {
    for (const lesson of LESSONS) {
      const a = lesson.practice(createRng(7)).map((q) => q.prompt + JSON.stringify(q.answer));
      expect(lesson.practice(createRng(7)).map((q) => q.prompt + JSON.stringify(q.answer))).toEqual(a);
    }
    const generated = LESSONS.flatMap((l) => l.practice(createRng(1)).filter((q) => q.meta).map((q) => q.id));
    let changed = 0;
    for (const id of generated) {
      const lesson = LESSONS.find((l) => l.practice(createRng(1)).some((q) => q.id === id));
      const prompts = new Set(SEEDS.slice(0, 10).map((s) => lesson.practice(createRng(s)).find((q) => q.id === id).prompt));
      // These ask about a single number n (Fibonacci table, factorial return values): only n can vary.
      if (prompts.size >= (['fib-trace-1', 'rec-trace-1'].includes(id) ? 4 : 8)) changed++;
    }
    expect(generated.length).toBeGreaterThanOrEqual(40);
    expect(changed).toBe(generated.length); // every generated question changes between retakes
  });

  it('every generated question uses a random input almost always (authored input is only a fallback)', () => {
    for (const lesson of LESSONS) {
      const runs = sessions(lesson);
      for (const q of runs[0].filter((x) => x.meta)) {
        const randomShare = runs.filter((qs) => qs.find((x) => x.id === q.id).meta.random).length / runs.length;
        expect(randomShare, q.id).toBeGreaterThanOrEqual(0.95);
      }
    }
  });

  it('question ids, types and count stay the same across sessions (attempt history stays meaningful)', () => {
    for (const lesson of LESSONS) {
      const shape = lesson.practice().map((q) => `${q.id}:${q.type}`);
      for (const qs of sessions(lesson, SEEDS.slice(0, 15))) expect(qs.map((q) => `${q.id}:${q.type}`)).toEqual(shape);
    }
  });
});

describe('generated answers agree with independent reference implementations', () => {
  it.each(Object.keys(REFERENCE))('%s', (id) => {
    const lesson = LESSONS.find((l) => l.practice().some((q) => q.id === id));
    for (const qs of sessions(lesson)) {
      const q = qs.find((x) => x.id === id);
      expect(q.answer, `${id} ${JSON.stringify(q.meta.input)}`).toEqual(REFERENCE[id](q.meta.input));
    }
  });

  it('traversal tracing questions (same random tree for preorder and postorder)', () => {
    const lesson = LESSONS.find((l) => l.subtopicId === 'tree-traversals');
    for (const qs of sessions(lesson)) {
      const values = qs.find((q) => q.id === 'trav-trace-1').prompt.match(/from ([\d, ]+)\./)[1].split(', ').map(Number);
      const root = bstInsertAll(values);
      expect(qs.find((q) => q.id === 'trav-trace-1').answer).toEqual(preorder(root));
      expect(qs.find((q) => q.id === 'trav-trace-2').answer).toEqual(postorder(root));
      expect(qs.find((q) => q.id === 'trav-trace-2').prompt).toContain(values.join(', '));
    }
  });
});

describe('predict-next questions (ED-02)', () => {
  const all = LESSONS.flatMap((l) => sessions(l).flatMap((qs) => qs.filter((q) => q.type === 'predict-next').map((q) => ({ lesson: l, q }))));

  it('there is one per lesson, and the marked answer is really the next recorded step', () => {
    expect(new Set(all.map(({ q }) => q.id)).size).toBe(LESSONS.length);
    for (const { q } of all) {
      const steps = q.meta.trace(q.meta.input);
      const cur = quoted(q.prompt);
      const i = steps.findIndex((s, k) => s.message === cur && steps[k + 1]?.message === q.options[q.answer]);
      expect(i, `${q.id}: answer is not the step after “${cur}”`).toBeGreaterThan(0);
    }
  });

  it('wrong options are never the opening/closing narration, the current step, or something that really happens later', () => {
    for (const { q } of all) {
      const steps = q.meta.trace(q.meta.input);
      const i = steps.findIndex((s, k) => s.message === quoted(q.prompt) && steps[k + 1]?.message === q.options[q.answer]);
      const banned = new Set([steps[0].message, steps.at(-1).message, steps[i].message, ...steps.slice(i + 2).map((s) => s.message)]);
      expect(q.options.length, q.id).toBeGreaterThanOrEqual(3);
      expect(new Set(q.options).size, q.id).toBe(q.options.length);
      q.options.forEach((o, k) => { if (k !== q.answer) expect(banned.has(o), `${q.id}: “${o}”`).toBe(false); });
    }
  });

  it('wrong options use the tracer’s own wording, so the phrasing cannot give the answer away', () => {
    // Shape = message with every number, bracket character, null and list of values replaced by #.
    const shape = (m) => m.replace(/-?\d+/g, '#').replace(/'[^']'/g, "'#'").replace(/"[^"]*"/g, '"#"').replace(/\bnull\b/g, '#')
      .replace(/#( → #)+/g, '#').replace(/\[(#(, #)*)?\]/g, '[#]').replace(/s\b/g, '');
    const corpus = {};
    for (const { lesson, q } of all) {
      if (!corpus[q.id]) {
        // Real wording also comes from the lesson's own presets (e.g. rare cases such as duplicate inserts).
        corpus[q.id] = new Set();
        const v = lesson.visual;
        for (const input of [v.defaults, ...(v.presets ?? []).map((p) => p.input)]) for (const s of v.trace(input)) corpus[q.id].add(shape(s.message));
      }
      for (const s of q.meta.trace(q.meta.input)) corpus[q.id].add(shape(s.message));
    }
    for (const { q } of all) {
      for (const o of q.options) expect(corpus[q.id].has(shape(o)), `${q.id}: “${o}” does not look like a real step`).toBe(true);
    }
  });

  it('most sessions offer four options and at least one misconception-based wrong option', () => {
    let four = 0;
    let fromMisconception = 0;
    for (const { q } of all) {
      if (q.options.length === 4) four++;
      const real = new Set(q.meta.trace(q.meta.input).map((s) => s.message));
      if (q.options.some((o) => !real.has(o))) fromMisconception++;
    }
    expect(four / all.length).toBeGreaterThan(0.8);
    expect(fromMisconception / all.length).toBeGreaterThan(0.8);
  });

  it('hints quote the lesson’s own note for the current code line (ED-03)', () => {
    for (const { lesson, q } of all.slice(0, 22 * 5)) {
      expect(Object.values(lesson.lineNotes).some((note) => q.hint.includes(note)), `${q.id}: ${q.hint}`).toBe(true);
      expect(q.hint).not.toBe('Find this step in your head (or in the visualizer) and ask which line of code runs next.');
    }
  });
});

describe('sessions (option order)', () => {
  it('shuffles concept options per session, keeps find-the-error in code order and numbers ascending', () => {
    const lesson = LESSONS.find((l) => lessonKey(l.topicId, l.subtopicId) === 'sorting/bubble-sort');
    const base = lesson.practice();
    const orders = new Set();
    for (const seed of SEEDS.slice(0, 20)) {
      const qs = prepareSession(base, createRng(seed));
      qs.forEach((q, k) => { if (q.options) expect(q.options[q.answer], q.id).toBe(base[k].options[base[k].answer]); });
      orders.add(qs.find((q) => q.id === 'bubble-mcq-1').options.join('|'));
      expect(qs.find((q) => q.id === 'bubble-err-1').options).toEqual(base.find((q) => q.id === 'bubble-err-1').options);
      expect(qs.find((q) => q.id === 'bubble-out-1').options).toEqual(['2', '3', '4', '6']);
    }
    expect(orders.size).toBeGreaterThan(5);
  });
});

describe('<Practice> sessions', () => {
  it('"Practise again" builds a new session with new inputs (ED-01)', async () => {
    const { render, screen } = await import('@testing-library/react');
    const userEvent = (await import('@testing-library/user-event')).default;
    const { MemoryRouter } = await import('react-router-dom');
    const { AuthProvider } = await import('../context/AuthContext');
    const { ProgressProvider } = await import('../context/ProgressContext');
    const Practice = (await import('./Practice')).default;
    globalThis.fetch = () => Promise.reject(new TypeError('offline'));
    const lesson = LESSONS.find((l) => l.subtopicId === 'bubble-sort');
    const build = (rng) => lesson.practice(rng).filter((q) => q.id === 'bubble-trace-1');
    const user = userEvent.setup();
    render(<MemoryRouter><AuthProvider><ProgressProvider><Practice lessonKey="sorting/bubble-sort" build={build} seed={1} /></ProgressProvider></AuthProvider></MemoryRouter>);
    const first = screen.getByText(/Trace bubble sort on/).textContent;
    expect(first).toBe(build(createRng(1))[0].prompt);
    await user.type(screen.getByRole('textbox'), '1');
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    await user.click(screen.getByRole('button', { name: 'See results' }));
    expect(screen.getByText(/new inputs and a new answer order/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Practise again/ }));
    expect(screen.getByText(/Trace bubble sort on/).textContent).not.toBe(first);
    delete globalThis.fetch;
  });
});

describe('content corrections (ED-09)', () => {
  it('heap sort really is O(n) when all keys are equal, and Θ(n log n)-ish on distinct keys', async () => {
    const { traceHeapSort } = await import('../algorithms/sorting');
    const cmp = (a) => traceHeapSort(a).at(-1).counters.comparisons;
    for (const n of [8, 16, 32, 64]) expect(cmp(Array(n).fill(7))).toBeLessThanOrEqual(3 * n); // linear
    const distinct = (n) => Array.from({ length: n }, (_, i) => n - i);
    expect(cmp(distinct(64)) / cmp(distinct(32))).toBeGreaterThan(2.1); // grows faster than linear
    const lesson = LESSONS.find((l) => l.subtopicId === 'heap-sort');
    expect(lesson.content.complexity.rows.find((r) => r.label === 'Best case').value).toBe('O(n)');
    expect(lesson.practice().find((q) => q.id === 'heap-mcq-3').options).not.toContain('O(n) best case');
  });
});
