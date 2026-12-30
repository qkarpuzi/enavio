/* ==========================================================
   Intelligence Core: studio
   The camera always stands on +z and the object turns, so the
   light stays composed. Soft boxes sit where the machined faces
   actually look: tops see the wall behind the object, sides see
   low left and low right, chamfers see the two small banks.
   ========================================================== */

import {
  Scene, Mesh, PlaneGeometry, BoxGeometry, MeshBasicMaterial, MeshLambertMaterial, Color, BackSide, DoubleSide,
  Float32BufferAttribute, SpotLight, PointLight, DirectionalLight, BufferGeometry
} from "../../vendor/three.r188.min.js";
import { softShadow } from "./materials.js";

const RAD = Math.PI / 180;
const polar = (az, el, d) => [Math.sin(az * RAD) * Math.cos(el * RAD) * d, Math.sin(el * RAD) * d, Math.cos(az * RAD) * Math.cos(el * RAD) * d];

/* azimuth, elevation, distance, width, height, [top left, top right, bottom left, bottom right], tint */
export const BANKS = [
  [170, 40, 9, 9, 3, [1.2, 0.3, 0.4, 0.05]],                // tops: wall behind, bright on the left
  [-110, 10, 8, 2.4, 9, [0.1, 2.5, 0.05, 1.3]],             // left faces, brightest at the far edge
  [58, 12, 8, 0.8, 9, [2.8, 2.8, 1.1, 1.1]],                // right faces: one soft vertical sheen
  [-24, 14, 9, 4.6, 7, [0.75, 0.5, 0.3, 0.2]],              // corner cuts and the front of the ring
  [86, 54, 8, 3.2, 1.1, [12, 12, 9, 9]],                    // chamfers, right
  [-126, 34, 8, 2.4, 1.0, [12, 12, 9, 9]],                  // chamfers, left
  [150, 6, 10, 0.5, 9, [4, 4, 3, 3], [0.72, 1, 0.97]]       // a cool edge from behind
];

/* Rendered once into the environment map, then thrown away. */
export function studio(banks = BANKS, ambient = 0.022) {
  const scene = new Scene();
  scene.add(new Mesh(new BoxGeometry(26, 18, 26), new MeshBasicMaterial({ color: new Color(ambient * 0.92, ambient, ambient * 1.12), side: BackSide })));
  for (const [az, el, d, w, h, k, tint = [0.97, 1, 1.02]] of banks) {
    const g = new PlaneGeometry(w, h, 8, 8);
    const p = g.attributes.position, c = [];
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w + 0.5, v = p.getY(i) / h + 0.5;
      const e = (k[2] * (1 - u) + k[3] * u) * (1 - v) + (k[0] * (1 - u) + k[1] * u) * v;
      c.push(e * tint[0], e * tint[1], e * tint[2]);
    }
    g.setAttribute("color", new Float32BufferAttribute(c, 3));
    const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
    m.position.set(...polar(az, el, d));
    m.lookAt(0, 0, 0);
    scene.add(m);
  }
  return scene;
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}

/* Direct light: one key from behind left that throws the shadows forward, one low side light. */
export function lightRig(scene, { shadow = 2048 } = {}) {
  const key = new SpotLight(0xf3f7ff, 380, 0, 0.36, 0.85, 2);
  key.position.set(-3.0, 4.9, -5.4);
  if (shadow) {
    key.castShadow = true;
    key.shadow.mapSize.set(shadow, shadow);
    key.shadow.camera.near = 3.5;
    key.shadow.camera.far = 13;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.014;
    key.shadow.radius = (5 * shadow) / 2048; // counted in pixels of the map: keeps the edge equally soft on a smaller one
  }
  const side = new DirectionalLight(0xe9f2f2, 0.5);
  side.position.set(8.4, 1.2, 4.6);
  const inner = [new PointLight(0x9fd6cd, 1.1, 2.6, 2), new PointLight(0x9fd6cd, 0.45, 2.4, 2)];
  scene.add(key, key.target, side, ...inner);
  return { key, side, inner };
}

/* The table: catches the key and the shadow of the object, and fades out before it has an edge. */
export function tabletop(radius = 5, taps = 16) {
  const rings = 24, segs = 72, pos = [], col = [], nor = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const f = i / rings, r = radius * f * f;
    const a = Math.pow(1 - f * f, 1.7);
    for (let j = 0; j <= segs; j++) {
      const t = (j / segs) * Math.PI * 2;
      pos.push(Math.cos(t) * r, 0, Math.sin(t) * r);
      nor.push(0, 1, 0);
      col.push(1, 1, 1, a);
      if (i && j) {
        const k = i * (segs + 1) + j, p = k - segs - 1;
        idx.push(p - 1, k, k - 1, p - 1, p, k);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const m = new MeshLambertMaterial({ color: 0x31383a, vertexColors: true, transparent: true, envMapIntensity: 0 });
  /* sharp where the object stands, soft further out */
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vOut;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOut = length(position.xz);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vOut;")
      .replace("#include <shadowmap_pars_fragment>", softShadow(taps, "1.0 + 5.0 * smoothstep(0.9, 3.2, vOut)"));
  };
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.renderOrder = -1;
  return mesh;
}
