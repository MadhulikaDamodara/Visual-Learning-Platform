import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, RotateCcw, Square } from 'lucide-react';
import { executionManager, getLanguage, STATUS_LABELS } from '../execution';
import { useExecution } from '../execution/useExecution';

const LANGUAGE = 'python';

const RUNTIME_MESSAGES = {
  idle: 'Python has not started yet.',
  loading: 'Starting Python in your browser… (the first time can take a few seconds)',
  ready: 'Python is ready.',
  failed: 'Python could not start.',
  unsupported: 'Python cannot run safely in this browser.',
  unavailable: 'Python is not available here.',
};

/**
 * Python runner (Phase 2 preview). A plain text area on purpose: the code editor and
 * lesson integration arrive in later phases. Runs entirely in the browser, in a sandbox.
 */
export default function PythonRunnerPage({ manager = executionManager }) {
  const lang = getLanguage(LANGUAGE);
  const [source, setSource] = useState(lang.starter);
  const [stdin, setStdin] = useState(lang.sampleStdin);
  const { runtime, running, result, run, stop, restart } = useExecution(manager, LANGUAGE);
  const ids = { code: useId(), input: useId(), output: useId() };

  const usable = runtime.status !== 'unsupported' && runtime.status !== 'unavailable';
  const canRun = usable && !running && runtime.status !== 'failed';

  return (
    <div className="container page runner-page">
      <header>
        <h1>Python runner <span className="badge">Preview</span></h1>
        <p className="lead">
          Your code runs <strong>in your browser</strong>, inside a sandbox that cannot see your VLP account, cookies or
          saved data and has no network access. Limits: {lang.limits.timeMs / 1000} s and {lang.limits.outputChars.toLocaleString('en')} characters
          of output per run; Python standard library only.
        </p>
      </header>

      <div className={`runner-status is-${runtime.status}`} role="status" aria-live="polite">
        {/* A specific reason replaces the generic message rather than repeating it. */}
        <span>{running ? 'Running your program…' : (runtime.status !== 'ready' && runtime.reason) || (RUNTIME_MESSAGES[runtime.status] ?? runtime.status)}</span>
        {runtime.runtime && runtime.status === 'ready' && <span className="small"> · {runtime.runtime}</span>}
        {runtime.status === 'failed' && (
          <button type="button" className="btn btn-sm" onClick={restart}><RotateCcw size={14} aria-hidden="true" /> Retry</button>
        )}
      </div>
      {runtime.status === 'unsupported' && (
        <p className="notice" role="note">
          For your safety VLP only runs Python inside a sandbox, and this browser cannot provide one. Try a current version of
          Chrome, Edge, Firefox or Safari. Lessons, visualizations and practice still work normally.
        </p>
      )}

      <div className="runner-grid">
        <div className="field">
          <label className="field-label" htmlFor={ids.code}>Python code</label>
          <textarea id={ids.code} className="code-input" spellCheck={false} rows={14} value={source}
            onChange={(e) => setSource(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={ids.input}>Input (stdin)</label>
          <textarea id={ids.input} className="code-input" spellCheck={false} rows={5} value={stdin}
            onChange={(e) => setStdin(e.target.value)} />
          <p className="small muted">Each <code>input()</code> reads the next line.</p>
        </div>
      </div>

      <div className="runner-actions">
        <button type="button" className="btn btn-primary" disabled={!canRun} onClick={() => run(source, stdin)}>
          <Play size={16} aria-hidden="true" /> Run
        </button>
        <button type="button" className="btn" disabled={!running} onClick={stop}>
          <Square size={16} aria-hidden="true" /> Stop
        </button>
        <button type="button" className="btn" disabled={!usable} onClick={restart} title="Start a fresh Python (clears everything from earlier runs)">
          <RotateCcw size={16} aria-hidden="true" /> Restart Python
        </button>
      </div>

      <section className="runner-output" aria-labelledby={ids.output} aria-live="polite">
        <h2 id={ids.output}>Output</h2>
        {!result && <p className="muted">{running ? 'Running…' : 'Run your program to see its output here.'}</p>}
        {result && (
          <div className={`run-result is-${result.status}`} data-status={result.status}>
            <p className="run-result-head">
              <strong>{STATUS_LABELS[result.status]}</strong>
              {result.timeMs !== null && <span className="small"> · {result.timeMs} ms</span>}
              {result.exitCode !== null && result.exitCode !== 0 && <span className="small"> · exit code {result.exitCode}</span>}
            </p>
            {result.message && <p className="run-message">{result.message}</p>}
            {result.compileOutput && <pre className="run-pre is-error" data-stream="compile">{result.compileOutput}</pre>}
            {result.stdout && <pre className="run-pre" data-stream="stdout">{result.stdout}</pre>}
            {!result.stdout && result.status === 'ok' && <p className="muted">(no output)</p>}
            {result.stderr && <pre className="run-pre is-error" data-stream="stderr">{result.stderr}</pre>}
            {result.truncated && <p className="run-message">Output was cut off at {lang.limits.outputChars.toLocaleString('en')} characters and the program was stopped.</p>}
          </div>
        )}
      </section>

      <p className="small muted">
        This is a preview of code execution; the code editor and running lesson code come later. <Link to="/dsa">Back to lessons</Link>
      </p>
    </div>
  );
}
