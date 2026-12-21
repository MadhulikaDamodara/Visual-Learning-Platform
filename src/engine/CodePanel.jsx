import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGUAGE_LABELS, parseCodeSet } from './codeMarkers';
import { useCodeRunner, runnerConfigured } from '../hooks/useCodeRunner';

const ORDER = ['pseudo', 'python', 'cpp', 'java'];

/**
 * Read-only code viewer that highlights the line(s) for the current step.
 * Props:
 *   code       { pseudo, python, cpp, java } — marked sources (see codeMarkers.js)
 *   activeLine marker key of the current step, or null
 *   lineNotes  { key: 'explanation of that line' }
 */
export default function CodePanel({ code, activeLine = null, lineNotes = {}, defaultLang = 'pseudo' }) {
  const parsed = useMemo(() => parseCodeSet(code), [code]);
  const langs = ORDER.filter((l) => parsed[l]);
  const [lang, setLang] = useState(langs.includes(defaultLang) ? defaultLang : langs[0]);
  const current = parsed[lang] ?? parsed[langs[0]];
  const active = new Set((activeLine && current?.lineMap[activeLine]) || []);
  const scrollRef = useRef(null);

  // Keep the highlighted line in view as the animation runs — scrolling ONLY the code box.
  // (element.scrollIntoView would also scroll the whole page and make it jump on every step.)
  useEffect(() => {
    const box = scrollRef.current;
    const el = box?.querySelector('.code-line.is-active');
    if (!box || !el) return;
    const top = el.offsetTop; // .code-body is position: relative, so this is relative to the box
    if (top < box.scrollTop) box.scrollTop = top - 8;
    else if (top + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + el.offsetHeight - box.clientHeight + 8;
  }, [activeLine, lang]);

  if (!current) return null;

  return (
    <section className="code-panel" aria-label="Code">
      <div className="code-tabs" role="tablist" aria-label="Code language">
        {langs.map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={l === lang}
            className={`code-tab${l === lang ? ' is-active' : ''}`}
            onClick={() => setLang(l)}
          >
            {LANGUAGE_LABELS[l] ?? l}
          </button>
        ))}
      </div>
      <pre className="code-body" ref={scrollRef} tabIndex={0} aria-label={`${LANGUAGE_LABELS[lang]} source`}>
        {current.lines.map((text, i) => {
          const n = i + 1;
          const on = active.has(n);
          return (
            <div key={n} className={`code-line${on ? ' is-active' : ''}`} aria-current={on ? 'step' : undefined}>
              <span className="code-ln" aria-hidden="true">{n}</span>
              <code>{text || ' '}</code>
            </div>
          );
        })}
      </pre>
      <div className="code-note" aria-live="polite">
        {activeLine && lineNotes[activeLine]
          ? <><strong>This line: </strong>{lineNotes[activeLine]}</>
          : <span className="muted">Step through the visualization to see which line runs and why.</span>}
      </div>
      {lang !== 'pseudo' && runnerConfigured() && <RunBox code={current.text} lang={lang} />}
    </section>
  );
}

/** Optional live execution — only shown when VITE_PISTON_URL points at a Piston server you host. */
function RunBox({ code, lang }) {
  const { output, error, running, run } = useCodeRunner();
  return (
    <div className="run-box">
      <button type="button" className="btn btn-sm btn-success" disabled={running} onClick={() => run(code, lang)}>
        {running ? 'Running…' : `Run ${LANGUAGE_LABELS[lang]}`}
      </button>
      {(output || error) && <pre className={`run-output${error ? ' is-error' : ''}`}>{error || output}</pre>}
    </div>
  );
}
