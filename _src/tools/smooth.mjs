// node smooth.mjs [selector] [page]   How evenly a stretch of a page scrolls: frame times on a laptop, a sharp
// screen and a phone with a four times slower processor. Runs one after the other, so that they don't disturb each other.
import { chromium } from 'playwright-core';
const sel = process.argv[2] || '[data-axis]', page = process.argv[3] || '';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const [name, w, h, dpr, slow] of [['laptop 1440x900', 1440, 900, 1, 1], ['sharp screen 1440x900@2', 1440, 900, 2, 1], ['phone 390x844@3, slow processor', 390, 844, 3, 4]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: w < 820, hasTouch: w < 820 }), p = await c.newPage();
  await p.goto('http://localhost:4173/' + page); await p.waitForSelector('.core-canvas.is-live', { state: 'attached', timeout: 25000 }); await p.waitForTimeout(800);
  if (slow > 1) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  const r = await p.evaluate(async ([s, h]) => {
    document.documentElement.style.scrollBehavior = 'auto';
    const e = document.querySelector(s), box = e.getBoundingClientRect(), from = Math.max(0, box.top + scrollY - h * 0.8), to = box.bottom + scrollY - h * 0.3;
    let long = 0; new PerformanceObserver((l) => { for (const x of l.getEntries()) long += x.duration; }).observe({ type: 'longtask' });
    scrollTo(0, from); await new Promise((r) => setTimeout(r, 1500)); long = 0;
    const gaps = [], t0 = performance.now(), ms = 6000; let last = t0;
    await new Promise((done) => { const f = (t) => { gaps.push(t - last); last = t; const q = Math.min(1, (t - t0) / ms); scrollTo(0, from + (to - from) * q); q < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
    gaps.shift(); gaps.sort((a, b) => a - b);
    return { frames: gaps.length, median: +gaps[gaps.length >> 1].toFixed(1), slowest5: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), worst: +gaps[gaps.length - 1].toFixed(1), over34: gaps.filter((g) => g > 34).length, longTasks: Math.round(long), canvas: (() => { const k = document.querySelector('.core-canvas'); return k ? k.width + 'x' + k.height : 'none'; })() };
  }, [sel, h]);
  if (r.median > 20 || r.over34 > r.frames * 0.05) bad++;
  console.log((r.median > 20 || r.over34 > r.frames * 0.05 ? 'SLOW  ' : 'ok    ') + name, JSON.stringify(r));
  await c.close();
}
await b.close(); console.log(bad ? bad + ' slow' : 'scrolls evenly'); process.exit(bad ? 1 : 0);
