// DSA execution audit — browser lifecycle of every interactive lesson (run with VLP_AUDIT=1; not part of the
// normal suite). Expected values come from e2e/fixtures/dsa-audit.json, generated from the lessons' own traces by
// src/audit/fixture.audit.js.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const FIX = JSON.parse(readFileSync(new URL('./fixtures/dsa-audit.json', import.meta.url)));
const OUT = 'docs/17_EVIDENCE/dsa-audit';
const LABEL = { pseudo: 'Pseudocode', python: 'Python', cpp: 'C++', java: 'Java' };
const rows = [];
test.skip(!process.env.VLP_AUDIT, 'audit only');
test.describe.configure({ mode: 'default' });

test.beforeEach(async ({ page }, info) => {
  info.consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 40[19]/.test(m.text())) info.consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => info.consoleErrors.push(e.message));
});

const msg = (page) => page.locator('.step-message').innerText();
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const field = (page, label) => page.locator('label.field').filter({ has: page.locator('.field-label', { hasText: new RegExp(`^${esc(label)}$`) }) });
const index = async (page) => { const s = page.locator('.scrubber'); return (await s.count()) ? Number(await s.inputValue()) : 0; };
async function activeCode(page) {
  return (await page.locator('.code-panel .code-line.is-active code').allInnerTexts()).map((t) => (t.trim() === '' ? '' : t)).join('\n');
}

for (const L of FIX) {
  test(`lesson ${L.key}`, async ({ page }, info) => {
    const n = L.messages.length;
    const row = { key: L.key, steps: n, checks: 0, codeChecks: 0, presets: L.presets.length };
    const ok = async (cond, label) => { row.checks++; expect(cond, `${L.key}: ${label}`).toBeTruthy(); };
    const expectStep = async (i, label) => { row.checks++; await expect(page.locator('.step-message'), `${L.key}: ${label} (step ${i})`).toHaveText(L.messages[i]); };
    const expectCode = async (i, lang) => {
      row.codeChecks++;
      const want = L.lines[i] ? L.code[lang][L.lines[i]] : '';
      await expect.poll(() => activeCode(page), { message: `${L.key}: ${lang} highlight at step ${i}` }).toBe((want ?? '').split('\n').map((t) => (t.trim() === '' ? '' : t)).join('\n'));
    };
    await page.goto(`/dsa/${L.key}?tab=visualize`);
    await expectStep(0, 'initial');
    await expectCode(0, 'pseudo');
    if (n > 1) await expect(page.locator('.scrubber')).toHaveAttribute('aria-valuetext', `Step 1 of ${n}`);
    // step forward / backward restores exactly
    const k = Math.min(4, n - 1);
    for (let i = 1; i <= k; i++) { await page.getByRole('button', { name: 'Step forward' }).click(); await expectStep(i, 'forward'); await expectCode(i, 'pseudo'); }
    for (let i = k - 1; i >= 0; i--) { await page.getByRole('button', { name: 'Step backward' }).click(); await expectStep(i, 'backward'); }
    // scrubber to a middle step; highlighted line in every language
    if (n > 2) {
      const j = Math.floor(n * 0.6);
      await page.locator('.scrubber').fill(String(j));
      await expectStep(j, 'scrubber');
      for (const lang of L.langs) { await page.getByRole('tab', { name: LABEL[lang], exact: true }).click(); await expectCode(j, lang); }
      await page.getByRole('tab', { name: 'Pseudocode', exact: true }).click();
    }
    // keyboard: Home, Right, Left, End on the stage
    await page.locator('.viz-stage').focus();
    await page.keyboard.press('Home'); await expectStep(0, 'Home key');
    if (n > 1) { await page.keyboard.press('ArrowRight'); await expectStep(1, 'Right key'); await page.keyboard.press('ArrowLeft'); await expectStep(0, 'Left key'); }
    await page.keyboard.press('End'); await expectStep(n - 1, 'End key');
    // reset, speed, play / pause
    await page.getByRole('button', { name: 'Reset to first step' }).click(); await expectStep(0, 'reset');
    await page.getByLabel('Playback speed').selectOption('4');
    await ok((await page.getByLabel('Playback speed').inputValue()) === '4', 'speed changed');
    if (n > 2) {
      await page.getByRole('button', { name: 'Play' }).click();
      await expect.poll(() => index(page), { message: `${L.key}: play advances`, timeout: 8000 }).toBeGreaterThan(0);
      if (await page.getByRole('button', { name: 'Pause' }).count()) await page.getByRole('button', { name: 'Pause' }).click();
      const at = await index(page);
      await page.waitForTimeout(400);
      await ok((await index(page)) === at, 'pause holds the position');
      await expectStep(at, 'after pause');
    }
    await page.getByRole('button', { name: 'Jump to last step' }).click().catch(() => {});
    await expectStep(n - 1, 'last');
    await ok(await page.locator('.complexity-strip').isVisible(), 'complexity strip visible');
    // every preset, then the first preset again (no stale state)
    for (const p of L.presets) {
      await page.getByLabel('Preset examples').selectOption(String(p.i));
      row.checks++; await expect(page.locator('.step-message'), `${L.key}: preset ${p.i} first`).toHaveText(p.first);
      if (p.n > 1) await page.getByRole('button', { name: 'Jump to last step' }).click();
      row.checks++; await expect(page.locator('.step-message'), `${L.key}: preset ${p.i} last`).toHaveText(p.last);
    }
    // custom input typed into the fields (the last preset, formatted) + Apply
    if (L.custom) {
      await page.goto(`/dsa/${L.key}?tab=visualize`);
      for (const [label, text] of Object.entries(L.custom.values)) await field(page, label).locator('input').fill(text);
      for (const s of L.custom.selects) await field(page, s.label).locator('select').selectOption(String(s.value));
      await page.getByRole('button', { name: 'Apply input' }).click();
      row.checks++; await expect(page.locator('.step-message'), `${L.key}: custom input first`).toHaveText(L.custom.first);
      await page.getByRole('button', { name: 'Jump to last step' }).click().catch(() => {});
      row.checks++; await expect(page.locator('.step-message'), `${L.key}: custom input last`).toHaveText(L.custom.last);
    }
    // invalid input is reported, not crashed
    if (L.firstTextField) {
      await field(page, L.firstTextField).locator('input').fill('@@@ ###');
      await page.getByRole('button', { name: 'Apply input' }).click();
      row.invalidRejected = await page.locator('.viz-input .form-error').first().isVisible();
      await ok(await page.locator('.step-message').isVisible(), 'visualizer still alive after invalid input');
    }
    // random input runs cleanly
    if (await page.getByRole('button', { name: 'Random' }).count()) {
      for (let r = 0; r < 3; r++) { await page.getByRole('button', { name: 'Random' }).click(); await ok((await msg(page)).trim().length > 0, 'random input produced a step'); }
      await ok(!(await page.locator('.viz-input .form-error').first().isVisible()), 'random input accepted');
    }
    // Learn and Practice tabs, and every in-app lesson link on the page
    await page.getByRole('tab', { name: /Learn/ }).click();
    await expect(page.locator('.learn-section')).toHaveCount(10);
    row.links = await page.locator('main a[href^="/dsa/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href').split('?')[0]))]);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
    expect(info.consoleErrors, `${L.key}: console errors`).toEqual([]);
    rows.push(row);
  });
}

test('every in-app link found on lesson pages opens a real page', async ({ page }) => {
  const targets = [...new Set(rows.flatMap((r) => r.links ?? []))];
  const broken = [];
  for (const href of targets) {
    await page.goto(href);
    if (await page.getByText(/does not exist/).count()) broken.push(href);
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/browser-lifecycle-results.json`, JSON.stringify({ lessons: rows.length, linkTargets: targets.length, broken, rows }, null, 1));
  expect(broken).toEqual([]);
});
