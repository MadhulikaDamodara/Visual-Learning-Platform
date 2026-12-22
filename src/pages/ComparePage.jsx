import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Pause, Play, Shuffle, SkipBack, StepBack, StepForward } from 'lucide-react';
import ArrayView from '../engine/views/ArrayView';
import { listField } from '../engine/fields';
import { randomInts } from '../engine/inputs';
import { SPEEDS, usePlayer } from '../engine/usePlayer';
import { LESSONS, lessonKey } from '../lessons';
import { COMPLEXITY } from '../lessons/complexity';

/**
 * Comparison mode (Stage 1 audit ED-05): the same input through two sorting
 * algorithms side by side, stepping in lockstep, plus every sort's counters for
 * that input. Each panel runs the lesson's own tracer, so the numbers are the real ones.
 */
const SORTS = LESSONS.filter((l) => l.topicId === 'sorting');
const byId = (id) => SORTS.find((l) => l.subtopicId === id) ?? SORTS[0];
const field = listField('array', 'Array', { minLength: 2, maxLength: 12, min: -99, max: 99 }, '2–12 whole numbers');
const PRESETS = [
  { label: 'Random-looking [5, 1, 4, 2, 8, 7, 3, 6]', array: [5, 1, 4, 2, 8, 7, 3, 6] },
  { label: 'Already sorted', array: [1, 2, 3, 4, 5, 6, 7, 8] },
  { label: 'Reversed', array: [8, 7, 6, 5, 4, 3, 2, 1] },
  { label: 'Nearly sorted', array: [1, 2, 4, 3, 5, 6, 8, 7] },
  { label: 'Many duplicates', array: [3, 1, 3, 2, 1, 3, 2, 1] },
];
const secondCounter = (counters) => Object.entries(counters).find(([k]) => k !== 'comparisons') ?? ['—', 0];

export default function ComparePage() {
  const [params, setParams] = useSearchParams();
  const a = byId(params.get('a') ?? 'bubble-sort');
  const b = byId(params.get('b') ?? 'merge-sort');
  const [array, setArray] = useState(PRESETS[0].array);
  const [draft, setDraft] = useState(field.format(PRESETS[0].array));
  const [error, setError] = useState('');

  const traceA = useMemo(() => a.visual.trace({ array }), [a, array]);
  const traceB = useMemo(() => b.visual.trace({ array }), [b, array]);
  const longest = useMemo(() => Array.from({ length: Math.max(traceA.length, traceB.length) }), [traceA, traceB]);
  const player = usePlayer(longest);

  const table = useMemo(() => SORTS.map((l) => {
    const last = l.visual.trace({ array }).at(-1);
    const [otherName, other] = secondCounter(last.counters);
    return { lesson: l, comparisons: last.counters.comparisons, otherName, other, steps: l.visual.trace({ array }).length };
  }), [array]);
  const maxCmp = Math.max(1, ...table.map((r) => r.comparisons));
  const fewest = Math.min(...table.map((r) => r.comparisons));

  const apply = (e) => {
    e.preventDefault();
    const r = field.parse(draft);
    if (r.error) { setError(r.error); return; }
    setError('');
    setArray(r.value);
  };
  const load = (arr) => { setArray(arr); setDraft(field.format(arr)); setError(''); };
  const choose = (side, id) => setParams((p) => { const n = new URLSearchParams(p); n.set(side, id); return n; }, { replace: true });

  const panel = (lesson, steps, side) => {
    const step = steps[Math.min(player.index, steps.length - 1)];
    const finished = player.index >= steps.length - 1;
    return (
      <section className="card compare-panel" aria-label={`${side}: ${lesson.title}`}>
        <label className="field">
          <span className="field-label">Algorithm {side}</span>
          <select value={lesson.subtopicId} onChange={(e) => choose(side === 'A' ? 'a' : 'b', e.target.value)}>
            {SORTS.map((l) => <option key={l.subtopicId} value={l.subtopicId}>{l.title}</option>)}
          </select>
        </label>
        <div className="compare-stage"><ArrayView state={step.state} /></div>
        <div className="step-head">
          <span className="step-count">{finished ? `Finished after ${steps.length} steps` : `Step ${player.index + 1} of ${steps.length}`}</span>
          <span className="counters">{Object.entries(step.counters).map(([k, v]) => <span key={k} className="chip">{k}: <b>{v}</b></span>)}</span>
        </div>
        <p className="step-message">{step.message}</p>
      </section>
    );
  };

  return (
    <div className="container page">
      <header className="page-head">
        <h1>Compare sorting algorithms</h1>
        <p className="muted">Run the same input through two sorts at once and step them together, then compare all six on that input. Try sorted, reversed and nearly sorted inputs — the best algorithm changes.</p>
      </header>

      <form className="viz-input" onSubmit={apply} aria-label="Comparison input">
        <div className="viz-fields">
          <label className="field">
            <span className="field-label">{field.label}</span>
            <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)} aria-describedby="compare-help" />
            <span id="compare-help" className="field-help">{field.help}</span>
          </label>
        </div>
        <div className="viz-input-actions">
          <button type="submit" className="btn btn-primary btn-sm">Apply input</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => load(randomInts(8, 1, 60))}><Shuffle size={14} aria-hidden="true" /> Random</button>
          <select className="preset-select" aria-label="Preset examples" value="" onChange={(e) => { const p = PRESETS[Number(e.target.value)]; if (p) load(p.array); }}>
            <option value="">Presets…</option>
            {PRESETS.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}
          </select>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>

      <div className="compare-grid">
        {panel(a, traceA, 'A')}
        {panel(b, traceB, 'B')}
      </div>

      <div className="controls" role="group" aria-label="Playback controls for both algorithms">
        <button type="button" className="icon-btn" onClick={player.reset} disabled={player.atStart} aria-label="Reset both"><SkipBack size={18} /></button>
        <button type="button" className="icon-btn" onClick={player.prev} disabled={player.atStart} aria-label="Step both backward"><StepBack size={18} /></button>
        <button type="button" className="icon-btn icon-btn-primary" onClick={player.toggle} aria-label={player.playing ? 'Pause' : 'Play both'}>{player.playing ? <Pause size={20} /> : <Play size={20} />}</button>
        <button type="button" className="icon-btn" onClick={player.next} disabled={player.atEnd} aria-label="Step both forward"><StepForward size={18} /></button>
        <label className="speed"><span>Speed</span>
          <select value={player.speed} onChange={(e) => player.setSpeed(Number(e.target.value))} aria-label="Playback speed">{SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}</select>
        </label>
      </div>

      <section className="card" aria-labelledby="all-sorts">
        <h2 id="all-sorts" className="h3">All six sorts on [{array.join(', ')}]</h2>
        <table className="simple-table compare-table">
          <thead><tr><th scope="col">Algorithm</th><th scope="col">Comparisons</th><th scope="col">Moves</th><th scope="col">Steps shown</th><th scope="col">Time complexity</th></tr></thead>
          <tbody>
            {table.map((r) => (
              <tr key={r.lesson.subtopicId} className={r.comparisons === fewest ? 'is-best' : ''}>
                <th scope="row"><Link to={`/dsa/sorting/${r.lesson.subtopicId}?tab=visualize`}>{r.lesson.title}</Link></th>
                <td>
                  <span className="cmp-bar" style={{ width: `${(r.comparisons / maxCmp) * 100}%` }} aria-hidden="true" />
                  <span className="cmp-value">{r.comparisons}{r.comparisons === fewest && <span className="small"> (fewest)</span>}</span>
                </td>
                <td>{r.other} <span className="small muted">{r.otherName}</span></td>
                <td>{r.steps}</td>
                <td className="small">{COMPLEXITY[lessonKey('sorting', r.lesson.subtopicId)]?.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small muted">Counts come from running each algorithm on this exact input. "Moves" is the algorithm's own write counter (swaps, shifts or writes), so it is not directly comparable between algorithms.</p>
      </section>
    </div>
  );
}
