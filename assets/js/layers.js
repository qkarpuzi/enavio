/* The seven layers of the open Core.
   A hairline joins each name to its layer, live or still. On the home page
   choosing a name explains the layer; on the Technology page choosing a
   system shows what every layer is in practice, and dims those it lacks. */

export function start(el) {
  const stage = el.querySelector("[data-core]"), frame = el.querySelector("[data-core-frame]");
  const svg = el.querySelector(".arch-lines"), items = [...el.querySelectorAll("ol > li")];
  const tags = items.map((li) => li.querySelector("button, [data-tag]"));
  const lines = items.map(() => svg.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "line")));
  const wide = matchMedia("(min-width: 820px)");
  const pt = {};
  let core = null, cache = null, lit = -1;

  const place = () => {
    if (!wide.matches) return;
    const box = el.getBoundingClientRect(), f = frame.getBoundingClientRect(), s = stage.getBoundingClientRect();
    const live = core && core.view === "open" && stage.classList.contains("is-live");
    items.forEach((li, i) => {
      const b = tags[i].getBoundingClientRect(), css = getComputedStyle(li);
      let x, y;
      if (live) { core.anchor(i, 1, pt); x = pt.x + s.left - box.left; y = pt.y + s.top - box.top; }
      else { x = f.left - box.left + (f.width * parseFloat(css.getPropertyValue("--x"))) / 100; y = f.top - box.top + (f.height * parseFloat(css.getPropertyValue("--y"))) / 100; }
      const line = lines[i];
      line.setAttribute("x1", (x + 10).toFixed(1)); line.setAttribute("y1", y.toFixed(1));
      line.setAttribute("x2", (b.left - box.left - 14).toFixed(1)); line.setAttribute("y2", (b.top + b.height / 2 - box.top).toFixed(1));
    });
  };

  /* While live, only the moving end changes, so nothing is measured per frame */
  const measure = () => {
    const box = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
    cache = { x: s.left - box.left, y: s.top - box.top };
    place();
  };
  const follow = () => {
    if (!wide.matches || !cache || core.view !== "open") return;
    for (let i = 0; i < lines.length; i++) {
      core.anchor(i, 1, pt);
      lines[i].setAttribute("x1", (pt.x + cache.x + 10).toFixed(1));
      lines[i].setAttribute("y1", (pt.y + cache.y).toFixed(1));
    }
  };

  const light = (i) => {
    if (i === lit) return;
    lit = i;
    items.forEach((li, k) => li.classList.toggle("is-on", k === i));
    lines.forEach((l, k) => l.classList.toggle("is-on", k === i));
    core?.select(i);
  };

  const mode = el.matches("[data-systems]") ? systems(el, { items, lines, light, measure, core: () => core }) : names(tags, { light, wide });

  new ResizeObserver(measure).observe(el);
  document.fonts?.ready.then(measure);
  measure();
  return {
    connect(c) {
      core = c;
      core.onFrame(follow);
      stage.addEventListener("core:lost", measure);
      stage.addEventListener("core:attach", () => { measure(); mode.attach?.(); if (lit >= 0) core.select(lit); });
    }
  };
}

/* Names: a mouse can sweep the list, a click keeps a layer open */
function names(buttons, { light, wide }) {
  let open = -1, timer = 0;
  const choose = (i) => {
    clearTimeout(timer);
    open = open === i ? -1 : i;
    buttons.forEach((b, k) => b.setAttribute("aria-expanded", String(k === open)));
    light(open);
  };
  buttons.forEach((b, i) => {
    b.addEventListener("click", () => choose(i));
    b.addEventListener("pointerenter", (e) => { clearTimeout(timer); if (e.pointerType === "mouse" && wide.matches) light(i); });
    b.addEventListener("pointerleave", () => { clearTimeout(timer); timer = setTimeout(light, 320, open); });
    b.addEventListener("keydown", (e) => {
      const to = { ArrowDown: i + 1, ArrowUp: i - 1 }[e.key];
      if (to === undefined || !buttons[to]) return;
      e.preventDefault();
      buttons[to].focus();
    });
  });
  return {};
}

/* Systems: every layer changes its text at once */
function systems(el, { items, lines, light, measure, core }) {
  const picks = [...el.querySelectorAll("[data-system]")], note = el.querySelector("[data-system-note]");
  let used = null, timer = 0;
  const show = (pick, said) => {
    const name = pick.dataset.system, missing = [];
    picks.forEach((b) => b.setAttribute("aria-pressed", String(b === pick)));
    used = items.map((li, i) => {
      let on = true;
      li.querySelectorAll("[data-for]").forEach((p) => {
        p.hidden = p.dataset.for !== name;
        if (!p.hidden && "off" in p.dataset) on = false;
      });
      if (!on) missing.push(li.querySelector("[data-tag]").textContent);
      li.classList.toggle("is-off", !on);
      lines[i].classList.toggle("is-off", !on);
      return on;
    });
    core()?.use(used);
    if (said) note.textContent = `Showing ${pick.textContent.trim()}.${missing.length ? ` Layer not used: ${missing.join(", ")}.` : ""}`;
    measure();
  };
  picks.forEach((b) => b.addEventListener("click", () => show(b, true)));
  items.forEach((li, i) => {
    li.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { clearTimeout(timer); light(i); } });
    li.addEventListener("pointerleave", () => { clearTimeout(timer); timer = setTimeout(light, 260, -1); });
  });
  show(picks[0]);
  el.classList.add("is-ready");
  return { attach() { core().use(used); } };
}
