/* ==========================================================
   Intelligence Core: stage
   One renderer and one canvas for the whole page. The canvas
   moves to whichever stage is on screen; every stage keeps a
   still of the same frame underneath, so nothing jumps when
   the live version arrives, and nothing is missing without it.

   A stage is   <div data-core="hero"><i data-core-frame></i></div>
   The frame is a square that CSS places anywhere; the camera is
   framed on that square and the canvas fills the whole stage.
   ========================================================== */

import {
  WebGLRenderer, Scene, Group, PerspectiveCamera, PMREMGenerator, Vector3, ACESFilmicToneMapping, PCFShadowMap
} from "../../vendor/three.r188.min.js";
import { buildModel } from "./model.js";
import { buildInformation } from "./information.js";
import { studio, disposeScene, lightRig, tabletop } from "./studio.js";
import { STUDIO } from "./materials.js";

const RAD = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/* Views. p runs 0 to 1 while the stage crosses the viewport; .5 is centred.
   open: spacing of the layers or the place of each, el: camera height in degrees, turn: rotation,
   dist and fov: framing, lift: vertical aim, table: the surface it stands on, lights: the ones that travel through it.
   roll: the object lies on its side. alike and lit even out the light along it, shade: how dark the shadows
   between its parts are, power: the lamp inside. */
const APART = [0, -0.8, -1.8, -3.15, -4.5, -5.7, -6.5];
export const VIEWS = {
  hero: {
    fov: 18, sway: 5, table: 1,
    at: (p) => { const q = ease(clamp((p - 0.5) * 2)); return { open: mix(0.3, 0.6, q), el: mix(13, 18, q), turn: mix(19, 31, q), dist: mix(11.6, 14.9, q), lift: -0.05 }; } // steps back as it opens, so it keeps its height
  },
  open: {
    fov: 16, sway: 3, table: 0,
    at: (p) => { const q = ease(clamp(p / 0.46)); return { open: mix(0.12, 1, q), el: mix(17, 24, q), turn: mix(6, 22, q), dist: 20.4, lift: 0 }; }
  },
  plan: {
    fov: 16, sway: 2.4, table: 0, lights: 0,
    at: (p) => { const q = ease(clamp(p / 0.5)); return { open: mix(0.5, 0, q), el: mix(58, 89.9, q), turn: mix(-26, 0, q), dist: 11.2, lift: 0 }; }
  },
  axis: { // an assembly drawing that turns into the object, from left to right
    fov: 17.5, sway: 1.2, table: 0, lights: 0, fall: 0, roll: 1, alike: 1, shade: 0, power: 0.6, lit: [1, 1, 1, 1, 1.25, 1.4, 1.4],
    at: () => ({ open: APART, el: 26, turn: 40, dist: 24, lift: 0 })
  }
};

/* Every still was rendered at this point of its view */
const REST = 0.5;

export function tierFor(width) {
  const small = width < 820, cores = navigator.hardwareConcurrency || 4;
  return small || cores < 4
    ? { name: "light", segments: 56, anisotropy: false, maxAnisotropy: 2, lettering: 0.6, shadow: 1024, dashes: 28, finest: 1, ratio: 1.75, pixels: 1.3e6 }
    : { name: "full", segments: 96, anisotropy: true, maxAnisotropy: 8, lettering: 0.8, shadow: 2048, dashes: 48, finest: 1.4, ratio: 2, pixels: 3.6e6 };
}

/* Hand the main thread back between the heavy steps, so the page never freezes while this starts. */
const breathe = () => new Promise((r) => (window.scheduler && scheduler.yield ? scheduler.yield().then(r) : setTimeout(r, 0)));

export async function createCore({ still = false, tier = tierFor(window.innerWidth), on = {} } = {}) {
  const canvas = on.canvas || document.createElement("canvas");
  canvas.className = "core-canvas";
  canvas.setAttribute("aria-hidden", "true");

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, context: on.context, alpha: true, antialias: true, powerPreference: "default", failIfMajorPerformanceCaveat: true });
  } catch { return null; }
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 0);
  await breathe();

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = studio();
  await pmrem.compileAsync(room);
  const environment = pmrem.fromScene(room, 0.008, 0.1, 60);
  scene.environment = environment.texture;
  disposeScene(room);
  pmrem.dispose();
  await breathe();

  const model = await buildModel({ ...tier, maxAnisotropy: Math.min(tier.maxAnisotropy, renderer.capabilities.getMaxAnisotropy()) });
  const info = buildInformation(tier.dashes);
  const pivot = new Group();
  pivot.add(model.root, info.mesh);
  scene.add(pivot);
  const rig = lightRig(scene, { shadow: tier.shadow });
  const table = tabletop(5.2, tier.anisotropy ? 16 : 8);
  scene.add(table);
  const camera = new PerspectiveCamera(18, 1, 0.5, 60);
  await breathe();
  await renderer.compileAsync(scene, camera); // off the main thread where the browser can
  // the first frame would ask every shader for its inputs at once: ask one at a time instead
  const shaders = new Set();
  scene.traverse((o) => { const p = o.material && renderer.properties.get(o.material).currentProgram; if (p) shaders.add(p); });
  for (const p of shaders) { p.getUniforms(); await breathe(); }

  let host = null, frame = null, view = null, name = "";
  let running = false, lost = false, raf = 0, last = 0, clock = 0, ratio = 1, ratioCap = tier.ratio;
  let progress = REST, hold = 0, selected = -1, used = null, tick = false, dial = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const listeners = new Set();
  const size = { w: 0, h: 0, x: 0, y: 0, s: 1 };
  const V = new Vector3();

  const measure = () => {
    const a = host.getBoundingClientRect(), b = frame.getBoundingClientRect();
    size.w = Math.max(1, Math.round(a.width)); size.h = Math.max(1, Math.round(a.height));
    size.x = b.left - a.left; size.y = b.top - a.top; size.s = Math.max(1, b.width);
    if (view.roll && size.s > size.w * 1.2) size.x = 0; // it follows the front, see below
    // fine edges need more than one sample per pixel, also on an ordinary screen
    ratio = Math.min(Math.max(window.devicePixelRatio || 1, tier.finest), ratioCap, Math.sqrt(tier.pixels / (size.w * size.h)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.w, size.h, false);
  };
  const resizer = new ResizeObserver(() => { if (host) { measure(); draw(0); } });

  /* data-core-open: the first thing on a page, so it is open from the start */
  const cross = () => {
    const r = host.getBoundingClientRect(), vh = window.innerHeight, p = clamp((vh - r.top) / (vh + r.height));
    return "coreOpen" in host.dataset ? Math.max(REST, p) : p;
  };

  function draw(dt) {
    if (!host || lost) return;
    if (hold > 0) hold -= dt;
    else if (!still) progress += (cross() - progress) * (dt ? 1 - Math.exp(-dt * 7) : 1);
    pointer.x += (pointer.tx - pointer.x) * (dt ? 1 - Math.exp(-dt * 2.6) : 1);
    pointer.y += (pointer.ty - pointer.y) * (dt ? 1 - Math.exp(-dt * 2.6) : 1);

    const s = view.at(progress);
    const sway = still ? 0 : Math.sin(clock * 0.16) * view.sway;
    // across and along the axis: on its side, up and down on the screen turn it
    const across = view.roll ? -pointer.y : pointer.x, along = view.roll ? pointer.x * 0.3 : pointer.y;

    /* Left of the front the parts are machined, right of it they are drawn. The page owns the number. */
    const front = view.roll ? host.front || 0 : 1, all = front >= 1;
    let left = size.x;
    if (view.roll && size.s > size.w * 1.2) left = clamp(size.w / 2 - front * size.s, size.w - size.s, 0);
    STUDIO.uFront.value = all ? 1e6 : front <= 0 ? -99 : (left + front * size.s) * ratio;
    model.draw(!all);
    if (front > 0.5) dial += dt; // the ring starts to work once it is there
    info.mesh.visible = view.lights !== 0;

    model.setExplode(s.open);
    model.update(clock, dial);
    info.update(clock, model);
    pivot.rotation.y = (s.turn + sway + across * 3.2) * RAD;

    // the lamps wander a little and follow the pointer, so highlights travel along the edges
    const drift = still ? 0 : Math.sin(clock * 0.23) * 0.1 + pointer.x * 0.12;
    STUDIO.uDrift.value = drift;
    scene.environmentRotation.y = drift;
    STUDIO.uFocus.value.set(s.dist, view.fall ?? 0.35);

    const el = clamp(s.el - along * 1.8, 2, 89.95) * RAD;
    camera.fov = view.fov;
    camera.aspect = 1;
    if (view.roll) camera.up.set(1, 0, 0); else camera.up.set(0, el > 1.53 ? 0 : 1, el > 1.53 ? -1 : 0);
    camera.position.set(0, Math.sin(el) * s.dist + s.lift, Math.cos(el) * s.dist);
    camera.lookAt(0, s.lift, 0);
    camera.setViewOffset(size.s, size.s, -left, -size.y, size.w, size.h);

    rig.inner[0].position.y = model.layers[2].y;
    rig.inner[1].position.y = model.layers[4].y - 0.1;
    table.visible = view.table > 0;
    table.position.y = model.bottom - 0.05;

    const g = dt ? 1 - Math.exp(-dt * 6) : 1;
    for (const L of model.layers) {
      const on = selected === L.index ? 1 : 0, off = (selected >= 0 ? !on : used && !used[L.index]) ? 1 : 0, u = L.uniforms;
      u.uActive.value += (on - u.uActive.value) * g;
      u.uDim.value += (off - u.uDim.value) * g;
    }
    renderer.shadowMap.needsUpdate = view.shade !== 0 && (!dt || (tick = !tick)); // everything moves slowly: every other frame is enough
    renderer.render(scene, camera);
    if (listeners.size) { camera.updateMatrixWorld(); listeners.forEach((fn) => fn(api)); }
  }

  /* If the machine cannot keep up, give up resolution first and shadows second. */
  let slow = 0, seen = 0;
  const watch = (dt) => {
    if (++seen < 20) return;
    slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow < 24) return;
    slow = 0; seen = 0;
    if (ratioCap > 1) { ratioCap = Math.max(1, ratioCap * 0.75); measure(); }
    else if (rig.key.castShadow) { rig.key.castShadow = false; }
    else if (ratioCap > 0.6) { ratioCap = 0.6; measure(); }
  };

  /* 60 frames a second while someone scrolls or points, or while the dial turns. Left alone, the
     object moves so slowly that 30 look the same and cost half. */
  let stirred = 0;
  const stir = () => { stirred = performance.now(); };

  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    const calm = now - stirred > 1600 && !model.seeking;
    if (now - last < (calm ? 30 : 13)) return;
    const raw = (now - last) / 1000;
    last = now;
    const dt = Math.min(raw, 0.05);
    clock += dt;
    if (!calm) watch(raw);
    draw(dt);
  }

  const start = () => {
    if (running || !host || still || lost || document.hidden) return;
    running = true;
    last = performance.now();
    seen = 0;
    stir();
    raf = requestAnimationFrame(loop);
  };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  const onPointer = (e) => {
    if (e.pointerType === "touch") return;
    stir();
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onVisible = () => (document.hidden ? stop() : start());
  if (!still) {
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", stir, { passive: true });
  }
  document.addEventListener("visibilitychange", onVisible);
  /* Phones may take the graphics memory back while the page is in the background. What was
     computed for the reflections is gone then, so the stills take over for the rest of the visit. */
  canvas.addEventListener("webglcontextlost", () => {
    stop();
    lost = true;
    canvas.remove();
    if (host) { resizer.unobserve(host); host.classList.remove("is-live"); host.dispatchEvent(new Event("core:lost")); }
  });

  const api = {
    canvas, model, tier, renderer,
    get view() { return name; },
    get running() { return running; },

    attach(el) {
      if (lost) return;
      if (host === el) { start(); return; }
      stop();
      if (host) { resizer.unobserve(host); host.classList.remove("is-live"); }
      canvas.classList.remove("is-live");
      host = el;
      name = el.dataset.core;
      view = VIEWS[name];
      frame = el.querySelector("[data-core-frame]") || el;
      el.append(canvas);
      measure();
      /* If someone is already looking, start in the pose of the still and wait out the fade */
      const r = el.getBoundingClientRect(), watched = r.bottom > 0 && r.top < window.innerHeight;
      progress = still || watched ? REST : cross();
      hold = watched && !still ? 1.15 : 0;
      selected = -1;
      used = null;
      model.layers.forEach((L, i) => { L.uniforms.uActive.value = 0; L.uniforms.uDim.value = 0; L.uniforms.uLight.value = view.lit ? view.lit[i] : 1; });
      model.shaft.material.uniforms.uPower.value = view.power ?? 1;
      STUDIO.uAlike.value = view.alike ?? 0;
      rig.key.shadow.intensity = view.shade ?? 1;
      draw(0);
      resizer.observe(el);
      requestAnimationFrame(() => { canvas.classList.add("is-live"); el.classList.add("is-live"); });
      el.dispatchEvent(new Event("core:attach"));
      start();
    },
    detach() { stop(); },
    resume: start,

    select(i) { selected = i; stir(); if (!running) draw(0); },
    /* Seven booleans, or null for all: layers a system does without go dark */
    use(list) { used = list; stir(); if (!running) draw(0); },

    /* Where a point of a layer lands, in pixels of the stage. side: -1 left, 1 right */
    anchor(i, side, out = {}) {
      const L = model.layers[i], reach = [1.16, 1.16, 1.26, 1.06, 1.26, 1.16, 1.36][i];
      V.set(side * reach, L.y, 0).project(camera);
      out.x = ((V.x + 1) / 2) * size.w;
      out.y = ((1 - V.y) / 2) * size.h;
      return out;
    },
    onFrame(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /* for rendering stills */
    snapshot(o = {}) { if (o.clock !== undefined) clock = o.clock; if (o.progress !== undefined) { progress = o.progress; const at = view.at; view = { ...view, at: () => at(o.progress) }; } draw(0); return canvas; },

    dispose() {
      stop();
      resizer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", stir);
      document.removeEventListener("visibilitychange", onVisible);
      listeners.clear();
      info.dispose();
      model.dispose();
      table.geometry.dispose();
      table.material.dispose();
      rig.key.dispose();
      environment.dispose();
      renderer.dispose();
      canvas.remove();
      host = null;
    }
  };
  return api;
}
