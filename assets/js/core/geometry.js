/* ==========================================================
   Intelligence Core: geometry
   Small mesh builder for machined parts. Every surface gets
   exact normals (flat faces stay flat, corners stay round,
   chamfers stay crisp), so there is no smoothing pass and no
   model file to download.

   Contours live in the x/z plane, counter-clockwise, as
   { x, z, nx, nz, s }: position, outward normal, running length.
   ========================================================== */

import { BufferGeometry, BufferAttribute, ShapeUtils, Vector2 } from "../../vendor/three.r188.min.js";

const TAU = Math.PI * 2;

export class Part {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.idx = [];
    this.lines = []; // contours, in pairs of points: what a drawing of the part needs besides its chamfers
  }

  vert(x, y, z, nx, ny, nz, u, v) {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }

  /* Winding follows the vertex normals, so callers never think about it. */
  tri(a, b, c) {
    const p = this.pos, n = this.nor;
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
    const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const d = cx * (n[a * 3] + n[b * 3] + n[c * 3])
            + cy * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1])
            + cz * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]);
    if (d >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  build() {
    const g = new BufferGeometry();
    const count = this.pos.length / 3;
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.uv), 2));
    g.userData.lines = this.lines;
    g.setIndex(new BufferAttribute(count > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    return g;
  }
}

/* ---------- Contours ---------- */

function measure(loop) {
  let s = 0;
  for (let i = 0; i < loop.length; i++) {
    if (i) s += Math.hypot(loop[i].x - loop[i - 1].x, loop[i].z - loop[i - 1].z);
    loop[i].s = s;
  }
  loop.length_ = s + Math.hypot(loop[0].x - loop[loop.length - 1].x, loop[0].z - loop[loop.length - 1].z);
  return loop;
}

/* Polygon whose corners are replaced by arcs. A point may carry its own radius: [x, z, r]. */
export function softPolygon(points, radius, segs = 5) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[(i + n - 1) % n], c = points[i], q = points[(i + 1) % n];
    let ax = c[0] - p[0], az = c[1] - p[1];
    const al = Math.hypot(ax, az);
    ax /= al; az /= al;
    let bx = q[0] - c[0], bz = q[1] - c[1];
    const bl = Math.hypot(bx, bz);
    bx /= bl; bz /= bl;
    const turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
    const sign = turn >= 0 ? 1 : -1;
    const half = Math.tan(Math.abs(turn) / 2);
    const want = c[2] === undefined ? radius : c[2];
    const t = Math.min(want * half, al * 0.499, bl * 0.499);
    const r = half > 1e-6 ? t / half : 0;
    const ox = az, oz = -ax; // outward normal of the incoming edge
    const cx = c[0] - ax * t - ox * r * sign;
    const cz = c[1] - az * t - oz * r * sign;
    for (let k = 0; k <= segs; k++) {
      const a = (turn * k) / segs;
      const nx = ox * Math.cos(a) - oz * Math.sin(a);
      const nz = ox * Math.sin(a) + oz * Math.cos(a);
      out.push({ x: cx + nx * r * sign, z: cz + nz * r * sign, nx, nz, s: 0 });
    }
  }
  return measure(out);
}

export function rect(hw, hd, r, segs = 5, cx = 0, cz = 0) {
  return softPolygon([[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]], r, segs);
}

/* Rectangle with its corners cut off at 45 degrees. */
export function cutRect(hw, hd, cut, r = 0.02, segs = 3, cx = 0, cz = 0) {
  return softPolygon([
    [cx - hw + cut, cz - hd], [cx + hw - cut, cz - hd], [cx + hw, cz - hd + cut], [cx + hw, cz + hd - cut],
    [cx + hw - cut, cz + hd], [cx - hw + cut, cz + hd], [cx - hw, cz + hd - cut], [cx - hw, cz - hd + cut]
  ], r, segs);
}

export function circle(r, segs = 64, cx = 0, cz = 0) {
  const out = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    out.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a), s: 0 });
  }
  return measure(out);
}

/* ---------- Plates: a contour with holes, given thickness and a chamfer ---------- */

function wall(part, loop, y0, y1, bevel, sign) {
  const n = loop.length;
  const k = Math.SQRT1_2;
  const rows = [
    // [inset, y, normal y, side normal weight]
    [[bevel, y0, -k, k], [0, y0 + bevel, -k, k]],
    [[0, y0 + bevel, 0, 1], [0, y1 - bevel, 0, 1]],
    [[0, y1 - bevel, k, k], [bevel, y1, k, k]]
  ];
  for (const [lo, hi] of rows) {
    if (lo[1] === hi[1] && lo[0] === hi[0]) continue;
    let pa, pb;
    for (let i = 0; i <= n; i++) {
      const c = loop[i % n];
      const s = i === n ? loop.length_ : c.s;
      const mx = c.nx * sign, mz = c.nz * sign;
      const a = part.vert(c.x - mx * lo[0], lo[1], c.z - mz * lo[0], mx * lo[3], lo[2], mz * lo[3], s, lo[1]);
      const b = part.vert(c.x - mx * hi[0], hi[1], c.z - mz * hi[0], mx * hi[3], hi[2], mz * hi[3], s, hi[1]);
      if (i) part.quad(pa, a, b, pb);
      pa = a; pb = b;
    }
  }
}

function cap(part, outer, holes, y, bevel, up, polar) {
  const ring = (loop, sign) => loop.map((c) => new Vector2(c.x - c.nx * sign * bevel, c.z - c.nz * sign * bevel));
  const contour = ring(outer, 1);
  const inner = holes.map((h) => ring(h, -1));
  const faces = ShapeUtils.triangulateShape(contour, inner);
  const base = part.pos.length / 3;
  for (const loop of [contour, ...inner]) {
    for (const p of loop) {
      if (polar) part.vert(p.x, y, p.y, 0, up, 0, Math.atan2(p.y, p.x) * 0.5, Math.hypot(p.x, p.y));
      else part.vert(p.x, y, p.y, 0, up, 0, p.x, p.y);
    }
  }
  for (const [a, b, c] of faces) part.tri(base + a, base + b, base + c);
}

function trace(part, loop, y, bevel, sign) {
  const at = (c) => [c.x - c.nx * sign * bevel, y + 0.0012, c.z - c.nz * sign * bevel];
  for (let i = 0; i < loop.length; i++) part.lines.push(...at(loop[i]), ...at(loop[(i + 1) % loop.length]));
}

export function plate(part, { outer, holes = [], y0, y1, bevel = 0.008, polar = false }) {
  wall(part, outer, y0, y1, bevel, 1);
  for (const h of holes) wall(part, h, y0, y1, bevel, -1);
  cap(part, outer, holes, y1, bevel, 1, polar);
  cap(part, outer, holes, y0, bevel, -1, polar);
  trace(part, outer, y1, bevel, 1);
  for (const h of holes) trace(part, h, y1, bevel, -1);
  return part;
}

/* ---------- Turned parts: a closed profile spun around the axis ----------
   Profile points are [radius, y], ordered: along the bottom outwards, up the
   outside, back in along the top, down the inside. Each segment keeps its own
   normal, so every edge reads as a machined edge. */

export function chamferLoop(points, b) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[(i + n - 1) % n], c = points[i], q = points[(i + 1) % n];
    const al = Math.hypot(c[0] - p[0], c[1] - p[1]), bl = Math.hypot(q[0] - c[0], q[1] - c[1]);
    const t = Math.min(c[2] === undefined ? b : c[2], al * 0.45, bl * 0.45);
    if (t <= 0) { out.push([c[0], c[1]]); continue; }
    out.push([c[0] + ((p[0] - c[0]) / al) * t, c[1] + ((p[1] - c[1]) / al) * t]);
    out.push([c[0] + ((q[0] - c[0]) / bl) * t, c[1] + ((q[1] - c[1]) / bl) * t]);
  }
  return out;
}

export function turned(part, profile, segs = 96, { closed = true, cx = 0, cz = 0 } = {}) {
  const n = profile.length;
  let run = 0;
  for (let j = 0; j < (closed ? n : n - 1); j++) {
    const a = profile[j], b = profile[(j + 1) % n];
    const dr = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dr, dy);
    if (len < 1e-6) continue;
    const nr = dy / len, ny = -dr / len;
    const ref = Math.max(a[0], b[0]);
    let pa, pb;
    for (let i = 0; i <= segs; i++) {
      const t = (i / segs) * TAU, c = Math.cos(t), s = Math.sin(t);
      const u = t * ref;
      const va = part.vert(cx + c * a[0], a[1], cz + s * a[0], c * nr, ny, s * nr, u, run);
      const vb = part.vert(cx + c * b[0], b[1], cz + s * b[0], c * nr, ny, s * nr, u, run + len);
      if (i) part.quad(pa, va, vb, pb);
      pa = va; pb = vb;
    }
    run += len;
  }
  return part;
}

/* Shorthand: a ring with rectangular section and chamfered edges. */
export function ring(part, r0, r1, y0, y1, bevel = 0.008, segs = 96) {
  return turned(part, chamferLoop([[r0, y0], [r1, y0], [r1, y1], [r0, y1]], bevel), segs);
}

/* Solid cylinder with chamfered ends, for rods, pins and caps. */
export function cylinder(part, r, y0, y1, bevel = 0.004, segs = 20) {
  return turned(part, [[0.0001, y0], [r - bevel, y0], [r, y0 + bevel], [r, y1 - bevel], [r - bevel, y1], [0.0001, y1]], segs, { closed: false });
}

export function box(part, hw, y0, y1, hd, r = 0.004, bevel = 0.004, segs = 1) {
  return plate(part, { outer: rect(hw, hd, r, segs), y0, y1, bevel });
}
