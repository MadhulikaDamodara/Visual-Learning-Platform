import { createTrace } from '../engine/trace';

/** Lexicographic comparison, character by character (DSA batch 3c). */
export function traceCompare(a, b) {
  const t = createTrace({ 'character comparisons': 0 });
  const A = [...a];
  const B = [...b];
  const st = (i, mark) => ({ chars: A, label: 'a', marks: i === null || i >= A.length ? {} : { [i]: mark }, pointers: i === null ? {} : { i }, second: { label: 'b', chars: B, marks: i === null || i >= B.length ? {} : { [i]: mark } } });
  t.step({ line: 'init', message: `Compare "${a}" and "${b}" from the first character (i = 0).`, vars: {}, state: st(null) });
  const n = Math.min(A.length, B.length);
  for (let i = 0; i < n; i++) {
    t.count('character comparisons');
    if (A[i] !== B[i]) {
      const less = A[i] < B[i];
      t.step({ line: 'differ', message: `i = ${i}: '${A[i]}' (code ${A[i].codePointAt(0)}) ≠ '${B[i]}' (code ${B[i].codePointAt(0)}). The first difference decides: "${a}" ${less ? '<' : '>'} "${b}".`, vars: { i, result: less ? -1 : 1 }, state: st(i, 'compare') });
      return t.steps;
    }
    t.step({ line: 'same', message: `i = ${i}: '${A[i]}' = '${B[i]}', continue.`, vars: { i }, state: st(i, 'found') });
  }
  const r = Math.sign(A.length - B.length);
  t.step({ line: 'prefix', message: r === 0 ? `All ${n} characters match and the lengths are equal: the strings are equal.` : `All ${n} characters match, but "${r < 0 ? a : b}" is shorter — a prefix comes first: "${a}" ${r < 0 ? '<' : '>'} "${b}".`, vars: { i: n, result: r }, state: st(null) });
  return t.steps;
}

/** Building a string from pieces: immutable concatenation (copies everything each time) vs a builder. */
export function traceBuild(pieces, mode) {
  const t = createTrace({ 'characters copied': 0 });
  let s = '';
  const st = (from) => ({ chars: [...s], label: 'result', marks: Object.fromEntries([...s].map((_, k) => [k, k >= from ? 'found' : (mode === 'concat' ? 'active' : undefined)]).filter(([, m]) => m)), note: `${t.counters['characters copied']} characters copied so far` });
  t.step({ line: 'init', message: mode === 'concat' ? 'result = "". Strings are immutable: every result + piece creates a NEW string and copies both parts into it.' : 'Use a builder (a growable character array): each piece is appended at the end without copying what is already there.', vars: { copied: 0 }, state: st(0) });
  for (const p of pieces) {
    const before = s.length;
    const cost = mode === 'concat' ? before + p.length : p.length;
    t.count('characters copied', cost);
    s += p;
    t.step({ line: mode === 'concat' ? 'concat' : 'append', message: mode === 'concat' ? `result = result + "${p}": copy ${before} old + ${p.length} new characters = ${cost}. Total copied: ${t.counters['characters copied']}.` : `Append "${p}": copy just its ${p.length} characters. Total copied: ${t.counters['characters copied']}.`, vars: { piece: p, cost, copied: t.counters['characters copied'] }, state: st(before) });
  }
  t.step({ line: 'done', message: `"${s}" (${s.length} characters) after copying ${t.counters['characters copied']} characters${mode === 'concat' ? ' — this grows quadratically with the number of pieces' : ' — linear in the final length'}.`, vars: { result: s, copied: t.counters['characters copied'] }, state: st(s.length) });
  return t.steps;
}
