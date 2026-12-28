// DSA execution audit — every lesson's Python listing run in the browser (Try it tab, sandboxed Pyodide) and compared
// with CPython running the same exported file. C++/Java in-app execution needs a server engine that is not
// configured in this environment, so those languages are covered by scripts/audit/xlang.py instead. VLP_AUDIT=1.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const FIX = JSON.parse(readFileSync(new URL('./fixtures/dsa-audit.json', import.meta.url)));
test.skip(!process.env.VLP_AUDIT, 'audit only');
const rows = [];
const norm = (s) => s.replace(/\r/g, '').trim();

test('every Python listing gives the same output in the browser (Pyodide) as in CPython', async ({ page }) => {
  test.setTimeout(1_800_000);
  for (const L of FIX) {
    const file = `.listings/${L.key.replace('/', '__')}/python/main.py`;
    if (!existsSync(file)) { rows.push({ key: L.key, skipped: 'no Python listing' }); continue; }
    const cpython = norm(execFileSync('python3', ['-I', 'main.py'], { cwd: file.replace('/main.py', ''), encoding: 'utf8', timeout: 60_000 }));
    await page.goto(`/dsa/${L.key}?tab=try`);
    const python = page.getByRole('radio', { name: 'Python' });
    if (await python.count()) await python.click();
    await expect(page.locator('.runner-status')).toHaveClass(/is-ready/, { timeout: 60_000 });
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.locator('.run-result')).toBeVisible({ timeout: 60_000 });
    const status = await page.locator('.run-result').getAttribute('data-status');
    const out = (await page.locator('.run-result [data-stream="stdout"]').count()) ? norm(await page.locator('.run-result [data-stream="stdout"]').innerText()) : '';
    rows.push({ key: L.key, status, same: out === cpython, ...(out === cpython ? {} : { browser: out.slice(-300), cpython: cpython.slice(-300) }) });
  }
  mkdirSync('docs/17_EVIDENCE/dsa-audit', { recursive: true });
  writeFileSync('docs/17_EVIDENCE/dsa-audit/pyodide-results.json', JSON.stringify({ lessons: rows.length, same: rows.filter((r) => r.same).length, rows }, null, 1));
  expect(rows.filter((r) => !r.skipped && (!r.same || r.status !== 'ok'))).toEqual([]);
});
