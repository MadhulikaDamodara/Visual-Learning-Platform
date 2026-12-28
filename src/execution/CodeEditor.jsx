import { useEffect, useRef, useState } from 'react';

/**
 * Code editor (Phase 5): CodeMirror 6 with syntax highlighting, line numbers, auto-indent,
 * bracket matching, search and basic autocomplete. A plain text area is shown until the editor
 * has loaded, and stays if it cannot load, so code can always be edited.
 */
export default function CodeEditor({ id, value, onChange, language, label, describedBy, rows = 14, loader = () => import('./codemirror') }) {
  const host = useRef(null);
  const editor = useRef(null);
  const latest = useRef({ value, onChange });
  const [state, setState] = useState('loading');   // loading | ready | fallback
  useEffect(() => { latest.current = { value, onChange }; });

  useEffect(() => {
    let cancelled = false;
    loader().then(({ createEditor }) => {
      if (cancelled || !host.current) return;
      editor.current = createEditor({
        parent: host.current, value: latest.current.value, language, label, describedBy,
        onChange: (text) => latest.current.onChange(text),
      });
      setState('ready');
    }).catch(() => { if (!cancelled) setState('fallback'); });
    return () => { cancelled = true; editor.current?.destroy(); editor.current = null; };
    // The editor is created once; value and language changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { editor.current?.setValue(value); }, [value]);
  useEffect(() => { editor.current?.setLanguage(language); }, [language]);

  return (
    <div className={`code-editor is-${state}`} data-editor={state}>
      {state !== 'ready' && (
        <textarea id={id} className="code-input" spellCheck={false} rows={rows} value={value} aria-label={label}
          aria-describedby={describedBy} onChange={(e) => onChange(e.target.value)} />
      )}
      <div ref={host} className="code-editor-host" hidden={state !== 'ready'} style={{ '--editor-rows': rows }} />
      {state === 'fallback' && <p className="small muted">The full editor could not load; this simple editor works the same way.</p>}
    </div>
  );
}
