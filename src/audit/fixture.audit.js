/**
 * Builds the expected values for the browser audit (e2e/dsa-audit.spec.js): for every lesson the exact step
 * messages and highlighted code lines of the default input, the first/last messages of every preset, and the
 * formatted text of one preset for the custom-input check. Computed from the lessons' own traces.
 */
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { LESSONS, lessonKey } from '../lessons';
import { parseCodeSet } from '../engine/codeMarkers';

it('writes the browser-audit fixture', () => {
  const out = LESSONS.map((l) => {
    const v = l.visual;
    const steps = v.trace(v.defaults);
    const parsed = parseCodeSet(l.code);
    const code = Object.fromEntries(Object.entries(parsed).map(([lang, p]) => [lang, Object.fromEntries(Object.entries(p.lineMap).map(([k, nums]) => [k, nums.map((n) => p.lines[n - 1]).join('\n')]))]));
    const presets = (v.presets ?? []).map((p, i) => { const s = v.trace(p.input); return { i, label: p.label, first: s[0].message, last: s.at(-1).message, n: s.length }; });
    const textFields = v.fields.filter((f) => f.kind !== 'select');
    const custom = v.presets?.length && textFields.length ? { values: Object.fromEntries(v.fields.map((f) => [f.label, f.kind === 'select' ? null : f.format(v.presets.at(-1).input[f.name])]).filter(([, x]) => x !== null)), first: presets.at(-1).first, last: presets.at(-1).last, selects: v.fields.filter((f) => f.kind === 'select').map((f) => ({ label: f.label, value: v.presets.at(-1).input[f.name] })) } : null;
    return { key: lessonKey(l.topicId, l.subtopicId), title: l.title, messages: steps.map((s) => s.message), lines: steps.map((s) => s.line), code, langs: Object.keys(parsed), presets, custom, firstTextField: textFields[0]?.label ?? null };
  });
  mkdirSync('e2e/fixtures', { recursive: true });
  writeFileSync('e2e/fixtures/dsa-audit.json', JSON.stringify(out));
});
