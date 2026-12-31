/* ==========================================================
   Enavio AI: site behaviour (ES module)
   Every page works without this file. It adds the menu, the
   live Core and the small demonstrations, and loads each part
   only on pages that have it.
   ========================================================== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;

/* ---------- Header ---------- */

const head = $("[data-head]");
const onScroll = () => head.classList.toggle("is-solid", window.scrollY > 24);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* Whoever opens a link to a section is there at once. After that, links within the page glide. */
addEventListener("load", () => setTimeout(() => root.classList.add("is-loaded"), 100));

for (const item of $$("[data-panel]")) {
  const btn = $(".panel-btn", item);
  const set = (open) => btn.setAttribute("aria-expanded", String(open));
  const isOpen = () => btn.getAttribute("aria-expanded") === "true";
  let timer;
  btn.addEventListener("click", () => set(!isOpen()));
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { clearTimeout(timer); timer = setTimeout(() => set(true), 90); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { clearTimeout(timer); timer = setTimeout(() => set(false), 220); } });
  item.addEventListener("focusout", (e) => { if (!item.contains(e.relatedTarget)) set(false); });
  item.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) { set(false); btn.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (!item.contains(e.target)) set(false); });
}

/* ---------- Menu on small screens ---------- */

const menu = $("[data-menu]"), menuBtn = $("[data-menu-btn]");
if (menu && menuBtn) {
  $$(".menu-main li", menu).forEach((li, i) => li.style.setProperty("--i", i));
  $(".menu-more", menu).style.setProperty("--i", 6);
  const outside = $$("main, .foot, .skip");
  const set = (open) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
    menu.inert = !open;
    root.classList.toggle("menu-open", open);
    root.style.overflow = open ? "hidden" : "";
    outside.forEach((el) => { el.inert = open; });
  };
  const isOpen = () => menuBtn.getAttribute("aria-expanded") === "true";
  menuBtn.addEventListener("click", () => set(!isOpen()));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) { set(false); menuBtn.focus(); } });
  matchMedia("(min-width: 1020px)").addEventListener("change", (e) => { if (e.matches && isOpen()) set(false); });
}

/* ---------- Things that react once they are on screen ---------- */

const seen = new IntersectionObserver((entries) => {
  // a third of it is showing or, where it is taller than the screen allows, it fills a good part of the screen
  for (const e of entries) if (e.intersectionRatio >= 0.35 || e.intersectionRect.height > innerHeight * 0.4) { seen.unobserve(e.target); e.target.dispatchEvent(new Event("seen")); }
}, { threshold: Array.from({ length: 15 }, (_, i) => i / 40) });
// with reduced motion there is nothing to wait for: everything stands in its final state from the start
const whenSeen = (el, fn) => { if (reduced.matches) return fn(); el.addEventListener("seen", fn, { once: true }); seen.observe(el); };

for (const el of $$("[data-budget]")) {
  $$("li", el).forEach((li, i) => li.style.setProperty("--i", i));
  whenSeen(el, () => el.classList.add("is-seen"));
}

for (const el of $$("[data-seq]")) {
  $$("li", el).forEach((li, i) => li.style.setProperty("--i", i));
  whenSeen(el, () => el.classList.add("is-seen"));
}

/* Section headings are lit once, the way the headline is. They are readable before, during and after;
   afterwards the effect is taken off again, so the text is ordinary text. */
if (!reduced.matches) for (const h of $$("main h2.d-l")) {
  if ($("[data-lit]", h) || h.getBoundingClientRect().top < innerHeight) continue;
  h.classList.add("is-dim");
  h.addEventListener("animationend", (e) => { if (e.target === h) h.classList.remove("is-dim", "is-lit"); });
  whenSeen(h, () => h.classList.add("is-lit"));
}

/* Lines only run while their diagram is visible */
const running = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle("is-seen", e.isIntersecting)));
$$("[data-schem]").forEach((el) => running.observe(el));

/* A statement that lights up as it reaches the middle of the screen */
const lit = $$("[data-lit]");
for (const el of lit) if (el.dataset.lit === "words") { // word by word, a few at a time
  const words = el.textContent.trim().split(/\s+/);
  el.style.setProperty("--n", words.length + 4);
  el.replaceChildren(...words.flatMap((w, i) => {
    const s = document.createElement("span");
    s.textContent = w;
    s.style.setProperty("--i", i);
    return i ? [" ", s] : [s];
  }));
}
if (lit.length) {
  if (reduced.matches) lit.forEach((el) => el.style.setProperty("--p", 1));
  else {
    let queued = false;
    const update = () => {
      queued = false;
      for (const el of lit) {
        const r = el.getBoundingClientRect(), vh = innerHeight;
        el.style.setProperty("--p", Math.min(1, Math.max(0, (vh * 0.86 - r.top) / (vh * 0.42 + r.height * 0.4))).toFixed(3));
      }
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener("resize", update);
    update();
  }
}

/* ---------- Document demonstration: each value points to its place on the page ---------- */

for (const demo of $$("[data-docdemo]")) {
  const line = $(".docdemo-line", demo), path = $("path", line);
  const buttons = $$("[data-field]", demo);
  let held = null;
  buttons.forEach((b, i) => {
    b.closest("li").style.setProperty("--i", i);
    $(`[data-box="${b.dataset.field}"]`, demo).style.setProperty("--i", i);
  });
  $(".record-check", demo).style.setProperty("--i", buttons.length);
  const show = (b) => {
    buttons.forEach((o) => {
      o.classList.toggle("is-on", o === b);
      $(`[data-box="${o.dataset.field}"]`, demo).classList.toggle("is-on", o === b);
    });
    line.classList.toggle("is-on", Boolean(b));
    if (!b) return;
    const o = demo.getBoundingClientRect(), a = $(`[data-box="${b.dataset.field}"]`, demo).getBoundingClientRect(), t = b.getBoundingClientRect();
    const x1 = a.right - o.left + 7, y1 = a.top + a.height / 2 - o.top, x2 = t.left - o.left - 6, y2 = t.top + t.height / 2 - o.top;
    const k = Math.min(Math.abs(y2 - y1), Math.max(0, (x2 - x1) * 0.6)), m = x2 - k;
    path.setAttribute("d", `M${x1} ${y1}H${m}L${x2 - Math.max(0, k - Math.abs(y2 - y1))} ${y1 + Math.sign(y2 - y1) * k}V${y2}`);
  };
  for (const b of buttons) {
    b.addEventListener("pointerenter", () => show(b));
    b.addEventListener("focus", () => show(b));
    b.addEventListener("click", () => { held = held === b ? null : b; show(held); });
    b.addEventListener("pointerleave", () => show(held));
    b.addEventListener("blur", () => show(held));
  }
  whenSeen(demo, () => { demo.classList.add("is-read"); setTimeout(() => demo.classList.add("is-done"), 1600); });
}

/* ---------- Tabs ---------- */

for (const list of $$('[role="tablist"]')) {
  const tabs = $$('[role="tab"]', list);
  const pick = (t, focus) => {
    tabs.forEach((o) => {
      const on = o === t;
      o.setAttribute("aria-selected", String(on));
      o.tabIndex = on ? 0 : -1;
      document.getElementById(o.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", (e) => {
      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      pick(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
}

/* ---------- The time where we work, for people in another time zone ---------- */

for (const el of $$("[data-clock]")) {
  const zone = el.dataset.clock, at = (z) => { // minutes a zone is ahead of UTC right now
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: z, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(now).map((x) => [x.type, +x.value]));
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - now) / 6e4);
  };
  let now = new Date();
  const tell = () => {
    now = new Date();
    const hours = Math.abs(at(zone) - at(undefined)) / 60, ahead = at(zone) > at(undefined);
    const time = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" }).format(now);
    const gap = Math.round(hours * 4) / 4;
    el.textContent = `It is ${time} in Lipjan${gap >= 0.25 ? `, ${gap} ${gap === 1 ? "hour" : "hours"} ${ahead ? "ahead of" : "behind"} you` : ""}.`;
  };
  try { tell(); el.hidden = false; setInterval(tell, 2e4); } catch { /* without time zones the line stays away */ }
}

/* ---------- Parts that load on demand ---------- */

for (const el of $$("[data-form]")) import("./assets/js/contact.js").then((m) => m.start(el));

/* ---------- The Core ---------- */

const stages = $$("[data-core]");
const axes = []; // objects on their side; without the live Core they stay a drawing and nothing is held
const explorers = $$("[data-layers]").map((el) => import("./assets/js/layers.js").then((m) => m.start(el, reduced.matches)));

/* The home page asks the same before its first layout, see [data-axis] there */
function capable() {
  const c = navigator.connection;
  if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return false;
  if (navigator.deviceMemory && navigator.deviceMemory < 2) return false;
  return Boolean(window.WebGL2RenderingContext);
}

/* The graphics context comes before the 3D code: a browser that has none, or only a slow
   imitation, keeps the stills and downloads nothing. */
function surface() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  return context && { canvas, context };
}

/* Without a live object nothing is held, and the section gets shorter. A visitor who is already further down stays where they are. */
function release(el) {
  const y = scrollY, before = el.offsetHeight, past = y > 0 && el.getBoundingClientRect().bottom < innerHeight / 2;
  el.classList.remove("is-run");
  if (past) scrollTo({ top: y + el.offsetHeight - before, behavior: "instant" });
}

async function runCore() {
  let core = null, loading = null, failed = false;
  const area = new Map();
  const fail = () => { failed = true; axes.splice(0).forEach(async ([el, axis]) => { (await axis)?.stop(); release(el); }); };
  const load = () => (loading ||= (async () => {
    const on = surface();
    if (!on) { fail(); return; }
    const { createCore } = await import("./assets/js/core/stage.js");
    core = await createCore({ still: reduced.matches, on });
    if (!core) { fail(); return; }
    (await Promise.all(explorers)).forEach((x) => x.connect(core));
  })().catch(fail));
  stages.forEach((s) => s.addEventListener("core:lost", fail));

  const pick = async () => {
    const best = stages.filter((s) => area.get(s) > 0).sort((a, b) => area.get(b) - area.get(a))[0];
    if (!best) { core?.detach(); return; }
    if (!core) await load();
    if (failed || !core) return;
    if (area.get(best) > 0) core.attach(best);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => area.set(e.target, e.isIntersecting ? e.intersectionRect.height + 1 : 0));
    pick();
  }, { rootMargin: "25% 0px", threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] });
  stages.forEach((s) => io.observe(s));
}

/* The stills are complete pictures. The live version waits until the page itself is done.
   With reduced motion it only loads where a visitor can change the view. */
if (stages.length && capable() && (!reduced.matches || $("[data-layers]"))) {
  if (reduced.matches) stages.splice(0, stages.length, ...stages.filter((s) => s.dataset.core === "open"));
  else for (const el of $$("[data-axis].is-run")) axes.push([el, import("./assets/js/axis.js").then((m) => m.start(el)).catch(() => release(el))]); // the page itself sets the class, before its first layout
  const go = () => ("requestIdleCallback" in window ? requestIdleCallback(runCore, { timeout: 1500 }) : setTimeout(runCore, 200));
  if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true });
}
