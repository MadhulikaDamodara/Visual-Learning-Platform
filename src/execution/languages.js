/**
 * Language registry (Phase 2). The only place that knows which languages exist and which
 * provider runs each one. UI and ExecutionManager read from here; they never branch on a
 * language name.
 *
 * Adding a language later = one entry here + a provider that passes the conformance tests.
 * Phase 2 registers Python only: C++ and Java arrive with server providers in Phase 3/4.
 */
export const LANGUAGES = {
  python: {
    id: 'python',
    label: 'Python',
    provider: 'pyodide',          // browser provider, runs in a sandboxed iframe + Worker
    fileName: 'main.py',
    limits: {
      timeMs: 10_000,              // wall-clock limit enforced by terminating the Worker
      outputChars: 65_536,         // stdout + stderr together; the program is stopped when reached
      sourceChars: 65_536,
      stdinChars: 65_536,
    },
    starter: 'name = input("What is your name? ")\nprint(f"Hello, {name}!")\n',
    sampleStdin: 'Ada\n',
  },
};

export const languageList = () => Object.values(LANGUAGES);
export const getLanguage = (id) => (Object.prototype.hasOwnProperty.call(LANGUAGES, id) ? LANGUAGES[id] : null);
