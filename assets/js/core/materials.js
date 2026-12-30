/* ==========================================================
   Intelligence Core: materials
   Dark brushed metal, satin steel, smoked glass and one light.

   Three things keep it from looking like a computer drawing:
   - Reflections depend on where a surface stands in the studio,
     so a flat plate carries a gradient instead of one tone.
   - Bevels are lit by two small lights close by. A highlight
     runs along an edge and fades; it never outlines the part.
   - Occlusion between the plates is computed from the current
     spacing, so it stays right while the stack opens.
   ========================================================== */

import {
  MeshPhysicalMaterial, MeshStandardMaterial, ShaderMaterial, DataTexture, RGBAFormat, UnsignedByteType,
  RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, Color, Vector2, FrontSide, ShaderChunk,
  CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AddEquation
} from "../../vendor/three.r188.min.js";

export const ACCENT = 0x78afa8;

/* Shared by all materials and set once per frame */
export const STUDIO = {
  uDrift: { value: 0 },                 // how far the lights have wandered, in radians
  uFocus: { value: new Vector2(12, 0) }, // distance to the middle of the object, and how much light is lost behind it
  uAlike: { value: 0 },                  // 1: every layer is lit as if it stood in the middle
  uFront: { value: 1e6 }                 // left of this pixel the object is machined, right of it it is still a drawing
};

/* Long, fine streaks along u: the grain left by a brushing wheel. */
export function grainTexture(anisotropy = 4) {
  const w = 128, h = 256;
  const data = new Uint8Array(w * h * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y++) {
    const line = rnd();
    const phase = rnd() * 6.283, amp = 0.08 + rnd() * 0.2;
    for (let x = 0; x < w; x++) {
      const v = line * 0.8 + 0.1 + Math.sin((x / w) * 6.283 + phase) * amp + (rnd() - 0.5) * 0.1;
      const i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, Math.round(v * 255)));
      data[i + 3] = 255;
    }
  }
  const t = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.repeat.set(0.6, 2.6);
  t.needsUpdate = true;
  return t;
}

/* Uniforms shared by every material of one layer. */
export function layerUniforms() {
  return {
    uGap: { value: new Vector2(9, 9) },      // free space above and below the layer
    uOver: { value: new Vector2(0, 0) },     // half width of the neighbour above and below
    uRound: { value: new Vector2(0, 0) },    // 1 where that neighbour is round
    uGlow: { value: 1 },
    uGlowColor: { value: new Color(ACCENT) },
    uActive: { value: 0 },
    uDim: { value: 0 },
    uLight: { value: 1 },
    uMade: { value: 0 }                      // 1 where a layer is machined from the start, whatever the front says
  };
}

const PARS = /* glsl */ `
  uniform vec2 uGap; uniform vec2 uOver; uniform vec2 uRound; uniform float uGlow; uniform vec3 uGlowColor;
  uniform float uActive; uniform float uDim; uniform float uLight; uniform float uDrift; uniform vec2 uFocus; uniform float uAlike;
  uniform mat3 normalMatrix; uniform float uFront; uniform float uMade;
  varying vec3 vCore; varying vec3 vCoreN; varying vec3 vStand;
  #ifdef CORE_PIN
    varying float vRise;
  #endif
`;

const VERT_PARS = /* glsl */ `
  varying vec3 vCore; varying vec3 vCoreN; varying vec3 vStand;
  #ifdef CORE_PIN
    varying float vRise;
  #endif
`;

const VERT = /* glsl */ `
  #include <begin_vertex>
  vCore = transformed; vCoreN = objectNormal;
  #ifdef USE_INSTANCING
    vCore = (instanceMatrix * vec4(transformed, 1.0)).xyz;
    vCoreN = mat3(instanceMatrix) * objectNormal;
    #ifdef CORE_PIN
      vRise = instanceMatrix[1][1];
    #endif
  #endif
  vCoreN = normalize(vCoreN);
  vStand = (modelMatrix * vec4(vCore, 1.0)).xyz;
`;

/* The studio is a room of a few metres, not a sky: the same mirror sees a different part of it from each spot. */
const ROOM = ShaderChunk.envmap_physical_pars_fragment.replace(
  "vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec",
  "reflectVec = normalize( reflectVec + vec3( vStand.x, mix( vStand.y, vCore.y, uAlike ), vStand.z ) * 0.34 );\n\t\t\tvec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec"
);

/* More samples per pixel, and an edge that can widen with distance, as it does under a real lamp. */
export function softShadow(taps, spread = "1.0") {
  return ShaderChunk.shadowmap_pars_fragment
    .replace("vec2 radius = shadowRadius * texelSize;", `vec2 radius = shadowRadius * texelSize * (${spread});`)
    .replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/, `shadow = 0.0;
				for (int i = 0; i < ${taps}; i++) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${taps}, phi ) * radius, shadowCoord.z ) );
				shadow /= float(${taps});`);
}

/* Turned faces carry concentric grain, so it is read from the radius instead of the mesh. */
const ROUGH = /* glsl */ `
  float roughnessFactor = roughness;
  float grain = 0.5;
  #ifdef USE_ROUGHNESSMAP
    #ifdef CORE_POLAR
      grain = texture2D(roughnessMap, vec2(0.37, length(vCore.xz) * 2.6)).g;
    #else
      grain = texture2D(roughnessMap, vRoughnessMapUv).g;
    #endif
    roughnessFactor *= 0.84 + 0.32 * grain;
  #endif
`;

const NORMAL = /* glsl */ `
  #include <normal_fragment_begin>
  #ifdef USE_ANISOTROPY
    #ifdef CORE_POLAR
      vec3 turnedT = normalMatrix * vec3(-vCore.z, 0.0, vCore.x);
      turnedT = normalize(turnedT - normal * dot(turnedT, normal));
      tbn = mat3(turnedT, cross(normal, turnedT), normal);
    #endif
    normal = normalize(normal + tbn[1] * (grain - 0.5) * GRAIN_BUMP);
  #endif
`;

const SHADE = /* glsl */ `
  vec3 rv = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix);
  float dc = cos(uDrift), ds = sin(uDrift);
  vec3 la = vec3(0.606 * dc + 0.101 * ds, 0.788, 0.101 * dc - 0.606 * ds) * 2.9;
  vec3 lb = vec3(-0.720 * dc - 0.480 * ds, 0.500, -0.480 * dc + 0.720 * ds) * 2.9;
  vec3 stand = vec3(vStand.x, mix(vStand.y, vCore.y, uAlike), vStand.z);
  float glint = pow(saturate(dot(rv, normalize(la - stand))), 15.0) + 0.8 * pow(saturate(dot(rv, normalize(lb - stand))), 12.0);
  {
    vec3 cn = normalize(vCoreN);
    float level = abs(cn.y);
    vec2 pick = cn.y >= 0.0 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    float gap = dot(uGap, pick);
    float reach = max(abs(vCore.x), abs(vCore.z));
    float over = dot(uOver, pick) - mix(reach, length(vCore.xz), dot(uRound, pick));
    // facing plate: darker the deeper it sits under its neighbour and the closer that neighbour is
    float under = smoothstep(-0.55 * gap - 0.015, 0.16 + 0.9 * gap, over) * exp(-gap * 2.7);
    // edge faces: only what sits back from both neighbours
    float recess = smoothstep(0.0, 0.42, min(uOver.x, uOver.y) - reach) * 0.7 * exp(-min(uGap.x, uGap.y) * 0.9);
    float ao = 1.0 - 0.95 * mix(recess, under, smoothstep(0.3, 0.8, level));
    reflectedLight.indirectDiffuse *= ao;
    float nv = saturate(dot(geometryNormal, geometryViewDir));
    reflectedLight.indirectSpecular *= computeSpecularOcclusion(nv, ao, material.roughness);
    reflectedLight.directSpecular *= mix(1.0, ao, 0.6) * DIRECT;
    reflectedLight.directDiffuse *= mix(1.0, ao, 0.6);

    float rc = length(vCore.xz);
    vec3 inward = rc > 1e-4 ? vec3(-vCore.x, 0.0, -vCore.z) / rc : vec3(0.0);
    float facing = 0.16 + 0.84 * max(dot(cn, inward), 0.0);
    float open = 0.35 + 0.65 * smoothstep(0.0, 0.4, gap);
    float spill = exp(-max(rc - 0.24, 0.0) * 4.6) * facing * open;
    totalEmissiveRadiance += uGlowColor * spill * uGlow * GLOW_GAIN * (0.75 + 0.5 * grain);

    // chamfers are cut after anodising: bare and polished, so they are what catches the small lights
    float bevel = smoothstep(0.35, 0.6, level) * (1.0 - smoothstep(0.8, 0.95, level));
    reflectedLight.directSpecular += vec3(0.86, 0.94, 0.96) * bevel * (glint * 1.5 + 0.05) * CHAMFER * mix(1.0, ao, 0.8) * (0.75 + 0.5 * grain);
    totalEmissiveRadiance += uGlowColor * bevel * uActive * 0.55;
    #ifdef CORE_PIN
      // the pins that reach highest carry a little of the light up with them
      totalEmissiveRadiance += uGlowColor * smoothstep(0.8, 0.95, cn.y) * smoothstep(0.1, 0.2, vRise) * 0.42;
    #endif
  }
`;

const OUT = /* glsl */ `
  outgoingLight *= uLight * mix(1.0, 0.24, uDim) * (1.0 + 0.3 * uActive);
  outgoingLight *= 1.0 - uFocus.y * smoothstep(-0.3, 1.25, vViewPosition.z - uFocus.x);
  #ifdef CORE_GLASS
    // smoked: clear when you look straight through, dense and mirroring at a slant
    float slant = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0);
    diffuseColor.a = mix(diffuseColor.a, min(1.0, diffuseColor.a + 0.42), slant);
    outgoingLight += (vec3(0.80, 0.92, 0.92) * glint * 0.05 + uGlowColor * 0.010) * uLight * mix(1.0, 0.3, uDim);
  #endif
  #ifdef CORE_RIM
    // a cut edge gathers light from inside the sheet
    outgoingLight *= 0.55 + 1.9 * glint;
    diffuseColor.a = min(1.0, diffuseColor.a + 0.35 * glint);
  #endif
  #include <opaque_fragment>
`;

/* What is not built yet is a line drawing. Chamfers, corners and the outline of round parts are where a
   pen would go, so those are what is kept. The faces stay empty but still hide what is behind them, as
   in any good technical drawing. */
export const INK = "vec3(0.56, 0.63, 0.66)";
const DRAFT = /* glsl */ `
  #include <dithering_fragment>
  if (uFront < 1e5 && uMade < 0.5) {
    float off = uFront - gl_FragCoord.x, made = smoothstep(-0.8, 0.8, off);
    float ny = abs(normalize(vCoreN).y);
    float edge = smoothstep(0.3, 0.55, ny) * (1.0 - smoothstep(0.82, 0.96, ny));
    float corner = smoothstep(0.07, 0.2, length(fwidth(vCoreN))) * (1.0 - smoothstep(0.2, 0.4, ny)) * CORNERS;
    float nv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    float rim = 1.0 - smoothstep(0.6, 1.7, nv / max(fwidth(nv), 1e-5));
    float ink = max(max(edge, corner), rim) * INK_GAIN;
    if (OPEN && made < 0.5 && ink < 0.03) discard; // rods and shaft do not hide the parts behind them
    gl_FragColor = mix(vec4(${INK}, 1.0) * ink, gl_FragColor, made) + vec4(0.47, 0.78, 0.74, 1.0) * exp(-abs(off) * 0.55) * 0.8;
  }
`;

function patch(material, uniforms, { gain = 0, polar = false, bump = 0, chamfer = 0, is = "", taps = 5, corners = 0.8, direct = 1, open = false } = {}) {
  material.defines = { ...material.defines, ...(polar && { CORE_POLAR: "" }), ...(is && { [`CORE_${is}`]: "" }) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, STUDIO);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + VERT_PARS)
      .replace("#include <begin_vertex>", VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + PARS)
      .replace("#include <envmap_physical_pars_fragment>", ROOM)
      .replace("#include <shadowmap_pars_fragment>", softShadow(taps))
      .replace("#include <roughnessmap_fragment>", ROUGH)
      .replace("#include <normal_fragment_begin>", NORMAL.replace("GRAIN_BUMP", bump.toFixed(3)))
      .replace("#include <aomap_fragment>", SHADE.replace("GLOW_GAIN", gain.toFixed(3)).replace("CHAMFER", chamfer.toFixed(3)).replace("DIRECT", direct.toFixed(2)))
      .replace("#include <opaque_fragment>", OUT)
      .replace("#include <dithering_fragment>", DRAFT.replace("INK_GAIN", "0.62").replace("CORNERS", corners.toFixed(2)).replace("OPEN", String(open)));
  };
  material.customProgramCacheKey = () => `core-${gain}-${polar}-${bump}-${chamfer}-${is}-${taps}-${corners}-${direct}-${open}`;
  return material;
}

/* One set per layer, so each layer can be lit, dimmed or marked on its own. */
export function layerMaterials(uniforms, grain, quality, { round = false } = {}) {
  const brushed = (color, roughness, anisotropy, gain, { polar = false, is = "", env = 1, direct = 1 } = {}) => {
    const common = { color, metalness: 1, roughness, roughnessMap: grain, envMapIntensity: env };
    // grain runs along u, so highlights stretch across it
    const m = quality.anisotropy
      ? new MeshPhysicalMaterial({ ...common, anisotropy, anisotropyRotation: Math.PI / 2 })
      : new MeshStandardMaterial({ ...common, roughness: roughness + 0.08 });
    return patch(m, uniforms, { gain, polar, bump: 0.05, chamfer: 0.62, is, taps: quality.anisotropy ? 9 : 7, corners: round ? 0 : 0.8, direct, open: round });
  };
  const premultiplied = {
    transparent: true, depthWrite: false, side: FrontSide,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor
  };
  return {
    dark: brushed(0x4a4f54, 0.38, 0.66, 0.2),
    darkTurned: brushed(0x4a4f54, 0.33, 0.66, 0.2, { polar: true }),
    black: brushed(0x24272b, 0.42, 0.5, 0.14),
    steel: brushed(0xa3aaae, 0.28, 0.55, 0.22),
    fin: brushed(0x51575c, 0.45, 0.5, 0.28, { env: 0.8, direct: 0.14 }), // the key falls through the opening above and would burn out on a few louvres
    pin: brushed(0x4d5358, 0.36, 0.5, 0.24, { is: "PIN" }),
    steelTurned: brushed(0x9299a0, 0.28, 0.66, 0.22, { polar: true }),
    glass: patch(new MeshPhysicalMaterial({
      ...premultiplied, color: 0x060a0b, metalness: 0, roughness: 0.1, ior: 1.52, opacity: 0.22, envMapIntensity: 0.62
    }), uniforms, { is: "GLASS" }),
    glassEdge: patch(new MeshPhysicalMaterial({
      ...premultiplied, color: 0x101a19, metalness: 0, roughness: 0.2, ior: 1.52, opacity: 0.5,
      emissive: ACCENT, emissiveIntensity: 0.13
    }), uniforms, { is: "RIM" })
  };
}

/* Contours of a part that is only drawn. They give way where the front has passed. */
export function inkMaterial(strength = 0.5) {
  return new ShaderMaterial({
    uniforms: { uFront: STUDIO.uFront, uStrength: { value: strength } },
    vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uFront; uniform float uStrength;
      void main() {
        if (gl_FragCoord.x < uFront) discard;
        gl_FragColor = vec4(${INK}, 1.0) * uStrength;
      }`,
    transparent: true, depthWrite: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor
  });
}

/* Small lamps and painted marks: one plain colour. ink: how much of it a drawing shows. */
export function flatMaterial(uniforms, color, ink = 0) {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uFront: STUDIO.uFront, uColor: { value: color }, uDrawn: { value: ink } },
    vertexShader: /* glsl */ `
      void main() {
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uDrawn; uniform float uLight; uniform float uDim; uniform float uFront; uniform float uMade;
      void main() {
        bool drawn = gl_FragCoord.x > uFront && uMade < 0.5;
        if (drawn && uDrawn < 0.01) discard;
        gl_FragColor = vec4(uColor * uLight * mix(1.0, 0.24, uDim), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if (drawn) gl_FragColor = vec4(${INK}, 1.0) * uDrawn;
      }`
  });
}

/* The light inside the core: a bright filament in a frosted guide. Width and falloff
   come from the position across the tube, so it holds up from every angle. */
export function guideMaterial(uniforms) {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uFront: STUDIO.uFront, uPower: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vP;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal); vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uGlowColor; uniform float uPower; uniform float uLight; uniform float uDim; uniform float uFront;
      varying vec3 vN; varying vec3 vP;
      void main() {
        vec3 v = cameraPosition - vP; v.y = 0.0; v = normalize(v);
        float nv = clamp(dot(normalize(vN), v), 0.0, 1.0);
        float x = sqrt(1.0 - nv * nv);
        float wire = exp(-x * x * 70.0);
        float haze = exp(-x * 2.6);
        float wall = smoothstep(0.86, 1.0, x);
        float step_ = 0.82 + 0.18 * smoothstep(0.32, 0.5, abs(fract(vP.y * 22.0) - 0.5) * 2.0);
        vec3 c = mix(uGlowColor, vec3(1.0), 0.72) * wire * 2.6 + uGlowColor * (haze * 0.95 * step_ + wall * 0.12 + 0.03);
        gl_FragColor = vec4(c * uPower * uLight * mix(1.0, 0.35, uDim), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if (uFront < 1e5) {
          float rim = 1.0 - smoothstep(0.6, 1.7, nv / max(fwidth(nv), 1e-5));
          float made = smoothstep(-0.8, 0.8, uFront - gl_FragCoord.x);
          if (made < 0.5 && rim < 0.03) discard;
          gl_FragColor = mix(vec4(${INK}, 1.0) * rim * 0.5, gl_FragColor, made);
        }
      }`
  });
}
