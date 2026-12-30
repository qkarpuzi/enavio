/* ==========================================================
   Intelligence Core: the model
   Seven machined layers around one lit shaft. The order is the
   order data takes through a system, top to bottom:

   0 Data sources            intake frame, slotted on four sides
   1 Data processing         comb of parallel fins
   2 Models                  field of pins under a slab of smoked glass
   3 Retrieval and reasoning graduated index ring
   4 Application logic       routing plate with milled channels
   5 Integrations            port plate with connectors
   6 Infrastructure          stepped base
   ========================================================== */

import {
  Group, Mesh, InstancedMesh, Matrix4, Vector3, Quaternion, Color, BufferGeometry, Float32BufferAttribute,
  LineSegments, CylinderGeometry
} from "../../vendor/three.r188.min.js";
import { Part, plate, turned, chamferLoop, cylinder, box, rect, cutRect, circle, softPolygon } from "./geometry.js";
import { layerUniforms, layerMaterials, guideMaterial, flatMaterial, inkMaterial, grainTexture, ACCENT } from "./materials.js";
import { lettering, sheet, strip, sheetGeometry, letterMaterial } from "./legend.js";

/* half thickness of each layer, and the clear gap under it when closed */
const HALF = [0.055, 0.125, 0.175, 0.085, 0.05, 0.09, 0.125];
const GAP = [0.05, 0.045, 0.055, 0.055, 0.05, 0.05];
const BOUND = [0.92, 0.92, 1.0, 1.06, 1.0, 0.94, 1.08]; // half width of what each layer shows its neighbours
const SPREAD = [0.0, 0.42, 0.5, 0.56, 0.46, 0.4, 0.42]; // extra gap above each layer when open
const ROD = 0.79;
export const PORT = (j) => 0.24 + (j - 2) * 0.2; // five ports a side, to the right of the plate's name
export const FACE = 0.918; // where they stand on it
const HEAD = -0.68; // where every name starts

const M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), S = new Vector3(1, 1, 1), UP = new Vector3(0, 1, 0);

function instanced(geometry, material, items) {
  const mesh = new InstancedMesh(geometry, material, items.length);
  items.forEach((it, i) => {
    P.set(it.x || 0, it.y || 0, it.z || 0);
    Q.setFromAxisAngle(UP, it.ry || 0);
    S.set(it.sx || 1, it.sy || 1, it.sz || 1);
    mesh.setMatrixAt(i, M.compose(P, Q, S));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  S.set(1, 1, 1);
  return mesh;
}

/* The contour of a part, seen only while the part is a drawing. */
function contours(lines, material) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(lines, 3));
  const mesh = new LineSegments(g, material);
  mesh.visible = false;
  return mesh;
}

const corners = (d) => [[d, d], [-d, d], [-d, -d], [d, -d]].map(([x, z]) => ({ x, z }));
const seats = (r = 0.03) => corners(ROD).map((c) => circle(r, 20, c.x, c.z)); // where the rods pass through a plate

/* The E of the wordmark: three plates with angled ends, as contours in the x/z plane. */
export function markContours(width) {
  const k = width / 26;
  return [
    [[0.26, 0], [25.96, 0], [23.37, 5.73], [0.26, 5.73]],
    [[3.79, 10], [20.95, 10], [17.01, 15.73], [0.04, 15.73]],
    [[0, 19.24], [26, 19.24], [26, 25.24], [0, 25.24]]
  ].map((p) => softPolygon(p.map(([x, y]) => [(x - 13) * k, (y - 12.62) * k]), 0.002, 1));
}

export async function buildModel(quality) {
  const root = new Group();
  const letters = await lettering(quality.lettering || 1);
  const grain = grainTexture(quality.maxAnisotropy);
  const seg = quality.segments;
  const layers = [];
  const disposables = [grain, letters.texture];
  const drawings = [], ink = inkMaterial();

  const add = (layer, geometry, material, opts = {}) => {
    const mesh = geometry.isObject3D ? geometry : new Mesh(geometry, material);
    mesh.castShadow = opts.cast !== false;
    mesh.receiveShadow = opts.receive !== false;
    if (opts.order) mesh.renderOrder = opts.order;
    (opts.parent || layer.group).add(mesh);
    const lines = geometry.userData.lines;
    if (lines && lines.length && opts.cast !== false && layer.index !== 2) {
      const drawing = contours(lines, ink);
      drawings.push(drawing);
      (opts.parent || layer.group).add(drawing);
    }
    return mesh;
  };

  for (let i = 0; i < 7; i++) {
    const uniforms = layerUniforms();
    uniforms.uOver.value.set(i ? BOUND[i - 1] : 0, i < 6 ? BOUND[i + 1] : 1.2);
    uniforms.uRound.value.set(i === 4 ? 1 : 0, i === 2 ? 1 : 0);
    uniforms.uMade.value = i === 2 ? 1 : 0; // the model is the part everyone already has
    const layer = { index: i, group: new Group(), half: HALF[i], uniforms, mat: layerMaterials(uniforms, grain, quality) };
    root.add(layer.group);
    layers.push(layer);
  }

  /* A name on the front of a layer: flat at depth z, or around a radius. */
  const engrave = (layer, name, size, y, { z, r, x = HEAD, align, order = 1, strength } = {}) => {
    const put = r
      ? (u, v) => { const a = (x + u) / r; return [Math.sin(a) * (r + 0.001), y + v, Math.cos(a) * (r + 0.001)]; }
      : (u, v) => [x + u, y + v, z + 0.001];
    const g = sheetGeometry(strip(sheet(), letters, name, size, put, { steps: r ? 20 : 1, align }));
    return add(layer, g, letterMaterial(layer.uniforms, letters, strength), { cast: false, receive: false, order });
  };

  /* Socket-head screws, seen from above. */
  const screws = (layer, y, spots) => {
    const g = new Part();
    plate(g, { outer: circle(0.021, 24), holes: [circle(0.0095, 6)], y0: -0.004, y1: 0.009, bevel: 0.003 });
    add(layer, instanced(g.build(), layer.mat.steel, spots.map(([x, z]) => ({ x, z, y }))));
  };

  /* Every layer carries its own section of the core: a grooved, turned collar. */
  const collar = (layer, h, r = 0.315) => {
    const g = new Part();
    const y0 = -h, y1 = h, m = Math.min(0.02, h * 0.3);
    turned(g, chamferLoop([
      [0.235, y0], [r, y0], [r, -m], [r - 0.014, -m], [r - 0.014, m], [r, m], [r, y1], [0.235, y1]
    ], 0.006), seg);
    return add(layer, g.build(), layer.mat.dark);
  };

  /* ---------- 0 Data sources ---------- */
  {
    const L = layers[0], h = L.half, g = new Part();
    const holes = [rect(0.47, 0.47, 0.05, 6)];
    for (let i = -4; i <= 4; i++) {
      const o = i * 0.105;
      holes.push(rect(0.017, 0.105, 0.017, 4, o, 0.685), rect(0.017, 0.105, 0.017, 4, o, -0.685));
      holes.push(rect(0.105, 0.017, 0.017, 4, 0.685, o), rect(0.105, 0.017, 0.017, 4, -0.685, o));
    }
    plate(g, { outer: cutRect(0.87, 0.87, 0.262, 0.02, 3), holes, y0: -h, y1: h, bevel: 0.006 });
    // the border sits a step lower, so the field has an edge of its own. At the corners it widens to seat the rods
    plate(g, { outer: cutRect(0.92, 0.92, 0.15, 0.02, 3), holes: [cutRect(0.8705, 0.8705, 0.262, 0.02, 3), ...seats()], y0: -h, y1: h - 0.014, bevel: 0.008 });
    add(L, g.build(), L.mat.dark);
    engrave(L, "Data sources", 0.056, -0.007, { z: 0.92 });

    // lip around the opening, a finer metal
    const lip = new Part();
    plate(lip, { outer: rect(0.47, 0.47, 0.05, 6), holes: [rect(0.445, 0.445, 0.035, 6)], y0: -h - 0.02, y1: h + 0.012, bevel: 0.004 });
    add(L, lip.build(), L.mat.fin);

    // four spokes hold the core
    const spoke = new Part();
    for (const s of [-1, 1]) {
      plate(spoke, { outer: rect(0.065, 0.014, 0.004, 1, s * 0.38, 0), y0: -0.02, y1: 0.02, bevel: 0.003 });
      plate(spoke, { outer: rect(0.014, 0.065, 0.004, 1, 0, s * 0.38), y0: -0.02, y1: 0.02, bevel: 0.003 });
    }
    add(L, spoke.build(), L.mat.steel);

    collar(L, h + 0.012);

    // cap: the mark, cut through and lit from below
    const c = new Part();
    plate(c, { outer: circle(0.3, seg), holes: markContours(0.27), y0: h + 0.012, y1: h + 0.052, bevel: 0.007, polar: true });
    add(L, c.build(), L.mat.darkTurned);
    const lamp = new Mesh(new CylinderGeometry(0.2, 0.2, 0.004, 32), flatMaterial(L.uniforms, new Color(0xbfe0da).multiplyScalar(1.15)));
    lamp.position.y = h + 0.012;
    L.group.add(lamp);
  }

  /* ---------- 1 Data processing ---------- */
  {
    const L = layers[1], h = L.half;
    const tray = new Part();
    plate(tray, { outer: cutRect(0.915, 0.915, 0.148, 0.02, 3), holes: [rect(0.4, 0.4, 0.04, 4), ...seats()], y0: -h, y1: -h + 0.026, bevel: 0.005 });
    // a rail around it holds the feet of the fins
    plate(tray, { outer: cutRect(0.92, 0.92, 0.15, 0.02, 3), holes: [cutRect(0.89, 0.89, 0.1375, 0.02, 3)], y0: -h - 0.004, y1: -h + 0.062, bevel: 0.006 });
    add(L, tray.build(), L.mat.dark);
    engrave(L, "Data processing", 0.046, -h + 0.029, { z: 0.92 });

    // louvres face all four sides and meet on the diagonals
    const fin = new Part();
    box(fin, 0.5, -h + 0.03, h, 0.0085, 0.003, 0.003);
    const fins = [], pitch = 0.0672, outer = 0.87;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      for (let i = -11; i <= 11; i++) {
        const t = i * pitch, start = Math.max(0.4, Math.abs(t) + 0.022);
        if (outer - start < 0.05) continue;
        // keep clear of the rods
        const end = Math.abs(t) > 0.7 ? 0.7 : outer;
        if (end - start < 0.03) continue;
        const r = (start + end) / 2;
        fins.push({ x: c * r - s * t, z: s * r + c * t, ry: -a, sx: end - start });
      }
    }
    add(L, instanced(fin.build(), L.mat.fin, fins));
    collar(L, h);
  }

  /* ---------- 2 Models ---------- */
  {
    const L = layers[2], h = L.half;
    const bed = new Part();
    plate(bed, { outer: cutRect(0.93, 0.93, 0.15, 0.02, 3), holes: [circle(0.37, seg), ...seats()], y0: -h + 0.012, y1: -h + 0.034, bevel: 0.004 });
    add(L, bed.build(), L.mat.black);

    const pin = new Part();
    box(pin, 0.0415, 0, 1, 0.0415, 0.006, 0.006);
    const pins = [];
    const pitch = 0.1085;
    for (let i = -7; i <= 7; i++) {
      for (let j = -7; j <= 7; j++) {
        const x = i * pitch, z = j * pitch, r = Math.hypot(x, z);
        if (r < 0.42 || Math.abs(x) + Math.abs(z) > 1.4) continue;
        if (Math.abs(Math.abs(x) - ROD) < 0.09 && Math.abs(Math.abs(z) - ROD) < 0.09) continue;
        pins.push({ x, z, y: -h + 0.034, sy: 0.1, r });
      }
    }
    L.pins = pins;
    L.pinMesh = add(L, instanced(pin.build(), L.mat.pin, pins));
    L.pinBase = -h + 0.034;

    // smoked glass: one thick slab over the pins, drawn after the metal below it
    const thick = 0.074;
    const shell = new Part();
    plate(shell, { outer: cutRect(1.0, 1.0, 0.15, 0.02, 3), holes: [circle(0.38, seg)], y0: h - thick, y1: h, bevel: 0.007 });
    add(L, shell.build(), L.mat.glass, { cast: false, order: 6 });
    const rim = new Part();
    plate(rim, { outer: cutRect(1.003, 1.003, 0.151, 0.02, 3), holes: [cutRect(0.982, 0.982, 0.143, 0.02, 3)], y0: h - thick - 0.0005, y1: h + 0.0005, bevel: 0.007 });
    add(L, rim.build(), L.mat.glassEdge, { cast: false, order: 7 });
    // the name is etched into the cut edge, so it catches light the way the edge does
    engrave(L, "Models", 0.05, h - thick / 2, { z: 1.003, order: 8, strength: 1.3 });
    // four steel ferrules carry the slab on the rods
    const ferrule = new Part();
    for (const [y0, y1] of [[h - thick - 0.03, h - thick - 0.001], [h + 0.001, h + 0.016]]) turned(ferrule, chamferLoop([[0.0225, y0], [0.046, y0], [0.046, y1], [0.0225, y1]], 0.004), 28);
    add(L, instanced(ferrule.build(), L.mat.steel, corners(ROD)));
    // here the light stands free: two thin rings carry it, nothing hides it
    for (const y of [-h + 0.034, h - 0.075]) {
      const hoop = new Part();
      turned(hoop, chamferLoop([[0.222, y], [0.3, y], [0.3, y + 0.04], [0.222, y + 0.04]], 0.006), seg);
      add(L, hoop.build(), L.mat.steelTurned);
    }
    const stay = new Part();
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      const pts = [[0.29, -0.018], [0.39, -0.03], [0.39, 0.03], [0.29, 0.018]].map(([r, t]) => [r * c - t * s, r * s + t * c]);
      plate(stay, { outer: softPolygon(pts, 0.004, 1), y0: -h + 0.034, y1: -h + 0.054, bevel: 0.003 });
    }
    add(L, stay.build(), L.mat.steel);
  }

  /* ---------- 3 Retrieval and reasoning ---------- */
  {
    const L = layers[3], h = L.half;
    const body = new Part();
    turned(body, chamferLoop([[0.89, -h], [1.06, -h], [1.06, -0.018], [1.045, -0.018], [1.045, h - 0.024], [1.02, h], [0.89, h]], 0.006), seg * 2);
    add(L, body.build(), L.mat.darkTurned);

    engrave(L, "Retrieval and reasoning", 0.05, -0.0515, { r: 1.06 });
    // degrees, every thirty
    const degrees = sheet();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), at = 0.916;
      // up is inwards, so the number nearest to you reads upright
      strip(degrees, letters, String(k * 30), 0.036, (u, v) => [c * (at - v) + s * u, h + 0.0012, s * (at - v) - c * u], { align: "center" });
    }
    add(L, sheetGeometry(degrees), letterMaterial(L.uniforms, letters), { cast: false, receive: false, order: 1 });

    // lugs to the rods
    const lug = new Part();
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      const pts = [[1.0, -0.1], [1.128, -0.064], [1.19, 0], [1.128, 0.064], [1.0, 0.1]].map(([r, t]) => [r * c - t * s, r * s + t * c]);
      plate(lug, { outer: softPolygon(pts, 0.03, 4), holes: [circle(0.03, 20, ROD * Math.SQRT2 * c, ROD * Math.SQRT2 * s)], y0: -h + 0.012, y1: -0.024, bevel: 0.004 });
    }
    add(L, lug.build(), L.mat.steel);

    // graduation, engraved light on dark
    const tick = new Part();
    const q = [[-0.024, -0.0021], [0.024, -0.0021], [0.024, 0.0021], [-0.024, 0.0021]].map(([x, z]) => tick.vert(x, 0, z, 0, 1, 0, 0, 0));
    tick.quad(q[0], q[1], q[2], q[3]);
    const ticks = [];
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * Math.PI * 2, major = i % 15 === 0, mid = i % 5 === 0;
      const len = major ? 1.55 : mid ? 1.05 : 0.6;
      const r = 1.008 - 0.024 * len;
      ticks.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: h + 0.0008, ry: -a, sx: len, sz: major ? 1.6 : 1 });
    }
    add(L, instanced(tick.build(), flatMaterial(L.uniforms, new Color(0.42, 0.46, 0.48), 0.5), ticks), null, { cast: false, receive: false });

    // the dial inside it turns
    const dial = new Group();
    L.group.add(dial);
    L.dial = dial;
    const bez = new Part();
    const windows = [];
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      if (k % 6 === 0) continue;
      const c = Math.cos(a), s = Math.sin(a);
      windows.push(softPolygon([[0.66, -0.017], [0.8, -0.022], [0.8, 0.022], [0.66, 0.017]].map(([r, t]) => [r * c - t * s, r * s + t * c]), 0.012, 3));
    }
    plate(bez, { outer: circle(0.872, seg * 2), holes: [circle(0.585, seg * 1.5), ...windows], y0: -h + 0.03, y1: h - 0.034, bevel: 0.007, polar: true });
    add(L, bez.build(), L.mat.steelTurned, { parent: dial });
    const index = new Part();
    box(index, 0.11, h - 0.036, h - 0.029, 0.0055, 0.002, 0.001);
    const pointer = new Mesh(index.build(), flatMaterial(L.uniforms, new Color(ACCENT).multiplyScalar(1.7)));
    pointer.position.x = 0.735;
    dial.add(pointer);
    const arms = new Part();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      plate(arms, { outer: softPolygon([[0.29, -0.03], [0.6, -0.018], [0.6, 0.018], [0.29, 0.03]].map(([r, t]) => [r * c - t * s, r * s + t * c]), 0.004, 1), y0: -0.022, y1: 0.022, bevel: 0.004 });
    }
    add(L, arms.build(), L.mat.dark, { parent: dial });
    collar(L, h);
  }

  /* ---------- 4 Application logic ---------- */
  {
    const L = layers[4], h = L.half, g = new Part();
    const w = 0.017;
    const H = (x0, x1, z) => rect((x1 - x0) / 2, w, w, 4, (x0 + x1) / 2, z);
    const V = (x, z0, z1) => rect(w, (z1 - z0) / 2, w, 4, x, (z0 + z1) / 2);
    // milled routes, each its own channel; four-fold but not mirrored
    const routes = [
      H(-0.84, -0.42, -0.62), V(-0.34, -0.86, -0.46), H(-0.26, 0.3, -0.76), V(0.4, -0.86, -0.42), H(0.5, 0.86, -0.5),
      H(-0.86, -0.46, -0.2), V(-0.62, -0.1, 0.34), H(-0.88, -0.72, 0.12), H(-0.5, -0.38, 0.28),
      V(0.56, -0.38, 0.06), H(0.66, 0.88, -0.14), H(0.44, 0.88, 0.2), V(0.72, 0.3, 0.66),
      H(-0.84, -0.5, 0.52), V(-0.4, 0.42, 0.86), H(-0.3, 0.12, 0.6), V(0.22, 0.42, 0.88), H(0.32, 0.62, 0.52), H(-0.28, 0.1, 0.78), H(0.34, 0.6, 0.78),
      H(-0.24, 0.28, -0.52)
    ];
    const holes = [circle(0.375, seg), ...routes, ...seats(0.036)];
    plate(g, { outer: cutRect(1.0, 1.0, 0.17, 0.02, 3), holes, y0: -0.004, y1: h, bevel: 0.006 });
    add(L, g.build(), L.mat.dark);
    engrave(L, "Application logic", 0.046, (h - 0.004) / 2, { z: 1.0 });
    const under = new Part();
    plate(under, { outer: cutRect(0.95, 0.95, 0.16, 0.02, 3), holes: [circle(0.375, seg / 2), ...seats()], y0: -h, y1: -0.018, bevel: 0.005 });
    add(L, under.build(), L.mat.steel);
    // live channel
    const live = new Part();
    for (const [x0, x1, z0, z1] of [[-0.26, 0.3, -0.766, -0.754], [0.394, 0.406, -0.84, -0.44], [0.46, 0.86, 0.194, 0.206]]) {
      plate(live, { outer: rect((x1 - x0) / 2, (z1 - z0) / 2, 0.003, 1, (x0 + x1) / 2, (z0 + z1) / 2), y0: -0.018, y1: -0.012, bevel: 0.001 });
    }
    add(L, live.build(), flatMaterial(L.uniforms, new Color(ACCENT).multiplyScalar(1.5)), { cast: false, receive: false });
    collar(L, h + 0.004);
  }

  /* ---------- 5 Integrations ---------- */
  {
    const L = layers[5], h = L.half, g = new Part();
    plate(g, { outer: cutRect(0.92, 0.92, 0.15, 0.02, 3), holes: [circle(0.31, seg), ...seats()], y0: -h, y1: h, bevel: 0.01 });
    add(L, g.build(), L.mat.dark);
    const deck = new Part();
    plate(deck, { outer: cutRect(0.76, 0.76, 0.17, 0.02, 3), holes: [rect(0.44, 0.44, 0.05, 5)], y0: h - 0.002, y1: h + 0.02, bevel: 0.005 });
    add(L, deck.build(), L.mat.black);
    engrave(L, "Integrations", 0.056, 0, { z: 0.92 });
    screws(L, h + 0.02, corners(0.6).map((c) => [c.x, c.z]));

    // connectors: turned along x, then set around the four sides
    const plug = new Part();
    turned(plug, [[0.0001, 0], [0.045, 0], [0.045, 0.014], [0.034, 0.018], [0.034, 0.03], [0.041, 0.033], [0.041, 0.075], [0.036, 0.08], [0.022, 0.08], [0.02, 0.066], [0.0001, 0.066]], 24, { closed: false });
    const geo = plug.build();
    geo.rotateZ(-Math.PI / 2);
    const plugs = [];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      for (let j = -2; j <= 2; j++) {
        const t = -PORT(j + 2);
        plugs.push({ x: Math.cos(a) * FACE - Math.sin(a) * t, z: Math.sin(a) * FACE + Math.cos(a) * t, ry: -a });
      }
    }
    add(L, instanced(geo, L.mat.steel, plugs));
    collar(L, h + 0.006);
  }

  /* ---------- 6 Infrastructure ---------- */
  {
    const L = layers[6], h = L.half;
    const upper = new Part();
    plate(upper, { outer: cutRect(0.98, 0.98, 0.17, 0.02, 3), holes: [circle(0.25, seg / 2)], y0: 0.0, y1: h, bevel: 0.01 });
    add(L, upper.build(), L.mat.dark);
    const seam = new Part();
    plate(seam, { outer: cutRect(0.95, 0.95, 0.16, 0.02, 3), y0: -0.022, y1: 0.002, bevel: 0.002 });
    add(L, seam.build(), L.mat.black);
    const lower = new Part();
    plate(lower, { outer: cutRect(1.08, 1.08, 0.19, 0.02, 3), y0: -h, y1: -0.02, bevel: 0.012 });
    add(L, lower.build(), L.mat.dark);
    engrave(L, "Infrastructure", 0.06, h / 2, { z: 0.98 });
    engrave(L, "mark", 0.062, (-h - 0.02) / 2, { z: 1.08, x: 0.84, align: "right" });
    screws(L, -0.02, [-0.62, 0, 0.62].flatMap((t) => [[t, 1.03], [t, -1.03], [1.03, t], [-1.03, t]]));
    const foot = new Part();
    cylinder(foot, 0.1, -h - 0.05, -h, 0.006, 36);
    const fg = foot.build();
    add(L, instanced(fg, L.mat.black, corners(0.78)));
    collar(L, h);
  }

  /* ---------- Rods, nuts and the shaft: they span the whole stack ---------- */
  const spine = { uniforms: layerUniforms() };
  spine.uniforms.uGap.value.set(9, 9);
  spine.uniforms.uGlow.value = 0;
  spine.mat = layerMaterials(spine.uniforms, grain, quality, { round: true });
  const rod = new Part();
  cylinder(rod, 0.022, 0, 1, 0.0005, 24);
  const rods = instanced(rod.build(), spine.mat.steel, corners(ROD));
  rods.castShadow = true; rods.receiveShadow = true;
  root.add(rods);
  const nut = new Part();
  plate(nut, { outer: softPolygon([0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * Math.PI) / 3) * 0.05, Math.sin((k * Math.PI) / 3) * 0.05]), 0.004, 2), holes: [circle(0.022, 20)], y0: 0, y1: 0.03, bevel: 0.004 });
  const nutGeo = nut.build();
  for (const i of [0, 4, 5, 6]) {
    const L = layers[i];
    add(L, instanced(nutGeo, L.mat.steel, corners(ROD).map((c, k) => ({ ...c, y: L.half + (i ? 0.0005 : -0.0135), ry: k * 0.3 }))));
  }

  const shaft = new Mesh(new CylinderGeometry(0.215, 0.215, 1, 64, 1, true), guideMaterial(spine.uniforms));
  root.add(shaft);

  const model = {
    root, layers, shaft, rods, spine,
    explode: -1,
    top: 0, bottom: 0,

    /* What stands to the right of the front is a line drawing; these are the lines it needs. */
    draw(on) { drawings.forEach((o) => { o.visible = on; }); },

    /* e: 0 closed to 1 open, or the place of every layer along the axis */
    setExplode(e) {
      if (e === this.explode) return;
      this.explode = e;
      if (Array.isArray(e)) { this.place(e); return; }
      const y = new Array(7);
      let cursor = 0;
      for (let i = 0; i < 7; i++) {
        if (i) cursor -= HALF[i - 1] + GAP[i - 1] + SPREAD[i] * e + HALF[i];
        y[i] = cursor;
      }
      this.place(y);
    },

    /* The height of each layer, top to bottom */
    place(y) {
      const mid = (y[0] + HALF[0] + y[6] - HALF[6]) / 2;
      for (let i = 0; i < 7; i++) {
        const L = layers[i];
        L.y = y[i] - mid;
        L.group.position.y = L.y;
      }
      for (let i = 0; i < 7; i++) {
        const above = i ? layers[i - 1].y - HALF[i - 1] - (layers[i].y + HALF[i]) : 9;
        const below = i < 6 ? layers[i].y - HALF[i] - (layers[i + 1].y + HALF[i + 1]) : 0.02;
        layers[i].uniforms.uGap.value.set(above, below);
      }
      this.top = layers[0].y + HALF[0];
      this.bottom = layers[6].y - HALF[6];
      const len = this.top - this.bottom;
      shaft.scale.y = len - 0.02;
      shaft.position.y = (this.top + this.bottom) / 2;
      rods.scale.y = len + 0.13;
      rods.position.y = this.bottom + 0.02;
    },

    /* t in seconds. Quiet motion only: the dial seeks, the pins breathe. */
    update(t, d = t) {
      const seek = Math.floor(d / 5.2), f = Math.min(1, (d / 5.2 - seek) * 3.2);
      const ease = f * f * (3 - 2 * f);
      this.seeking = f < 1;
      const at = (k) => (k * 0.7236 * Math.PI) % (Math.PI * 2) * 0.35 + k * 0.42;
      layers[3].dial.rotation.y = -(at(seek) + (at(seek + 1) - at(seek)) * ease);

      const L = layers[2], a = L.pinMesh.instanceMatrix.array;
      for (let i = 0; i < L.pins.length; i++) {
        const p = L.pins[i];
        const v = 0.5 + 0.5 * Math.sin(p.x * 3.5 + t * 0.42) * Math.cos(p.z * 3.1 - t * 0.31 + Math.sin(p.x * 1.6) * 0.9);
        const near = Math.exp(-(p.r - 0.4) * 1.5);
        a[i * 16 + 5] = 0.028 + v * 0.2 * (0.42 + 0.58 * near);
      }
      L.pinMesh.instanceMatrix.needsUpdate = true;
    },

    dispose() {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.isInstancedMesh) o.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
      disposables.forEach((d) => d.dispose());
    }
  };

  model.setExplode(0);
  model.update(0);
  return model;
}
