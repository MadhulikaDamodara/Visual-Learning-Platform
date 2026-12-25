// Builds docs/17_EVIDENCE/dsa-audit/COVERAGE_MATRIX.md from the audit result files (node scripts/audit/report.mjs).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const D = 'docs/17_EVIDENCE/dsa-audit';
const j = (f) => JSON.parse(readFileSync(`${D}/${f}`, 'utf8'));
const generic = j('generic-results.json'); const ex = j('exhaustive-results.json'); const pr = j('practice-results.json');
const br = j('browser-lifecycle-results.json'); const lay = j('layout-keyboard-contrast-results.json'); const xl = j('xlang-results.json'); const py = j('pyodide-results.json');
const fix = JSON.parse(readFileSync('e2e/fixtures/dsa-audit.json', 'utf8'));
const refTests = readdirSync('src/algorithms').filter((f) => f.endsWith('.test.js')).map((f) => [f, readFileSync(`src/algorithms/${f}`, 'utf8')]);
const lines = ['# DSA audit — coverage matrix (generated)', '', 'One row per interactive lesson. Columns: generic = inputs traced through all invariants (defaults, presets, 40 seeded random, boundary strings); exh = exhaustive/randomized family checks against independent references (E = exhaustive, R = seeded random); practice = questions generated over 50 sessions (computed checks, re-traced predict questions); browser = lifecycle checks + code-highlight checks; layout = phone/tablet without horizontal scroll; xlang = Python/C++/Java runs agreeing (as written + input variants, relaxed numeric match); pyodide = Python listing output identical in the browser runner and CPython; ref = existing per-algorithm test files that exercise this lesson’s tracer.', '', '| Lesson | generic | exh | practice | browser | layout | xlang | pyodide | ref |', '|---|---|---|---|---|---|---|---|---|'];
for (const L of fix) {
  const g = generic.rows.find((r) => r.key === L.key);
  const e = ex.families.filter((f) => f.key === L.key).map((f) => `${f.mode === 'exhaustive' ? 'E' : 'R'} ${f.run}`).join(', ') || '—';
  const p = pr.rows.find((r) => r.key === L.key);
  const b = br.rows.find((r) => r.key === L.key);
  const lo = lay.layout.filter((r) => r.key === L.key);
  const x = xl.results.find((r) => r.lesson === L.key.replace('/', '__'));
  const xr = x?.runs ? `${x.runs.filter((r) => r.relaxed).length}/${x.runs.length}` : '—';
  const y = py.rows.find((r) => r.key === L.key);
  const lesson = L.key.split('/')[1];
  const refs = refTests.filter(([, t]) => t.includes(`'${lesson}'`) || t.toLowerCase().includes(lesson.replace(/-/g, ''))).length;
  lines.push(`| ${L.key} | ${g ? `${g.traced}/${g.inputs}` : '—'} | ${e} | ${p ? `${p.questions} (${p.checks} checks, ${p.predictVerified} re-traced)` : '—'} | ${b ? `${b.checks} + ${b.codeChecks}` : '—'} | ${lo.length ? (lo.every((r) => r.overflowPx <= 1 && r.stepButton) ? 'ok' : 'FAIL') : 'tablet ok'} | ${xr} | ${y ? (y.same ? 'same' : 'DIFF') : '—'} | ${refs || '—'} |`);
}
writeFileSync(`${D}/COVERAGE_MATRIX.md`, `${lines.join('\n')}\n`);
const exModes = ex.families.reduce((a, f) => { a[f.mode] = (a[f.mode] ?? 0) + f.run; return a; }, {});
console.log(JSON.stringify({ exModes, families: ex.families.length }));
