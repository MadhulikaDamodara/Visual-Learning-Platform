/**
 * DSA audit, part 3 — every practice question of every lesson over 50 seeded sessions.
 * Checks: stable ids/types/count across sessions; non-empty prompt, explanation and hint; no leaked
 * "undefined"/"NaN"; options are distinct and the answer index is valid; computed answer checks pass;
 * trace answers are non-empty integer lists; every predict-next question is re-traced from its own input and its
 * marked answer must be the step that really follows the quoted step; fill-the-line options distinct.
 */
import { describe, expect, it } from 'vitest';
import { LESSONS, lessonKey } from '../lessons';
import { seededRandom } from '../engine/inputs';
import { save } from './common';

const BAD = /(?<!(are|is|be) )\bundefined\b|\bNaN\b|\[object Object\]/;
const rows = [];
const problems = [];

describe('DSA audit — practice questions', () => {
  it.each(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]))('%s', (key) => {
    const lesson = LESSONS.find((l) => lessonKey(l.topicId, l.subtopicId) === key);
    let shape = null; let questions = 0; let checks = 0; let predicts = 0; let predictVerified = 0;
    const prompts = {};
    const bad = (q, why) => problems.push({ key, id: q.id, why });
    for (let seed = 1; seed <= 50; seed++) {
      const qs = lesson.practice(seededRandom(seed * 104729 + key.length));
      const sig = qs.map((q) => `${q.id}:${q.type}`).join('|');
      if (shape === null) shape = sig; else if (sig !== shape) bad({ id: '*' }, 'question ids/types changed between sessions');
      for (const q of qs) {
        questions++;
        (prompts[q.id] ??= new Set()).add(q.prompt);
        for (const f of ['prompt', 'explanation']) if (typeof q[f] !== 'string' || !q[f].trim()) bad(q, `empty ${f}`);
        if (!q.hint) bad(q, 'missing hint');
        if ([q.prompt, q.explanation, q.hint, ...(q.options ?? [])].some((x) => typeof x === 'string' && BAD.test(x))) bad(q, 'bad text');
        if (q.type === 'trace') {
          if (!Array.isArray(q.answer) || !q.answer.length || !q.answer.every(Number.isInteger)) bad(q, `trace answer not an integer list: ${JSON.stringify(q.answer)}`);
        } else {
          if (!Array.isArray(q.options) || q.options.length < 2) { bad(q, 'fewer than 2 options'); continue; }
          if (new Set(q.options.map(String)).size !== q.options.length) bad(q, `duplicate options: ${JSON.stringify(q.options)}`);
          if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) bad(q, `answer index ${q.answer} out of range`);
        }
        if (typeof q.check === 'function') { checks++; let ok; try { ok = q.check(q); } catch (e) { ok = `threw ${e.message}`; } if (ok !== true) bad(q, `answer check failed: ${ok}`); }
        if (q.type === 'predict-next') {
          predicts++;
          if (q.options.length < 3) bad(q, 'predict-next with fewer than 3 options');
          // Re-trace the question's own input and check that the option marked correct is the step that really follows
          // the step quoted in the prompt.
          const steps = q.meta.trace(q.meta.input);
          const i = steps.findIndex((st, k) => k < steps.length - 1 && q.prompt.includes(`“${st.message}”`));
          if (i < 0) bad(q, 'predict-next prompt quotes no real step');
          else if (steps[i + 1].message !== q.options[q.answer]) bad(q, 'predict-next answer is not the real next step');
          else predictVerified++;
        }
      }
    }
    const variety = Object.fromEntries(Object.entries(prompts).map(([id, s]) => [id, s.size]));
    rows.push({ key, sessions: 50, questions, perSession: questions / 50, checks, predicts, predictVerified, variety });
    expect(problems.filter((p) => p.key === key)).toEqual([]);
  });
  it('writes the evidence', () => {
    save('practice-results.json', { rows, problems });
    expect(rows.length).toBe(LESSONS.length);
  });
});
