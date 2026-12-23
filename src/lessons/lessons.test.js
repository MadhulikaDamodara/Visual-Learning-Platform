import { describe, expect, it } from 'vitest';
import { LESSONS, getLesson, lessonKey } from './index';
import { createRng, prepareSession } from '../practice/generators';
import { describeRun } from './complexity';
import { parseCodeSet } from '../engine/codeMarkers';
import { CURRICULUM, catalogStats, lessonStatus } from '../data/catalog';
import LEGACY_CONTENT from '../data/legacyContent';
import { INTERACTIVE_KEYS, READING_KEYS, COVERED_BY } from '../data/lessonKeys';

const CHOICE_TYPES = new Set(['mcq', 'predict-next', 'predict-output', 'find-error', 'fill-line']);

describe('lesson registry', () => {
  it('has exactly the interactive lessons listed in lessonKeys.js, with unique keys', () => {
    expect(LESSONS).toHaveLength(INTERACTIVE_KEYS.length);
    const keys = LESSONS.map((l) => lessonKey(l.topicId, l.subtopicId));
    expect(new Set(keys).size).toBe(LESSONS.length);
  });

  it('every lesson exists in the curriculum catalogue', () => {
    for (const l of LESSONS) {
      const topic = CURRICULUM.find((t) => t.id === l.topicId);
      expect(topic, l.topicId).toBeTruthy();
      expect(topic.subtopics.some((s) => s.id === l.subtopicId), `${l.topicId}/${l.subtopicId}`).toBe(true);
      expect(lessonStatus(l.topicId, l.subtopicId)).toBe('interactive');
    }
  });

  it('every legacy reading lesson exists in the catalogue and is not also interactive', () => {
    for (const key of Object.keys(LEGACY_CONTENT)) {
      const [t, s] = key.split('/');
      expect(CURRICULUM.find((x) => x.id === t)?.subtopics.some((x) => x.id === s), key).toBe(true);
      expect(getLesson(t, s), key).toBeNull();
    }
  });

  it('catalogue statistics add up', () => {
    const s = catalogStats();
    expect(s.interactive).toBe(LESSONS.length);
    expect(s.reading).toBe(READING_KEYS.length);
    expect(s.interactive + s.reading + s.covered + s.planned).toBe(s.subtopics);
    expect(s.covered).toBe(Object.keys(COVERED_BY).length);
  });

  it('the lightweight key lists match the real lesson modules exactly', () => {
    expect([...INTERACTIVE_KEYS].sort()).toEqual(LESSONS.map((l) => lessonKey(l.topicId, l.subtopicId)).sort());
    expect([...READING_KEYS].sort()).toEqual(Object.keys(LEGACY_CONTENT).sort());
  });

  it('all practice question ids are globally unique', () => {
    const ids = LESSONS.flatMap((l) => l.practice().map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe.each(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]))('lesson %s', (key, lesson) => {
  const code = parseCodeSet(lesson.code);

  it('has all ten learning sections filled in', () => {
    const c = lesson.content;
    expect(lesson.title && lesson.summary).toBeTruthy();
    expect(c.introduction.length).toBeGreaterThan(80);
    expect(c.motivation.length).toBeGreaterThan(40);
    expect(c.realWorld.length).toBeGreaterThanOrEqual(3);
    expect(c.concepts.length).toBeGreaterThanOrEqual(4);
    expect(c.howItWorks.length).toBeGreaterThanOrEqual(3);
    expect(c.complexity.rows.length).toBeGreaterThanOrEqual(3);
    expect(c.advantages.length).toBeGreaterThanOrEqual(2);
    expect(c.limitations.length).toBeGreaterThanOrEqual(2);
    expect(c.mistakes.length).toBeGreaterThanOrEqual(3);
  });

  it('provides pseudocode, Python, C++ and Java', () => {
    expect(Object.keys(code).sort()).toEqual(['cpp', 'java', 'pseudo', 'python']);
  });

  it('every marker has an explanation and every language marks the same keys', () => {
    const keys = new Set(Object.keys(code.pseudo.lineMap));
    for (const lang of ['python', 'cpp', 'java']) expect(new Set(Object.keys(code[lang].lineMap)), lang).toEqual(keys);
    for (const k of keys) expect(lesson.lineNotes[k], `lineNote for ${k}`).toBeTruthy();
  });

  it('default input, presets and random inputs are valid and produce well-formed traces', () => {
    const v = lesson.visual;
    const inputs = [v.defaults, ...(v.presets ?? []).map((p) => p.input)];
    if (v.random) for (let i = 0; i < 15; i++) inputs.push(v.random());
    for (const input of inputs) {
      // Round-trip through the text fields exactly as the UI does.
      const parsed = {};
      for (const f of v.fields) {
        const r = f.parse(f.format(input[f.name]));
        expect(r.error, `${f.name}: ${JSON.stringify(input[f.name])}`).toBeUndefined();
        parsed[f.name] = r.value;
      }
      expect(v.validate?.(parsed) ?? null).toBeNull();
      const steps = v.trace(parsed);
      expect(steps.length).toBeGreaterThan(1);
      for (const s of steps) {
        expect(typeof s.message).toBe('string');
        if (s.line !== null) expect(code.pseudo.lineMap[s.line], `step line "${s.line}" has no code marker`).toBeTruthy();
      }
    }
  });

  it('answer checks still hold after the options are shuffled, and catch a wrong answer key (ED-08)', () => {
    for (const seed of [1, 2, 3]) {
      for (const q of prepareSession(lesson.practice(createRng(seed)), createRng(seed))) {
        if (!q.check || q.check.length === 0) continue; // checks that do not read the key are covered below
        expect(q.check(q), `${q.id} after shuffling`).toBe(true);
        const wrong = { ...q, answer: (q.answer + 1) % q.options.length };
        expect(q.check(wrong), `${q.id} must reject a wrong key`).toBe(false);
      }
    }
  });

  it('has at least 5 practice questions of at least 3 different types, all well-formed', () => {
    const qs = lesson.practice();
    expect(qs.length).toBeGreaterThanOrEqual(5);
    expect(new Set(qs.map((q) => q.type)).size).toBeGreaterThanOrEqual(3);
    for (const q of qs) {
      expect(q.prompt, q.id).toBeTruthy();
      expect(q.explanation, q.id).toBeTruthy();
      expect(q.hint, `${q.id} hint`).toBeTruthy();
      if (CHOICE_TYPES.has(q.type)) {
        expect(q.options.length, q.id).toBeGreaterThanOrEqual(2);
        expect(new Set(q.options).size, `${q.id} options distinct`).toBe(q.options.length);
        expect(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, q.id).toBe(true);
      } else {
        expect(q.type).toBe('trace');
        expect(Array.isArray(q.answer) && q.answer.every(Number.isFinite), q.id).toBe(true);
      }
      if (q.check) expect(q.check(q), `${q.id} answer check`).toBe(true);
    }
  });
});

describe('complexity in the Visualize tab (AU-08)', () => {
  it.each(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]))('%s: measured work never contradicts the stated bound', (_key, lesson) => {
    const c = lesson.visual.complexity;
    expect(c?.time && c?.space && typeof c.run, 'complexity spec').toBe('function');
    const v = lesson.visual;
    const inputs = [v.defaults, ...(v.presets ?? []).map((p) => p.input)];
    if (v.random) for (let i = 0; i < 25; i++) inputs.push(v.random());
    for (const input of inputs) {
      const r = describeRun(c, input, v.trace(input).at(-1));
      expect(Number.isFinite(r.value) && Number.isFinite(r.limit), JSON.stringify(input)).toBe(true);
      expect(r.holds, `${r.label} = ${r.value} ${r.op} ${r.formula} = ${r.limit} for ${JSON.stringify(input)}`).toBe(true);
    }
  });
});
