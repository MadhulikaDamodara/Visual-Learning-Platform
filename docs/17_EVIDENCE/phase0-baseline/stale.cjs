const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('http://localhost:4173/dsa/arrays/introduction');
  const c1 = (await p.locator('#code textarea').first().inputValue()).slice(0,200);
  await p.locator('a[href="/dsa/arrays/traversal"]').first().click(); await p.waitForTimeout(300);
  const c2 = (await p.locator('#code textarea').first().inputValue()).slice(0,200);
  console.log('Code editor unchanged after navigating to new lesson:', c1===c2);
  // sidebar staleness
  await p.goto('http://localhost:4173/dsa/arrays/traversal');
  const before = await p.locator('a[href="/dsa/arrays/traversal"]').first().innerText();
  await p.click('text=Mark complete'); await p.waitForTimeout(200);
  const after = await p.locator('a[href="/dsa/arrays/traversal"]').first().innerText();
  console.log('Sidebar shows ✓ immediately after Mark complete:', after.includes('✓'), '| counter text:', await p.locator('button:has-text("Arrays")').first().innerText());
  // BST delete non-existent
  await p.goto('http://localhost:4173/dsa/trees/bst');
  await p.fill('#simulation input', '999'); await p.click('#simulation button:has-text("Delete")');
  console.log('BST delete 999 message:', await p.locator('#simulation').innerText().then(t=>t.split('\n').find(l=>l.includes('999'))));
  await b.close();
})();
