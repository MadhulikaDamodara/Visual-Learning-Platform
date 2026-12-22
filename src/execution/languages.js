/**
 * Language registry (Phase 2). The only place that knows which languages exist and which
 * provider runs each one. UI and ExecutionManager read from here; they never branch on a
 * language name.
 *
 * Adding a language later = one entry here + a provider that passes the conformance tests.
 * Python runs in the browser (Phase 2). C++ and Java are registered for the server provider
 * (Phase 3); whether they can run is decided by the server (/api/execution/languages): with no
 * execution engine configured — the default — they report "not available on this server".
 */
const SERVER_LIMITS = {
  timeMs: 20_000,                // the server answers within compile + run time limits
  outputChars: 65_536,
  sourceChars: 65_536,           // the server re-checks 64 KB in UTF-8 bytes
  stdinChars: 65_536,
};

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
  cpp: {
    id: 'cpp',
    label: 'C++',
    provider: 'server',            // runs on a separate execution engine, never in the browser or Flask
    fileName: 'main.cpp',
    limits: SERVER_LIMITS,
    starter: '#include <iostream>\n#include <string>\n\nint main() {\n    std::string name;\n    std::getline(std::cin, name);\n    std::cout << "Hello, " << name << "!\\n";\n}\n',
    sampleStdin: 'Ada\n',
  },
  java: {
    id: 'java',
    label: 'Java',
    provider: 'server',
    fileName: 'Main.java',
    limits: SERVER_LIMITS,
    starter: 'import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        String name = new Scanner(System.in).nextLine();\n        System.out.println("Hello, " + name + "!");\n    }\n}\n',
    sampleStdin: 'Ada\n',
  },
};

export const languageList = () => Object.values(LANGUAGES);
export const getLanguage = (id) => (Object.prototype.hasOwnProperty.call(LANGUAGES, id) ? LANGUAGES[id] : null);
