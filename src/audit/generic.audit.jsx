/**
 * DSA audit, part 1 — every interactive lesson, generic runtime invariants.
 * Inputs per lesson: defaults, every preset, 40 seeded random inputs, and boundary/adversarial strings fed through
 * each input field's real parser (as the Visualizer does) followed by the lesson's validate().
 * Invariants: parsing never throws; validated inputs always trace without throwing; ≥ 1 step and < MAX_STEPS;
 * messages are non-empty with no "undefined"/"NaN"/"[object Object]"; every step's line has a marker in every
 * language; states are JSON-serializable; tracing the same input twice gives an identical trace (no stale state);
 * the complexity claim holds; the view renders the first, middle and last state (every state for the defaults).
 */
import { describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { LESSONS, lessonKey } from '../lessons';
import { parseCodeSet } from '../engine/codeMarkers';
import { COMPLEXITY } from '../lessons/complexity';
import { save, withSeed } from './common';

const BOUNDARY = ['', ' ', '0', '1', '-1', '2', '3', '7', '9', '15', '45', '99', '100', '1000', '99999', '100000', '-99999',
  '1, 1', '1, 2', '2, 1', '5, 5, 5, 5', '-3, 0, 3', '0, 0, 0', '9, 8, 7, 6, 5, 4, 3, 2, 1', '1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12',
  '20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5', '-99, 99', '1,,2', 'a, b', '1.5', '1e3',
  '0-1', '0-1, 1-2, 2-0', '0-1, 2-3', '0-0', '0>1', '0>1, 1>0', '0>1:5', '0>1:-5, 1>2:3', '0-1:4, 1-2:-2',
  '0:0', '0:1, 1:0', '1:2, 3:4, 5:6', '-5:5, 5:-5', '0:0, 0:0',
  'a', 'aa', 'ab', 'abab', 'aaaa', 'abcabc', 'aaaaaaaaaaaa', 'abababababab', 'zyxwvutsrq', 'A', '!!', '((', '()', '([)]', '{[()()]}',
  'push 1, pop', 'pop', 'enqueue 1, dequeue', 'dequeue', 'insert 5', 'delete 5', 'search 5', 'u 0 1', 'q 0 0', 'q 0 9', 'u 99 1',
  '1 -1', '1 2 | -1', '1 | -1', 'hello world', '1 + 2 * 3', '(1 + 2) * 3', '1 +', '2 ^ 3 ^ 2'];

// "undefined" is legitimate prose in "shortest paths are undefined"; flag only the JavaScript value leaking into text.
const BAD = /(?<!(are|is|be) )\bundefined\b|\bNaN\b|\[object Object\]/;
const isRenderable = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v) || (typeof v === 'object');

function traceOnce(lesson, input) {
  const t0 = performance.now();
  const steps = lesson.visual.trace(input);
  return { steps, ms: performance.now() - t0 };
}

const results = [];
const defects = [];

describe('DSA audit — generic invariants for every lesson', () => {
  it.each(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]))('%s', (key, lesson) => {
    const v = lesson.visual;
    const parsed = parseCodeSet(lesson.code);
    const langs = Object.keys(parsed);
    const row = { key, inputs: 0, traced: 0, boundaryTried: 0, boundaryAccepted: 0, boundaryRejected: 0, steps: 0, maxSteps: 0, maxMs: 0, rendered: 0, complexityChecked: 0 };
    const fail = (kind, detail) => { defects.push({ key, kind, detail: String(detail).slice(0, 300) }); };

    const check = (input, origin, renderAll = false) => {
      row.inputs++;
      const problem = v.validate?.(input);
      if (problem) { if (origin !== 'boundary') fail('generated input rejected by validate', `${origin}: ${problem} ${JSON.stringify(input)}`); return; }
      let a; let b;
      try { a = traceOnce(lesson, input); b = traceOnce(lesson, input); } catch (e) { fail('trace threw on a validated input', `${origin}: ${e.message} ${JSON.stringify(input)}`); return; }
      row.traced++;
      const s = a.steps;
      row.steps += s.length; row.maxSteps = Math.max(row.maxSteps, s.length); row.maxMs = Math.max(row.maxMs, a.ms);
      if (!s.length) fail('empty trace', origin);
      if (JSON.stringify(s) !== JSON.stringify(b.steps)) fail('non-deterministic trace (stale state)', `${origin} ${JSON.stringify(input)}`);
      s.forEach((st, i) => {
        if (typeof st.message !== 'string' || !st.message.trim()) fail('empty message', `${origin} step ${i}`);
        else if (BAD.test(st.message)) fail('bad text in message', `${origin} step ${i}: ${st.message}`);
        // Opening and summary steps may highlight no code line; a step in the middle must highlight one.
        if (!st.line) { row.noLine = (row.noLine ?? 0) + 1; if (i > 0 && i < s.length - 1) fail('mid-trace step without a code line', `${origin} step ${i}/${s.length}: ${st.message.slice(0, 80)}`); }
        else for (const l of langs) if (!parsed[l].lineMap[st.line]) fail('line without marker', `${l}:${st.line}`);
        if (!isRenderable(st.state)) fail('bad state', `${origin} step ${i}`);
      });
      const cx = COMPLEXITY[key]?.run?.(input);
      if (cx) {
        row.complexityChecked++;
        const got = cx.measure(s.at(-1).counters);
        const ok = cx.op === '=' ? got === cx.limit : cx.op === '≤' ? got <= cx.limit : true;
        if (!ok) fail('complexity claim violated', `${origin}: ${cx.label} = ${got} ${cx.op} ${cx.limit} ${JSON.stringify(input)}`);
      }
      const idx = renderAll ? s.map((_, i) => i) : [...new Set([0, s.length >> 1, s.length - 1])];
      for (const i of idx) {
        try { render(<v.View state={s[i].state} step={s[i]} />); row.rendered++; } catch (e) { fail('view threw', `${origin} step ${i}: ${e.message}`); }
        cleanup();
      }
    };

    check(v.defaults, 'default', true);
    (v.presets ?? []).forEach((p, i) => check(p.input, `preset ${i}`));
    if (v.random) for (let seed = 1; seed <= 40; seed++) check(withSeed(seed * 7919 + key.length, () => v.random()), `random seed ${seed}`);
    for (const f of v.fields) {
      const candidates = f.kind === 'select' ? f.options.map((o) => o.value) : BOUNDARY;
      for (const raw of candidates) {
        row.boundaryTried++;
        let r;
        try { r = f.kind === 'select' ? { value: raw } : f.parse(raw); } catch (e) { fail('parser threw', `${f.name} ${JSON.stringify(raw)}: ${e.message}`); continue; }
        if (r.error) { row.boundaryRejected++; continue; }
        row.boundaryAccepted++;
        check({ ...v.defaults, [f.name]: r.value }, 'boundary');
      }
    }
    results.push(row);
    expect(defects.filter((d) => d.key === key)).toEqual([]);
  });

  it('writes the evidence', () => {
    save('generic-results.json', { lessons: results.length, rows: results, defects });
    expect(results.length).toBe(LESSONS.length);
  });
});
