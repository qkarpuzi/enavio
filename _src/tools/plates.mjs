// node plates.mjs   Is every plate of the Core whole? A hole that touches an edge breaks the surface: slots close,
// corners fill up. Compares the drawn area of each face with the area its outline and holes should leave.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.goto('http://localhost:4173/_lab/core.html'); await p.waitForFunction(() => window.ready, null, { timeout: 25000 });
let wrong = 0, faces = 0;
for (const segments of [128, 96, 56]) { // the three levels of detail the site uses
  const r = await p.evaluate(async (segments) => {
    const { ShapeUtils: U } = await import('/assets/vendor/three.r188.min.js'), { buildModel } = await import('/assets/js/core/model.js');
    const was = U.triangulateShape, out = []; let n = 0;
    const area = (l) => Math.abs(l.reduce((a, q, i) => a + q.x * l[(i + 1) % l.length].y - l[(i + 1) % l.length].x * q.y, 0) / 2);
    U.triangulateShape = function (outline, holes) {
      const f = was.call(U, outline, holes), all = [outline, ...holes].flat(); n++;
      const want = area(outline) - holes.reduce((s, l) => s + area(l), 0), got = f.reduce((s, t) => s + area(t.map((i) => all[i])), 0);
      if (Math.abs(got - want) > want * 1e-4) out.push(`a face with ${holes.length} holes measures ${got.toFixed(4)} instead of ${want.toFixed(4)}`);
      return f;
    };
    const model = await buildModel({ anisotropy: true, segments, maxAnisotropy: 16, lettering: 1 });
    model.dispose(); U.triangulateShape = was; return { n, out };
  }, segments);
  faces += r.n; wrong += r.out.length; for (const l of r.out) console.log(`${segments} segments: ${l}`);
}
await b.close(); console.log(faces ? `${faces} faces, ${wrong} wrong` : 'no faces were measured'); process.exit(wrong || !faces ? 1 : 0);
