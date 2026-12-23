import { Link } from 'react-router-dom';
import CodeWorkbench from '../execution/CodeWorkbench';
import { getLanguage } from '../execution';

/** Python only, as in Phase 2 (kept as a stable address); the full playground is at /playground. */
export default function PythonRunnerPage({ manager }) {
  const lang = getLanguage('python');
  return (
    <div className="container page runner-page">
      <header>
        <h1>Python runner</h1>
        <p className="lead">
          Your code runs <strong>in your browser</strong>, inside a sandbox that cannot see your VLP account, cookies or saved
          data and has no network access. Limits: {lang.limits.timeMs / 1000} s and {lang.limits.outputChars.toLocaleString('en')} characters
          of output per run; Python standard library only.
        </p>
      </header>
      <CodeWorkbench languages={['python']} heading="Python" {...(manager ? { manager } : {})} />
      <p className="small muted">C++ and Java too: <Link to="/playground">open the code playground</Link>.</p>
    </div>
  );
}
