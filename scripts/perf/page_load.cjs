// Page-load timing in headless Chromium against a running preview server.
// Usage: node scripts/perf/page_load.cjs [baseUrl]
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:4173';
(async () => {
  const browser = await chromium.launch();
  console.log('| Page | DOMContentLoaded (ms) | Load (ms) | JS downloaded, uncompressed (kB) | Requests |');
  console.log('|---|---:|---:|---:|---:|');
  for (const path of ['/', '/dsa', '/dsa/sorting/bubble-sort', '/dsa/sorting/bubble-sort?tab=visualize', '/dashboard']) {
    const runs = [];
    for (let i = 0; i < 5; i++) {
      const ctx = await browser.newContext(); // cold cache each run
      const page = await ctx.newPage();
      let js = 0; let reqs = 0;
      page.on('response', async (r) => { reqs++; if (r.url().endsWith('.js')) { try { js += (await r.body()).length; } catch {} } });
      await page.goto(BASE + path, { waitUntil: 'load' });
      await page.waitForSelector('h1');
      const t = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return [n.domContentLoadedEventEnd, n.loadEventEnd]; });
      runs.push([...t, js, reqs]);
      await ctx.close();
    }
    const med = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[2];
    console.log(`| ${path} | ${med(0).toFixed(0)} | ${med(1).toFixed(0)} | ${(med(2) / 1024).toFixed(1)} | ${med(3)} |`);
  }
  await browser.close();
})();
