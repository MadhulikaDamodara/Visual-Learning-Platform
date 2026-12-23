import { useMemo, useState } from 'react';
import { CheckCircle2, Lightbulb, RotateCcw, XCircle } from 'lucide-react';
import { createRng, grade, prepareSession, randomSeed } from './generators';
import { useProgress } from '../context/ProgressContext';

export const TYPE_LABELS = {
  mcq: 'Concept check',
  'predict-next': 'Predict the next step',
  'predict-output': 'Predict the output',
  'find-error': 'Find the error',
  trace: 'Trace the algorithm',
  'fill-line': 'Fill in the missing line',
  'write-code': 'Write the code',
};

/**
 * Practice session for one lesson. Parent must key this component by lesson
 * so state never leaks between lessons (the original quiz crashed because of that).
 * Props: lessonKey, and either `build` ((rng) => questions, e.g. lesson.practice) or a
 * fixed `questions` array. Every session — including "Practise again" — gets a new
 * random seed, so generated questions use new inputs and options are reshuffled (ED-01).
 * `seed` fixes the first session (tests).
 */
export default function Practice({ lessonKey, questions: fixedQuestions, build, seed: initialSeed }) {
  const { recordAttempt, lessonStats, masteryOf, isCompleted, setStatus } = useProgress();
  const [seed, setSeed] = useState(() => initialSeed ?? randomSeed());
  const questions = useMemo(() => {
    const source = build ? build(createRng(seed)) : fixedQuestions;
    return source ? prepareSession(source, createRng(seed ^ 0x5bd1e995)) : source;
  }, [build, fixedQuestions, seed]);
  const [idx, setIdx] = useState(0);
  const [response, setResponse] = useState('');
  const [result, setResult] = useState(null); // { correct, error? }
  const [hintShown, setHintShown] = useState(false);
  const [score, setScore] = useState({ correct: 0, answered: 0 });
  const [finished, setFinished] = useState(false);

  // All-time totals come from server-side aggregation (accounts) or running totals (guests), never from the capped attempt list (AU-04).
  const history = lessonStats(lessonKey);

  if (!questions?.length) return <p className="muted">No practice questions for this lesson yet.</p>;

  const q = questions[Math.min(idx, questions.length - 1)];
  const isChoice = q.type !== 'trace';

  const submit = (e) => {
    e?.preventDefault();
    if (result) return;
    if (response === '' || response === null) return;
    const r = grade(q, response);
    if (r.error) { setResult({ correct: false, error: r.error, retry: true }); return; }
    setResult(r);
    setScore((s) => ({ correct: s.correct + (r.correct ? 1 : 0), answered: s.answered + 1 }));
    recordAttempt({ lessonKey, questionId: q.id, questionType: q.type, correct: r.correct, hintUsed: hintShown });
  };

  const next = () => {
    if (idx + 1 >= questions.length) { setFinished(true); return; }
    setIdx(idx + 1);
    setResponse('');
    setResult(null);
    setHintShown(false);
  };

  const restart = () => {
    setSeed(randomSeed()); // a new session: new inputs, new option order
    setIdx(0); setResponse(''); setResult(null); setHintShown(false); setScore({ correct: 0, answered: 0 }); setFinished(false);
  };

  if (finished) {
    const pct = Math.round((score.correct / questions.length) * 100);
    return (
      <div className="card practice-summary" role="status">
        <h3>Session complete</h3>
        <p className="big-score">{score.correct} / {questions.length} <span className="muted">({pct}%)</span></p>
        <p>{pct === 100 ? 'Excellent — every answer correct.' : pct >= 60 ? 'Good work. Revisit the questions you missed in the Visualize tab.' : 'Review the Learn tab, step through the visualization, then try again.'}</p>
        <MasteryNote mastery={masteryOf(lessonKey)} completed={isCompleted(lessonKey)} onComplete={() => setStatus(lessonKey, 'completed')} />
        <button type="button" className="btn btn-primary" onClick={restart}><RotateCcw size={16} aria-hidden="true" /> Practise again</button>
        <p className="small muted">The next session uses new inputs and a new answer order.</p>
      </div>
    );
  }

  return (
    <div className="card practice">
      <div className="practice-head">
        <span className="badge">{TYPE_LABELS[q.type] ?? q.type}</span>
        <span className="muted">Question {idx + 1} of {questions.length}</span>
        <span className="muted">Score {score.correct}/{score.answered}</span>
      </div>
      <div className="practice-progress" aria-hidden="true">
        {questions.map((_, i) => <span key={i} className={i < idx ? 'done' : i === idx ? 'current' : ''} />)}
      </div>

      <form onSubmit={submit}>
        <fieldset disabled={Boolean(result && !result.retry)}>
          <legend className="practice-prompt">{q.prompt}</legend>
          {q.code && <pre className="md-code practice-code"><code>{q.code}</code></pre>}
          {isChoice ? (
            <div className="options" role="radiogroup" aria-label="Answer options">
              {q.options.map((opt, i) => {
                let cls = 'option';
                if (result && !result.retry) {
                  if (i === q.answer) cls += ' is-correct';
                  else if (String(i) === String(response)) cls += ' is-wrong';
                } else if (String(i) === String(response)) cls += ' is-selected';
                return (
                  <label key={i} className={cls}>
                    <input type="radio" name={`q-${q.id}`} value={i} checked={String(i) === String(response)} onChange={() => setResponse(String(i))} />
                    <span className="opt-letter" aria-hidden="true">{String.fromCharCode(65 + i)}</span>
                    <span className={q.type === 'find-error' || q.type === 'fill-line' ? 'mono' : ''}>{opt}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <label className="field">
              <span className="field-label">Your answer (comma-separated numbers)</span>
              <input type="text" value={response} onChange={(e) => { setResponse(e.target.value); if (result?.retry) setResult(null); }} placeholder="e.g. 1, 2, 3" />
            </label>
          )}
        </fieldset>

        {result?.retry && <p className="form-error" role="alert">{result.error}</p>}

        {!result || result.retry ? (
          <div className="row-gap">
            <button type="submit" className="btn btn-primary" disabled={response === ''}>Check answer</button>
            {!hintShown && q.hint && (
              <button type="button" className="btn btn-ghost" onClick={() => setHintShown(true)}>
                <Lightbulb size={16} aria-hidden="true" /> Show hint
              </button>
            )}
          </div>
        ) : null}
        {hintShown && q.hint && (!result || result.retry) && <p className="hint" role="note"><Lightbulb size={16} aria-hidden="true" /> {q.hint}</p>}
      </form>

      {result && !result.retry && (
        <div className={`feedback ${result.correct ? 'is-correct' : 'is-wrong'}`} role="status">
          <p className="feedback-title">
            {result.correct ? <><CheckCircle2 size={18} aria-hidden="true" /> Correct!</> : <><XCircle size={18} aria-hidden="true" /> Not quite.</>}
          </p>
          {!result.correct && q.type === 'trace' && <p>Expected: <code>{q.answer.join(', ')}</code></p>}
          <p>{q.explanation}</p>
          <button type="button" className="btn btn-primary" onClick={next}>{idx + 1 >= questions.length ? 'See results' : 'Next question'}</button>
        </div>
      )}

      {history.total > 0 && (
        <p className="muted small practice-history">All-time on this lesson: {history.correct} correct of {history.total} attempts.</p>
      )}
    </div>
  );
}

/** After a session: how close the student is to mastery, and a shortcut to mark the lesson complete (ED-04). */
function MasteryNote({ mastery, completed, onComplete }) {
  if (!mastery.total) return null;
  if (!mastery.mastered) {
    return <p className="small muted">Mastery: {mastery.correct} of {mastery.total} questions answered correctly the last time ({mastery.needed} needed to master this lesson).</p>;
  }
  return (
    <div className="mastery-note">
      <p><strong>Lesson mastered</strong> — {mastery.correct} of {mastery.total} questions correct on your latest answers.</p>
      {!completed && <button type="button" className="btn btn-ghost btn-sm" onClick={onComplete}>Mark lesson complete</button>}
    </div>
  );
}
