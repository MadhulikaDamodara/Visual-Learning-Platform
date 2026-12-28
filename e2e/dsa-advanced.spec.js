// DSA advanced phase: every new lesson reaches its textbook result, has practice, and passes an axe scan mid-run.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

async function checkLessons(page, cases) {
  for (const [key, finalText] of Object.entries(cases)) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Step forward' }).click();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${key} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
    await page.getByRole('button', { name: 'Reset' }).click();
    await page.getByRole('button', { name: 'Jump to last step' }).click();
    await expect(page.locator('.step-message'), key).toContainText(finalText);
    await page.getByRole('tab', { name: /Practice/ }).click();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
}

test('milestone A: advanced trees', async ({ page }) => {
  await checkLessons(page, {
    'trees/lca': 'LCA(6, 9) = parent(',
    'trees/avl-tree': '6 keys, height 3',
    'trees/red-black-tree': 'All rules hold.',
    'advanced-trees/sparse-table': 'every later query reads just 2 cells',
    'advanced-trees/hld': 'Path sum from 9 to 8 = 32',
  });
  await page.goto('/dsa/advanced-techniques/binary-lifting');
  await expect(page.getByRole('link', { name: 'Open Lowest Common Ancestor' })).toHaveAttribute('href', '/dsa/trees/lca');
});

test('milestone B: advanced graphs and strings', async ({ page }) => {
  await checkLessons(page, {
    'graph-algorithms/scc': '3 strongly connected components.',
    'graph-algorithms/bridges': 'Bridges: 1–3, 5–6.',
    'graph-algorithms/articulation': 'Articulation points: 1, 3, 5.',
    'network-flow/dinic': 'Maximum flow = 19',
    'string-algorithms/manacher': '"abacaba" (length 7)',
    'string-algorithms/suffix-array': 'Suffix array [5, 3, 1, 0, 4, 2].',
    'string-algorithms/suffix-tree': '7 leaves (one per suffix)',
  });
});

test('milestone C: advanced DP and computational geometry', async ({ page }) => {
  await checkLessons(page, {
    'divide-conquer/closest-pair': 'squared distance 2 (distance 1.41)',
    'advanced-dp/digit-dp': 'There are 33 numbers between 0 and 345 with digit sum 10.',
    'advanced-dp/dp-opt': 'Minima: x=-2 → -12',
    'geometry/line-intersection': '4 intersecting pairs: [0–1, 0–3, 1–3, 2–4].',
    'geometry/polygon-area': 'Area = |84| / 2 = 42.',
    'geometry/convex-hull': '(0, 0) → (3, 0) → (3, 3) → (0, 3) — 4 vertices.',
    'geometry/sweep-line': '6 intersections in total.',
  });
});

test('milestone D: matching and NP-complete problems', async ({ page }) => {
  await checkLessons(page, {
    'graph-matching/bipartite-matching': 'Maximum matching of size 4: L0–R1, L1–R0, L2–R2, L3–R3.',
    'graph-matching/hopcroft-karp': 'maximum matching of size 3 after 2 phases.',
    'graph-matching/min-vertex-cover': 'Minimum vertex cover: 3 vertices = matching size 3.',
    'np-complete/sat': 'Satisfiable: x1 = 0, x2 = 1, x3 = 1, x4 = 1',
    'np-complete/clique': 'Maximum clique: [1, 2, 3, 4] of size 4',
    'np-complete/hamiltonian-cycle': 'Hamiltonian cycle [0, 1, 4, 3, 2, 5, 0] found',
    'np-complete/graph-coloring': 'A proper 3-colouring: [0, 1, 1, 0, 2, 2].',
    'np-complete/reductions': '|S| = 2, minimum vertex cover = 4',
  });
});

test('milestone E: advanced data structures and techniques', async ({ page }) => {
  await checkLessons(page, {
    'advanced-ds/treap': 'In-order [20, 30, 40, 50, 60, 70]',
    'advanced-ds/splay-tree': 'Root 50, height 4.',
    'advanced-ds/persistent-seg-tree': '4 versions using 27 nodes',
    'advanced-ds/rope': 'concatenation of two ropes is O(1)',
    'advanced-ds/skip-list': 'The next key on level 1 is 38: found',
    'advanced-techniques/mos-algorithm': 'Answers in the original order: [3, 4, 3, 4, 3]',
    'advanced-techniques/sqrt-decomposition': 'Query answers [34, 26, 13].',
    'advanced-techniques/centroid-decomp': 'Centroid tree depth 4',
    'advanced-techniques/euler-tour': 'Flat array [5, 3, 1, 4, 8, 2, 7]',
    'advanced-techniques/randomized': '5-th smallest = 5',
  });
});
