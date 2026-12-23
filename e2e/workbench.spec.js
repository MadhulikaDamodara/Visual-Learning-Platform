/**
 * Phase 5 — the code workbench with the REAL CodeMirror editor (production build, Chromium).
 * No execution engine is configured in the test server, so C++/Java must report "not available".
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const editor = (page, label) => page.getByRole('textbox', { name: label });

test('type in the real editor, run Python, keep the draft across a reload, clear it', async ({ page }) => {
  await page.goto('/playground');
  await expect(page.locator('[data-editor="ready"]')).toBeVisible();              // CodeMirror loaded (not the fallback)
  await expect(page.getByText('Python is ready.')).toBeVisible({ timeout: 90_000 });
  const code = editor(page, 'Python code');
  await code.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('for i in range(3):\nprint(i * i)');                    // auto-indent after the colon
  await expect(code).toContainText('    print(i * i)');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.locator('.run-result [data-stream="stdout"]')).toHaveText('0\n1\n4\n');
  await page.waitForTimeout(600);                                                  // draft is saved after typing stops
  await page.reload();
  await expect(editor(page, 'Python code')).toContainText('print(i * i)');
  await page.getByRole('button', { name: 'Clear saved drafts' }).click();
  await page.getByRole('button', { name: 'Confirm: clear all drafts' }).click();
  await expect(page.getByText('Removed 1 saved draft from this browser.')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('vlp_draft_v1:')))).toEqual([]);
});

test('keyboard: Tab indents inside the editor; Escape then Tab leaves it', async ({ page }) => {
  await page.goto('/playground');
  await expect(page.locator('[data-editor="ready"]')).toBeVisible();
  await editor(page, 'Python code').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await expect(editor(page, 'Python code')).toBeFocused();                          // Tab stayed in the editor
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(editor(page, 'Python code')).not.toBeFocused();                      // …and Escape, Tab left it
  await expect(page.getByLabel('Input (stdin)')).toBeFocused();
});

test('C++ and Java explain why they cannot run here (no engine configured)', async ({ page }) => {
  await page.goto('/playground');
  await page.getByRole('radio', { name: 'C++' }).click();
  // No engine on this server: say so (telling a guest to sign in would be misleading).
  await expect(page.locator('.runner-status')).toContainText('Not available on this server. Python still runs in your browser.');
  await expect(page.getByRole('button', { name: 'Run', exact: true })).toBeDisabled();
  await expect(editor(page, 'C++ code')).toContainText('#include <iostream>');
  // Signed in, the reason stays the same: there is no engine.
  const email = `p5-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await page.request.post('/api/auth/register', { headers: { 'X-Requested-With': 'VLP' }, data: { display_name: 'Phase Five', email, password: 'phase5pass' } });
  await page.reload();
  await page.getByRole('radio', { name: 'Java' }).click();
  await expect(page.locator('.runner-status')).toContainText('Not available on this server. Python still runs in your browser.');
});

test('accessibility (axe) and phone layout of the playground', async ({ page }) => {
  await page.goto('/playground');
  await expect(page.locator('[data-editor="ready"]')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator('[data-editor="ready"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  const box = await page.locator('.code-editor-host').boundingBox();
  expect(box.width).toBeGreaterThan(300);
});
