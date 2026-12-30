/* The object on its side.
   One number, the front, runs along it from 0 to 1 with the page. Left of it the parts are
   machined, right of it they are still drawn. The 3D view reads it from the stage, the ruler
   and the names read it from --f, so all of them always agree. */

const clamp = (v) => Math.min(1, Math.max(0, v));

export function start(el) {
  const pin = el.querySelector(".axis-pin"), set = el.querySelector(".axis-set"), stage = el.querySelector("[data-core]"), parts = [...el.querySelectorAll(".axis-parts > li")];
  const narrow = matchMedia("(max-width: 819px)");
  const ends = parts.map((li) => ["--a", "--b"].map((k) => parseFloat(li.style.getPropertyValue(k))));
  // how much of the way each part takes; the model is there from the start, so the front passes it quickly
  const share = [1, 0.4, 1, 1, 1.1], total = share.reduce((a, b) => a + b);
  let front = 0, raf = 0, last = 0, held = false, top = 0;

  /* The words stay with the drawing where both fit into the window; otherwise they leave first */
  const hold = () => {
    held = !narrow.matches && getComputedStyle(pin).position === "sticky";
    const head = document.querySelector("[data-head]").offsetHeight, room = innerHeight - head, all = pin.offsetHeight, own = set.offsetHeight;
    top = Math.round(head + (all + 40 <= room ? (room - all) / 2 : (room - own) / 2 - (all - own)));
    pin.style.setProperty("--top", top + "px");
  };

  const along = (t) => {
    let left = clamp(t) * total;
    for (let i = 0; i < share.length; i++) {
      if (left <= share[i]) return mix(i, left / share[i]);
      left -= share[i];
    }
    return 1;
  };
  const mix = (i, q) => { // the first and the last stretch run past the ends of the object
    const a = i ? ends[i][0] : 0, b = i < ends.length - 1 ? ends[i][1] : 1;
    return a + (b - a) * q;
  };

  const target = () => {
    const vh = innerHeight;
    if (narrow.matches) { // the names scroll past; the one at the reading line is being made
      const line = vh * 0.66, boxes = parts.map((li) => li.getBoundingClientRect());
      if (line <= boxes[0].top) return 0;
      const i = boxes.findIndex((b) => line < b.bottom);
      return i < 0 ? 1 : mix(i, clamp((line - boxes[i].top) / boxes[i].height));
    }
    if (!held) return along((vh * 0.72 - stage.getBoundingClientRect().top) / (vh * 0.6));
    const box = el.getBoundingClientRect(), way = box.height - pin.offsetHeight; // it starts a little before it is held, and rests at the end
    return along((top - box.top + vh * 0.1) / (way * 0.86 + vh * 0.1));
  };

  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000), to = target();
    last = now;
    front += (to - front) * (1 - Math.exp(-dt * 10));
    if (Math.abs(to - front) < 0.0005) front = to;
    stage.front = front;
    el.style.setProperty("--f", front.toFixed(4));
    raf = front === to ? 0 : requestAnimationFrame(step);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };

  el.classList.add("is-run");
  const sized = new ResizeObserver(() => { hold(); wake(); });
  sized.observe(pin);
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", hold);
  hold();
  wake();
  return {
    /* Without the live object the drawing stays a drawing, and nothing is held */
    stop() {
      removeEventListener("scroll", wake); removeEventListener("resize", hold);
      sized.disconnect();
      cancelAnimationFrame(raf);
      el.classList.remove("is-run");
      el.style.removeProperty("--f");
    }
  };
}
