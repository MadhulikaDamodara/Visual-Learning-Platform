// @vitest-environment node
// Deployment: the Netlify /api/* proxy target can point at PythonAnywhere without touching the Render set-up.
import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseOrigin, applyApiTarget, SIGNED_LINE } from './netlify-api-target.mjs';

const TOML = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
const run = (file, env) => execFileSync(process.execPath, ['scripts/netlify-api-target.mjs', '--file', file],
  { env: { ...process.env, VLP_API_ORIGIN: '', ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const tmpToml = () => { const f = join(mkdtempSync(join(tmpdir(), 'vlp-nt-')), 'netlify.toml'); writeFileSync(f, TOML); return f; };

describe('scripts/netlify-api-target.mjs', () => {
  it('the repository netlify.toml targets Render, signed', () => {
    expect(applyApiTarget(TOML, null)).toMatchObject({ from: 'https://vlp-api.onrender.com', to: 'https://vlp-api.onrender.com' });
    expect(TOML).toContain(SIGNED_LINE);
  });

  it('without VLP_API_ORIGIN the file is left byte-for-byte unchanged (Render set-up)', () => {
    const f = tmpToml();
    expect(run(f, {})).toContain('https://vlp-api.onrender.com (default');
    expect(readFileSync(f, 'utf8')).toBe(TOML);
  });

  it('with VLP_API_ORIGIN only the /api/* target changes; the signature and every other rule stay', () => {
    const f = tmpToml();
    expect(run(f, { VLP_API_ORIGIN: 'https://student.pythonanywhere.com' })).toContain('→ https://student.pythonanywhere.com');
    const after = readFileSync(f, 'utf8');
    expect(after).toBe(TOML.replace('https://vlp-api.onrender.com/api/:splat', 'https://student.pythonanywhere.com/api/:splat'));
    expect(after).toContain(SIGNED_LINE);
    expect(applyApiTarget(after, null).from).toBe('https://student.pythonanywhere.com');
    run(f, { VLP_API_ORIGIN: 'https://student.pythonanywhere.com' });   // running twice is harmless
    expect(readFileSync(f, 'utf8')).toBe(after);
  });

  it.each([
    ['http://student.pythonanywhere.com', 'https://'],
    ['https://student.pythonanywhere.com/api', 'only the origin'],
    ['https://student.pythonanywhere.com/?x=1', 'only the origin'],
    ['https://user:pw@student.pythonanywhere.com', 'user name'],
    ['https://student.pythonanywhere.com:8443', 'port'],
    ['student.pythonanywhere.com', 'not a URL'],
    ['https://student.pythonanywhere.com"\nforce = false', ''],
  ])('rejects %j and fails the build instead of falling back', (value, message) => {
    expect(() => parseOrigin(value)).toThrow(message);
    const f = tmpToml();
    expect(() => run(f, { VLP_API_ORIGIN: value })).toThrow();
    expect(readFileSync(f, 'utf8')).toBe(TOML);
  });

  it('accepts a trailing slash and normalises case', () => {
    expect(parseOrigin('https://Student.PythonAnywhere.com/')).toBe('https://student.pythonanywhere.com');
  });

  it('refuses a configuration whose /api/* rule is no longer signed, duplicated or missing', () => {
    expect(() => applyApiTarget(TOML.replace(SIGNED_LINE, ''), 'https://a.example')).toThrow('must keep');
    const api = TOML.slice(TOML.indexOf('[[redirects]]'), TOML.indexOf('[[redirects]]', TOML.indexOf('[[redirects]]') + 1));
    expect(() => applyApiTarget(TOML + '\n' + api, 'https://a.example')).toThrow('exactly one');
    expect(() => applyApiTarget(TOML.replace('from = "/api/*"', 'from = "/v1/*"'), 'https://a.example')).toThrow('exactly one');
  });
});
