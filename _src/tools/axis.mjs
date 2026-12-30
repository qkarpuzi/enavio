// node axis.mjs [WxH[xDPR],...]   Walks through "The model is one part of seven" on the home page, one browser tab per size:
// a picture at every step (shots/axis-<width>.png), and checks that the drawing, the ruler and the names agree and stay in the window.
import { chromium } from 'playwright-core'; import sharp from 'sharp';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function walk(size) {
  const [w, h, dpr = 1] = size.split('x').map(Number), touch = w < 820 || h < 500, log = [], errors = [];
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: touch, hasTouch: touch }), p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  await p.goto('http://localhost:4173/'); await p.waitForFunction(() => document.querySelector('.hero-stage.is-live'), null, { timeout: 20000 });
  const box = await p.evaluate(() => { const e = document.querySelector('[data-axis]'), r = e.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, pin: getComputedStyle(e.querySelector('.axis-pin')).position }; });
  const from = box.top - h * 0.75, to = box.top + box.h - h * 0.62, steps = 9, shots = [], front = []; let faults = 0;
  const fault = (t) => { faults++; log.push('  FAULT ' + t); };
  for (let i = 0; i < steps; i++) {
    const y = from + ((to - from) * i) / (steps - 1);
    await p.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y);
    await p.waitForTimeout(i ? 700 : 1600);
    const s = await p.evaluate(() => {
      const e = document.querySelector('[data-axis]'), st = e.querySelector('[data-core]'), last = e.querySelector('.axis-parts').getBoundingClientRect();
      return { f: +getComputedStyle(e).getPropertyValue('--f'), front: st.front, live: st.classList.contains('is-live'), names: Math.round(last.bottom), wide: document.documentElement.scrollWidth > innerWidth || innerWidth !== screen.width };
    });
    front.push(s.f.toFixed(2) + (s.live ? '' : '*'));
    if (Math.abs(s.f - s.front) > 0.002) fault(`step ${i + 1}: ruler and object disagree`);
    if (s.wide) fault(`step ${i + 1}: page is wider than the window`);
    if (box.pin === 'sticky' && s.f > 0.02 && s.f < 0.98 && s.names > h) fault(`step ${i + 1}: names run out of the window`);
    shots.push(await p.screenshot());
  }
  if (+front[0] > 0.02 || +front.at(-1).replace('*', '') < 0.98) fault('the front doesn’t travel from one end to the other');
  if (errors.length) fault(errors.join(' | '));
  const cols = w < 820 ? 9 : 3, tw = w < 820 ? 230 : 640, th = Math.round((tw * h) / w), rows = Math.ceil(shots.length / cols);
  await sharp({ create: { width: cols * (tw + 8), height: rows * (th + 8), channels: 3, background: '#444' } })
    .composite(await Promise.all(shots.map(async (s, i) => ({ input: await sharp(s).resize(tw, th).toBuffer(), left: (i % cols) * (tw + 8), top: Math.floor(i / cols) * (th + 8) })))).png().toFile(`shots/axis-${w}.png`);
  console.log([`${faults ? 'FAIL' : 'ok'} ${size} ${box.pin}, front ${front.join(' ')}`, ...log].join('\n')); // * = the still picture was showing
  await c.close(); return faults;
}
const faults = (await Promise.all((process.argv[2] || '1440x900').split(',').map(walk))).reduce((a, n) => a + n, 0);
await b.close(); console.log(faults ? `${faults} faults` : 'section on the model: no faults'); process.exit(faults ? 1 : 0);
