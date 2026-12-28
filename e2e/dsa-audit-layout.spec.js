// DSA execution audit — responsive layout of every lesson (phone and tablet), keyboard focus and contrast inside
// diagrams for representative lessons, and screenshots. Run with VLP_AUDIT=1.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const FIX = JSON.parse(readFileSync(new URL('./fixtures/dsa-audit.json', import.meta.url)));
const OUT = 'docs/17_EVIDENCE/dsa-audit';
const SHOTS = `${OUT}/screenshots`;
const REP = ['sorting/bubble-sort', 'graph-algorithms/dijkstra', 'trees/avl-tree', 'dp/lcs', 'string-algorithms/kmp', 'geometry/convex-hull', 'advanced-ds/treap'];
const VIEWPORTS = { phone: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1366, height: 900 } };
test.skip(!process.env.VLP_AUDIT, 'audit only');
const layout = [];
const focus = [];
const contrast = [];

for (const [vpName, vp] of Object.entries({ phone: VIEWPORTS.phone, tablet: VIEWPORTS.tablet })) {
  test(`every lesson fits a ${vpName} screen and its controls work`, async ({ page }) => {
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    for (const L of FIX) {
      await page.goto(`/dsa/${L.key}?tab=visualize`);
      await expect(page.locator('.step-message')).toHaveText(L.messages[0]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const fwd = page.getByRole('button', { name: 'Step forward' });
      await fwd.scrollIntoViewIfNeeded();
      const box = await fwd.boundingBox();
      if (L.messages.length > 1) { await fwd.click(); await expect(page.locator('.step-message')).toHaveText(L.messages[1]); }
      layout.push({ viewport: vpName, key: L.key, overflowPx: overflow, stepButton: box && box.x >= 0 && box.x + box.width <= vp.width });
    }
    const bad = layout.filter((r) => r.viewport === vpName && (r.overflowPx > 1 || !r.stepButton));
    expect(bad).toEqual([]);
  });
}

test('representative lessons: screenshots at three sizes', async ({ page }) => {
  test.setTimeout(300_000);
  mkdirSync(SHOTS, { recursive: true });
  for (const key of REP) for (const [name, vp] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(vp);
    const L = FIX.find((x) => x.key === key);
    await page.goto(`/dsa/${key}?tab=visualize`);
    if (L.messages.length > 2) await page.locator('.scrubber').fill(String(Math.floor(L.messages.length / 2)));
    await page.screenshot({ path: `${SHOTS}/${key.replace('/', '__')}-${name}.png`, fullPage: false });
  }
});

test('representative lessons: keyboard reaches every control with a visible focus indicator', async ({ page }) => {
  test.setTimeout(300_000);
  for (const key of REP) {
    await page.goto(`/dsa/${key}?tab=visualize`);
    await page.getByRole('button', { name: 'Step forward' }).click(); // so that "Step backward" is enabled (disabled buttons are not focusable)
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    const seen = [];
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const el = document.activeElement; if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const visible = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
        return { tag: el.tagName, label: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), visible };
      });
      if (!f) continue;
      seen.push(f);
    }
    const names = seen.map((s) => s.label);
    const need = ['Step forward', 'Step backward', 'Jump to last step', 'Playback speed', 'Apply input', 'Pseudocode', 'Python'];
    const missing = need.filter((n) => !names.some((x) => x === n || x.startsWith(n)));
    const invisible = [...new Set(seen.filter((s) => !s.visible).map((s) => `${s.tag} ${s.label}`))];
    focus.push({ key, focusable: new Set(names).size, missing, invisible });
    // keyboard operation of the lesson tabs
    await page.getByRole('tab', { name: /Practice/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  }
  expect(focus.filter((f) => f.missing.length || f.invisible.length)).toEqual([]);
});

test('representative lessons: text inside diagrams and the highlighted code line meet 4.5:1 contrast at every sampled step', async ({ page }) => {
  test.setTimeout(600_000);
  for (const key of [...REP, 'trees/red-black-tree', 'np-complete/graph-coloring', 'advanced-ds/skip-list', 'advanced-techniques/mos-algorithm', 'graph-matching/bipartite-matching']) {
    const L = FIX.find((x) => x.key === key);
    await page.goto(`/dsa/${key}?tab=visualize`);
    const n = L.messages.length;
    for (const j of [...new Set([0, 1, Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4), n - 1])]) {
      if (n > 1) await page.locator('.scrubber').fill(String(j));
      await page.waitForTimeout(350); // node colours fade over 0.2 s; measure the settled colours
      const found = await page.evaluate(() => {
        const rgba = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
        const rgb = (c) => { const v = rgba(c); return !v || v[3] === 0 ? null : v.slice(0, 3); };
        const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        // Composite translucent backgrounds (e.g. the highlighted code line) over the first opaque ancestor.
        const bgOf = (el) => { const layers = []; for (let x = el; x; x = x.parentElement) { const c = rgba(getComputedStyle(x).backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] === 1) break; } } let base = [255, 255, 255]; for (const [r, g, b, a] of layers.reverse()) base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)]; return base; };
        const out = [];
        for (const t of document.querySelectorAll('.viz-stage svg text')) {
          if (!t.textContent.trim() || getComputedStyle(t).visibility === 'hidden') continue;
          // The shape behind a label is a sibling circle/rect in the same group whose box contains the label.
          const g = t.parentElement; const tb = t.getBBox(); const shape = [...g.children].find((c) => ['circle', 'rect', 'ellipse'].includes(c.tagName) && (() => { const a = c.getBBox(); return tb.x >= a.x - 1 && tb.x + tb.width <= a.x + a.width + 1 && tb.y >= a.y - 1 && tb.y + tb.height <= a.y + a.height + 1; })());
          const fg = rgb(getComputedStyle(t).fill); if (!fg) continue;
          const bg = shape ? rgb(getComputedStyle(shape).fill) ?? bgOf(t.closest('svg')) : bgOf(t.closest('svg'));
          const r = ratio(fg, bg);
          if (r < 4.5) out.push({ where: 'svg text', text: t.textContent.trim().slice(0, 20), cls: `${g.getAttribute('class') ?? ''} ${t.getAttribute('class') ?? ''}`.trim(), fg, bg, ratio: Math.round(r * 100) / 100 });
        }
        for (const el of document.querySelectorAll('.viz-stage .cell, .viz-stage .chip, .code-line.is-active code, .step-message')) {
          const fg = rgb(getComputedStyle(el).color); if (!fg) continue;
          const r = ratio(fg, bgOf(el));
          if (r < 4.5) out.push({ where: el.className, text: el.textContent.trim().slice(0, 20), fg, bg: bgOf(el), ratio: Math.round(r * 100) / 100 });
        }
        return out;
      });
      for (const f of found) contrast.push({ key, step: j, ...f });
    }
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/layout-keyboard-contrast-results.json`, JSON.stringify({ layout, focus, contrast }, null, 1));
  expect(contrast).toEqual([]);
});
