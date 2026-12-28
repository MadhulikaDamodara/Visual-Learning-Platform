import { Link } from 'react-router-dom';
import CodeWorkbench from '../execution/CodeWorkbench';

/** Free experimentation in Python, C++ and Java (Phase 5). Drafts stay in this browser only. */
export default function PlaygroundPage({ manager }) {
  return (
    <div className="container page runner-page">
      <header>
        <h1>Code playground</h1>
        <p className="lead">
          Write and run your own programs. <strong>Python</strong> runs in your browser, in a sandbox.{' '}
          <strong>C++ and Java</strong> run on a separate execution server when this VLP installation has one and you are signed in;
          otherwise the editor says why they are unavailable.
        </p>
        <p className="small muted">
          Drafts are saved in this browser only (never on the server). On a shared computer, use <em>Clear saved drafts</em> when you finish.
          Each lesson also has its own editor under <em>Try it</em> — see the <Link to="/dsa">lessons</Link>.
        </p>
      </header>
      <CodeWorkbench draftScope="playground" heading="Playground" {...(manager ? { manager } : {})} />
    </div>
  );
}
