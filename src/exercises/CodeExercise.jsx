import { useId, useRef, useState } from 'react';
import { CircleCheck, CircleX, ClipboardCheck, Lightbulb } from 'lucide-react';
import Markdown, { InlineMarkdown } from '../components/Markdown';
import { useProgress } from '../context/ProgressContext';
import CodeWorkbench from '../execution/CodeWorkbench';
import { executionManager, getLanguage } from '../execution';
import { checkOutput, NOT_JUDGED } from './checker';
import { DIFFICULTY_LABELS, questionIdFor } from './index';

const showText = (s) => (s === '' ? '(empty)' : s.replace(/\n$/, ''));

/**
 * One coding exercise (Phase 6): prompt, sample tests, the code workbench, and "Check my
 * solution", which runs every test through the same ExecutionManager as Run — Python in the
 * browser, C++/Java on the execution server. The outcome is stored as a practice attempt
 * (question type 'write-code'), so it counts towards the lesson's mastery.
 *
 * Honest grading: these are PRACTICE checks. The tests are part of the page and the comparison
 * happens in the browser, so they are not secret or tamper-proof; the UI says so.
 */
export default function CodeExercise({ exercise, manager = executionManager, headingLevel = 3 }) {
  const { recordAttempt } = useProgress();
  const [checking, setChecking] = useState(null);         // { done, total } while checking
  const [report, setReport] = useState(null);             // { language, results, passed, notJudged }
  const [hints, setHints] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);
  const stopRef = useRef(null);
  const ids = { title: useId(), report: useId() };
  const H = `h${headingLevel}`;
  const samples = exercise.tests.filter((t) => t.visibility === 'sample');
  const starters = Object.fromEntries(Object.entries(exercise.languages).map(([k, v]) => [k, v.starter]));
  const languages = Object.keys(exercise.languages).filter((l) => getLanguage(l));

  async function check(language, source) {
    const ctrl = new AbortController();
    stopRef.current = ctrl;
    setReport(null);
    const results = [];
    let notJudged = null;
    for (const [i, test] of exercise.tests.entries()) {
      setChecking({ done: i, total: exercise.tests.length });
      const r = await manager.run({ language, source, stdin: test.stdin }, { signal: ctrl.signal });   // one at a time: per-user run limit
      if (NOT_JUDGED.has(r.status)) { notJudged = r; break; }
      results.push({ test, result: r, passed: r.status === 'ok' && checkOutput(exercise.check.strategy, r.stdout, test.expected) });
      if (r.status === 'compile_error') break;   // every test would fail the same way
    }
    stopRef.current = null;
    setChecking(null);
    const passed = !notJudged && results.length === exercise.tests.length && results.every((x) => x.passed);
    setReport({ language, results, passed, notJudged });
    if (!notJudged) {
      recordAttempt({ lessonKey: exercise.lessonKey, questionId: questionIdFor(exercise), questionType: 'write-code', correct: passed, hintUsed: hints > 0 || showExplanation });
    }
    if (passed) setShowExplanation(true);
  }

  const passedCount = report?.results.filter((x) => x.passed).length ?? 0;
  const firstFail = report?.results.find((x) => !x.passed)?.test.id;

  return (
    <article className="exercise card" aria-labelledby={ids.title}>
      <header className="exercise-head">
        <H id={ids.title}>{exercise.title}</H>
        <span className={`badge diff-${exercise.difficulty}`}>{DIFFICULTY_LABELS[exercise.difficulty]}</span>
      </header>
      <Markdown text={exercise.prompt} />
      {samples.length > 0 && (
        <div className="exercise-samples">
          <p className="small"><strong>Examples</strong></p>
          <table className="io-table">
            <thead><tr><th scope="col">Input</th><th scope="col">Expected output</th></tr></thead>
            <tbody>{samples.map((t) => <tr key={t.id}><td><pre>{showText(t.stdin)}</pre></td><td><pre>{t.expected}</pre></td></tr>)}</tbody>
          </table>
        </div>
      )}
      <CodeWorkbench
        languages={languages} starters={starters} stdin={samples[0]?.stdin ?? ''} draftScope={`exercise/${exercise.id}`}
        manager={manager} heading={exercise.title} compact
        extraActions={({ language, source, running, canRun }) => (
          checking
            ? <button type="button" className="btn" onClick={() => stopRef.current?.abort()}>Stop checking ({checking.done}/{checking.total})</button>
            : <button type="button" className="btn btn-success" disabled={running || !canRun} onClick={() => check(language, source)}><ClipboardCheck size={16} aria-hidden="true" /> Check my solution</button>
        )}
      />
      <p className="small muted">
        <strong>Practice check:</strong> your program runs on {exercise.tests.length} tests ({samples.length} shown above, the rest revealed after checking).
        The tests are part of this page and checked in your browser, so this is for learning, not an exam.
      </p>

      <div aria-live="polite" id={ids.report}>
        {checking && <p className="small" role="status">Checking… test {checking.done + 1} of {checking.total}</p>}
        {report?.notJudged && (
          <p className="notice" role="status">Your solution could not be checked: {report.notJudged.message || 'the language is not available here.'} Nothing was recorded.</p>
        )}
        {report && !report.notJudged && (
          <div className={`exercise-report ${report.passed ? 'is-pass' : 'is-fail'}`}>
            <p role="status">
              {report.passed
                ? <><CircleCheck size={16} aria-hidden="true" /> <strong>All {exercise.tests.length} tests passed.</strong> Saved to your progress.</>
                : <><CircleX size={16} aria-hidden="true" /> <strong>{passedCount} of {exercise.tests.length} tests passed.</strong> Saved to your progress; try again.</>}
            </p>
            <ul className="test-list">
              {report.results.map(({ test, result, passed }) => (
                <li key={test.id} className={passed ? 'is-pass' : 'is-fail'}>
                  <details open={test.id === firstFail}>
                    <summary>{passed ? '✓' : '✗'} Test “{test.id}” {test.visibility === 'sample' ? '(example)' : ''} — {passed ? 'passed' : result.status === 'ok' ? 'wrong output' : result.status.replace('_', ' ')}</summary>
                    <dl className="io-detail">
                      <dt>Input</dt><dd><pre>{showText(test.stdin)}</pre></dd>
                      <dt>Expected</dt><dd><pre>{test.expected}</pre></dd>
                      <dt>Your output</dt><dd><pre>{showText(result.stdout) || '(none)'}</pre></dd>
                      {(result.compileOutput || result.stderr) && <><dt>Errors</dt><dd><pre className="is-error">{result.compileOutput || result.stderr}</pre></dd></>}
                    </dl>
                  </details>
                </li>
              ))}
            </ul>
            {report.results.length < exercise.tests.length && !report.passed && (
              <p className="small muted">The remaining tests were not run because the program did not compile.</p>
            )}
          </div>
        )}
      </div>

      <div className="exercise-help">
        {exercise.hints.slice(0, hints).map((h, i) => <p key={h} className="hint"><Lightbulb size={14} aria-hidden="true" /> <strong>Hint {i + 1}:</strong> <InlineMarkdown text={h} /></p>)}
        {hints < exercise.hints.length && (
          <button type="button" className="btn btn-sm" onClick={() => setHints((n) => n + 1)}>
            <Lightbulb size={14} aria-hidden="true" /> {hints === 0 ? 'Show a hint' : 'Another hint'} ({hints + 1} of {exercise.hints.length})
          </button>
        )}
        {!showExplanation
          ? <button type="button" className="btn btn-sm" onClick={() => setShowExplanation(true)}>Show the explanation</button>
          : <div className="explanation"><strong>Explanation.</strong> <InlineMarkdown text={exercise.explanation} /></div>}
      </div>
    </article>
  );
}
