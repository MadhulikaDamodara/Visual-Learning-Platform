// DSA batch 1: LCS, topological sort, Dijkstra, activity selection (real app, Chromium).
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const LESSONS = {
  'dp/lcs': 'LCS length 4: "BCBA"',
  'graphs/topological-sort': 'All 6 vertices output: [0, 1, 2, 3, 5, 4]',
  'graph-algorithms/dijkstra': 'Shortest distances from 0: [0, 3, 1, 4, 7]',
  'greedy/activity-selection': '3 activities: A1, A4, A8',
};

test('each new lesson steps forward and back, reaches the right answer, and has practice and Try it', async ({ page }) => {
  for (const [key, finalText] of Object.entries(LESSONS)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    const message = page.locator('.step-message');
    const first = await message.textContent();
    await page.getByRole('button', { name: 'Step forward' }).click();
    await expect(message).not.toHaveText(first);
    await page.getByRole('button', { name: 'Step backward' }).click();
    await expect(message).toHaveText(first);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(message, key).toContainText(finalText);
    await expect(page.getByRole('region', { name: 'Complexity' })).toBeVisible();
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
    await page.getByRole('tab', { name: 'Try it' }).click();
    await expect(page.getByRole('textbox', { name: 'Python code' })).toBeVisible();
  }
});

test('a cycle is reported instead of a wrong order', async ({ page }) => {
  await page.goto('/dsa/graphs/topological-sort?tab=visualize');
  await page.getByLabel('Preset examples').selectOption({ label: 'Has a cycle 1→2→3→1' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.step-message')).toContainText('the graph has a CYCLE');
});

test('bad inputs are explained; the weighted graph and timeline are accessible', async ({ page }) => {
  await page.goto('/dsa/graph-algorithms/dijkstra?tab=visualize');
  await page.getByRole('textbox', { name: /Weighted edges/ }).fill('0-1:4, 1-2:-3');
  await page.getByRole('button', { name: 'Apply input' }).click();
  await expect(page.getByText(/is not a weighted edge/)).toBeVisible();
  for (const url of ['/dsa/graph-algorithms/dijkstra?tab=visualize', '/dsa/greedy/activity-selection?tab=visualize', '/dsa/dp/lcs?tab=visualize']) {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});
