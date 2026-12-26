// @vitest-environment node
// AU-13: the Python runner must resolve paths correctly on Windows as well as Linux/macOS.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { venvPython, findPython, removeDatabase } from './py.mjs';

describe('scripts/py.mjs', () => {
  it('uses Scripts\\python.exe on Windows and bin/python elsewhere', () => {
    expect(venvPython('/r', 'win32').split(/[\\/]/).slice(-4)).toEqual(['backend', '.venv', 'Scripts', 'python.exe']);
    expect(venvPython('/r', 'linux').split(/[\\/]/).slice(-4)).toEqual(['backend', '.venv', 'bin', 'python']);
    expect(venvPython('/r', 'darwin')).toBe(venvPython('/r', 'linux'));
  });

  it('VLP_PYTHON overrides everything', () => {
    expect(findPython({ env: { VLP_PYTHON: 'C:\\Python313\\python.exe' } })).toEqual(['C:\\Python313\\python.exe']);
  });

  it('removes the database and its WAL/SHM/rollback-journal files without a shell, and tolerates missing files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vlp-py-'));
    const db = join(dir, 'e2e.sqlite3');
    const suffixes = ['', '-wal', '-shm', '-journal'];
    for (const s of suffixes) writeFileSync(db + s, 'x');
    removeDatabase(db);
    expect(suffixes.map((s) => existsSync(db + s))).toEqual([false, false, false, false]);
    expect(() => removeDatabase(db)).not.toThrow();
  });
});
