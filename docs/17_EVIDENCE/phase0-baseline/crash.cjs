const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4173/dsa/arrays/introduction');
  await p.locator('#quiz button').first().click();
  await p.locator('#quiz button:has-text("Next")').click();
  await p.locator('aside, div').locator('a[href="/dsa/arrays/traversal"]').first().click();
  await p.waitForTimeout(500);
  console.log('url', p.url(), '| root children:', await p.evaluate(()=>document.getElementById('root').children.length));
  console.log('errors:', errs);
  await b.close();
})();
