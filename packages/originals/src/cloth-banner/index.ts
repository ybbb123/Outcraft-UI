import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type Geometry } from "@outcraft/gl";
import { poster } from "../_shared/posters";
import { softShadow } from "../_shared/soft-shadow";
import { subject } from "../_shared/subject";

const schema = {
  subject: p.select("type", ["type", "art", "landscape", "product"] as const, { label: "Built-in print", group: "Print" }),
  text: p.text("OUTCRAFT\\nSUMMER 27", { label: "Text", group: "Print", maxLength: 40 }),
  image: p.image("", { label: "Image", group: "Print" }),
  hang: p.select("banner", ["banner", "flag", "sheet"] as const, { label: "Hang", group: "Cloth", description: "banner: pinned along the top. flag: on a pole at the left. sheet: held at four corners." }),
  size: p.number(1, { min: 0.4, max: 1.6, step: 0.01, label: "Size", group: "Cloth" }),
  place: p.vec2([0.5, 0.5], { min: 0, max: 1, label: "Place", group: "Cloth", description: "Where the middle of the flat cloth sits, from the left and from the top." }),
  wind: p.number(0.5, { min: 0, max: 2, step: 0.01, label: "Wind", group: "Air" }),
  gusts: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Gusts", group: "Air" }),
  weight: p.number(1, { min: 0.3, max: 2.5, step: 0.01, label: "Weight", group: "Cloth", description: "Heavier cloth hangs straighter and swings slower." }),
  stiffness: p.number(0.6, { min: 0.1, max: 1, step: 0.01, label: "Stiffness", group: "Cloth" }),
  push: p.number(1, { min: 0, max: 3, step: 0.01, label: "Cursor push", group: "Air" }),
  drape: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Drape", group: "Cloth", description: "Extra cloth gathered on the rod, so it falls in folds." }),
  cloth: p.color("#ff4e1a", { label: "Cloth", group: "Print", description: "Cloth colour for the built-in type print." }),
  ink: p.color("#fff4e2", { label: "Ink", group: "Print" }),
  light: p.number(1.1, { min: 0.4, max: 1.8, step: 0.01, label: "Sunlight", group: "Look" }),
  sheen: p.number(0.5, { min: 0, max: 1.5, step: 0.01, label: "Sheen", group: "Look", description: "Satin highlight on the folds." }),
  glow: p.number(0.8, { min: 0, max: 1.5, step: 0.01, label: "Translucency", group: "Look", description: "Sunlight showing through the cloth." }),
  shadow: p.number(0.7, { min: 0, max: 1, step: 0.01, label: "Wall shadow", group: "Look" }),
  background: p.color("#efe6d8", { label: "Wall", group: "Look" }),
  backdrop: p.select("wall", ["wall", "none"] as const, { label: "Backdrop", group: "Look", description: "wall: a plaster wall that catches the shadow. none: open air, so your own page shows behind the cloth." }),
};
type Params = ParamsOf<typeof schema>;

const COLS = 60, ROWS = 40;
const ROD = [0.8, 0.6, 0.32];

const CAM = 2.6;
const VERTEX = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aNormal;
uniform float uAspect; uniform vec3 uShift;
out vec2 vUv; out vec3 vN, vP; out float vFold;
void main() {
  // The shadow is the same cloth, slid along the sun onto the wall behind.
  vec3 p = aPos + vec3(uShift.xy * (aPos.z + uShift.z), 0.0) * step(0.001, uShift.z);
  float s = uShift.z > 0.001 ? 1.0 : ${CAM.toFixed(1)} / (${CAM.toFixed(1)} - p.z);
  gl_Position = vec4(p.x * s / (uAspect * 0.5), p.y * s / 0.5, 0.0, 1.0);
  vUv = aUv; vN = aNormal.xyz; vFold = aNormal.w; vP = aPos;
}`;

const FRAGMENT = `${HEADER}${HASH}
in vec2 vUv; in vec3 vN, vP; in float vFold; out vec4 o;
uniform sampler2D uTex; uniform float uSheen, uGlow, uLight, uHang; uniform vec2 uCloth; uniform vec3 uBg;
void main() {
  vec3 n = normalize(vN);
  float side = n.z < 0.0 ? -1.0 : 1.0; n *= side;
  vec2 st = vUv * uCloth;                              // cloth-space, frame heights
  vec3 tex = texture(uTex, vUv).rgb; tex *= tex;       // linear light
  // Warp over weft. It fades out before it can shimmer.
  vec2 thread = st * 520.0; float fade = 1.0 - smoothstep(0.5, 1.4, max(fwidth(thread.x), fwidth(thread.y)));
  float over = step(0.5, fract((floor(thread.x) + floor(thread.y)) * 0.5)), bump = over > 0.5 ? sin(fract(thread.x) * 3.1416) : sin(fract(thread.y) * 3.1416);
  float slub = hash12(floor(vec2(thread.x * 0.5, thread.y * 0.03))) * 0.5 + hash12(floor(vec2(thread.x * 0.03, thread.y * 0.5))) * 0.5;
  float weave = mix(1.0, 0.8 + 0.26 * bump, fade * 0.8) * (0.965 + 0.07 * slub);
  // A sewn hem, two rows of stitches, and a sleeve where it wraps the rod.
  vec2 edge = min(st, uCloth - st); float hem = min(edge.x, edge.y);
  float along = edge.x < edge.y ? st.y : st.x;
  float fold = smoothstep(0.0125, 0.0115, hem);
  float stitch = (smoothstep(0.0011, 0.0004, abs(hem - 0.0145)) + smoothstep(0.0011, 0.0004, abs(hem - 0.0095))) * smoothstep(0.25, 0.35, abs(fract(along * 95.0) - 0.5));
  float sleeve = uHang < 0.5 ? uCloth.y - st.y : uHang < 1.5 ? st.x : 1.0, tube = clamp(sleeve / 0.034, 0.0, 1.0);
  if (tube < 1.0) { float a = tube * 2.0 - 1.0; vec3 t = uHang < 0.5 ? vec3(0.0, -a, sqrt(max(1.0 - a * a, 0.05))) : vec3(a, 0.0, sqrt(max(1.0 - a * a, 0.05))); n = normalize(mix(n, t, 0.75)); }
  float seam = uHang < 1.5 ? smoothstep(0.004, 0.0, abs(sleeve - 0.036)) : 0.0;

  vec3 sun = normalize(vec3(-0.55, 0.62, 0.72)), sunCol = vec3(1.0, 0.965, 0.9), sky = vec3(0.80, 0.88, 1.0);
  float d = dot(n, sun), front = max(d, 0.0), wrap = max((d + 0.45) / 1.45, 0.0);
  float ao = clamp(1.0 - vFold * 0.75, 0.42, 1.12);
  vec3 light = sunCol * (front * 0.62 + wrap * wrap * 0.5) * mix(1.0, ao, 0.45) + sky * (0.34 + 0.12 * n.y) * ao;
  vec3 col = tex * light;
  // Sun through the cloth: where a fold turns away, the colour glows rather than going grey.
  float through = pow(max(1.0 - front, 0.0), 1.6) * (1.0 - fold * 0.6) * (1.0 - step(tube, 0.999) * 0.8);
  col += pow(tex, vec3(0.8)) * vec3(1.0, 0.9, 0.78) * through * uGlow * 0.42;
  // Satin: long highlights across the threads, and a soft bloom at grazing angles.
  vec3 v = normalize(vec3(-vP.xy * 0.35, 1.0)), h = normalize(sun + v), warp = normalize(vec3(0.0, 1.0, 0.0) - n * n.y);
  float th = dot(warp, h), aniso = pow(sqrt(max(1.0 - th * th, 0.0)), 70.0) * smoothstep(-0.1, 0.5, d), graze = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  col += (mix(vec3(1.0), sqrt(tex), 0.45) * aniso * 0.36 + tex * graze * 0.9) * uSheen * ao;
  col *= weave * (1.0 - 0.07 * fold) * (1.0 - seam * 0.35);
  col = mix(col, col * 0.72 + 0.10, stitch * 0.7 * fade + stitch * 0.25);
  if (side < 0.0) col *= 0.8;
  col *= uLight;
  col = mix(col, 1.0 - exp(-col * 1.35), smoothstep(0.6, 1.4, max(col.r, max(col.g, col.b))));
  float a = clamp(hem / max(fwidth(hem), 1e-5) + 0.25, 0.0, 1.0);
  o = vec4(sqrt(col) * a, a);
}`;

const FLAT = `${HEADER} out vec4 o; void main() { o = vec4(1.0); }`;
const WALL = `${HEADER}${HASH}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uSoft; uniform vec3 uBg, uRod; uniform float uAspect, uShadow, uHang, uPx, uBare; uniform vec4 uBox;
float rodAt(vec2 p, vec2 a, vec2 b, float r) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * t) - r; }
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  vec3 wall = uBg * uBg;
  float plaster = snoise(vec3(p * 5.0, 1.0)) * 0.6 + snoise(vec3(p * 38.0, 2.0)) * 0.4;
  wall *= 1.0 + plaster * 0.018 + 0.10 * (0.5 - length(p - vec2(-uAspect * 0.35, 0.4)) * 0.6);
  float s = texture(uSoft, vUv).r * uShadow;
  // The rod or pole, lit as a brass cylinder, with its own shadow.
  float d = 1e3, across = 0.0; vec2 sh = vec2(0.05, -0.055);
  if (uHang < 0.5) { vec2 a = vec2(uBox.x - 0.05, uBox.y - 0.017), b = vec2(uBox.x + uBox.z + 0.05, a.y); d = rodAt(p, a, b, 0.0095); across = (p.y - a.y) / 0.0095; s = max(s, smoothstep(0.014, -0.006, rodAt(p - sh, a, b, 0.0095)) * uShadow * 0.9); }
  else if (uHang < 1.5) { vec2 a = vec2(uBox.x + 0.017, uBox.y + 0.05), b = vec2(a.x, -0.7); d = rodAt(p, a, b, 0.0095); across = -(p.x - a.x) / 0.0095; s = max(s, smoothstep(0.014, -0.006, rodAt(p - sh, a, b, 0.0095)) * uShadow * 0.9); }
  else for (int i = 0; i < 4; i++) {
    vec2 q = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? 1.0 : -1.0), c = vec2(uBox.x + uBox.z * 0.5, uBox.y - uBox.w * 0.5) + q * uBox.zw * 0.5;
    float r = rodAt(p, c, c + q * vec2(0.7, 0.45), 0.0022); if (r < d) { d = r; across = 0.2; }
    s = max(s, smoothstep(0.008, -0.004, rodAt(p - sh, c, c + q * vec2(0.7, 0.45), 0.0022)) * uShadow * 0.6);
  }
  vec3 col = wall * mix(vec3(1.0), vec3(0.46, 0.50, 0.62), s);
  float a = clamp(0.5 - d / uPx, 0.0, 1.0), ny = clamp(across, -1.0, 1.0);
  vec3 rod = uRod * uRod * (0.35 + 0.9 * max(ny * 0.65 + sqrt(1.0 - ny * ny) * 0.7, 0.0)) + pow(max(1.0 - abs(ny - 0.45), 0.0), 14.0) * 0.8;
  if (uBare > 0.5) { o = vec4(sqrt(rod) * a, a); return; }
  col = mix(col, rod, a);
  o = vec4(sqrt(col) + (hash12(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

export const clothBanner = defineOriginal({
  slug: "cloth-banner",
  name: "Cloth Banner",
  tagline: "Your print on real cloth, moving in the wind and swaying from your cursor.",
  description:
    "A sewn banner in full sun. It hangs from a brass rod, a flag pole or four cords, catches gusts on whichever fold faces the wind, and gives way under your hand. Sunlight rakes across the weave, glows through the folds that turn away, and throws the cloth's real shadow on the wall behind.",
  medium: "Verlet cloth · wind on surface normals · translucent weave shading · projected shadow",
  version: "2.1.0",
  tags: {
    mood: ["tactile", "festive", "warm", "editorial"],
    capability: ["simulation", "image", "typography", "3d"],
    interaction: ["cursor", "touch", "ambient"],
    use: ["event and festival", "campaign hero", "fashion and textiles", "announcement banner", "sports and clubs"],
  },
  cost: "low",
  schema,
  presets: {
    banner: {},
    flag: { hang: "flag", wind: 1.2, gusts: 0.9, weight: 0.7, cloth: "#ffd21f", ink: "#1a1a1a", background: "#8cc4f2" },
    sheet: { hang: "sheet", wind: 0.5, push: 2, cloth: "#fbf7ee", ink: "#1b3bff", background: "#d9e4dc", glow: 1.1 },
    silk: { weight: 0.45, stiffness: 0.35, sheen: 1.3, wind: 0.6, drape: 0.85, cloth: "#ff7fb0", ink: "#7a0f2e", background: "#ffe3ea" },
    canvas: { weight: 2, stiffness: 0.95, sheen: 0.08, wind: 0.45, drape: 0.2, cloth: "#f4ecda", ink: "#14352a", background: "#c9d6c4" },
    "open air": { hang: "flag", backdrop: "none", wind: 1, weight: 0.8, cloth: "#ffcf1a", ink: "#0c2350" },
    night: { cloth: "#2f49ff", ink: "#f3f0ff", background: "#17171f", light: 1.3, shadow: 0.5 },
  },
  reducedMotion: "static",
  fallback: "linear-gradient(100deg, #efe6d8 14%, #ff4e1a 14% 86%, #efe6d8 86%)",
  guidance: {
    summary: "A printed cloth banner, flag or sheet simulated in wind; the cursor pushes the fabric.",
    use: ["Event, festival and sports pages", "Campaign and fashion heroes", "A playful announcement"],
    avoid: ["Text that must be read while it moves (keep prints bold and short)", "Tiny containers"],
    notes: ["image: any CORS-enabled image becomes the print.", "The simulation is a 60×40 grid on the CPU.", "backdrop: none leaves the canvas empty around the cloth. Give the page behind it a sky.", "A flag with wind: 0 hangs limp against its pole; from about 0.3 it flies.", "Reduced motion: the cloth settles in a steady wind and stays still."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl;
    let params: Params = initial;
    const program = gl.program(VERTEX, FRAGMENT), flat = gl.program(VERTEX, FLAT), wall = gl.program(FULLSCREEN_VERTEX, WALL);
    const soft = softShadow(ctx), shift = new Float32Array(3), cloth = new Float32Array(2), box = new Float32Array(4);
    const subj = subject(ctx);
    const sync = () => subj.sync(params.image, `${params.subject}|${params.text}|${params.cloth}|${params.ink}`, () => poster(params.subject, 1800, 1100, params.subject === "type"
      ? { text: params.text, seed: 8, palette: [params.cloth, params.ink, params.ink, params.ink] }
      : { text: params.text, seed: 1 }));
    sync();

    const N = COLS * ROWS;
    const P = new Float32Array(N * 3), prev = new Float32Array(N * 3), rest = new Float32Array(N * 3), normals = new Float32Array(N * 3);
    const pinned = new Uint8Array(N);
    // One shared vertex per knot, drawn by index.
    const uvs = new Float32Array(N * 2), shade = new Float32Array(N * 4), index = new Uint16Array((COLS - 1) * (ROWS - 1) * 6);
    for (let y = 0, k = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      uvs[i * 2] = x / (COLS - 1); uvs[i * 2 + 1] = 1 - y / (ROWS - 1);
      if (x < COLS - 1 && y < ROWS - 1) { index.set([i, i + COLS, i + 1, i + 1, i + COLS, i + COLS + 1], k); k += 6; }
    }
    const geometry: Geometry = gl.geometry([
      { location: 0, data: P, size: 3, dynamic: true },
      { location: 1, data: uvs, size: 2 },
      { location: 2, data: shade, size: 4, dynamic: true },
    ], index.length, raw.TRIANGLES, index);
    let aspect = 1, w = 1, h = 1, hangKey = "", t = 0, flow = 0, cx = 0, cy = 0;
    // Springs as flat arrays: which two knots, how far apart they rest, and how much of the pull each takes.
    let links = 0;
    const ends = new Uint16Array(N * 12), long = new Float32Array(N * 6), pullA = new Float32Array(N * 6), pullB = new Float32Array(N * 6);
    let hvx = 0, hvy = 0, settled = 0, carry = 0;

    const topOf = () => cy + (params.hang === "sheet" ? h / 2 : params.place[1] === 0.5 ? Math.min(0.42, h / 2 + 0.03) : h / 2);
    function layout() {
      const key = `${params.hang}|${aspect.toFixed(3)}|${params.drape}|${params.stiffness}|${subj.aspect.toFixed(3)}|${params.size}|${params.place}|${ctx.reducedMotion ? params.wind : ""}`;
      if (key === hangKey) return;
      hangKey = key;
      if (ctx.reducedMotion) settled = 0;
      // Cloth sized to the frame, keeping the print's aspect.
      const sa = subj.aspect || 1.5;
      const fit = (params.hang === "flag" ? 0.68 : 0.8) * params.size;
      w = Math.min(aspect * fit, fit * sa); h = w / sa;
      cx = (params.place[0] - 0.5) * aspect; cy = 0.5 - params.place[1];
      const x0 = cx - w / 2, y0 = topOf();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        rest[i * 3] = x0 + (x / (COLS - 1)) * w; rest[i * 3 + 1] = y0 - (y / (ROWS - 1)) * h; rest[i * 3 + 2] = 0;
        // Gather the held edge a little: the spare cloth has to go somewhere, so it falls in folds.
        const u = x / (COLS - 1), v = y / (ROWS - 1), slack = params.drape * 0.05;
        const gx = cx + (rest[i * 3]! - cx) * (1 - (params.hang === "flag" ? 0 : slack)), gy = params.hang === "flag" ? (rest[i * 3 + 1]! - y0 + h / 2) * (1 - slack) + y0 - h / 2 : rest[i * 3 + 1]!;
        const gz = params.drape * (params.hang === "flag" ? Math.sin(v * 15) * 0.006 : Math.sin(u * 30 + Math.sin(u * 9) * 1.5) * (params.hang === "banner" ? 0.004 + v * 0.02 : 0.01));
        P.set([gx, gy, gz], i * 3); prev.set([gx, gy, gz], i * 3);
        pinned[i] = params.hang === "banner" ? (y === 0 ? 1 : 0)
          : params.hang === "flag" ? (x === 0 ? 1 : 0)
          : ((x === 0 || x === COLS - 1) && (y === 0 || y === ROWS - 1) ? 1 : 0);
      }
      links = 0;
      const link = (a: number, b: number, give = 1) => {
        const fa = pinned[a] ? 0 : 1, fb = pinned[b] ? 0 : 1, sum = fa + fb;
        if (!sum) return;
        ends[links * 2] = a * 3; ends[links * 2 + 1] = b * 3; long[links] = Math.hypot(rest[a * 3]! - rest[b * 3]!, rest[a * 3 + 1]! - rest[b * 3 + 1]!);
        pullA[links] = give * fa / sum; pullB[links] = give * fb / sum; links++;
      };
      const bend = 0.04 + params.stiffness * 0.22;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        if (x < COLS - 1) link(i, i + 1);
        if (y < ROWS - 1) link(i, i + COLS);
        if (x < COLS - 1 && y < ROWS - 1) { link(i, i + COLS + 1, 0.25); link(i + 1, i + COLS, 0.25); }
        if (x < COLS - 3) link(i, i + 3, bend);
        if (y < ROWS - 3) link(i, i + COLS * 3, bend);
      }
    }

    function simulate(dt: number, px: number, py: number, pin: number, pvx: number, pvy: number) {
      const g = -1.1, damping = 0.992, flag = params.hang === "flag", W = params.wind, m = 1 / params.weight;
      const gust = 1 + params.gusts * (0.55 * Math.sin(t * 0.83) * Math.sin(t * 0.37 + 1) + 0.3 * Math.sin(t * 1.9 + 0.4));
      // A flag's ripples run along it with the wind, and a gale holds it out: only light air lets it fold.
      const blow = flag ? Math.max(gust, 0.45) : gust, ripple = 1.5 / (1 + W * 0.75), hold = 0.55 + 0.15 * Math.min(W, 2);
      flow += dt * (0.8 + W * 1.3);
      const far = Math.exp(-dt * 30);
      hvx = hvx * far + pvx * (1 - far); hvy = hvy * far + pvy * (1 - far);
      for (let i = 0; i < N; i++) {
        if (pinned[i]) continue;
        const k = i * 3, x = P[k]!, y = P[k + 1]!, z = P[k + 2]!, vx = x - prev[k]!, vy = y - prev[k + 1]!, vz = z - prev[k + 2]!;
        // Air: a breeze with slow swells and smaller eddies riding along it. It only pushes on the face it meets.
        const eddy = flag ? Math.sin(x * 7 - flow * 4.6 + Math.sin(y * 4 + flow * 0.8) * 0.9) * 0.62 + Math.sin(x * 15 + y * 5 - flow * 9.5) * 0.3 : Math.sin(x * 4.2 - t * 2.1 + Math.sin(y * 3 + t * 0.7)) * 0.6 + Math.sin(x * 9.5 + y * 6 - t * 4.4) * 0.28;
        const ux = (flag ? 2.6 : 0.16) * W * blow, uy = eddy * 0.18 * W, uz = (flag ? eddy * ripple : 0.3 * gust - 0.12 + eddy * (0.35 + params.gusts)) * W;
        const nx = normals[k]!, ny = normals[k + 1]!, nz = normals[k + 2]!;
        const face = (ux - vx * 50) * nx + (uy - vy * 50) * ny + (uz - vz * 50) * nz;
        let ax = nx * face * 2.6 * m + (flag ? ux * hold * m : 0), ay = g + ny * face * 2.6 * m, az = nz * face * 2.6 * m;
        if (pin > 0) {
          // A hand on the cloth: it presses in, and drags the cloth the way it moves.
          const dx = x - px, dy = y - py, f = params.push * pin * Math.exp(-(dx * dx + dy * dy) / 0.014) * m;
          az -= f * 3.4; ax += (dx * 5 + hvx * 3.2) * f; ay += (dy * 5 + hvy * 3.2) * f;
        }
        prev[k] = x; prev[k + 1] = y; prev[k + 2] = z;
        P[k] = x + vx * damping + ax * dt * dt; P[k + 1] = y + vy * damping + ay * dt * dt; P[k + 2] = z + vz * damping + az * dt * dt;
      }
      const iters = Math.round(5 + params.stiffness * 7);
      for (let it = 0; it < iters; it++) {
        for (let i = 0; i < links; i++) {
          const a = ends[i * 2]!, b = ends[i * 2 + 1]!;
          const dx = P[b]! - P[a]!, dy = P[b + 1]! - P[a + 1]!, dz = P[b + 2]! - P[a + 2]!;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, off = 1 - long[i]! / d, fa = off * pullA[i]!, fb = off * pullB[i]!;
          P[a] = P[a]! + dx * fa; P[a + 1] = P[a + 1]! + dy * fa; P[a + 2] = P[a + 2]! + dz * fa;
          P[b] = P[b]! - dx * fb; P[b + 1] = P[b + 1]! - dy * fb; P[b + 2] = P[b + 2]! - dz * fb;
        }
      }
    }

    function upload() {
      normals.fill(0);
      const tri = (a: number, b: number, c: number) => {
        const ax = P[b * 3]! - P[a * 3]!, ay = P[b * 3 + 1]! - P[a * 3 + 1]!, az = P[b * 3 + 2]! - P[a * 3 + 2]!;
        const bx = P[c * 3]! - P[a * 3]!, by = P[c * 3 + 1]! - P[a * 3 + 1]!, bz = P[c * 3 + 2]! - P[a * 3 + 2]!;
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        for (const i of [a, b, c]) { normals[i * 3] = normals[i * 3]! + nx; normals[i * 3 + 1] = normals[i * 3 + 1]! + ny; normals[i * 3 + 2] = normals[i * 3 + 2]! + nz; }
      };
      for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLS - 1; x++) {
        const i = y * COLS + x;
        tri(i, i + COLS, i + 1); tri(i + 1, i + COLS, i + COLS + 1);
      }
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x, k = i * 3, l = Math.hypot(normals[k]!, normals[k + 1]!, normals[k + 2]!) || 1;
        normals[k] = normals[k]! / l; normals[k + 1] = normals[k + 1]! / l; normals[k + 2] = normals[k + 2]! / l;
        // How deep in a valley this knot sits, measured against its neighbours three knots out.
        const R = 4, a = y * COLS + Math.max(0, x - R), b = y * COLS + Math.min(COLS - 1, x + R), c = Math.max(0, y - R) * COLS + x, d = Math.min(ROWS - 1, y + R) * COLS + x;
        const valley = ((P[a * 3 + 2]! + P[b * 3 + 2]! + P[c * 3 + 2]! + P[d * 3 + 2]!) / 4 - P[k + 2]!) * 22;
        shade[i * 4] = normals[k]!; shade[i * 4 + 1] = normals[k + 1]!; shade[i * 4 + 2] = normals[k + 2]!; shade[i * 4 + 3] = valley;
      }
      geometry.write(0, P); geometry.write(2, shade);
    }

    // Cloth folds over itself, so its squares are drawn from the furthest to the nearest.
    const quads = index.length / 6, SLOTS = 128, slot = new Uint8Array(quads), starts = new Uint16Array(SLOTS + 1), sorted = new Uint16Array(index.length);
    function order() {
      let lo = 1e9, hi = -1e9;
      for (let i = 2; i < P.length; i += 3) { if (P[i]! < lo) lo = P[i]!; if (P[i]! > hi) hi = P[i]!; }
      const k = (SLOTS - 1) / Math.max(hi - lo, 1e-6);
      starts.fill(0);
      for (let q = 0; q < quads; q++) { const s = slot[q] = Math.floor(((P[index[q * 6]! * 3 + 2]! + P[index[q * 6 + 5]! * 3 + 2]!) / 2 - lo) * k); starts[s + 1] = starts[s + 1]! + 1; }
      for (let s = 0; s < SLOTS; s++) starts[s + 1] = starts[s + 1]! + starts[s]!;
      for (let q = 0; q < quads; q++) { const at = starts[slot[q]!]!; starts[slot[q]!] = at + 1; for (let j = 0; j < 6; j++) sorted[at * 6 + j] = index[q * 6 + j]!; }
      raw.bindVertexArray(geometry.vao); raw.bufferSubData(raw.ELEMENT_ARRAY_BUFFER, 0, sorted); raw.bindVertexArray(null);
    }

    return {
      // Sharpness changes round the size a little; that must not hang the cloth afresh.
      resize(cw, chh) { if (Math.abs(cw / chh / aspect - 1) > 0.01) aspect = cw / chh; layout(); },
      update(next, changed) {
        params = next;
        if (changed.some(k => k === "image" || k === "subject" || k === "text" || k === "cloth" || k === "ink")) sync();
        if (changed.includes("hang")) hangKey = "";
      },
      frame(frame) {
        layout();
        const pt = frame.pointer;
        const dt = Math.min(frame.delta, 1 / 30);
        t += dt;
        const px = (pt.x - 0.5) * aspect, py = pt.y - 0.5;
        // Fixed steps from real time, so the wind blows alike on every display.
        carry = Math.min(carry + dt, 1 / 30);
        const due = Math.floor(carry * 120 + 1e-3);
        carry = Math.max(0, carry - due / 120);
        const sub = ctx.reducedMotion ? (settled++ < 1 ? 300 : 0) : settled++ < 1 ? 90 : due;
        // Reduced motion: it settles in a steady wind (a banner in none), then holds still.
        const kept = params;
        if (ctx.reducedMotion) params = { ...params, wind: params.hang === "flag" ? params.wind : 0, gusts: 0 };
        for (let i = 0; i < sub; i++) simulate(1 / 120, px, py, !ctx.reducedMotion && pt.inside ? 1 : 0, pt.vx * aspect, pt.vy);
        params = kept;
        upload(); order();
        const bg = rgb(params.background), hang = params.hang === "banner" ? 0 : params.hang === "flag" ? 1 : 2;
        const bare = params.backdrop === "none";
        raw.disable(raw.CULL_FACE);
        if (params.shadow > 0 && !bare) {
          shift[0] = 0.55; shift[1] = -0.6; shift[2] = 0.085;
          soft.render(aspect, () => { flat.use().uniforms({ uAspect: aspect, uShift: shift }); geometry.draw(); });
        }
        shift.fill(0); cloth[0] = w; cloth[1] = h;
        box[2] = params.hang === "banner" ? w * (1 - params.drape * 0.05) : w; box[0] = cx - box[2] / 2; box[1] = topOf(); box[3] = h;
        ctx.output();
        if (bare) gl.clear();
        wall.use().uniforms({ uSoft: soft.texture, uBg: bg, uRod: ROD, uAspect: aspect, uShadow: params.shadow, uHang: hang, uPx: 1 / frame.height, uBox: box, uBare: bare ? 1 : 0 });
        gl.fullscreen();
        program.use().uniforms({ uTex: subj.texture, uAspect: aspect, uShift: shift, uSheen: params.sheen, uGlow: params.glow, uLight: params.light, uHang: hang, uCloth: cloth, uBg: bg });
        raw.enable(raw.BLEND); raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        geometry.draw();
        raw.disable(raw.BLEND);
      },
      dispose() { geometry.dispose(); },
    };
  },
});
