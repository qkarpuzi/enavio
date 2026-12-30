import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log((v ? 'ok    ' : 'FAIL  ') + n); };
const U = 'http://localhost:4173/';
{ const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text()));
  await p.goto(U + 'assistant.html', { waitUntil: 'load' });
  const shot = p.locator('.as-shot:visible').first(); await shot.scrollIntoViewIfNeeded(); await shot.click();
  const loaded = () => p.waitForFunction(() => { const i = document.querySelector('#as-lightbox img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 6000 }).then(() => true, () => false);
  ok('lightbox opens with a loaded picture', await loaded() && await p.evaluate(() => document.querySelector('#as-lightbox').open));
  const a = await p.evaluate(() => [document.querySelector('#as-lightbox img').alt.length > 5, document.querySelector('.as-lightbox-count').textContent, document.querySelectorAll('#as-lightbox img').length]);
  ok('picture has alt text, one image element, ' + a[1], a[0] && a[2] === 1);
  await p.keyboard.press('ArrowRight'); await loaded(); const c = await p.locator('.as-lightbox-count').textContent(); ok('right arrow moves on, ' + c, c !== a[1]);
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  ok('Escape closes and focus returns', await p.evaluate(() => !document.querySelector('#as-lightbox').open && document.activeElement.matches('.as-shot')));
  ok('no console errors ' + err.join(' | '), !err.length); await p.close(); }
for (const [w, h] of [[1440, 900], [390, 844]]) { const c = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false }); const p = await c.newPage(); const miss = [];
  for (const n of ['index', 'engineering', 'work', 'technology', 'about', 'assistant', 'contact', 'privacy', 'terms', 'legal', '404']) {
    await p.goto(U + n + '.html', { waitUntil: 'load' });
    if (await p.locator('.menu-btn').isVisible()) miss.push(n + ': dead menu button');
    if (!await p.locator('.nav a[href$="technology.html"]').isVisible()) miss.push(n + ': menu hidden');
    if (!await p.locator('h1').first().isVisible()) miss.push(n + ': no h1');
    const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) miss.push(n + ': overflow ' + o);
    if (w > 1000) { await p.locator('.has-panel').hover(); await p.waitForTimeout(260); if (!await p.locator('#work-panel a').first().isVisible()) miss.push(n + ': dropdown closed'); }
  }
  ok(`without JavaScript, 11 pages at ${w}: menu, heading, width ${miss.join('; ')}`, !miss.length); await c.close(); }
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close();
