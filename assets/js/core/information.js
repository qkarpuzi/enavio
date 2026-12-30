/* ==========================================================
   Intelligence Core: information
   Small lights that run down along the shaft and come out at
   one of the connectors, where they end. They never leave the
   object. All of it is computed on the GPU.
   ========================================================== */

import {
  InstancedMesh, BoxGeometry, InstancedBufferAttribute, ShaderMaterial, Color, Matrix4,
  CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AddEquation
} from "../../vendor/three.r188.min.js";
import { ACCENT } from "./materials.js";
import { PORT, FACE } from "./model.js";

const VERT = /* glsl */ `
  attribute vec4 aLane; // cos, sin, port offset, phase
  uniform float uTime; uniform float uY[7];
  varying float vA; varying float vShade;

  vec3 place(float r, float t, float y) {
    return vec3(aLane.x * r - aLane.y * t, y, aLane.y * r + aLane.x * t);
  }
  vec3 path(float u) {
    float port = aLane.z, near = (port + 0.24) * 0.42;
    vec3 a = place(0.335, near, uY[1] - 0.02);
    vec3 b = place(0.335, near, uY[5]);
    vec3 c = place(${FACE.toFixed(3)} + 0.06, port, uY[5]);
    vec3 d = place(${FACE.toFixed(3)} + 0.24, port, uY[5]);
    if (u < 0.78) return mix(a, b, u / 0.78);
    if (u < 0.9) return mix(b, c, (u - 0.78) / 0.12);
    return mix(c, d, (u - 0.9) / 0.1);
  }

  void main() {
    float u = fract(uTime / 9.4 + aLane.w);
    vec3 p = path(u);
    vec3 along = normalize(path(min(u + 0.02, 0.9999)) - path(max(u - 0.02, 0.0)) + vec3(1e-5));
    vec3 side = normalize(cross(along, abs(along.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
    vec3 lift = cross(side, along);
    float hidden = step(0.775, u) * step(u, 0.9); // inside the plate
    vec3 s = position * (1.0 - hidden);
    vec3 w = p + along * s.x + lift * s.y + side * s.z;
    vA = smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.92, 0.995, u));
    vShade = 0.62 + 0.38 * abs(normal.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vA; varying float vShade;
  void main() {
    gl_FragColor = vec4(uColor * vShade, vA);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb *= vA;
  }
`;

export function buildInformation(count) {
  const g = new BoxGeometry(0.046, 0.0066, 0.0066);
  const lane = new Float32Array(count * 4);
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    const a = ((i % 4) * Math.PI) / 2;
    lane.set([Math.cos(a), Math.sin(a), -PORT(Math.floor(rnd() * 5)), (i + rnd() * 0.8) / count], i * 4);
  }
  g.setAttribute("aLane", new InstancedBufferAttribute(lane, 4));
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uY: { value: new Float32Array(7) }, uColor: { value: new Color(ACCENT).multiplyScalar(1.5) } },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor
  });
  const mesh = new InstancedMesh(g, material, count);
  const m = new Matrix4();
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return {
    mesh,
    update(t, model) {
      const u = material.uniforms;
      u.uTime.value = t;
      for (let i = 0; i < 7; i++) u.uY.value[i] = model.layers[i].y;
    },
    dispose() { g.dispose(); material.dispose(); mesh.dispose(); }
  };
}
