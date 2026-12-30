/* ==========================================================
   Industrial AI Assistant page
   1. Enlarged screenshots, with arrow keys and Escape
   2. "Inside one answer": the stage follows the step you read
   3. The section menu marks where you are
   ========================================================== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Enlarged screenshots ---------- */

const box = $("#as-lightbox");
if (box?.showModal) {
  const shots = $$(".as-shot"), view = $(".as-lightbox-view", box), img = view.appendChild(new Image());
  let index = 0, opener = null;
  const show = (i) => {
    index = (i + shots.length) % shots.length;
    const small = $("img", shots[index]);
    img.src = shots[index].dataset.full;
    img.alt = small.alt;
    img.width = small.width;
    img.height = small.height;
    const fig = shots[index].closest("figure"), panel = shots[index].closest('[role="tabpanel"]');
    $(".as-lightbox-caption", box).textContent = (fig ? $("figcaption", fig) : panel && $("h4", panel))?.textContent ?? "";
    $(".as-lightbox-count", box).textContent = `Screenshot ${index + 1} of ${shots.length}`;
    view.scrollTo(0, 0);
  };
  shots.forEach((b, i) => {
    b.setAttribute("aria-haspopup", "dialog");
    b.addEventListener("click", () => { opener = b; show(i); box.showModal(); $("[data-close]", box).focus(); });
  });
  $("[data-close]", box).addEventListener("click", () => box.close());
  $("[data-prev]", box).addEventListener("click", () => show(index - 1));
  $("[data-next]", box).addEventListener("click", () => show(index + 1));
  box.addEventListener("keydown", (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by) { e.preventDefault(); show(index + by); }
  });
  box.addEventListener("click", (e) => { if (e.target === box || e.target === view) box.close(); });
  box.addEventListener("close", () => { img.removeAttribute("src"); opener?.focus(); });
}

/* ---------- Inside one answer ---------- */

const inside = $("[data-inside]");
if (inside) {
  const steps = $$(".inside-steps li", inside);
  const show = (n) => {
    inside.dataset.step = n;
    for (let i = 1; i <= steps.length; i++) inside.classList.toggle(`s${i}`, i <= n);
    steps.forEach((li, i) => li.classList.toggle("is-now", i === n - 1));
  };
  /* On a very short screen there is no room for both, so the finished answer simply stays */
  const roomy = matchMedia("(min-width: 820px), (min-height: 660px)");
  let io = null;
  const set = () => {
    io?.disconnect();
    inside.classList.toggle("is-live", roomy.matches);
    if (!roomy.matches) { show(steps.length); return; }
    show(1);
    const line = matchMedia("(min-width: 820px)").matches ? "-50% 0px -49.9% 0px" : "-72% 0px -27.9% 0px";
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) show(steps.indexOf(e.target) + 1); }), { rootMargin: line });
    steps.forEach((li) => io.observe(li));
  };
  set();
  roomy.addEventListener("change", set);
  matchMedia("(min-width: 820px)").addEventListener("change", set);
}

/* ---------- Section menu ---------- */

const spy = $("[data-spy]");
if (spy) {
  const links = new Map($$("a", spy).map((a) => [$(a.hash), a]));
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const a = links.get(e.target);
    if (e.isIntersecting) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  }), { rootMargin: "-40% 0px -59.9% 0px" });
  links.forEach((_, section) => io.observe(section));
}
