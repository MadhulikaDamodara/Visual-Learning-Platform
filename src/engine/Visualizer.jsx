import { useCallback, useMemo, useState } from 'react';
import { Pause, Play, Shuffle, SkipBack, SkipForward, StepBack, StepForward } from 'lucide-react';
import { usePlayer, SPEEDS } from './usePlayer';
import CodePanel from './CodePanel';
import { describeRun } from '../lessons/complexity';
import { createRng, predictOptions } from '../practice/generators';

const humanize = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

function formatValue(v) {
  if (v === null || v === undefined) return '—';
  if (Array.isArray(v)) return `[${v.map(formatValue).join(', ')}]`;
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

const formatAll = (fields, input) => Object.fromEntries(fields.map((f) => [f.name, f.format(input[f.name])]));

/**
 * The interactive visualization: input panel → trace → player → view + code.
 * `lesson.visual` provides: fields, defaults, presets, random, validate, trace, View, legend.
 */
export default function Visualizer({ lesson }) {
  const v = lesson.visual;
  const [input, setInput] = useState(v.defaults);
  const [drafts, setDrafts] = useState(() => formatAll(v.fields, v.defaults));
  const [error, setError] = useState('');

  const { steps, traceError } = useMemo(() => {
    try {
      return { steps: v.trace(input), traceError: '' };
    } catch (e) {
      return { steps: [], traceError: e.message };
    }
  }, [v, input]);

  const player = usePlayer(steps);
  const restartPlayer = player.reset;
  const step = player.step;
  const run = useMemo(() => describeRun(v.complexity, input, steps.at(-1)), [v.complexity, input, steps]);

  // ── Predict-before-you-step mode (ED-06) ────────────────────────────────
  // At steps where the lesson knows a typical misconception, "Step forward" first asks
  // what happens next. Options follow the same rules as practice questions.
  const [predictOn, setPredictOn] = useState(false);
  const [quiz, setQuiz] = useState(null); // { index, options, answer, picked }
  const [score, setScore] = useState({ right: 0, asked: 0 });
  const [asked, setAsked] = useState({ steps, done: new Set() });
  if (asked.steps !== steps) { setAsked({ steps, done: new Set() }); setQuiz(null); } // new input → ask again
  const questionAt = useCallback((i) => (lesson.predict ? predictOptions({
    steps, i, input, misconceptions: lesson.predict.misconceptions, usePastSteps: lesson.predict.usePastSteps ?? true,
    rng: createRng(i + 1), requireMisconception: true, sameWording: true,
  }) : null), [lesson.predict, steps, input]);
  const stepForward = () => {
    if (quiz) return;
    if (predictOn && !asked.done.has(player.index)) {
      const q = questionAt(player.index);
      if (q) {
        asked.done.add(player.index);
        setQuiz({ ...q, index: player.index, picked: null });
        return;
      }
    }
    player.next();
  };
  const stepBack = () => { setQuiz(null); player.prev(); };
  const pick = (k) => {
    if (!quiz || quiz.picked !== null) return;
    setQuiz({ ...quiz, picked: k });
    setScore((sc) => ({ right: sc.right + (k === quiz.answer ? 1 : 0), asked: sc.asked + 1 }));
  };
  const continueAfterQuiz = () => { setQuiz(null); player.next(); };

  const apply = useCallback((nextDrafts = drafts) => {
    const next = {};
    for (const f of v.fields) {
      const r = f.parse(nextDrafts[f.name]);
      if (r.error) { setError(r.error); return; }
      next[f.name] = r.value;
    }
    const problem = v.validate?.(next);
    if (problem) { setError(problem); return; }
    setError('');
    setInput(next);
    restartPlayer(); // loading an input always restarts at step 1, even if it equals the current one (audit D-A4)
  }, [drafts, v, restartPlayer]);

  const load = (value) => {
    setDrafts(formatAll(v.fields, value));
    setError('');
    setInput(value);
    restartPlayer();
  };

  const onKeyDown = (e) => {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === ' ' && tag !== 'BUTTON') { e.preventDefault(); if (!predictOn) player.toggle(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepForward(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepBack(); }
    else if (e.key === 'Home') { e.preventDefault(); player.reset(); }
    else if (e.key === 'End') { e.preventDefault(); player.end(); }
  };

  const View = v.View;

  return (
    <div className="viz" onKeyDown={onKeyDown}>
      {/* ── Input ─────────────────────────────── */}
      <form
        className="viz-input"
        onSubmit={(e) => { e.preventDefault(); apply(); }}
        aria-label="Visualization input"
      >
        <div className="viz-fields">
          {v.fields.map((f) => (
            <label key={f.name} className="field">
              <span className="field-label">{f.label}</span>
              {f.kind === 'select' ? (
                <select
                  value={drafts[f.name]}
                  onChange={(e) => {
                    const nd = { ...drafts, [f.name]: e.target.value };
                    setDrafts(nd);
                    apply(nd);
                  }}
                >
                  {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input
                  type="text"
                  inputMode={f.kind === 'number' ? 'numeric' : undefined}
                  value={drafts[f.name]}
                  placeholder={f.placeholder}
                  aria-describedby={f.help ? `help-${f.name}` : undefined}
                  onChange={(e) => setDrafts({ ...drafts, [f.name]: e.target.value })}
                />
              )}
              {f.help && <span id={`help-${f.name}`} className="field-help">{f.help}</span>}
            </label>
          ))}
        </div>
        <div className="viz-input-actions">
          <button type="submit" className="btn btn-primary btn-sm">Apply input</button>
          {v.random && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => load(v.random())}>
              <Shuffle size={14} aria-hidden="true" /> Random
            </button>
          )}
          {v.presets?.length > 0 && (
            <select
              className="preset-select"
              aria-label="Preset examples"
              value=""
              onChange={(e) => { const p = v.presets[Number(e.target.value)]; if (p) load(p.input); }}
            >
              <option value="">Presets…</option>
              {v.presets.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}
            </select>
          )}
        </div>
        {(error || traceError) && <p className="form-error" role="alert">{error || traceError}</p>}
      </form>

      <div className="viz-grid">
        {/* ── Stage + controls ───────────────────── */}
        <div className="viz-main">
          <div
            className="viz-stage"
            role="group"
            tabIndex={0}
            aria-label="Visualization. Keyboard: Space play or pause, Left and Right arrows step, Home and End jump."
          >
            {step ? <View state={step.state} step={step} /> : <p className="muted">No steps to show.</p>}
          </div>

          {v.legend?.length > 0 && (
            <ul className="legend" aria-label="Legend">
              {v.legend.map((l) => (
                <li key={l.mark}><span className={`swatch mark-${l.mark}`} aria-hidden="true" />{l.label}</li>
              ))}
            </ul>
          )}

          {step && (
            <div className="step-info">
              <div className="step-head">
                <span className="step-count">Step {player.index + 1} of {player.total}</span>
                <span className="counters">
                  {Object.entries(step.counters).map(([k, val]) => (
                    <span key={k} className="chip">{humanize(k)}: <b>{val}</b></span>
                  ))}
                </span>
              </div>
              <p className="step-message" aria-live={player.playing ? 'off' : 'polite'}>{step.message}</p>
            </div>
          )}

          {v.complexity && (
            <section className="complexity-strip" aria-label="Complexity">
              <span><strong>Time</strong> {v.complexity.time}</span>
              <span><strong>Extra space</strong> {v.complexity.space}</span>
              {run && (
                <span className="complexity-run">
                  <strong>This input:</strong> {run.label} = {run.value} {run.op} {run.formula} = {run.limit}
                  {run.note && <span className="muted"> ({run.note})</span>}
                </span>
              )}
            </section>
          )}

          <div className="controls" role="group" aria-label="Playback controls">
            <button type="button" className="icon-btn" onClick={player.reset} disabled={player.atStart} aria-label="Reset to first step" title="Reset (Home)"><SkipBack size={18} /></button>
            <button type="button" className="icon-btn" onClick={stepBack} disabled={player.atStart} aria-label="Step backward" title="Step backward (←)"><StepBack size={18} /></button>
            <button type="button" className="icon-btn icon-btn-primary" onClick={player.toggle} disabled={player.total <= 1 || predictOn} aria-label={player.playing ? 'Pause' : 'Play'} title={predictOn ? 'Play is off while predicting — step forward instead' : 'Play / Pause (Space)'}>
              {player.playing ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <button type="button" className="icon-btn" onClick={stepForward} disabled={player.atEnd || Boolean(quiz)} aria-label="Step forward" title="Step forward (→)"><StepForward size={18} /></button>
            <button type="button" className="icon-btn" onClick={player.end} disabled={player.atEnd} aria-label="Jump to last step" title="Last step (End)"><SkipForward size={18} /></button>
            <label className="speed">
              <span>Speed</span>
              <select value={player.speed} onChange={(e) => player.setSpeed(Number(e.target.value))} aria-label="Playback speed">
                {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
              </select>
            </label>
          </div>
          {player.total > 1 && (
            <input
              type="range"
              className="scrubber"
              min={0}
              max={player.total - 1}
              value={player.index}
              onChange={(e) => player.goTo(Number(e.target.value))}
              aria-label="Step position"
              aria-valuetext={`Step ${player.index + 1} of ${player.total}`}
            />
          )}
          {lesson.predict && (
            <div className="predict-bar">
              <label className="check-inline">
                <input type="checkbox" checked={predictOn} onChange={(e) => { setPredictOn(e.target.checked); setQuiz(null); if (e.target.checked) player.pause?.(); }} />
                {' '}Predict before you step
              </label>
              {score.asked > 0 && <span className="small muted" role="status">Predictions: {score.right} / {score.asked} correct</span>}
            </div>
          )}
          {quiz && (
            <section className="predict-quiz" aria-label="Predict the next step">
              <p className="practice-prompt">What happens next?</p>
              <div className="options">
                {quiz.options.map((o, k) => {
                  let cls = 'option';
                  if (quiz.picked !== null) cls += k === quiz.answer ? ' is-correct' : k === quiz.picked ? ' is-wrong' : '';
                  return (
                    <button key={o} type="button" className={cls} onClick={() => pick(k)} disabled={quiz.picked !== null} aria-pressed={quiz.picked === k}>
                      <span className="opt-letter" aria-hidden="true">{String.fromCharCode(65 + k)}</span><span>{o}</span>
                    </button>
                  );
                })}
              </div>
              {quiz.picked !== null && (
                <div className={`feedback ${quiz.picked === quiz.answer ? 'is-correct' : 'is-wrong'}`} role="status">
                  <p className="feedback-title">{quiz.picked === quiz.answer ? 'Correct!' : 'Not quite — watch the next step.'}</p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={continueAfterQuiz}>Continue</button>
                </div>
              )}
            </section>
          )}
          <p className="kbd-hint">Keyboard: <kbd>Space</kbd> play/pause · <kbd>←</kbd>/<kbd>→</kbd> step · <kbd>Home</kbd>/<kbd>End</kbd></p>
        </div>

        {/* ── Code + variables ───────────────────── */}
        <aside className="viz-side">
          <CodePanel code={lesson.code} activeLine={step?.line ?? null} lineNotes={lesson.lineNotes} />
          {step && Object.keys(step.vars).length > 0 && (
            <section className="vars" aria-label="Variables">
              <h4>Variables</h4>
              <table>
                <tbody>
                  {Object.entries(step.vars).map(([k, val]) => (
                    <tr key={k}><th scope="row"><code>{k}</code></th><td><code>{formatValue(val)}</code></td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
