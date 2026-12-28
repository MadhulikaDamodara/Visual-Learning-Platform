// DSA batch 2: trie, doubly linked list, cycle detection, LIS — and "covered" subtopics.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const LESSONS = {
  'trie/insert': 'All words below "car": car, cart (2)',
  'linked-lists/doubly-linked-list': 'Final list: null ⇄ 5 ⇄ 10 ⇄ 30 ⇄ null',
  'graphs/cycle-detection': 'Cycle found: 3 → 4 → 2 → 3',
  'dp/lis': 'LIS length 4: 2, 5, 7, 101',
};

test('each new lesson steps, reaches the right answer, and has practice and Try it', async ({ page }) => {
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
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
    await page.getByRole('tab', { name: 'Try it' }).click();
    await expect(page.getByRole('textbox', { name: 'Python code' })).toBeVisible();
  }
});

test('"visited twice" is not a cycle (diamond preset)', async ({ page }) => {
  await page.goto('/dsa/graphs/cycle-detection?tab=visualize');
  await page.getByLabel('Preset examples').selectOption({ label: 'Diamond: visited twice, NO cycle' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.step-message')).toContainText('the graph is ACYCLIC');
});

test('subtopics taught inside another lesson are marked Covered and link there', async ({ page }) => {
  await page.goto('/dsa/trie');
  await expect(page.getByRole('link', { name: /Prefix Matching/ })).toContainText('Covered');
  await page.goto('/dsa/trie/prefix-match');
  await expect(page.getByText('Covered in another lesson.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark complete' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Open Insert' }).click();
  await expect(page).toHaveURL(/\/dsa\/trie\/insert$/);
});

test('accessibility of the new views', async ({ page }) => {
  for (const url of ['/dsa/trie/insert?tab=visualize', '/dsa/linked-lists/doubly-linked-list?tab=visualize', '/dsa/dp/lis?tab=visualize', '/dsa/trie/search']) {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});
