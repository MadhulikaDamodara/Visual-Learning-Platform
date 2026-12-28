const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport:{width:1366,height:900} });
  const p = await ctx.newPage();
  const errors = [];
  p.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
  p.on('pageerror', e => errors.push('PAGEERROR '+e.message));
  const B='http://localhost:4173';
  const routes = ['/', '/dsa', '/dsa/sorting', '/dsa/sorting/bubble-sort', '/dsa/sorting/heap-sort', '/dsa/graphs/dfs', '/dsa/nope/x', '/login', '/dashboard'];
  for (const r of routes) {
    await p.goto(B+r); await p.waitForTimeout(400);
    const txt = await p.innerText('body');
    const coming = (txt.match(/coming soon|No quiz questions|Operation \d/gi)||[]).length;
    const top = await p.evaluate(()=>{const h=document.querySelector('h1');return h?Math.round(h.getBoundingClientRect().top):null});
    console.log(r.padEnd(28), 'h1:', (await p.locator('h1').first().textContent().catch(()=>'-'))?.slice(0,40), '| placeholders:', coming, '| h1 top px:', top);
    await p.screenshot({ path:`shots/${r.replace(/\//g,'_')||'root'}.png`, fullPage:false });
  }
  // sorting sim: run bubble sort and test controls present
  await p.goto(B+'/dsa/sorting/bubble-sort');
  const btns = await p.locator('#simulation button').allInnerTexts();
  console.log('Sorting sim buttons:', btns);
  // mark complete persistence
  await p.click('text=Mark complete'); await p.reload(); 
  console.log('After reload mark state:', await p.locator('button:has-text("Completed")').count());
  console.log('localStorage:', await p.evaluate(()=>JSON.stringify(localStorage)));
  // quiz state leak across navigation
  await p.goto(B+'/dsa/arrays/introduction');
  await p.locator('#quiz button').first().click();
  const before = await p.locator('#quiz').innerText();
  await p.click('#root >> text=Traversal >> nth=0');
  await p.waitForTimeout(300);
  console.log('URL now', p.url());
  console.log('Quiz after nav shows explanation already?', (await p.locator('#quiz').innerText()).includes('Explanation:'));
  // code editor state leak
  const code1 = await p.locator('#code textarea').first().inputValue();
  await p.goto(B+'/dsa/arrays/introduction');
  const c2 = await p.locator('#code textarea').first().inputValue();
  await p.click('#root >> nav >> nth=0').catch(()=>{});
  // mobile
  const m = await b.newContext({ viewport:{width:390,height:844}, isMobile:true });
  const mp = await m.newPage(); await mp.goto(B+'/dsa/sorting/bubble-sort'); await mp.waitForTimeout(300);
  const sw = await mp.evaluate(()=>document.documentElement.scrollWidth);
  console.log('Mobile scrollWidth (viewport 390):', sw);
  await mp.screenshot({path:'shots/mobile_bubble.png'});
  console.log('Console errors:', errors.slice(0,10));
  await b.close();
})();
