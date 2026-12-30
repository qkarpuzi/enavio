/* ==========================================================
   Intelligence Core: lettering
   Every layer carries its name, the ring its degrees and the
   base the maker's mark, engraved the way a workshop would do
   it. One small texture holds all of it.
   ========================================================== */

import { CanvasTexture, BufferGeometry, Float32BufferAttribute, ShaderMaterial, LinearMipmapLinearFilter, Color } from "../../vendor/three.r188.min.js";
import { STUDIO } from "./materials.js";

const LINES = [
  ["Data sources", "Data processing"],
  ["Models", "Application logic"],
  ["Retrieval and reasoning"],
  ["Integrations", "Infrastructure"],
  ["0", "30", "60", "90", "120", "150", "180", "210", "240", "270", "300", "330"]
];
const MARK = "M4.1 2.5L176.9 2.5L159.5 41L4.1 41ZM27.8 69.7L143.2 69.7L116.7 108.2L2.6 108.2ZM2.3 131.8L177.2 131.8L177.2 172.2L2.3 172.2ZM285.8 53.9Q299.2 53.9 309.8 59.5Q320.4 65 326.3 75.9Q332.3 86.7 332.3 102.1L332.3 102.1L332.3 168.7L309.1 168.7L309.1 105.6Q309.1 90.4 301.5 82.3Q293.9 74.2 280.7 74.2L280.7 74.2Q267.6 74.2 259.9 82.3Q252.1 90.4 252.1 105.6L252.1 105.6L252.1 168.7L228.7 168.7L228.7 55.8L252.1 55.8L252.1 68.7Q257.9 61.7 266.8 57.8Q275.8 53.9 285.8 53.9L285.8 53.9ZM354.9 111.6Q354.9 94.6 362 81.4Q369.1 68.3 381.3 61Q393.6 53.7 408.4 53.7L408.4 53.7Q421.7 53.7 431.7 59Q441.7 64.2 447.6 72L447.6 72L447.6 55.6L471.3 55.6L471.3 168.7L447.6 168.7L447.6 151.8Q441.7 159.8 431.4 165.2Q421.1 170.5 408 170.5L408 170.5Q393.4 170.5 381.2 163Q369.1 155.5 362 142.1Q354.9 128.6 354.9 111.6L354.9 111.6ZM447.6 112Q447.6 100.3 442.8 91.7Q438 83.1 430.2 78.6Q422.4 74.1 413.3 74.1L413.3 74.1Q404.3 74.1 396.5 78.5Q388.6 82.9 383.8 91.4Q379 99.9 379 111.6L379 111.6Q379 123.3 383.8 132.1Q388.6 141 396.6 145.6Q404.5 150.2 413.3 150.2L413.3 150.2Q422.4 150.2 430.2 145.7Q438 141.2 442.8 132.4Q447.6 123.7 447.6 112L447.6 112ZM521.3 55.7L553.2 147.8L585.1 55.7L609.8 55.7L566.9 168.7L539.1 168.7L496.3 55.7L521.3 55.7ZM640.7 40.7Q634.4 40.7 630.1 36.4Q625.7 32.1 625.7 25.7L625.7 25.7Q625.7 19.4 630.1 15.1Q634.4 10.7 640.7 10.7L640.7 10.7Q646.9 10.7 651.2 15.1Q655.5 19.4 655.5 25.7L655.5 25.7Q655.5 32.1 651.2 36.4Q646.9 40.7 640.7 40.7L640.7 40.7ZM628.8 55.7L652.2 55.7L652.2 168.7L628.8 168.7L628.8 55.7ZM737 170.5Q720.9 170.5 708 163.2Q695.1 155.9 687.7 142.7Q680.3 129.5 680.3 112L680.3 112Q680.3 94.8 687.9 81.4Q695.5 68.1 708.6 60.9Q721.8 53.7 738 53.7L738 53.7Q754.2 53.7 767.4 60.9Q780.5 68.1 788.1 81.4Q795.7 94.8 795.7 112L795.7 112Q795.7 129.3 787.9 142.6Q780.1 155.9 766.7 163.2Q753.2 170.5 737 170.5L737 170.5ZM737 150.2Q746 150.2 753.9 145.9Q761.8 141.6 766.8 132.9Q771.7 124.3 771.7 112L771.7 112Q771.7 99.7 767 91.2Q762.2 82.7 754.4 78.4Q746.6 74.1 737.6 74.1L737.6 74.1Q728.5 74.1 720.8 78.4Q713.1 82.7 708.6 91.2Q704.1 99.7 704.1 112L704.1 112Q704.1 130.3 713.4 140.2Q722.8 150.2 737 150.2L737 150.2Z";
const MARK_W = 798, MARK_H = 175;

/* scale: 1 for close-ups, less where the object is never large */
export async function lettering(scale = 1) {
  const em = Math.round(80 * scale), line = Math.round(em * 1.6), pad = Math.round(em * 0.3);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(1536 * scale);
  canvas.height = line * (LINES.length + 1);
  const c = canvas.getContext("2d"), font = `400 ${em}px "Plex Mono", ui-monospace, Consolas, monospace`;
  try { await document.fonts.load(font, "Enavio"); } catch { /* the fallback is a monospace as well */ }
  c.fillStyle = "#fff";
  c.font = font;
  c.textBaseline = "middle";
  const spots = {};
  /* x, width and height of a line in the texture; w and h are in em, so callers set the size in one number */
  const keep = (name, x, y, w) => {
    spots[name] = {
      w: (w + pad * 2) / em, h: line / em,
      u0: (x - pad) / canvas.width, u1: (x + w + pad) / canvas.width,
      v0: 1 - (y + line) / canvas.height, v1: 1 - y / canvas.height, pad: pad / em
    };
  };
  LINES.forEach((words, row) => {
    let x = pad;
    for (const w of words) {
      const width = c.measureText(w).width;
      c.fillText(w, x, row * line + line / 2);
      keep(w, x, row * line, width);
      x += width + pad * 2.5;
    }
  });
  const k = (em * 0.86) / MARK_H, y = LINES.length * line;
  c.translate(pad, y + (line - MARK_H * k) / 2);
  c.scale(k, k);
  c.fill(new Path2D(MARK));
  keep("mark", pad, y, MARK_W * k);

  const texture = new CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  return { texture, spots };
}

/* A strip of lettering. put(x, y) places a point of the strip on the part: x and y in units from the
   left end and the centre line; it returns [px, py, pz]. More steps let the strip follow a curve.
   Several strips can share one mesh. */
export function strip(sheet, letters, name, size, put, { steps = 1, align = "left" } = {}) {
  const { pos, uv, idx } = sheet, first = pos.length / 3;
  const s = letters.spots[name], w = s.w * size, h = s.h * size;
  const from = align === "right" ? -w + s.pad * size : align === "center" ? -w / 2 : -s.pad * size;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps, x = from + w * f, u = s.u0 + (s.u1 - s.u0) * f;
    pos.push(...put(x, -h / 2), ...put(x, h / 2));
    uv.push(u, s.v0, u, s.v1);
    if (i) { const b = first + i * 2; idx.push(b - 2, b, b + 1, b - 2, b + 1, b - 1); }
  }
  return sheet;
}

export const sheet = () => ({ pos: [], uv: [], idx: [] });

export function sheetGeometry({ pos, uv, idx }) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/* Engraved and filled: a quiet grey that takes the layer's light when the layer is picked. */
export function letterMaterial(uniforms, letters, strength = 1) {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uFront: STUDIO.uFront, uMap: { value: letters.texture }, uInk: { value: new Color(0.40, 0.44, 0.455).multiplyScalar(strength) } },
    vertexShader: "varying vec2 vUv2; void main() { vUv2 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uInk; uniform vec3 uGlowColor; uniform float uActive; uniform float uDim; uniform float uLight; uniform float uFront; uniform float uMade;
      varying vec2 vUv2;
      void main() {
        float a = texture2D(uMap, vUv2, -0.6).a;
        vec3 c = mix(uInk, uGlowColor * 1.9, uActive) * uLight * mix(1.0, 0.3, uDim);
        gl_FragColor = vec4(c, a * (gl_FragCoord.x > uFront && uMade < 0.5 ? 0.6 : 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false
  });
}
