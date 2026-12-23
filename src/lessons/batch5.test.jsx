import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
// Batch 5 (Stage 1 audit ED-07): worked examples and prerequisite links.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ProgressProvider } from '../context/ProgressContext';
import { AppRoutes } from '../App';
import { LESSONS, lessonKey } from './index';
import { PREREQUISITES, dependentsOf, prerequisitesOf } from './prerequisites';
import { describeLesson } from '../data/catalog';
import { WorkedExample } from '../pages/LessonPage';
import * as generators from '../practice/generators';

beforeEach(() => { globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('offline'))); });
afterEach(() => { delete globalThis.fetch; });

describe('prerequisites (ED-07)', () => {
  it('every key and every prerequisite is an existing interactive or reading lesson, never itself', () => {
    for (const [key, list] of Object.entries(PREREQUISITES)) {
      expect(['interactive', 'reading'], key).toContain(describeLesson(key)?.status);
      for (const p of list) {
        expect(p).not.toBe(key);
        expect(['interactive', 'reading'], `${key} → ${p}`).toContain(describeLesson(p)?.status);
      }
    }
  });

  it('has no cycles (a learning order exists)', () => {
    const state = {};
    const visit = (k, path = []) => {
      expect(path, `cycle: ${[...path, k].join(' → ')}`).not.toContain(k);
      if (state[k] === 'done') return;
      for (const p of prerequisitesOf(k)) visit(p, [...path, k]);
      state[k] = 'done';
    };
    Object.keys(PREREQUISITES).forEach((k) => visit(k));
  });

  it('almost every interactive lesson has prerequisites or dependents', () => {
    const linked = LESSONS.filter((l) => { const k = lessonKey(l.topicId, l.subtopicId); return prerequisitesOf(k).length || dependentsOf(k).length; });
    expect(linked.length).toBe(LESSONS.length);
  });

  it('the Learn tab shows "Before this lesson" links', async () => {
    render(<MemoryRouter initialEntries={['/dsa/graphs/bfs']}><AuthProvider><ProgressProvider><AppRoutes /></ProgressProvider></AuthProvider></MemoryRouter>);
    const nav = await screen.findByRole('navigation', { name: 'Related lessons' });
    expect(within(nav).getByRole('link', { name: /Queue › Simple Queue/ })).toHaveAttribute('href', '/dsa/queue/simple-queue');
  });
});

describe('worked examples (ED-07)', () => {
  it.each(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]))('%s renders snapshots taken from its own trace', (_k, lesson) => {
    const { unmount, container } = render(<WorkedExample lesson={lesson} />);
    const steps = lesson.visual.trace(lesson.visual.defaults);
    const items = container.querySelectorAll('.worked-step');
    expect(items.length).toBeGreaterThanOrEqual(Math.min(3, steps.length));
    expect(items[items.length - 1]).toHaveTextContent(steps.at(-1).message);
    unmount();
  });
});

describe('mastery (ED-04)', () => {
  it('QUESTION_COUNTS matches the real number of questions of every lesson', async () => {
    const { QUESTION_COUNTS } = await import('../data/lessonKeys');
    const LEGACY = (await import('../data/legacyContent')).default;
    for (const l of LESSONS) expect(QUESTION_COUNTS[lessonKey(l.topicId, l.subtopicId)], lessonKey(l.topicId, l.subtopicId)).toBe(l.practice().length);
    for (const [k, c] of Object.entries(LEGACY)) expect(QUESTION_COUNTS[k], k).toBe((c.quiz ?? []).length);
  });

  it('the dashboard counts mastered lessons separately from completed and opened ones', async () => {
    const { summarize } = await import('../pages/Dashboard');
    const { masteryTotal } = await import('../data/lessonKeys');
    const enough = Math.ceil(0.8 * masteryTotal('sorting/bubble-sort'));   // questions + coding exercise (Phase 6)
    const latest = { 'sorting/bubble-sort': Object.fromEntries(Array.from({ length: enough }, (_, k) => [`q${k}`, true])), 'graphs/bfs': { a: true } };
    const s = summarize({ progress: { 'graphs/bfs': { status: 'in_progress' } }, bookmarks: {}, stats: { total: 6, correct: 6, byLesson: {}, latest } });
    expect(s.mastered).toEqual(['sorting/bubble-sort']); // mastered without "Mark complete"
    expect(s.completed).toEqual([]);
    expect(s.inProgress).toEqual(['graphs/bfs']);
  });

  const KEY = 'sorting/bubble-sort';
  const seed = (results) => localStorage.setItem('vlp_guest_v1', JSON.stringify({ progress: {}, bookmarks: {}, activity: [], attempts: results.map(([questionId, correct]) => ({ lessonKey: KEY, questionId, questionType: 'mcq', correct, hintUsed: false, createdAt: '2026-01-01T00:00:00Z' })) }));
  const ids = () => LESSONS.find((l) => lessonKey(l.topicId, l.subtopicId) === KEY).practice().map((q) => q.id);

  it('the lesson header shows mastery separately from "Completed"', async () => {
    const total = (await import('../data/lessonKeys')).masteryTotal(KEY);   // 7 questions + 1 coding exercise
    const needed = Math.ceil(0.8 * total);
    seed(ids().slice(0, needed - 1).map((id) => [id, true]));
    const first = render(<MemoryRouter initialEntries={[`/dsa/${KEY}`]}><AuthProvider><ProgressProvider><AppRoutes /></ProgressProvider></AuthProvider></MemoryRouter>);
    expect(await screen.findByText(new RegExp(`Mastery ${needed - 1}/${total}`))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mark complete/ })).toBeInTheDocument();
    first.unmount();
    seed(ids().slice(0, needed).map((id) => [id, true]));
    render(<MemoryRouter initialEntries={[`/dsa/${KEY}`]}><AuthProvider><ProgressProvider><AppRoutes /></ProgressProvider></AuthProvider></MemoryRouter>);
    expect(await screen.findByText('Mastered')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mark complete/ })).toBeInTheDocument(); // mastery does not tick "Completed" by itself
  });

  it('a practice session that reaches mastery offers "Mark lesson complete"', async () => {
    const userEvent = (await import('@testing-library/user-event')).default;
    const { useProgress } = await import('../context/ProgressContext');
    const Practice = (await import('../practice/Practice')).default;
    const needed = Math.ceil(0.8 * (await import('../data/lessonKeys')).masteryTotal(KEY));
    seed(ids().slice(0, needed - 1).map((id) => [id, true]));
    const lesson = LESSONS.find((l) => lessonKey(l.topicId, l.subtopicId) === KEY);
    const fifth = ids()[needed - 1];
    const build = (rng) => lesson.practice(rng).filter((q) => q.id === fifth);
    let progress;
    function Grab() { progress = useProgress(); return null; }
    const user = userEvent.setup();
    render(<MemoryRouter><AuthProvider><ProgressProvider><Grab /><Practice lessonKey={KEY} build={build} seed={3} /></ProgressProvider></AuthProvider></MemoryRouter>);
    const q = build((await import('../practice/generators')).createRng(3))[0];
    if (q.type === 'trace') await user.type(screen.getByRole('textbox'), q.answer.join(', '));
    else await user.click(within(screen.getByRole('radiogroup')).getByText(q.options[q.answer], { exact: true }));
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText('Correct!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'See results' }));
    expect(screen.getByText('Lesson mastered')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark lesson complete' }));
    expect(progress.isCompleted(KEY)).toBe(true);
  });
});

describe('predict-before-you-step mode (ED-06)', () => {
  const { predictOptions, createRng, messageShape } = generators;

  it.each(LESSONS.map((l) => [lessonKey(l.topicId, l.subtopicId), l]))('%s: every question is fair and its answer is the real next step', (_k, lesson) => {
    const v = lesson.visual;
    const inputs = [v.defaults, ...(v.presets ?? []).map((p) => p.input)];
    if (v.random) for (let k = 0; k < 10; k++) inputs.push(v.random());
    let asked = 0;
    for (const input of inputs) {
      const steps = v.trace(input);
      const shapes = new Set(steps.map((s) => messageShape(s.message)));
      for (let i = 0; i < steps.length - 1; i++) {
        const q = predictOptions({ steps, i, input, misconceptions: lesson.predict.misconceptions, usePastSteps: lesson.predict.usePastSteps ?? true, rng: createRng(i + 1), requireMisconception: true, sameWording: true });
        if (!q) continue;
        asked++;
        expect(q.options[q.answer]).toBe(steps[i + 1].message);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(q.fromMisconception).toBeGreaterThanOrEqual(1);
        for (const o of q.options) {
          expect(o).not.toMatch(/undefined|NaN/);
          expect(shapes.has(messageShape(o)), `${o}`).toBe(true);
        }
        const later = new Set(steps.slice(i + 2).map((s) => s.message));
        q.options.forEach((o, k) => { if (k !== q.answer) expect(later.has(o)).toBe(false); });
      }
    }
    expect(asked, 'predict mode should have questions for this lesson').toBeGreaterThan(0);
  });

  it('asks before stepping, scores the answer and then advances', async () => {
    const userEvent = (await import('@testing-library/user-event')).default;
    const Visualizer = (await import('../engine/Visualizer')).default;
    const lesson = LESSONS.find((l) => l.subtopicId === 'bubble-sort');
    const user = userEvent.setup();
    render(<Visualizer lesson={lesson} />);
    await user.click(screen.getByRole('checkbox', { name: /Predict before you step/ }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
    const steps = lesson.visual.trace(lesson.visual.defaults);
    // Step forward until a question appears.
    let guard = 0;
    while (!screen.queryByRole('region', { name: 'Predict the next step' }) && guard++ < steps.length) {
      await user.click(screen.getByRole('button', { name: 'Step forward' }));
    }
    const quiz = screen.getByRole('region', { name: 'Predict the next step' });
    const at = Number(screen.getByText(/^Step \d+ of/).textContent.match(/Step (\d+)/)[1]) - 1;
    expect(screen.getByRole('button', { name: 'Step forward' })).toBeDisabled();
    await user.click(within(quiz).getByRole('button', { name: new RegExp(steps[at + 1].message.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 40)) }));
    expect(within(quiz).getByText('Correct!')).toBeInTheDocument();
    expect(screen.getByText('Predictions: 1 / 1 correct')).toBeInTheDocument();
    await user.click(within(quiz).getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(`Step ${at + 2} of ${steps.length}`)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Predict the next step' })).not.toBeInTheDocument();
  });
});

describe('comparison mode (ED-05)', () => {
  const open = (path = '/compare') => render(<MemoryRouter initialEntries={[path]}><AuthProvider><ProgressProvider><AppRoutes /></ProgressProvider></AuthProvider></MemoryRouter>);

  it('runs two sorts on the same input in lockstep with their real counters', async () => {
    const userEvent = (await import('@testing-library/user-event')).default;
    const user = userEvent.setup();
    open('/compare?a=bubble-sort&b=selection-sort');
    const a = await screen.findByRole('region', { name: 'A: Bubble Sort' });
    const b = screen.getByRole('region', { name: 'B: Selection Sort' });
    await user.click(screen.getByRole('button', { name: 'Step both forward' }));
    expect(within(a).getByText(/^Step 2 of/)).toBeInTheDocument();
    expect(within(b).getByText(/^Step 2 of/)).toBeInTheDocument();
    // jump: step many times; both end in sorted order
    for (let k = 0; k < 80; k++) await user.click(screen.getByRole('button', { name: 'Step both forward' })).catch(() => {});
    expect(within(a).getByText(/Finished after/)).toBeInTheDocument();
    expect(within(b).getByText(/Finished after/)).toBeInTheDocument();
  }, 30000);

  it('the table reports every sort\'s real comparison count for the input', async () => {
    const userEvent = (await import('@testing-library/user-event')).default;
    const user = userEvent.setup();
    open();
    const input = await screen.findByRole('textbox', { name: /Array/ });
    await user.clear(input);
    await user.type(input, '1, 2, 3, 4, 5, 6');
    await user.click(screen.getByRole('button', { name: 'Apply input' }));
    const table = screen.getByRole('table');
    for (const l of LESSONS.filter((x) => x.topicId === 'sorting')) {
      const row = within(table).getByRole('row', { name: new RegExp(l.title) });
      expect(row).toHaveTextContent(String(l.visual.trace({ array: [1, 2, 3, 4, 5, 6] }).at(-1).counters.comparisons));
    }
    // On sorted input, bubble and insertion sort need only n − 1 = 5 comparisons: the fewest.
    expect(within(table).getByRole('row', { name: /Bubble Sort/ })).toHaveTextContent('5 (fewest)');
    expect(within(table).getByRole('row', { name: /Insertion Sort/ })).toHaveTextContent('5 (fewest)');
  });

  it('sorting lessons link to the comparison', async () => {
    open('/dsa/sorting/insertion-sort');
    expect(await screen.findByRole('link', { name: /Compare Insertion Sort with another sort/ })).toHaveAttribute('href', '/compare?a=insertion-sort&b=merge-sort');
  });
});

describe('fill in the missing line (AU-09, short-term)', () => {
  it('the bank matches the current Python listings (rebuild with npm run build:fill-bank if this fails)', async () => {
    const FILL_BANK = (await import('../practice/fillLineBank.json')).default;
    const { parseMarkedCode } = await import('../engine/codeMarkers');
    expect(Object.keys(FILL_BANK).length).toBeGreaterThanOrEqual(23);
    for (const [key, entries] of Object.entries(FILL_BANK)) {
      const lesson = LESSONS.find((l) => lessonKey(l.topicId, l.subtopicId) === key);
      expect(lesson, key).toBeTruthy();
      const lines = parseMarkedCode(lesson.code.python).lines;
      for (const e of entries) {
        expect(lines[e.index].trimEnd(), `${key} line ${e.index}`).toBe(e.original);
        expect(lesson.lineNotes[e.key], `${key}: note for ${e.key}`).toBeTruthy();
        expect(e.wrong.length).toBeGreaterThanOrEqual(2);
        expect(new Set(e.wrong.map((w) => w.trim())).size).toBe(e.wrong.length);
        for (const w of e.wrong) expect(w.trim()).not.toBe(e.original.trim());
      }
    }
  });

  it('each session asks about a line with the real line as the answer', () => {
    for (const lesson of LESSONS) {
      for (let seed = 1; seed <= 15; seed++) {
        const q = lesson.practice(generators.createRng(seed)).find((x) => x.type === 'fill-line');
        if (!q) continue;
        expect(q.options[q.answer]).toBe(q.fill.entry.original.trim());
        expect(q.code).toContain('# ← missing line');
        expect(q.code).not.toContain(q.fill.entry.original);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(new Set(q.options).size).toBe(q.options.length);
      }
    }
    const withFill = LESSONS.filter((l) => l.practice().some((q) => q.type === 'fill-line'));
    expect(withFill.length).toBeGreaterThanOrEqual(23);
  });
});

describe('every question the app can produce is accepted by the server (contract)', () => {
  // Read the server's own rules, so the two sides cannot drift apart again (Batch 5 found
  // that 'fill-line' answers were rejected by the API: wrong type list and an id with ':').
  const py = readFileSync(resolvePath(__dirname, '../../backend/app/validation.py'), 'utf8');
  const sql = readFileSync(resolvePath(__dirname, '../../backend/app/db.py'), 'utf8');
  const idRe = new RegExp(py.match(/QUESTION_ID_RE = re\.compile\(r"(.+)"\)/)[1]);
  const types = new Set([...py.match(/QUESTION_TYPES = \{([^}]*)\}/)[1].matchAll(/"([\w-]+)"/g)].map((m) => m[1]));
  // The CHECK of the newest migration that rebuilds the table (rollback constants come after the list).
  const migrations = sql.slice(sql.indexOf('MIGRATIONS = ['), sql.indexOf('\n]', sql.indexOf('MIGRATIONS = [')));
  const lastCheck = [...migrations.matchAll(/_rebuild_attempts\("([^"]+)"\)/g)].at(-1)[1];
  const dbTypes = new Set([...lastCheck.matchAll(/'([\w-]+)'/g)].map((m) => m[1]));

  it('the API and the database allow the same question types', () => {
    expect([...types].sort()).toEqual([...dbTypes].sort());
  });

  it('interactive lessons: every id and type passes validation', () => {
    for (const lesson of LESSONS) {
      for (let seed = 1; seed <= 5; seed++) {
        for (const q of lesson.practice(generators.createRng(seed))) {
          expect(idRe.test(q.id), `${lesson.subtopicId}: id ${q.id}`).toBe(true);
          expect(types.has(q.type), `${lesson.subtopicId}: type ${q.type}`).toBe(true);
        }
      }
    }
  });

  it('reading lessons: quiz ids (lesson#index) pass validation', async () => {
    const LEGACY = (await import('../data/legacyContent.js')).default;
    for (const [key, c] of Object.entries(LEGACY)) {
      (c.quiz ?? []).forEach((_, i) => expect(idRe.test(`${key}#${i}`), key).toBe(true));
    }
  });
});

describe('Phase 6: coding exercises are counted consistently', () => {
  it('EXERCISE_COUNTS matches exercises.json, and every exercise belongs to a real interactive lesson', async () => {
    const { EXERCISE_COUNTS } = await import('../data/lessonKeys');
    const { EXERCISES } = await import('../exercises');
    const counts = {};
    for (const e of EXERCISES) counts[e.lessonKey] = (counts[e.lessonKey] ?? 0) + 1;
    expect(counts).toEqual(EXERCISE_COUNTS);
    for (const e of EXERCISES) expect(LESSONS.some((l) => lessonKey(l.topicId, l.subtopicId) === e.lessonKey), e.lessonKey).toBe(true);
  });
});
