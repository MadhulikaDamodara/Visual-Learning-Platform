// Batch 4: new lessons (AU-07) and complexity in the Visualize tab (AU-08).
import { expect, test } from '@playwright/test';

test('AU-08: the Visualize tab relates this input\'s work to the complexity', async ({ page }) => {
  await page.goto('/dsa/sorting/selection-sort?tab=visualize');
  const strip = page.getByRole('region', { name: 'Complexity' });
  await expect(strip).toContainText('Time O(n²) always');
  await expect(strip).toContainText('comparisons = 10 = n(n−1)/2 = 10 (n = 5)');
  await page.getByRole('textbox', { name: /Array to sort/ }).fill('4, 3, 2, 1');
  await page.getByRole('button', { name: 'Apply input' }).click();
  await expect(strip).toContainText('comparisons = 6 = n(n−1)/2 = 6 (n = 4)');
});

test('AU-07: hash table with chaining — step to a collision and see the chain', async ({ page }) => {
  await page.goto('/dsa/hashing/hash-tables?tab=visualize');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Hash Tables/);
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.getByLabel('bucket 3: 10, 3, 24')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Complexity' })).toContainText('O(1 + α) average');
});

test('AU-07: missing base case ends in a stack overflow', async ({ page }) => {
  await page.goto('/dsa/recursion/call-stack?tab=visualize');
  await page.getByLabel('Preset examples').selectOption({ label: 'Missing base case → stack overflow' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.getByText('Stack overflow!')).toBeVisible();
});

test('AU-07: every new lesson steps forward and back and offers practice', async ({ page }) => {
  for (const key of ['hashing/collision-handling', 'recursion/backtracking', 'strings/palindrome', 'strings/frequency-counting', 'heap/min-heap', 'heap/heapify']) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    const message = page.locator('.step-message');
    const first = await message.textContent();
    await page.getByRole('button', { name: 'Step forward' }).click();
    await expect(message).not.toHaveText(first);
    await page.getByRole('button', { name: 'Step backward' }).click();
    await expect(message).toHaveText(first);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
});
