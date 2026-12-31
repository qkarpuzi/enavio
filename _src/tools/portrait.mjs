// node portrait.mjs [save]   develops the founder's photograph for the website
//
// Reads   personal_picture/celi.jpg (never changed, never published: see .gitignore)
// Writes  shots/portrait.png to look at, and with "save" assets/founder/qefser-karpuzi-*.webp
//
// What happens to the photograph, and nothing else:
//   the person   exposure, white balance, calmer colour and an even fall of light towards the arms. No retouching,
//                no sharpening, no change of shape, nothing generated. Wristband and shirt logo are toned down.
//   the room     the banners, the screen and the other people go down into the dark. The slits of
//                daylight behind him stay, a little dimmer. The black of the room is the black of the page.
import sharp from 'sharp'; import { mkdirSync } from 'node:fs';
const SRC = '../../personal_picture/celi.jpg', OUT = '../../assets/founder/qefser-karpuzi', PAGE = '#0D1116';
const K = 2, CUT = { x: 0, y: 30, w: 580, h: 730 };          // enlargement; the part of the photograph that is used
const EV = .42, ARMS = -.7, SATURATION = .8, SLIT = .56, DRAPES = .42, AIR = .85, GRAIN = .55;

// The outline of the figure, traced on five-fold enlargements, clockwise from the back of the hair. Pixels of the photograph
const FIGURE = [[210,222],[209,206],[210,192],[214,180],[221,167],[232,154],[246,145],[262,140],[284,138.5],[306,139],[322,140.5],[333,143.5],[338,149],[345,159],[350,167],[355.5,174],[362,179.5],[368,187],[373,195],[376.3,203],[377.6,212],[377.8,224],[377.2,236],[376,250],[375,262],[374,268],[371,271.5],[365,274.5],[360.5,278],[358.2,283],[358,292],[358.6,302],[359.8,310],[359.8,317],[357.8,323.5],[353,327.5],[346.5,328.2],[343.5,331.5],[340,335.5],[335.5,340.5],[332,344],[330.8,349],[330.8,355],[328,360.5],[322,364.5],[314,366],[305,365.6],[298,365],
  [302,371],[308,379],[315,386],[324,390.5],[335,395.5],[345,402],[354,408.5],[363,414],[370,418.5],[376,426],[380,434.5],[385.5,442],[391,450],[396,459],[399.6,467],[402.4,476.4],[404,485],[407.4,492.8],[411.8,502],[416.4,512],[420.4,522],[424,529.5],[430.4,539.5],[437,550],[442.6,560.5],[448.2,571.5],[454,584],[459.4,597],[463.8,610],[467,625],[468.6,640],[468,650],[464.6,660],[459,666.6],[451,669.8],[440,670.6],[430,673.6],[417,680],[400,687.6],[380,694.6],[360,698.4],[340,699.8],[320,700],[304,700.4],
  [306,716],[300,740],[286,772],[262,800],[230,812],[170,806],[140,792],[132,760],[127,720],[124,690],[120,660],[112,625],[104,600],[99,565],[88,545],[80,522],[74,500],[71.5,480],[71.8,464],[73.6,450],[77,434],[82,419],[92,407],[101,398.8],[111,390.4],[121,383],[131,375.4],[141,369.4],[152,361],[166,353.5],[178,346.5],[186,341],[195,331.5],[201,320.5],[207,308],[211.6,295],[214.4,283],[213,271],[210.8,260],[210,249],[212.6,240],[217,235.6],[212,230]];
const WRISTBAND = [[350,573.5],[359,571.5],[367,574],[376,579],[385,586],[392,594],[393,601],[390,608],[381,616],[376.5,616],[381,608],[382,600],[378,592],[370,585],[361,579.6],[352,577]];
const LOGO = [[350,469],[358,468],[363,474],[368,482],[366,488],[359,486],[351,480]];

/* ---------- small helpers ---------- */
const toLinear = Float32Array.from({ length: 256 }, (_, i) => { const s = i / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; });
const toScreen = (l) => l <= .0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - .055;
const ramp = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const light = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
const page = [1, 3, 5].map((i) => toLinear[parseInt(PAGE.slice(i, i + 2), 16)]);
const W = CUT.w * K, H = CUT.h * K, N = W * H;

const curve = (P) => { const o = []; P.forEach((b, i) => { const n = P.length, a = P[(i + n - 1) % n], c = P[(i + 1) % n], d = P[(i + 2) % n]; for (let s = 0; s < 14; s++) { const t = s / 14; o.push([0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } }); return o; };
const area = async (P) => { // how much of every pixel lies inside the outline
  const d = curve(P).map(([x, y]) => `${((x - CUT.x) * K).toFixed(2)} ${((y - CUT.y) * K).toFixed(2)}`).join('L');
  const raw = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><path fill="#fff" d="M${d}Z"/></svg>`)).removeAlpha().extractChannel(0).raw().toBuffer();
  return Float32Array.from(raw, (v) => v / 255);
};
function blur(a, sigma) {
  const r = Math.ceil(sigma * 3), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), sum = k.reduce((p, c) => p + c, 0), t = new Float32Array(N), o = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -r; i <= r; i++) s += k[i + r] * a[y * W + Math.min(W - 1, Math.max(0, x + i))]; t[y * W + x] = s / sum; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -r; i <= r; i++) s += k[i + r] * t[Math.min(H - 1, Math.max(0, y + i)) * W + x]; o[y * W + x] = s / sum; }
  return o;
}

/* ---------- enlarge in linear light, with a plain cubic: soft and honest ---------- */
const { data: px, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
if (info.width !== 580 || info.height !== 836) { console.log(`The photograph is ${info.width} × ${info.height}. The outline was traced on 580 × 836, so it has to be traced again.`); process.exit(1); }
const cubic = (t) => { t = Math.abs(t); return t < 1 ? 1.5 * t ** 3 - 2.5 * t * t + 1 : t < 2 ? -.5 * t ** 3 + 2.5 * t * t - 4 * t + 2 : 0; };
const taps = (n, from, size) => Array.from({ length: n }, (_, i) => { const c = from + (i + .5) / K - .5, f = Math.floor(c); return [-1, 0, 1, 2].map((j) => [Math.min(size - 1, Math.max(0, f + j)), cubic(c - f - j)]); });
const tx = taps(W, CUT.x, info.width), ty = taps(H, CUT.y, info.height);
const [R, G, B] = [0, 1, 2].map((ch) => { const o = new Float32Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (const [iy, wy] of ty[y]) for (const [ix, wx] of tx[x]) s += wy * wx * toLinear[px[(iy * info.width + ix) * 3 + ch]]; o[y * W + x] = Math.min(1, Math.max(0, s)); } return o; });

/* ---------- where is what ---------- */
let figure = blur(await area(FIGURE), .6 * K); figure = figure.map((v) => Math.min(1, Math.max(0, v * 1.3 - .24)));   // as soft as the photograph itself, half a pixel inside
const strap = blur(await area(WRISTBAND), .5 * K), logo = blur(await area(LOGO), K), Y = R.map((_, i) => light(R[i], G[i], B[i]));
const softR = blur(R, 1.2 * K), softB = blur(B, 1.2 * K);
const at = (i) => [CUT.x + ((i % W) + .5) / K, CUT.y + (Math.floor(i / W) + .5) / K];
const cloth = blur(Float32Array.from({ length: N }, (_, i) => (1 - ramp(Y[i], .01, .05)) * (1 - ramp(softR[i] / Math.max(softB[i], 1e-4), 1, 1.7)) * ramp(at(i)[1], 335, 372)), .8 * K);
const drapes = blur(Y.map((v) => Math.min(v, .05)), K);
// the shirt is almost black in the photograph and full of compression squares: those go, folds and seams stay
const calm = blur(Y, 4 * K), fine = blur(Y, .7 * K), shirt = Y.map((v, i) => { const d = fine[i] - calm[i], t = .0011; return Math.max(0, calm[i] + Math.sign(d) * Math.max(0, Math.abs(d) - t)); });
const navy = [.78, .98, 1.5].map((v) => v / light(.78, .98, 1.5));

/* ---------- develop ---------- */
const out = Buffer.alloc(N * 3); let seed = 7; const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
for (let i = 0; i < N; i++) {
  const [x, y] = at(i), a = figure[i];
  // the person
  const gain = 2 ** (EV + ARMS * ramp(y, 430, 700)), shoulder = 1 + Math.max(Y[i] * gain - .42, 0) * .9, sat = SATURATION * (1 - .6 * strap[i]), dim = (1 - .62 * strap[i]) * (1 - .7 * logo[i]);
  const p = [R[i], G[i], B[i]].map((v) => v * gain / shoulder), l = light(...p);
  // the room
  const day = Math.max(0, Math.exp(-(((x - 440) / 135) ** 2) - ((y - 240) / 230) ** 2) - .03);
  const seen = ramp(x, 372, 392) * (1 - ramp(y, 262, 318)) * ramp(y, 28, 90) * (1 - ramp(x, 462, 500));
  const slit = ramp(x, 351, 355) * (1 - ramp(x, 376, 380)) * ramp(y, 60, 130) * (1 - ramp(y, 318, 346)) + .7 * ramp(x, 447, 451) * (1 - ramp(x, 458, 462)) * ramp(y, 40, 62) * (1 - ramp(y, 100, 128));
  const sun = Math.max(Y[i] - .05, 0) * slit * SLIT;
  // towards every edge the picture ends in the colour of the page
  const edge = ramp(y, 30, 120) * (1 - ramp(y, 620, 752)) * ramp(x, 18, 150) * (1 - ramp(x, 470, 572));
  const g = (noise() + noise()) * GRAIN * Math.max(a, ramp(day, 0, .05)) * edge * (1 + 1.6 * a * ramp(l, .004, .05));
  for (let c = 0; c < 3; c++) {
    let v = (l + (p[c] - l) * sat) * dim; v = v * (1 - cloth[i]) + shirt[i] * gain * navy[c] * 1.15 * dim * cloth[i] + page[c] * AIR;
    const room = page[c] + day * [.004, .0054, .006][c] + drapes[i] * DRAPES * seen * [.92, 1, 1.06][c] + sun * [.93, 1, 1.03][c];
    const lit = page[c] + ((v * a + room * (1 - a)) - page[c]) * edge;
    out[i * 3 + c] = Math.min(255, Math.max(0, Math.round(toScreen(lit) * 255 + g)));
  }
}
mkdirSync('shots', { recursive: true });
const picture = () => sharp(out, { raw: { width: W, height: H, channels: 3 } });
await picture().png().toFile('shots/portrait.png'); console.log(`shots/portrait.png  ${W} × ${H}`);
if (process.argv[2] === 'save') for (const w of [W, 700]) { const f = `${OUT}-${w}.webp`, r = await picture().resize(w).webp({ quality: 94, smartSubsample: true, effort: 6 }).toFile(f); console.log(`${f}  ${r.width} × ${r.height}  ${Math.round(r.size / 1024)} KB`); }
