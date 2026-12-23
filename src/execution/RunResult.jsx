import { STATUS_LABELS } from './contract';

/** Renders one ExecutionResult (shared by every editor and exercise). */
export default function RunResult({ result, outputChars = 65_536 }) {
  return (
    <div className={`run-result is-${result.status}`} data-status={result.status}>
      <p className="run-result-head">
        <strong>{STATUS_LABELS[result.status]}</strong>
        {result.timeMs !== null && <span className="small"> · {result.timeMs} ms</span>}
        {result.exitCode !== null && result.exitCode !== 0 && <span className="small"> · exit code {result.exitCode}</span>}
        {result.runtime && <span className="small muted"> · {result.runtime}</span>}
      </p>
      {result.message && <p className="run-message">{result.message}</p>}
      {result.compileOutput && <pre className="run-pre is-error" data-stream="compile">{result.compileOutput}</pre>}
      {result.stdout && <pre className="run-pre" data-stream="stdout">{result.stdout}</pre>}
      {!result.stdout && result.status === 'ok' && <p className="muted">(no output)</p>}
      {result.stderr && <pre className="run-pre is-error" data-stream="stderr">{result.stderr}</pre>}
      {result.truncated && <p className="run-message">Output was cut off at {outputChars.toLocaleString('en')} characters.</p>}
    </div>
  );
}
