import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Eraser, Play, RotateCcw, Square, Undo2 } from 'lucide-react';
import { useOptionalAuth } from '../context/AuthContext';
import CodeEditor from './CodeEditor';
import RunResult from './RunResult';
import { clearAllDrafts, loadDraft, saveDraft } from './drafts';
import { executionManager, getLanguage } from './index';
import { useExecution } from './useExecution';

const MESSAGES = {
  browser: {
    idle: (l) => `${l} has not started yet.`,
    loading: (l) => `Starting ${l} in your browser… (the first time can take a few seconds)`,
    ready: (l) => `${l} is ready.`,
    failed: (l) => `${l} could not start.`,
    unsupported: (l) => `${l} cannot run safely in this browser.`,
    unavailable: (l) => `${l} is not available here.`,
  },
  server: {
    idle: (l) => `Checking whether ${l} can run here…`,
    loading: (l) => `Checking whether ${l} can run here…`,
    ready: (l) => `${l} runs on the execution server.`,
    failed: (l) => `${l} is not available right now.`,
    unavailable: (l) => `${l} is not available here.`,
  },
};
const WHERE = {
  browser: 'runs in your browser, in a sandbox with no access to your account and no network',
  server: 'runs on a separate execution server, never in your browser or the VLP server',
};

/**
 * The code workbench (Phase 5): one editor for every registered language, with input, Run, Stop,
 * Reset, drafts and results. It knows nothing about a particular engine — the ExecutionManager
 * and the language registry decide where code runs.
 *
 *   languages  language ids to offer (default: all three)
 *   starters   { [language]: starter code } (default: the registry's starter)
 *   stdin      initial input
 *   draftScope where drafts are kept (e.g. "playground" or a lesson key); null = no drafts
 *   onResult   called with (result, { language, source, stdin }) after every run
 *   extraActions  buttons to add, or a function ({ language, source, stdin, running, canRun }) => buttons
 */
export default function CodeWorkbench({
  languages = ['python', 'cpp', 'java'], starters = {}, stdin: initialStdin, draftScope = null,
  onResult, manager = executionManager, heading = 'Code', compact = false, extraActions = null,
}) {
  const available = languages.map(getLanguage).filter(Boolean);
  const [language, setLanguage] = useState(available[0]?.id);
  const lang = getLanguage(language);
  const starterFor = useCallback((id) => starters[id] ?? getLanguage(id)?.starter ?? '', [starters]);
  const [sources, setSources] = useState(() => Object.fromEntries(available.map((l) => [l.id, (draftScope && loadDraft(draftScope, l.id)) ?? starterFor(l.id)])));
  const [stdin, setStdin] = useState(initialStdin ?? lang?.sampleStdin ?? '');
  const [clearArmed, setClearArmed] = useState(false);
  const [notice, setNotice] = useState('');
  const { runtime, running, result, run, stop, restart } = useExecution(manager, language);
  const ids = { tabs: useId(), editor: useId(), input: useId(), help: useId(), output: useId() };
  const where = lang?.provider === 'pyodide' ? 'browser' : 'server';
  const source = sources[language] ?? '';

  // Server availability depends on who is signed in: ask again when that changes.
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;
  const firstAuth = useRef(true);
  useEffect(() => {
    if (firstAuth.current) { firstAuth.current = false; return; }
    for (const l of available) if (l.provider === 'server') { manager.reset(l.id); manager.prepare(l.id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Drafts: saved shortly after typing stops.
  useEffect(() => {
    if (!draftScope) return undefined;
    const t = setTimeout(() => saveDraft(draftScope, language, source, starterFor(language)), 400);
    return () => clearTimeout(t);
  }, [draftScope, language, source, starterFor]);

  const setSource = useCallback((text) => setSources((s) => ({ ...s, [language]: text })), [language]);
  const reset = () => {
    setSources((s) => ({ ...s, [language]: starterFor(language) }));
    if (draftScope) saveDraft(draftScope, language, '', starterFor(language));   // remove the draft now, not after the delay
    setNotice(`${lang.label} code reset to the starting code.`);
  };
  const clearDrafts = () => {
    if (!clearArmed) { setClearArmed(true); return; }
    const n = clearAllDrafts();
    setClearArmed(false);
    setNotice(n ? `Removed ${n} saved draft${n === 1 ? '' : 's'} from this browser.` : 'No saved drafts in this browser.');
  };
  const doRun = async () => {
    setNotice('');
    const r = await run(source, stdin);
    onResult?.(r, { language, source, stdin });
  };

  const usable = !['unsupported', 'unavailable', 'failed'].includes(runtime.status);
  const canRun = usable && !running && (runtime.status === 'ready' || where === 'browser');
  const message = running ? 'Running your program…'
    : (runtime.status !== 'ready' && runtime.reason) || MESSAGES[where][runtime.status]?.(lang.label) || runtime.status;
  const tabsLabel = useMemo(() => `${heading}: language`, [heading]);

  if (!lang) return <p className="notice">No runnable language is available here.</p>;
  return (
    <section className={`workbench${compact ? ' is-compact' : ''}`} aria-label={heading}>
      {available.length > 1 && (
        <div className="segmented" role="radiogroup" aria-label={tabsLabel} id={ids.tabs}>
          {available.map((l) => (
            <button key={l.id} type="button" role="radio" aria-checked={l.id === language}
              className={`segmented-option${l.id === language ? ' is-active' : ''}`} disabled={running}
              onClick={() => { setLanguage(l.id); setNotice(''); }}>{l.label}</button>
          ))}
        </div>
      )}
      <div className={`runner-status is-${runtime.status}`} role="status" aria-live="polite">
        <span>{message}</span>
        {runtime.runtime && runtime.status === 'ready' && <span className="small"> · {runtime.runtime}</span>}
        {runtime.status === 'failed' && where === 'browser' && (
          <button type="button" className="btn btn-sm" onClick={restart}><RotateCcw size={14} aria-hidden="true" /> Retry</button>
        )}
      </div>
      {runtime.status === 'unsupported' && (
        <p className="notice" role="note">For your safety VLP only runs {lang.label} inside a sandbox, and this browser cannot provide one. Lessons, visualizations and practice still work.</p>
      )}
      <div className="runner-grid">
        <div className="field">
          <label className="field-label" htmlFor={ids.editor}>{lang.label} code</label>
          <CodeEditor key={`${language}`} id={ids.editor} value={source} onChange={setSource} language={language}
            label={`${lang.label} code`} describedBy={ids.help} rows={compact ? 10 : 14} />
          <p className="small muted" id={ids.help}>Your code {WHERE[where]}. Tab indents; press Esc then Tab to leave the editor.</p>
        </div>
        <div className="field">
          <label className="field-label" htmlFor={ids.input}>Input (stdin)</label>
          <textarea id={ids.input} className="code-input" spellCheck={false} rows={compact ? 3 : 5} value={stdin} onChange={(e) => setStdin(e.target.value)} />
          <p className="small muted">The program reads this as standard input, one line at a time.</p>
        </div>
      </div>
      <div className="runner-actions">
        <button type="button" className="btn btn-primary" disabled={!canRun} onClick={doRun}><Play size={16} aria-hidden="true" /> Run</button>
        <button type="button" className="btn" disabled={!running} onClick={stop}><Square size={16} aria-hidden="true" /> Stop</button>
        <button type="button" className="btn" disabled={running || source === starterFor(language)} onClick={reset}><Undo2 size={16} aria-hidden="true" /> Reset code</button>
        {where === 'browser' && (
          <button type="button" className="btn" disabled={!usable} onClick={restart} title={`Start a fresh ${lang.label} (clears everything from earlier runs)`}>
            <RotateCcw size={16} aria-hidden="true" /> Restart {lang.label}
          </button>
        )}
        {draftScope && (
          <button type="button" className={`btn${clearArmed ? ' btn-danger' : ''}`} onClick={clearDrafts} onBlur={() => setClearArmed(false)}>
            <Eraser size={16} aria-hidden="true" /> {clearArmed ? 'Confirm: clear all drafts' : 'Clear saved drafts'}
          </button>
        )}
        {typeof extraActions === 'function' ? extraActions({ language, source, stdin, running, canRun }) : extraActions}
      </div>
      {notice && <p className="small" role="status">{notice}</p>}
      <div className="runner-output" aria-live="polite">
        <h3 id={ids.output} className={compact ? 'small-heading' : undefined}>Output</h3>
        {!result && <p className="muted">{running ? 'Running…' : 'Run your program to see its output here.'}</p>}
        {result && <RunResult result={result} outputChars={lang.limits.outputChars} />}
      </div>
    </section>
  );
}
