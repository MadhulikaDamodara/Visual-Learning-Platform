import { useState } from 'react';

/**
 * Optional code execution through a Piston server (https://github.com/engineer-man/piston).
 *
 * The public instance at emkc.org became whitelist-only on 15 Feb 2026 (it now
 * answers HTTP 401), so execution is OFF unless VITE_PISTON_URL is set to a
 * Piston server you run yourself, e.g. VITE_PISTON_URL=http://localhost:2000/api/v2/piston
 */
const BASE = (import.meta.env?.VITE_PISTON_URL || '').replace(/\/+$/, '');

const RUNTIMES = {
  cpp: { language: 'cpp', version: '*' },
  java: { language: 'java', version: '*' },
  python: { language: 'python', version: '3.*' },
};

export const runnerConfigured = () => Boolean(BASE);

export function useCodeRunner() {
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const run = async (code, lang, stdin = '') => {
    if (!BASE) { setError('Code execution is not configured.'); return; }
    const rt = RUNTIMES[lang];
    if (!rt) { setError(`Running ${lang} is not supported.`); return; }
    setRunning(true);
    setOutput('');
    setError('');
    try {
      const res = await fetch(`${BASE}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...rt, files: [{ content: code }], stdin }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(`Execution server error (${res.status}): ${data.message || res.statusText}`);
      } else {
        const err = data.compile?.stderr || data.run?.stderr || '';
        if (err) setError(err);
        else setOutput(data.run?.stdout || 'Program finished with no output.');
      }
    } catch {
      setError('Could not reach the execution server.');
    } finally {
      setRunning(false);
    }
  };

  return { output, error, running, run };
}
