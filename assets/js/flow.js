/* Information passing four stages. It arrives as loose grey fragments; each stage
   removes some noise and some disorder; what leaves is even, aligned and in colour. */

const GATES = [0.24, 0.41, 0.58, 0.75];
const LANES = 11;
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function start(el, still) {
  const canvas = el.querySelector("canvas"), ctx = canvas.getContext("2d");
  let w = 0, h = 0, k = 1, top = 0, step = 0, bits = [], t = 0, last = 0, raf = 0, on = false;

  const build = () => {
    const r = el.getBoundingClientRect();
    w = r.width; h = r.height; k = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    step = w < 820 ? 27 : 0; // on phones the labels sit on a stair, so each line starts below the one before
    top = w < 820 ? 122 : 56;
    let s = 5;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const per = Math.max(9, Math.round(w / 50));
    bits = [];
    for (let i = 0; i < LANES * per; i++) {
      bits.push({ lane: i % LANES, at: (Math.floor(i / LANES) + ((i % LANES) % 2) * 0.5) / per, y: rnd(), dx: (rnd() - 0.5) * 0.09, turn: (rnd() - 0.5) * 5.2, spin: (rnd() - 0.5) * 0.5, len: 0.55 + rnd() * 0.9, wob: rnd() * 6.28, noise: false });
    }
    // noise: fragments that do not survive a stage
    const extra = Math.round(bits.length * 0.75);
    for (let i = 0; i < extra; i++) bits.push({ lane: 0, at: rnd(), y: rnd(), dx: 0, turn: (rnd() - 0.5) * 6.28, spin: (rnd() - 0.5) * 0.6, len: 0.4 + rnd() * 0.8, wob: rnd() * 6.28, noise: true, stop: GATES[rnd() < 0.62 ? 0 : rnd() < 0.7 ? 1 : 2] });
  };

  const draw = () => {
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const span = h - top - 8, unit = Math.max(9, Math.min(17, w / 96));

    ctx.lineWidth = 1;
    GATES.forEach((g, i) => {
      const x = Math.round(g * w) + 0.5;
      ctx.strokeStyle = `rgba(163,176,188,${0.2 + i * 0.05})`;
      ctx.beginPath(); ctx.moveTo(x, i * step); ctx.lineTo(x, h); ctx.stroke();
    });

    ctx.lineWidth = 2;
    for (const b of bits) {
      const p = (b.at + t * 0.021) % 1;
      const x0 = p * 1.06 - 0.03;
      const o = (smooth(GATES[0] - 0.05, GATES[0] + 0.08, x0) + smooth(GATES[1] - 0.05, GATES[1] + 0.08, x0) + smooth(GATES[2] - 0.05, GATES[2] + 0.08, x0) + smooth(GATES[3] - 0.05, GATES[3] + 0.06, x0)) / 4;
      const loose = 1 - o;
      const x = (x0 + b.dx * loose) * w;
      const chaos = b.y * span + Math.sin(t * 0.35 + b.wob) * 9;
      const lane = ((b.lane + 0.5) / LANES) * span;
      // rows tighten towards the last stage
      const y = top + (b.noise ? chaos : chaos * loose * loose + lane * (1 - loose * loose));
      let a = smooth(-0.02, 0.05, x0) * (1 - smooth(0.965, 1.01, x0));
      if (b.noise) a *= 1 - smooth(b.stop - 0.035, b.stop + 0.004, x0);
      if (a <= 0.01) continue;
      const turn = (b.turn + b.spin * t) * loose * loose;
      const len = unit * (b.len * loose + 1.12 * o);
      const c = Math.cos(turn) * len * 0.5, s = Math.sin(turn) * len * 0.5;
      const m = b.noise ? 0 : smooth(0.35, 1, o);
      ctx.strokeStyle = `rgba(${Math.round(125 + (141 - 125) * m)},${Math.round(134 + (194 - 134) * m)},${Math.round(142 + (187 - 142) * m)},${(a * (0.62 + 0.38 * o)).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(x - c, y - s); ctx.lineTo(x + c, y + s); ctx.stroke();
    }
  };

  const loop = (now) => {
    if (!on) return;
    raf = requestAnimationFrame(loop);
    if (now - last < 15) return;
    t += Math.min(0.05, (now - last) / 1000);
    last = now;
    draw();
  };
  const run = (v) => {
    if (still || v === on) return;
    on = v;
    cancelAnimationFrame(raf);
    if (on) { last = performance.now(); raf = requestAnimationFrame(loop); }
  };

  new ResizeObserver(() => { build(); draw(); }).observe(el);
  let visible = false;
  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; run(visible && !document.hidden); }).observe(el);
  document.addEventListener("visibilitychange", () => run(visible && !document.hidden));
}
