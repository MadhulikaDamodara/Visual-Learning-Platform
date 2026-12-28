import { expect, test } from '@playwright/test';

const IGNORED = [/Failed to load resource: the server responded with a status of 40[19]/];

test.beforeEach(async ({ page }, info) => {
  info.consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORED.some((r) => r.test(m.text()))) info.consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => info.consoleErrors.push(e.message));
});
test.afterEach(async ({}, info) => { expect(info.consoleErrors, 'browser console errors').toEqual([]); });

test('home page shows honest numbers and no fake subjects', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('watching them run');
  const stats = page.getByLabel('What is available today');
  await expect(stats).toContainText('112interactive lessons');
  await expect(stats).toContainText('22more subtopics covered inside them');
  await expect(page.getByText('Planned').first()).toBeVisible();
  // Planned subjects are not links
  await expect(page.getByRole('link', { name: /Operating Systems/ })).toHaveCount(0);
});

test('DSA catalogue filters and search', async ({ page }) => {
  await page.goto('/dsa');
  await page.getByPlaceholder(/Search lessons/).fill('quick');
  await expect(page.getByRole('link', { name: 'Quick Sort' }).first()).toBeVisible();
  await page.getByPlaceholder(/Search lessons/).fill('zzzz');
  await expect(page.getByText(/No lessons match/)).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('button', { name: 'Interactive only' }).click();
  await expect(page.locator('.topic-subs a.status-planned')).toHaveCount(0);
});

test('visualizer: step forward/back, code sync, play/pause, reset, custom input', async ({ page }) => {
  await page.goto('/dsa/sorting/bubble-sort?tab=visualize');
  const count = page.locator('.step-count');
  await expect(count).toHaveText(/Step 1 of \d+/);
  await page.getByRole('button', { name: 'Step forward' }).click();
  await page.getByRole('button', { name: 'Step forward' }).click();
  await expect(count).toHaveText(/Step 3 of/);
  await expect(page.locator('.code-line.is-active')).toHaveCount(1);
  await expect(page.locator('.code-line.is-active')).toContainText('A[j] > A[j + 1]');
  await expect(page.locator('.step-message')).toContainText('Compare a[0]=5 and a[1]=1');
  await page.getByRole('button', { name: 'Step backward' }).click();
  await expect(count).toHaveText(/Step 2 of/);
  // Variables panel reflects the step
  await expect(page.getByLabel('Variables')).toContainText('i');
  // Switch code language keeps the highlight on the matching line
  await page.getByRole('tab', { name: 'Python' }).click();
  await page.getByRole('button', { name: 'Step forward' }).click();
  await expect(page.locator('.code-line.is-active')).toContainText('if a[j] > a[j + 1]:');
  // Play, then pause
  await page.getByRole('combobox', { name: 'Playback speed' }).selectOption('4');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Pause' }).click();
  const after = await count.textContent();
  await page.waitForTimeout(600);
  await expect(count).toHaveText(after);
  // Reset
  await page.getByRole('button', { name: 'Reset to first step' }).click();
  await expect(count).toHaveText(/Step 1 of/);
  // Invalid custom input is rejected with a message
  const field = page.getByRole('textbox', { name: /Array to sort/ });
  await field.fill('3, x, 1');
  await page.getByRole('button', { name: 'Apply input' }).click();
  await expect(page.getByRole('alert')).toContainText('"x" is not a whole number');
  // Valid custom input runs the real algorithm to the sorted result
  await field.fill('9 7 8');
  await page.getByRole('button', { name: 'Apply input' }).click();
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.step-message')).toContainText('Sorted: [7, 8, 9]');
  // Preset
  await page.getByLabel('Preset examples').selectOption({ label: 'Already sorted (best case)' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.counters')).toContainText('Swaps: 0');
});

test('keyboard shortcuts control the player', async ({ page }) => {
  await page.goto('/dsa/searching-algos/binary-search?tab=visualize');
  await page.locator('.viz-stage').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.step-count')).toHaveText(/Step 3 of/);
  await page.keyboard.press('End');
  await expect(page.locator('.step-message')).toContainText('Found 42');
  await page.keyboard.press('Home');
  await expect(page.locator('.step-count')).toHaveText(/Step 1 of/);
});

test('binary search refuses unsorted input', async ({ page }) => {
  await page.goto('/dsa/searching-algos/binary-search?tab=visualize');
  await page.getByRole('textbox', { name: /Sorted array/ }).fill('5, 1, 9');
  await page.getByRole('button', { name: 'Apply input' }).click();
  await expect(page.getByRole('alert')).toContainText('needs the array sorted');
});

test('practice: wrong answer with hint, then correct, results and attempt history', async ({ page }) => {
  await page.goto('/dsa/sorting/bubble-sort?tab=practice');
  await page.getByRole('button', { name: 'Show hint' }).click();
  await expect(page.getByRole('note')).toContainText('largest value');
  await page.getByText('The smallest element is at index 0').click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText('Not quite.')).toBeVisible();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByText('To keep equal elements in their original order').click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText('Correct!')).toBeVisible();
  await expect(page.getByText(/All-time on this lesson: 1 correct of 2 attempts/)).toBeVisible();
});

test('trace question validates typed numbers', async ({ page }) => {
  await page.goto('/dsa/sorting/bubble-sort?tab=practice');
  for (let i = 0; i < 3; i++) {
    await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await page.getByRole('button', { name: 'Next question' }).click();
  }
  // The input is random in every session (Batch 3, ED-01): read it from the prompt and do one bubble pass.
  const prompt = await page.getByText(/Trace bubble sort on/).textContent();
  const a = prompt.match(/\[([^\]]+)\]/)[1].split(', ').map(Number);
  for (let j = 0; j < a.length - 1; j++) if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]];
  await page.getByRole('textbox', { name: /Your answer/ }).fill('9, 9');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText('Not quite.')).toBeVisible();
  await expect(page.getByText(`Expected: ${a.join(', ')}`)).toBeVisible();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.goto('/dsa/sorting/bubble-sort?tab=practice');
  for (let i = 0; i < 3; i++) {
    await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await page.getByRole('button', { name: 'Next question' }).click();
  }
  const p2 = await page.getByText(/Trace bubble sort on/).textContent();
  const b = p2.match(/\[([^\]]+)\]/)[1].split(', ').map(Number);
  for (let j = 0; j < b.length - 1; j++) if (b[j] > b[j + 1]) [b[j], b[j + 1]] = [b[j + 1], b[j]];
  await page.getByRole('textbox', { name: /Your answer/ }).fill(b.join(', '));
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText('Correct!')).toBeVisible();
});

test('regression: switching lessons mid-practice never blanks the app', async ({ page }) => {
  // Original bug: on question 2+ of one quiz, opening a lesson with fewer questions crashed the whole app.
  // Reach question 6, beyond the 5 questions of the lesson we switch to (keeps the original bug's condition).
  await page.goto('/dsa/sorting/bubble-sort?tab=practice');
  for (let k = 0; k < 5; k++) {
    // multiple-choice questions have options; tracing questions take a typed list
    const typed = page.getByPlaceholder('e.g. 1, 2, 3');
    if (await typed.isVisible()) await typed.fill('0');
    else await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await page.getByRole('button', { name: 'Next question' }).click();
  }
  await expect(page.getByText('Question 6 of')).toBeVisible();
  // Client-side navigation (no page reload), exactly like a student clicking the sidebar.
  const target = page.locator('a.sidebar-sub[href="/dsa/searching-algos/linear-search"]');
  if (!(await target.isVisible())) await page.locator('.sidebar-topic-btn', { hasText: 'Searching Algorithms' }).first().click();
  await target.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Linear Search');
  await page.getByRole('tab', { name: /Practice/ }).click();
  await expect(page.getByText('Question 1 of 5')).toBeVisible();
  await page.getByRole('link', { name: 'Selection Sort' }).first().click();
  await page.getByRole('tab', { name: /Practice/ }).click();
  await expect(page.getByText('Question 1 of')).toBeVisible();
});

test('mark complete updates the sidebar immediately and persists for guests', async ({ page }) => {
  await page.goto('/dsa/sorting/selection-sort');
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  const link = page.locator('a.sidebar-sub[href="/dsa/sorting/selection-sort"]');
  await expect(link.getByLabel('completed')).toBeVisible();
  await page.getByRole('button', { name: 'Bookmark' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bookmarked', exact: true })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByText(/You are learning as a guest/)).toBeVisible();
  await expect(page.getByLabel('Summary')).toContainText('1/112');
});

test('covered lessons are labelled honestly and no DSA subtopic is left planned', async ({ page }) => {
  await page.goto('/dsa/network-flow/edmonds-karp');
  await expect(page.getByText('Covered in another lesson.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark complete' })).toHaveCount(0);
  // The "planned lesson" page itself is covered by src/pages/plannedLesson.test.jsx (mocked catalogue):
  // since DSA milestone E no real subtopic is planned.
  await page.goto('/dsa');
  await expect(page.locator('.topic-subs a.status-interactive, .topic-subs a.status-covered').first()).toBeVisible();
  await expect(page.locator('.topic-subs a.status-planned')).toHaveCount(0);
  await page.goto('/dsa/advanced-techniques/randomized');
  await expect(page.getByText('Planned lesson.')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /Visualize/ })).toBeVisible();
});

test('every interactive lesson renders all three tabs without errors', async ({ page }) => {
  await page.goto('/dsa');
  await page.getByRole('button', { name: 'Interactive only' }).click();
  const hrefs = await page.locator('.topic-subs a.status-interactive').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs).toHaveLength(112);
  for (const href of hrefs) {
    await page.goto(href);
    await expect(page.locator('.learn-section')).toHaveCount(10);
    await page.getByRole('tab', { name: /Visualize/ }).click();
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message')).not.toBeEmpty();
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByText('Question 1 of')).toBeVisible();
  }
});

test('unknown routes show a 404 page', async ({ page }) => {
  await page.goto('/no/such/page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.goto('/dsa/nope/nothing');
  await expect(page.getByText('That lesson does not exist.')).toBeVisible();
});

test('regression: stepping never scrolls the page, only the code box', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 600 } });
  const page = await ctx.newPage();
  await page.goto('/dsa/graphs/bfs?tab=visualize');
  await page.locator('button[aria-label="Step forward"]').waitFor();
  for (let i = 0; i < 40; i++) await page.evaluate(() => document.querySelector('button[aria-label="Step forward"]').click());
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await ctx.close();
});
