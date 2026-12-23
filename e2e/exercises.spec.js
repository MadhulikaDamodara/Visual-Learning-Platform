/**
 * Phase 6 — running code inside lessons and the coding exercises (production build, Chromium,
 * real Pyodide and real CodeMirror). No C++/Java engine is configured in the test server.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const BINARY_SEARCH = `import sys

def binary_search(values, target):
    lo, hi = 0, len(values) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if values[mid] == target:
            return mid
        if values[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

data = sys.stdin.read().split()
n = int(data[0])
values = [int(x) for x in data[1:1 + n]]
print(binary_search(values, int(data[1 + n])))
`;

async function replaceCode(page, label, text) {
  const editor = page.getByRole('textbox', { name: label });
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await editor.fill(text);                       // fill avoids auto-indent changing the pasted code
}

test('Try it: the lesson\'s own Python code runs, and can be changed', async ({ page }) => {
  await page.goto('/dsa/sorting/bubble-sort?tab=try');
  await expect(page.getByRole('tab', { name: 'Try it' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Python is ready.')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole('textbox', { name: 'Python code' })).toContainText('def bubble_sort');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.locator('.run-result')).toHaveAttribute('data-status', 'ok');
  const original = await page.locator('.run-result [data-stream="stdout"]').textContent();
  expect(original.trim().length).toBeGreaterThan(0);
  await replaceCode(page, 'Python code', 'print(sorted([3, 1, 2]))\n');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.locator('.run-result [data-stream="stdout"]')).toHaveText('[1, 2, 3]\n');
  await page.getByRole('radio', { name: 'C++' }).click();
  await expect(page.getByRole('textbox', { name: 'C++ code' })).toContainText('#include');
  await expect(page.locator('.runner-status')).toContainText('Not available on this server');
});

test('solve a coding exercise in Python: all tests pass, the result is saved and shown', async ({ page }) => {
  await page.goto('/exercises?e=binary-search');
  await expect(page.getByText('Python is ready.')).toBeVisible({ timeout: 90_000 });
  // The starter compiles but is not a solution.
  await page.getByRole('button', { name: /Check my solution/ }).click();
  await expect(page.getByText(/of 8 tests passed\./)).toBeVisible({ timeout: 60_000 });
  await replaceCode(page, 'Python code', BINARY_SEARCH);
  await page.getByRole('button', { name: /Check my solution/ }).click();
  await expect(page.getByText('All 8 tests passed.')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Explanation\./)).toBeVisible();
  await page.goto('/exercises');
  await expect(page.locator('li', { hasText: 'Binary search' }).getByText('Solved')).toBeVisible();
  // It counts towards the lesson's mastery (7 questions + 1 exercise = 8).
  await page.goto('/dsa/searching-algos/binary-search');
  await expect(page.getByText(/Mastery 1\/8/)).toBeVisible();
});

test('C++ exercise without an engine: Check is disabled and says why', async ({ page }) => {
  await page.goto('/exercises?e=fibonacci-dp');
  await page.getByRole('radio', { name: 'C++' }).click();
  await expect(page.locator('.runner-status')).toContainText('Not available on this server');
  await expect(page.getByRole('button', { name: /Check my solution/ })).toBeDisabled();
});

test('the lesson Practice tab ends with its coding exercise; accessibility of the new pages', async ({ page }) => {
  await page.goto('/dsa/stack/balanced-parentheses?tab=practice');
  await expect(page.getByRole('heading', { name: 'Write the code yourself' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Balanced brackets' })).toBeVisible();
  for (const url of ['/exercises', '/exercises?e=balanced-brackets', '/dsa/sorting/bubble-sort?tab=try']) {
    await page.goto(url);
    if (url !== '/exercises') await expect(page.locator('[data-editor="ready"]').first()).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});
