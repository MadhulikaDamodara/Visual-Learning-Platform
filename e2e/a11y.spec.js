import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = ['/', '/dsa', '/dsa/sorting', '/dsa/sorting/bubble-sort', '/dsa/sorting/bubble-sort?tab=visualize',
  '/dsa/sorting/bubble-sort?tab=practice', '/dsa/graphs/bfs?tab=visualize', '/dsa/arrays/insertion', '/dashboard', '/login', '/register',
  // Batch 4 lessons and views
  '/dsa/hashing/hash-tables?tab=visualize', '/dsa/hashing/collision-handling?tab=visualize', '/dsa/recursion/call-stack?tab=visualize',
  '/dsa/recursion/backtracking?tab=visualize', '/dsa/strings/frequency-counting?tab=visualize', '/dsa/heap/min-heap?tab=practice',
  // Batch 5 pages
  '/compare', '/dsa/graphs/bfs',
  // Phase 2
  '/run/python'];

for (const path of PAGES) {
  test(`no serious or critical axe violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.locator('h1').first().waitFor();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target}`)).toEqual([]);
  });
}
