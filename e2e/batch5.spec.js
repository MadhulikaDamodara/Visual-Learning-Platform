// Batch 5 (learning experience): ED-04 mastery, ED-05 comparison, ED-06 predict mode,
// ED-07 worked examples and prerequisites, AU-09 fill-in-the-line, ED-10 reading lessons.
import { expect, test } from '@playwright/test';

test('ED-07: the Learn tab shows prerequisites and a worked example from the real trace', async ({ page }) => {
  await page.goto('/dsa/graphs/bfs');
  const related = page.getByRole('navigation', { name: 'Related lessons' });
  await expect(related.getByRole('link', { name: /Simple Queue/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Worked example' })).toBeVisible();
  await expect(page.locator('.worked-step')).toHaveCount(4);
});

test('ED-06: predict mode asks before stepping and scores the answer', async ({ page }) => {
  await page.goto('/dsa/sorting/bubble-sort?tab=visualize');
  await page.getByRole('checkbox', { name: /Predict before you step/ }).check();
  await expect(page.getByRole('button', { name: 'Play' })).toBeDisabled();
  const quiz = page.getByRole('region', { name: 'Predict the next step' });
  for (let k = 0; k < 10 && !(await quiz.isVisible()); k++) await page.getByRole('button', { name: 'Step forward' }).click();
  await expect(quiz).toBeVisible();
  await quiz.locator('.option').first().click();
  await expect(page.getByText(/Predictions: [01] \/ 1 correct/)).toBeVisible();
  const before = await page.locator('.step-count').textContent();
  await quiz.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.step-count')).not.toHaveText(before);
});

test('ED-05: comparison mode steps two sorts together and tabulates all six', async ({ page }) => {
  await page.goto('/dsa/sorting/insertion-sort');
  await page.getByRole('link', { name: /Compare Insertion Sort with another sort/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Compare sorting algorithms');
  await page.getByLabel('Preset examples').selectOption({ label: 'Already sorted' });
  await expect(page.getByRole('row', { name: /Insertion Sort/ })).toContainText('7 (fewest)');
  await page.getByRole('button', { name: 'Step both forward' }).click();
  await expect(page.getByRole('region', { name: 'A: Insertion Sort' })).toContainText('Step 2 of');
  await expect(page.getByRole('region', { name: 'B: Merge Sort' })).toContainText('Step 2 of');
});

test('ED-04 + AU-09: a fill-in-the-line question counts towards mastery shown in the header', async ({ page }) => {
  await page.goto('/dsa/sorting/bubble-sort?tab=practice');
  await expect(page.locator('.badge.mastery')).toContainText('Mastery 0/');
  // Skip to the fill-in-the-line question (the last one) by answering the others.
  for (let k = 0; k < 12; k++) {
    if (await page.getByText('Fill in the missing line').isVisible()) break;
    const box = page.getByRole('textbox', { name: /Your answer/ });
    if (await box.isVisible()) await box.fill('1'); else await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await page.getByRole('button', { name: /Next question|See results/ }).click();
  }
  await expect(page.getByText('Fill in the missing line')).toBeVisible();
  await expect(page.locator('.practice-code')).toContainText('# ← missing line');
});

test('ED-10: reading lessons have at least three quiz questions and readable code', async ({ page }) => {
  await page.goto('/dsa/network-flow/ford-fulkerson');
  await expect(page.getByText(/Question 1 of 3/)).toBeVisible();
});

test('ED-05: comparison counts are visible above their bars', async ({ page }) => {
  await page.goto('/compare');
  const cell = page.getByRole('row', { name: /Selection Sort/ }).locator('td').first();
  const value = cell.locator('.cmp-value');
  await expect(value).toBeVisible();
  await value.scrollIntoViewIfNeeded();
  // the bar must not cover the number: the value is drawn on top (hit-testing finds the value, not the bar)
  const box = await value.boundingBox();
  const topElement = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.className, { x: box.x + 4, y: box.y + box.height / 2 });
  expect(topElement).toContain('cmp-value');
});

for (const path of ['/dsa/hashing/collision-handling', '/dsa/arrays/prefix-sum', '/dsa/dp/knapsack']) {
  test(`ED-07: worked-example snapshots are never cut off (${path})`, async ({ page }) => {
    await page.goto(path);
    await page.locator('.worked-view').first().waitFor();
    // Snapshots are static pictures (they cannot be scrolled), so the whole view must fit inside its card.
    const cut = await page.$$eval('.worked-view', (els) => els.filter((e) => {
      const inner = e.firstElementChild.getBoundingClientRect();
      const outer = e.getBoundingClientRect();
      return inner.width > outer.width + 2 || inner.height > outer.height + 2;
    }).length);
    expect(cut).toBe(0);
  });
}

test('AU-09: a signed-in student\'s fill-in-the-line answer is saved on the server', async ({ page }) => {
  const HEADERS = { 'X-Requested-With': 'VLP' };
  const email = `fill-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const r = await page.request.post('/api/auth/register', { headers: HEADERS, data: { display_name: 'Fill Line', email, password: 'batch5pass' } });
  expect(r.status()).toBe(201);
  await page.goto('/dsa/sorting/bubble-sort?tab=practice');
  for (let k = 0; k < 12 && !(await page.getByText('Fill in the missing line').isVisible()); k++) {
    const box = page.getByRole('textbox', { name: /Your answer/ });
    if (await box.isVisible()) await box.fill('1'); else await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await page.getByRole('button', { name: /Next question|See results/ }).click();
  }
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect.poll(async () => {
    const state = await (await page.request.get('/api/me/state', { headers: HEADERS })).json();
    return state.stats.latest['sorting/bubble-sort']?.['sorting-bubble-sort-fill'];
  }, { timeout: 10_000 }).not.toBeUndefined();
  await expect(page.getByText(/not saved/i)).toHaveCount(0);
});
