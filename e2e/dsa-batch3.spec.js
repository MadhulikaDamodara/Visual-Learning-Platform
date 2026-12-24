// DSA batch 3: union-find, Kruskal, Bellman–Ford, matrix-chain — and more "covered" subtopics.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const LESSONS = {
  'graph-algorithms/union-find': '2 and 4 are connected',
  'graph-algorithms/kruskals-mst': 'Minimum total weight 14',
  'graph-algorithms/bellman-ford': 'Shortest distances from 0: [0, 2, 7, 4, -2]',
  'dp/matrix-chain': 'Fewest multiplications: 15125, with the order ((A1(A2A3))((A4A5)A6))',
};

test('each new lesson steps, reaches the textbook answer, and has practice and Try it', async ({ page }) => {
  for (const [key, finalText] of Object.entries(LESSONS)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    const message = page.locator('.step-message');
    const first = await message.textContent();
    await page.getByRole('button', { name: 'Step forward' }).click();
    await expect(message).not.toHaveText(first);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(message, key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
    await page.getByRole('tab', { name: 'Try it' }).click();
    await expect(page.getByRole('textbox', { name: 'Python code' })).toBeVisible();
  }
});

test('a negative cycle is reported', async ({ page }) => {
  await page.goto('/dsa/graph-algorithms/bellman-ford?tab=visualize');
  await page.getByLabel('Preset examples').selectOption({ label: 'Negative cycle 1→2→3→1' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.step-message')).toContainText('negative cycle is reachable');
});

test('memoization and divide-and-conquer sorts point to the lessons that teach them', async ({ page }) => {
  await page.goto('/dsa/dp/memoization');
  await expect(page.getByText('Covered in another lesson.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Fibonacci' })).toHaveAttribute('href', '/dsa/dp/fibonacci');
  await page.goto('/dsa/divide-conquer/merge-sort-dc');
  await expect(page.getByRole('link', { name: 'Open Merge Sort' })).toHaveAttribute('href', '/dsa/sorting/merge-sort');
});

test('accessibility of the union-find forest and directed weighted graphs', async ({ page }) => {
  for (const url of ['/dsa/graph-algorithms/union-find?tab=visualize', '/dsa/graph-algorithms/bellman-ford?tab=visualize', '/dsa/dp/matrix-chain?tab=visualize']) {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});

test('array fundamentals are interactive lessons with the right results', async ({ page }) => {
  const cases = {
    'arrays/introduction': 'Final array [7, 3, 9, 4]: size 4, capacity 6, 3 element copies in total.',
    'arrays/traversal': 'Visited all 5 elements once: sum = 27, max = 9.',
    'arrays/insertion': 'Result [10, 15, 20, 30, 40, 50]: 4 elements shifted',
    'arrays/deletion': 'Removed 20 from index 1: [10, 30, 40, 50]. 3 elements shifted.',
  };
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
  }
  await page.goto('/dsa/arrays/searching');
  await expect(page.getByRole('link', { name: 'Open Linear Search' })).toHaveAttribute('href', '/dsa/searching-algos/linear-search');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
  await page.goto('/dsa/arrays/insertion?tab=visualize');
  const r2 = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(r2.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
});

test('batch 3c: Prim, Floyd–Warshall, Ford–Fulkerson, binary tree and string operations', async ({ page }) => {
  const cases = {
    'graph-algorithms/prims-mst': 'the minimum spanning tree weighs 14',
    'graph-algorithms/floyd-warshall': 'All 16 distances are final',
    'network-flow/ford-fulkerson': 'the maximum flow is 23',
    'trees/binary-tree': 'Height 4, 7 nodes, 3 leaves, 4 internal nodes.',
    'strings/string-operations': '"cart" > "care"',
  };
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
  // The cancellation preset really uses a backward residual edge.
  await page.goto('/dsa/network-flow/ford-fulkerson?tab=visualize');
  await page.getByLabel('Preset examples').selectOption({ label: 'A backward edge cancels flow' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.step-message')).toContainText('the maximum flow is 2');
  for (const url of ['/dsa/network-flow/ford-fulkerson?tab=visualize', '/dsa/graph-algorithms/floyd-warshall?tab=visualize', '/dsa/trees/binary-tree?tab=visualize', '/dsa/strings/string-operations?tab=visualize', '/']) {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});

test('batch 3d: bitmask DP, tree DP, fractional knapsack and Huffman coding', async ({ page }) => {
  const cases = {
    'advanced-dp/bitmask-dp': 'Best tour 0 → 2 → 3 → 1 → 0 costs 80.',
    'advanced-dp/tree-dp': 'max(T, S) = max(8, 9) = 9.',
    'greedy/fractional-knapsack': 'Maximum value 240.',
    'greedy/huffman-coding': '"abracadabra" needs 23 bits instead of 88',
  };
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
  await page.goto('/dsa/heap/priority-queue-impl');
  await expect(page.getByRole('link', { name: 'Open Min Heap' })).toHaveAttribute('href', '/dsa/heap/min-heap');
  for (const url of ['/dsa/advanced-dp/bitmask-dp?tab=visualize', '/dsa/advanced-dp/tree-dp?tab=visualize', '/dsa/greedy/fractional-knapsack?tab=visualize', '/dsa/greedy/huffman-coding?tab=visualize']) {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});

test('batch 3e: naive matching, KMP, Rabin–Karp and Z-algorithm', async ({ page }) => {
  const cases = {
    'strings/pattern-matching': '"abra" occurs at indices 0, 7.',
    'string-algorithms/kmp': 'Found at indices 0, 7, 9 with one pass over the text.',
    'string-algorithms/rabin-karp': 'Matches at 4; 0 spurious hits.',
    'string-algorithms/z-algorithm': 'Z equals 3 at text indices 1, 4, 7',
  };
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
  await page.goto('/dsa/string-algorithms/rabin-karp?tab=visualize');
  await page.getByLabel('Preset examples').selectOption({ label: 'A spurious hit: "ju" collides with "ab"' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.step-message')).toContainText('Matches at 3; 1 spurious hit.');
  for (const url of ['/dsa/string-algorithms/kmp?tab=visualize', '/dsa/string-algorithms/z-algorithm?tab=visualize', '/dsa/strings/pattern-matching?tab=visualize']) {
    await page.goto(url);
    await page.getByRole('button', { name: 'Step forward' }).click();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});

test('batch 3f: bit manipulation', async ({ page }) => {
  const cases = {
    'bit-manipulation/and': '108 AND 57 = 00101000₂ = 40.',
    'bit-manipulation/xor': 'XOR of everything = 4',
    'bit-manipulation/left-shift': 'Result: 104 = 01101000₂.',
    'bit-manipulation/bitmask': '1 subset sums to 11.',
  };
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
  await page.goto('/dsa/bit-manipulation/left-shift?tab=visualize');
  await page.getByLabel('Preset examples').selectOption({ label: '−7 >> 1 rounds down to −4' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.step-message')).toContainText('Result: -4');
  await page.goto('/dsa/bit-manipulation/or');
  await expect(page.getByRole('link', { name: 'Open AND (&)' })).toHaveAttribute('href', '/dsa/bit-manipulation/and');
  for (const url of ['/dsa/bit-manipulation/and?tab=visualize', '/dsa/bit-manipulation/bitmask?tab=visualize']) {
    await page.goto(url);
    await page.getByRole('button', { name: 'Step forward' }).click();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});

test('batch 3g: graph representation, connected components, Fenwick and segment trees', async ({ page }) => {
  const cases = {
    'graphs/representation': 'Lists: 14 entries (O(V + E))',
    'graphs/connected-components': '3 connected components.',
    'advanced-trees/fenwick-tree': 'Answer: 11, using O(log n) tree entries',
    'advanced-trees/segment-tree': '= 20.',
  };
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
  for (const url of ['/dsa/graphs/representation?tab=visualize', '/dsa/graphs/connected-components?tab=visualize', '/dsa/advanced-trees/fenwick-tree?tab=visualize', '/dsa/advanced-trees/segment-tree?tab=visualize']) {
    await page.goto(url);
    await page.getByRole('button', { name: 'Step forward' }).click();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});

test('batch 3h: circular list, monotonic stack, infix to postfix and deque', async ({ page }) => {
  const cases = {
    'linked-lists/circular-linked-list': 'Survivor 3.',
    'stack/applications': 'Result [5, 25, 25, -1, 8, 8, -1, -1].',
    'stack/infix-postfix-prefix': 'evaluates to 3.5.',
    'queue/deque': 'Window maxima: [3, 3, 5, 5, 6, 7]',
  };
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
  await page.goto('/dsa/stack/infix-postfix-prefix?tab=visualize');
  await page.getByLabel('Infix expression').fill('a+*b');
  await page.getByRole('button', { name: 'Apply input' }).click();
  await expect(page.getByText('An operand is missing before "*".')).toBeVisible();
  for (const url of ['/dsa/linked-lists/circular-linked-list?tab=visualize', '/dsa/stack/infix-postfix-prefix?tab=visualize', '/dsa/queue/deque?tab=visualize']) {
    await page.goto(url);
    await page.getByRole('button', { name: 'Step forward' }).click();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});

test('batch 3i: hash map, hash set, recursion tree and job sequencing', async ({ page }) => {
  const cases = {
    'hashing/hash-maps': 'answer (2, 4).',
    'hashing/hash-sets': 'Longest consecutive run: 1, 2, 3, 4 (length 4).',
    'recursion/recursion-tree': 'fib(5) = 5 after 15 calls',
    'greedy/job-scheduling': 'total profit 142.',
  };
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
  await page.goto('/dsa/recursion/recursion-tree?tab=visualize');
  await page.getByLabel('Preset examples').selectOption({ label: 'fib(5), memoised: 9 calls' });
  await page.getByRole('button', { name: 'Jump to last step' }).click();
  await expect(page.locator('.step-message')).toContainText('after 9 calls (each subproblem computed once)');
  for (const url of ['/dsa/recursion/recursion-tree?tab=visualize', '/dsa/greedy/job-scheduling?tab=visualize', '/dsa/hashing/hash-maps?tab=visualize']) {
    await page.goto(url);
    await page.getByRole('button', { name: 'Step forward' }).click();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  }
});
